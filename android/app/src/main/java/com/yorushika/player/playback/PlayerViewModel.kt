package com.yorushika.player.playback

import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.AppTab
import com.yorushika.player.core.CreativeState
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.CatalogViewMode
import com.yorushika.player.core.CustomHomeCover
import com.yorushika.player.core.FileStateFilter
import com.yorushika.player.core.FolderImportReport
import com.yorushika.player.core.FolderScannerTools
import com.yorushika.player.core.GlobalSearch
import com.yorushika.player.core.HomeCarouselTools
import com.yorushika.player.core.LibrarySortMode
import com.yorushika.player.core.LibraryTools
import com.yorushika.player.core.GalleryItem
import com.yorushika.player.core.GalleryRoom
import com.yorushika.player.core.LyricBookmark
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.fillMissing
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.MemberStatus
import com.yorushika.player.core.MvItem
import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlineLinkParseResult
import com.yorushika.player.core.OnlineLinkParser
import com.yorushika.player.core.OnlineLinkPlatform
import com.yorushika.player.core.OnlineLyricCandidate
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.PlaylistInput
import com.yorushika.player.core.MobileBackup
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.OnlineTrackLyrics
import com.yorushika.player.core.OnlineTrackMatcher
import com.yorushika.player.core.AudioQuality
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.PlaybackScene
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.Playlist
import com.yorushika.player.core.PlaylistSortMode
import com.yorushika.player.core.QrLoginMode
import com.yorushika.player.core.QrLoginSession
import com.yorushika.player.core.QrLoginStatus
import com.yorushika.player.core.ReleaseCategory
import com.yorushika.player.core.SavedOnlineLink
import com.yorushika.player.core.SecondaryDestination
import com.yorushika.player.core.SeekThumbPreset
import com.yorushika.player.core.StoryData
import com.yorushika.player.core.StoryUnlockRecord
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.core.YorushikaRelease
import com.yorushika.player.data.AudioFileCache
import com.yorushika.player.data.InMemoryCredentialStore
import com.yorushika.player.data.PlayerRepository
import com.yorushika.player.data.ScannedAudioEntry
import com.yorushika.player.data.SecureCredentialStore
import com.yorushika.player.online.LrclibOnlineLyricsService
import com.yorushika.player.online.MultiPlatformOnlineMusicService
import com.yorushika.player.online.OnlineLyricsService
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.online.SourceRouting
import com.yorushika.player.online.RoomState
import com.yorushika.player.online.RoomPlayback
import com.yorushika.player.online.RoomOperationGate
import java.util.concurrent.atomic.AtomicReference
import com.yorushika.player.online.TogetherWire
import org.json.JSONObject
import org.json.JSONArray
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.net.URLDecoder
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.min

interface PlaybackEngine {
    fun loadAndPlay(track: MediaTrack)
    fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) {
        loadAndPlay(if (streamUrlOverride != null) track.copy(uri = streamUrlOverride) else track)
        if (startPositionMs > 0L) seekTo(startPositionMs)
    }
    fun replaceStream(track: MediaTrack, url: String, positionMs: Long, playing: Boolean) {
        loadAndPlay(track, streamUrlOverride = url, startPositionMs = positionMs)
        if (!playing) setPlaying(false)
    }
    fun setPlaying(playing: Boolean)
    fun seekTo(positionMs: Long)
    fun setVolume(volume: Float) = Unit
}

object NoOpPlaybackEngine : PlaybackEngine {
    override fun loadAndPlay(track: MediaTrack) = Unit
    override fun setPlaying(playing: Boolean) = Unit
    override fun seekTo(positionMs: Long) = Unit
}

class PlayerController(
    private val repository: PlayerRepository,
    private val engine: PlaybackEngine = NoOpPlaybackEngine,
    private val onlineLyricsService: OnlineLyricsService = LrclibOnlineLyricsService(),
    private val credentialStore: SecureCredentialStore = InMemoryCredentialStore(),
    private val onlineMusicService: OnlineMusicService = MultiPlatformOnlineMusicService(credentialStore),
    private val audioFileCache: AudioFileCache? = null,
) {
    private val loadGeneration = AtomicLong(0L)
    private val qualityGeneration = AtomicLong(0L)
    private val resolvedStreamUrls = ConcurrentHashMap<String, String>()
    private var activeSessionTrackId: String? = null
    private var lastSyncPositionMs: Long = 0L
    private var accumulatedPlayMs: Long = 0L
    private var countedThisSession: Boolean = false
    private var storyUnlockedThisSession: Boolean = false

    private val _state = MutableStateFlow(buildInitialState())
    val state: StateFlow<PlayerUiState> = _state.asStateFlow()

    init {
        engine.setVolume(_state.value.effectiveVolume)
    }

    fun currentLoadGeneration(): Long = loadGeneration.get()

    private fun buildInitialState(): PlayerUiState {
        val tracks = repository.loadTracks()
        val validIds = tracks.map { it.id }.toSet()
        val rememberProgress = repository.loadRememberProgress()
        val (savedTrackId, savedPos) = if (rememberProgress) repository.loadLastPlayback() else (null to 0L)
        val restoredTrack = savedTrackId?.let { id -> tracks.firstOrNull { it.id == id } }
        val savedQueue = if (rememberProgress) {
            repository.loadLastQueueIds().filter { it in validIds }.take(1000)
        } else {
            emptyList()
        }
        val restoredQueue = when {
            savedQueue.isNotEmpty() -> {
                if (restoredTrack != null && restoredTrack.id !in savedQueue) {
                    (listOf(restoredTrack.id) + savedQueue).take(1000)
                } else {
                    savedQueue
                }
            }
            restoredTrack != null -> tracks.map { it.id }.take(1000)
            else -> emptyList()
        }
        val (volume, muted, lastPositive) = repository.loadVolumeState()
        val (showLyrics, showTranslation, showRomaji) = repository.loadLyricVisibility()
        val unlockedChapters = repository.loadUnlockedChapters()
        val storyRecords = repository.loadStoryUnlockRecords()
        val theme451Unlocked = repository.loadTheme451Unlocked() || StoryData.isAllTenChaptersUnlocked(unlockedChapters)
        if (theme451Unlocked && !repository.loadTheme451Unlocked()) {
            repository.saveTheme451Unlocked(true)
        }
        val savedTheme = repository.loadThemePreset()
        val effectiveTheme = ThemePreset.normalize(savedTheme, theme451Unlocked)
        val (seekPlayedHex, seekRemainingHex) = repository.loadSeekCustomColors()
        return PlayerUiState(
            tracks = tracks,
            playlists = repository.loadPlaylists(),
            bookmarks = repository.loadBookmarks(),
            unlockedChapterIds = unlockedChapters,
            storyUnlockRecords = storyRecords,
            theme451Unlocked = theme451Unlocked,
            galleryItems = repository.loadGalleryItems(),
            favoriteReleaseIds = repository.loadFavoriteReleaseIds(),
            manualCatalogAssignments = repository.loadManualCatalogAssignments(),
            catalogExclusions = repository.loadCatalogExclusions(),
            catalogTrackMvLinks = repository.loadCatalogTrackMvLinks(),
            currentTrackId = restoredTrack?.id,
            queueIds = restoredQueue,
            isPlaying = false,
            positionMs = if (restoredTrack != null) savedPos else 0L,
            durationMs = restoredTrack?.durationMs?.takeIf { it > 0L } ?: 0L,
            currentLyrics = restoredTrack?.let { loadLyricsWithFallback(it) },
            themePreset = effectiveTheme,
            creative = repository.loadCreativeState(),
            seekThumbPreset = repository.loadSeekThumbPreset(),
            seekPlayedColorHex = seekPlayedHex,
            seekRemainingColorHex = seekRemainingHex,
            appLanguage = repository.loadAppLanguage(),
            themeEffectsEnabled = repository.loadThemeEffectsEnabled(),
            playbackScene = repository.loadPlaybackScene(),
            catalogViewMode = repository.loadCatalogViewMode(),
            mvItems = repository.loadMvItems(),
            sourcePriority = SourceRouting.normalizeOrder(repository.loadSourcePriority()),
            respectUserSourceOrder = repository.loadRespectUserSourceOrder(),
            onlineAccounts = credentialStore.loadAccountStates(),
            playbackMode = repository.loadPlaybackMode(),
            rememberProgress = rememberProgress,
            portraitDefaultPage = repository.loadPortraitDefaultPage(),
            lyricFontScale = repository.loadLyricFontScale(),
            showLyrics = showLyrics,
            showTranslation = showTranslation,
            showRomaji = showRomaji,
            volume = volume,
            muted = muted,
            lastPositiveVolume = lastPositive,
            defaultArtistPrefix = repository.loadDefaultArtistPrefix(),
            homeCoverCarouselEnabled = repository.loadHomeCoverCarouselEnabled(),
            hiddenHomeCoverIds = repository.loadHiddenHomeCoverIds(),
            customHomeCovers = repository.loadCustomHomeCovers(),
            userAvatarUri = repository.loadUserAvatarUri(),
            userDisplayName = repository.loadUserDisplayName(),
            savedOnlineLinks = repository.loadSavedOnlineLinks(),
            audioCacheBytes = audioFileCache?.totalBytes() ?: 0L,
            audioQuality = repository.loadAudioQuality(),
        )
    }

    fun selectTab(tab: AppTab) {
        _state.update {
            it.copy(
                activeTab = tab,
                secondaryDestination = null,
                selectedReleaseId = if (tab != AppTab.CATALOG) null else it.selectedReleaseId,
                selectedPlaylistId = if (tab != AppTab.PLAYLISTS) null else it.selectedPlaylistId,
            )
        }
    }

    fun openSecondary(destination: SecondaryDestination?) {
        _state.update { it.copy(secondaryDestination = destination) }
    }

    fun selectCatalogCategory(category: ReleaseCategory) {
        _state.update { it.copy(catalogCategory = category) }
    }

    fun toggleSkipStoryLock() {
        _state.update { it.copy(skipStoryLock = !it.skipStoryLock) }
    }

    fun toggleShowLyrics() {
        _state.update {
            val next = !it.showLyrics
            repository.saveLyricVisibility(next, it.showTranslation, it.showRomaji)
            it.copy(showLyrics = next)
        }
    }

    fun toggleShowTranslation() {
        _state.update {
            val next = !it.showTranslation
            repository.saveLyricVisibility(it.showLyrics, next, it.showRomaji)
            it.copy(showTranslation = next)
        }
    }

    fun toggleShowRomaji() {
        _state.update {
            val next = !it.showRomaji
            repository.saveLyricVisibility(it.showLyrics, it.showTranslation, next)
            it.copy(showRomaji = next)
        }
    }

    fun setVolume(level: Float) {
        val clamped = level.coerceIn(0f, 1f)
        _state.update { current ->
            val muted = clamped <= 0.001f
            val nextLastPositive = if (muted) current.lastPositiveVolume else clamped
            repository.saveVolumeState(clamped, muted, nextLastPositive)
            engine.setVolume(if (muted) 0f else clamped)
            current.copy(volume = clamped, muted = muted, lastPositiveVolume = nextLastPositive)
        }
    }

    fun toggleMute() {
        _state.update { current ->
            val nextMuted = !(current.muted || current.volume <= 0.001f)
            val nextVolume = if (nextMuted) current.volume else current.lastPositiveVolume.coerceIn(0.05f, 1f)
            repository.saveVolumeState(nextVolume, nextMuted, current.lastPositiveVolume)
            engine.setVolume(if (nextMuted) 0f else nextVolume)
            current.copy(volume = nextVolume, muted = nextMuted)
        }
    }

    fun pauseForVideo() {
        if (_state.value.isPlaying) {
            engine.setPlaying(false)
            _state.update { it.copy(isPlaying = false) }
        }
    }

    fun updatePlaylistQuery(query: String) {
        _state.update { it.copy(playlistQuery = query) }
    }

    fun openNowPlaying(open: Boolean) {
        _state.update { it.copy(nowPlayingOpen = open) }
    }

    fun selectRelease(releaseId: String?) {
        _state.update { it.copy(selectedReleaseId = releaseId) }
    }

    fun selectPlaylist(playlistId: String?) {
        _state.update { it.copy(selectedPlaylistId = playlistId) }
    }

    fun updateLibraryQuery(query: String) {
        _state.update { it.copy(libraryQuery = query) }
    }

    fun toggleLibraryFavoritesOnly() {
        _state.update { it.copy(libraryFavoritesOnly = !it.libraryFavoritesOnly) }
    }

    // ---- Wave 3A: library organisation (B05/B07/B08/B09/B11/B12) ----

    private val strings get() = AppStringsCatalog.forLanguage(_state.value.appLanguage)

    fun setLibrarySort(mode: LibrarySortMode) {
        _state.update { it.copy(librarySort = mode) }
    }

    fun setLibraryFileState(filter: FileStateFilter) {
        _state.update { it.copy(libraryFileState = filter) }
    }

    private val fileCheckGeneration = AtomicLong(0L)
    private val relinkedPendingLoad = ConcurrentHashMap.newKeySet<String>()

    /** B09: re-check every local source; [isAccessible] is supplied by the platform layer (SAF / file probe). */
    fun recheckMissingFiles(isAccessible: (MediaTrack) -> Boolean) {
        val generation = fileCheckGeneration.incrementAndGet()
        val missing = _state.value.tracks
            .filter { !it.uri.startsWith("online://") && !runCatching { isAccessible(it) }.getOrDefault(false) }
            .associate { it.id to it.uri }
        _state.update {
            if (generation != fileCheckGeneration.get()) return@update it
            val ids = it.tracks.filter { t -> missing[t.id] == t.uri }.map { t -> t.id }.toSet()
            it.withMissing(ids)
        }
    }

    private fun PlayerUiState.withMissing(ids: Set<String>) = copy(
        missingTrackIds = ids,
        libraryFileState = if (ids.isEmpty() && libraryFileState == FileStateFilter.MISSING) FileStateFilter.ALL else libraryFileState,
    )

    fun relinkTrack(trackId: String, uri: String) {
        val target = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        if (trackId !in _state.value.missingTrackIds || uri.isBlank()) return
        val updated = target.copy(uri = uri)
        repository.upsertTrack(updated)
        val tracks = repository.loadTracks()
        if (_state.value.currentTrackId == trackId) {
            if (_state.value.isPlaying) {
                engine.loadAndPlay(updated, streamUrlOverride = null, startPositionMs = _state.value.positionMs)
            } else {
                relinkedPendingLoad.add(trackId)
            }
        }
        _state.update { it.withMissing(it.missingTrackIds - trackId).copy(tracks = tracks) }
    }

    /** B11: rename display title only; id, playlists, bookmarks, manual catalog assignment and lyrics offsets are preserved. */
    fun renameTrack(trackId: String, newTitle: String) {
        val clean = newTitle.trim()
        val target = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        if (clean.isEmpty() || clean == target.title) return
        val preservedReleaseId = if (trackId in _state.value.manualCatalogAssignments) {
            target.releaseId
        } else {
            CatalogData.matchReleaseId(clean, target.album, target.artist) ?: target.releaseId
        }
        repository.upsertTrack(target.copy(title = clean, releaseId = preservedReleaseId))
        _state.update { it.copy(tracks = repository.loadTracks()) }
    }

    /** B12: batch remove from library (source files are never deleted). */
    fun removeTracks(trackIds: Set<String>) {
        if (trackIds.isEmpty()) return
        if (_state.value.currentTrackId in trackIds) {
            loadGeneration.incrementAndGet()
            engine.setPlaying(false)
        }
        repository.deleteTracks(trackIds)
        val prior = _state.value
        if (prior.rememberProgress) {
            repository.saveLastQueueIds(prior.queueIds.filterNot { it in trackIds })
            if (prior.currentTrackId in trackIds) repository.saveLastPlayback(null, 0)
        }
        val refreshedTracks = repository.loadTracks()
        val refreshedPlaylists = repository.loadPlaylists()
        _state.update { current ->
            val removedActive = current.currentTrackId in trackIds
            current.withMissing(current.missingTrackIds - trackIds).copy(
                tracks = refreshedTracks,
                playlists = refreshedPlaylists,
                nowPlayingOpen = !removedActive && current.nowPlayingOpen,
                queueIds = current.queueIds.filterNot { it in trackIds },
                currentTrackId = if (removedActive) null else current.currentTrackId,
                playbackFormat = if (removedActive) null else current.playbackFormat,
                measuredPlaybackDurationMs = if (removedActive) null else current.measuredPlaybackDurationMs,
                isPlaying = if (removedActive) false else current.isPlaying,
                currentLyrics = if (removedActive) null else current.currentLyrics,
                statusMessage = strings.libraryRemoved(trackIds.size),
            )
        }
    }

    /** B12: batch add to a playlist, skipping exact-id duplicates. */
    fun addTracksToPlaylist(playlistId: String, trackIds: Collection<String>) {
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val known = target.trackIds.toMutableSet()
        val fresh = trackIds.filter { known.add(it) }
        if (fresh.isEmpty()) {
            _state.update { it.copy(statusMessage = strings.alreadyAdded) }
            return
        }
        repository.upsertPlaylist(target.copy(trackIds = target.trackIds + fresh))
        _state.update { it.copy(playlists = repository.loadPlaylists(), statusMessage = strings.libraryAdded(fresh.size)) }
    }

    // ---- Wave 3A: global search (A12/A13/A14) ----

    private val globalSearchGeneration = AtomicLong(0L)

    suspend fun searchGlobalOnline(query: String, full: Boolean = false) {
        val q = query.trim()
        if (q.isEmpty()) return clearGlobalSearch()
        val gen = globalSearchGeneration.incrementAndGet()
        _state.update { it.copy(globalOnlineLoading = true, globalOnlineResults = emptyList(), globalNextPage = null) }
        fetchGlobalPage(gen, q, 1, _state.value.sourcePriority, full)
    }

    suspend fun loadMoreGlobalResults() {
        val gen = globalSearchGeneration.get()
        val state = _state.value
        val next = state.globalNextPage ?: return
        if (state.globalOnlineLoading || !_state.compareAndSet(state, state.copy(globalOnlineLoading = true))) return
        fetchGlobalPage(gen, next.query, next.number, next.sources, full = true)
    }

    private suspend fun fetchGlobalPage(gen: Long, query: String, page: Int, sources: List<OnlinePlatform>, full: Boolean) {
        val lists = coroutineScope {
            sources.map { platform ->
                async(Dispatchers.IO) {
                    runCatching { onlineMusicService.searchTracks(platform, query, page) }.getOrDefault(emptyList())
                }
            }.awaitAll()
        }
        _state.update { current ->
            if (globalSearchGeneration.get() != gen) return@update current
            val previous = current.globalOnlineResults
            val results = if (full) (previous + lists.flatten()).distinctBy { it.id } else GlobalSearch.balancedOnline(lists)
            val next = if (full) GlobalSearch.nextPage(query, page, sources, lists, previous) else null
            current.copy(globalOnlineResults = results, globalOnlineLoading = false, globalNextPage = next)
        }
    }

    fun clearGlobalSearch() {
        globalSearchGeneration.incrementAndGet()
        _state.update { it.copy(globalOnlineResults = emptyList(), globalOnlineLoading = false, globalNextPage = null) }
    }

    fun searchVideos(platform:OnlinePlatform,query:String)=onlineMusicService.searchVideos(platform,query)
    fun resolveVideo(video:com.yorushika.player.online.OnlineVideo)=onlineMusicService.resolveVideo(video)
    fun resolveVideoDetailed(video:com.yorushika.player.online.OnlineVideo)=onlineMusicService.resolveVideoDetailed(video)
    private val _room = MutableStateFlow(RoomState())
    val room = _room.asStateFlow()
    private val _roomTracks = MutableStateFlow<Map<String, OnlineTrack>>(emptyMap())
    val roomTracks = _roomTracks.asStateFlow()
    private var roomUserId = ""
    private var roomSequence = 0L
    private var roomVersion = 0L
    private data class LocalRoomCommand(val roomId:String,val trackId:String,val type:String,val positionMs:Long,val playing:Boolean)
    private val pendingRoomCommand=AtomicReference<LocalRoomCommand?>(null)
    private val roomGate=RoomOperationGate()
    private val applyingRoom=ThreadLocal.withInitial{false}
    private val roomSongIds=java.util.concurrent.ConcurrentHashMap<String,String>()
    private var projectedRoomSong=""
    private var projectedRoomPlaying:Boolean?=null
    private var lastRoomRefresh=0L
    private var localBarrier=0L
    private var roomCredentialHash=0

    private fun roomCall(action:String,data:JSONObject=JSONObject()):JSONObject? {
        if(roomCredentialHash!=credentialStore.loadCookie(OnlinePlatform.NETEASE).hashCode())return null
        return runCatching{onlineMusicService.togetherRequest(action,data)}.getOrNull()
    }
    private fun roomPayload() = JSONObject().put("roomId",_room.value.id)
    private fun resetRoom(error:Boolean=false){
        _room.value=RoomState(error=error)
        _roomTracks.value = emptyMap()
        pendingRoomCommand.set(null)
        roomGate.reset();roomSongIds.clear();projectedRoomSong="";projectedRoomPlaying=null
        localBarrier=0;lastRoomRefresh=0;roomSequence=0;roomVersion=0;roomUserId=""
    }
    private fun reportRoomOperation(type:String){
        val roomId=_room.value.id
        val state=_state.value
        val track=state.currentTrackId ?: return
        if(roomId.isBlank()||applyingRoom.get()==true)return
        pendingRoomCommand.set(LocalRoomCommand(roomId,track,type,state.positionMs,state.isPlaying))
    }
    @Synchronized fun enterRoom(mode:String,invite:String="") {
        if (_room.value.id.isNotBlank()) return
        val profile=onlineMusicService.verifyNeteaseAccount()
        if(profile==null){resetRoom(true);return}
        roomCredentialHash=credentialStore.loadCookie(OnlinePlatform.NETEASE).hashCode()
        roomUserId=profile.userId.toString()
        val status=roomCall("status")
        if(status==null || status.optInt("code") in listOf(301,401)){resetRoom(true);return}
        val existing=status.let(TogetherWire::room).takeUnless{TogetherWire.data(status).optBoolean("inRoom",true)==false}.orEmpty()
        val input=if(mode=="join")TogetherWire.resolveInvite(invite) else null
        if(mode=="join" && existing.isNotBlank() && input?.first!=existing){resetRoom(true);return}
        val result=when {
            existing.isNotBlank() -> status
            mode=="attach" -> null
            mode=="create" -> roomCall("create",JSONObject().put("refer","songplay_more"))
            input!=null -> {
                val check=roomCall("check",JSONObject().put("roomId",input.first))
                if(!TogetherWire.ok(check)) null else roomCall("join",JSONObject().put("roomId",input.first).put("inviterId",input.second).put("refer","inbox_invite"))
            }
            else -> null
        }
        if(!TogetherWire.ok(result)){resetRoom(true);return}
        val id=TogetherWire.room(result!!).ifBlank{if(mode=="join")input?.first.orEmpty() else ""}
        if(id.isBlank()){resetRoom(true);return}
        val inviter=input?.second ?: TogetherWire.data(result).optJSONObject("roomInfo")?.optString("inviterId")?.ifBlank{roomUserId} ?: roomUserId
        _room.value=TogetherWire.apply(RoomState(id=id,invite="https://st.music.163.com/listen-together/share/?roomId=$id&inviterId=$inviter"),result,roomUserId)
        roomGate.reset();pendingRoomCommand.set(null);projectedRoomSong="";projectedRoomPlaying=null
        val check=roomCall("check",roomPayload())
        val list=roomCall("playlist",roomPayload())
        if(!TogetherWire.ok(check)||!TogetherWire.ok(list)){roomCall("end",roomPayload());resetRoom(true);return}
        _room.value=TogetherWire.apply(TogetherWire.apply(_room.value,check!!,roomUserId),list!!,roomUserId)
        roomVersion=_room.value.playlistVersion
        if(mode=="create" && existing.isBlank()){
            syncRoomQueue()
            reportRoomOperation("GOTO")
        }
    }
    @Synchronized fun leaveRoom() {
        if(_room.value.id.isBlank())return
        val response=roomCall("end",roomPayload())
        resetRoom(!TogetherWire.ok(response))
    }
    private fun neteaseIdentity(track:MediaTrack):String?{
        roomSongIds[track.id]?.let{return it}
        val result=if(track.uri.startsWith("online://netease/"))track.uri.substringAfterLast("/").takeIf{it.matches(Regex("[1-9][0-9]*"))}
        else onlineMusicService.searchTracks(OnlinePlatform.NETEASE,track.title+" "+track.artist).firstOrNull{candidate->
            OnlineTrackMatcher.editionTitleMatches(candidate.title,candidate.album,track.title)&&
                OnlineTrackMatcher.splitArtists(candidate.artist).toSet()==OnlineTrackMatcher.splitArtists(track.artist).toSet()&&
                !OnlineTrackMatcher.isUnwantedEdition(candidate.title,candidate.album,track.title,track.album)&&
                OnlineTrackMatcher.isDurationCompatible(candidate.durationMs,track.durationMs)
        }?.remoteId
        result?.let{roomSongIds[track.id]=it}
        return result
    }
    fun refreshRoomTrackDetails(ids: List<String>) {
        val roomId = _room.value.id
        if (roomId.isBlank()) return
        val missing = ids.distinct().filterNot { it in _roomTracks.value }
        for (batch in missing.chunked(80)) {
            if (_room.value.id != roomId) return
            val details = runCatching { onlineMusicService.fetchNeteaseTracks(batch) }.getOrDefault(emptyList())
            if (_room.value.id == roomId) _roomTracks.update { it + details.associateBy(OnlineTrack::remoteId) }
        }
    }

    fun searchRoomTracks(query: String): List<OnlineTrack> =
        if (query.isBlank()) emptyList() else onlineMusicService.searchTracks(OnlinePlatform.NETEASE, query.trim()).take(20)

    private fun replaceRoomQueue(songIds: List<String>) {
        if (_room.value.id.isBlank()) return
        val ids = songIds.filter { it.matches(Regex("[1-9][0-9]*")) }.distinct().take(80)
        val list = JSONArray(ids)
        val version = JSONArray().put(JSONObject().put("userId", roomUserId).put("version", ++roomVersion))
        val params = JSONObject().put("commandType", "REPLACE").put("version", version)
            .put("anchorSongId", "").put("anchorPosition", -1).put("randomList", list).put("displayList", list)
        val response = roomCall("replace", roomPayload().put("playlistParam", params.toString()))
        if (TogetherWire.ok(response)) {
            _room.value = TogetherWire.apply(_room.value.copy(songs = ids), response!!, roomUserId)
            roomVersion = maxOf(roomVersion, _room.value.playlistVersion)
        } else _room.value = _room.value.copy(error = true)
    }

    @Synchronized fun syncRoomQueue() {
        if (_room.value.id.isBlank()) return
        val state = _state.value
        val source = state.queueIds.ifEmpty { listOfNotNull(state.currentTrackId) }
        val ids = source.take(80).mapNotNull { id -> state.tracks.find { it.id == id }?.let(::neteaseIdentity) }.distinct()
        if (ids.isNotEmpty()) replaceRoomQueue(ids)
        else _room.value = _room.value.copy(error = true)
    }

    @Synchronized fun addRoomTrack(track: OnlineTrack) {
        val songs = _room.value.songs
        if (_room.value.id.isBlank() || track.platform != OnlinePlatform.NETEASE || track.remoteId in songs || songs.size >= 80) return
        _roomTracks.update { it + (track.remoteId to track) }
        replaceRoomQueue(songs + track.remoteId)
    }

    @Synchronized fun addLocalTrackToRoom(trackId: String) {
        val track = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        val songs = _room.value.songs
        if (_room.value.id.isBlank() || songs.size >= 80) return
        val id = neteaseIdentity(track)
        if (id == null) { _room.value = _room.value.copy(error = true); return }
        if (id !in songs) replaceRoomQueue(songs + id)
    }

    @Synchronized fun removeRoomTrack(songId: String) {
        val songs = _room.value.songs
        if (songId in songs) replaceRoomQueue(songs.filterNot { it == songId })
    }

    /** Resolve a room song to a compatible local file, then use the standard source fallback. */
    private fun playRoomSong(songId:String,position:Long,playing:Boolean,remote:Boolean):Boolean{
        val before=loadGeneration.get()
        val exact = _roomTracks.value[songId] ?: onlineMusicService.fetchSingleTrack(OnlinePlatform.NETEASE, songId) ?: return false
        _roomTracks.update { it + (songId to exact) }
        if(remote && (pendingRoomCommand.get()!=null || loadGeneration.get()!=before))return false
        val state=_state.value
        val target=state.tracks.firstOrNull{t->!t.uri.startsWith("online://")&&t.id !in state.missingTrackIds&&
            OnlineTrackMatcher.editionTitleMatches(t.title,t.album,exact.title)&&
            OnlineTrackMatcher.splitArtists(t.artist).toSet()==OnlineTrackMatcher.splitArtists(exact.artist).toSet()&&
            !OnlineTrackMatcher.isUnwantedEdition(t.title,t.album,exact.title,exact.album)&&
            OnlineTrackMatcher.isDurationCompatible(t.durationMs,exact.durationMs)}
        val same=state.currentTrackId?.let{roomSongIds[it]==songId || target?.id==it || state.currentTrack?.uri=="online://netease/$songId"}==true
        applyingRoom.set(true)
        try{
            if(!same){
                if(target!=null)playTrack(target.id,listOf(target.id),position)
                else playOnlineTrackWithFailover(exact,startPositionMs=position,singleTrack=true)
            }else if(kotlin.math.abs(_state.value.positionMs-position)>350)seekTo(position)
            val active=_state.value.currentTrack ?: return false
            if(!same && target?.id!=active.id && !OnlineTrackMatcher.editionTitleMatches(active.title,active.album,exact.title))return false
            roomSongIds[active.id]=songId
            if(!playing)pauseForVideo()else if(!_state.value.isPlaying)togglePlayPause()
        }finally{applyingRoom.remove()}
        if(!remote) reportRoomOperation("GOTO")
        return true
    }
    @Synchronized fun playRoomTrack(songId:String){
        if(songId !in _room.value.songs)return
        if(!playRoomSong(songId,0,true,false))_room.value=_room.value.copy(error=true)
    }
    private fun roomStep(delta:Int):Boolean{
        val list=_room.value.songs
        if(_room.value.id.isBlank()||list.isEmpty()||applyingRoom.get()==true)return false
        val id=_state.value.currentTrackId?.let{roomSongIds[it]}?:_room.value.playback?.songId
        val index=list.indexOf(id)
        val next = if (index < 0) { if (delta < 0) list.last() else list.first() } else list[(index + delta).mod(list.size)]
        playRoomTrack(next)
        return true
    }
    @Synchronized fun pollRoom(){
        val old=_room.value
        if(old.id.isBlank())return
        if(roomCredentialHash!=credentialStore.loadCookie(OnlinePlatform.NETEASE).hashCode()){resetRoom(true);return}
        val local=pendingRoomCommand.get()
        if(local!=null&&local.roomId==old.id){
            val current=_state.value.tracks.find{it.id==local.trackId}
            val song=current?.let(::neteaseIdentity)
            if(song==null){pendingRoomCommand.compareAndSet(local,null);_room.value=_room.value.copy(error=true)}
            else {
                val sequence=++roomSequence
                val info=JSONObject().put("commandType",local.type).put("progress",local.positionMs).put("playStatus",if(local.playing)"PLAY" else "PAUSE")
                    .put("formerSongId",old.playback?.songId?:"-1").put("targetSongId",song).put("clientSeq",sequence)
                val response=roomCall("command",roomPayload().put("commandInfo",info.toString()))
                if(TogetherWire.ok(response)){
                    pendingRoomCommand.compareAndSet(local,null)
                    projectedRoomSong=song;projectedRoomPlaying=local.playing;localBarrier=System.currentTimeMillis()+10_000
                    _room.value=TogetherWire.apply(old.copy(playback=RoomPlayback(song,local.positionMs,local.playing)),response!!,roomUserId)
                    _room.value.playback?.let{roomGate.accept(it,roomUserId)}
                }else if(response?.optInt("code") in listOf(488,301,401)){resetRoom(true);return}
                else {_room.value=_room.value.copy(reconnecting=true);return}
            }
        }
        val state=_state.value
        val song=state.currentTrackId?.let{roomSongIds[it]}?:_room.value.playback?.songId?:"0"
        val heartbeat=roomCall("heartbeat",roomPayload().put("songId",song)
            .put("playStatus",if(state.isPlaying)"PLAY" else "PAUSE").put("progress",state.positionMs))
        if(!TogetherWire.ok(heartbeat)){
            if(heartbeat?.optInt("code") in listOf(488,301,401)){resetRoom();return}
            _room.value=_room.value.copy(reconnecting=true);return
        }
        var room=TogetherWire.apply(_room.value,heartbeat!!,roomUserId)
        var incoming=room.playback?.takeIf{roomGate.accept(it,roomUserId)}
        val status=roomCall("status")
        if(status!=null&&(status.optInt("code") in listOf(488,301,401)||TogetherWire.data(status).has("inRoom")&&!TogetherWire.data(status).optBoolean("inRoom"))){resetRoom();return}
        if(TogetherWire.ok(status)){
            room=TogetherWire.apply(room,status!!,roomUserId)
            room.playback?.takeIf{roomGate.accept(it,roomUserId)}?.let{incoming=it}
        }
        val now=System.currentTimeMillis()
        if(now-lastRoomRefresh>=12000){
            roomCall("playlist",roomPayload())?.takeIf(TogetherWire::ok)?.let{room=TogetherWire.apply(room,it,roomUserId)}
            lastRoomRefresh=now;roomVersion=maxOf(roomVersion,room.playlistVersion)
        }
        if(room.id!=old.id){resetRoom(true);return}
        _room.value=room
        val boundary=room.playback?.takeIf{now>=localBarrier&&(projectedRoomSong!=it.songId||projectedRoomPlaying!=it.playing)}
        val remote=incoming?:boundary
        if(remote!=null&&pendingRoomCommand.get()==null&&playRoomSong(remote.songId,remote.position,remote.playing,true)){
            projectedRoomSong=remote.songId;projectedRoomPlaying=remote.playing
        }
    }

    fun updateVideoNowPlaying(value:com.yorushika.player.core.VideoNowPlaying?) {
        _state.update { it.copy(videoNowPlaying=value) }
    }
    fun toggleVideoFromMiniPlayer(){_state.update{it.copy(videoCommand=it.videoCommand+1)}}
    fun updateCreative(transform: (CreativeState) -> CreativeState) {
        val creative = transform(_state.value.creative)
        repository.saveCreativeState(creative)
        _state.update { it.copy(creative = creative) }
    }

    fun clearStatusMessage() {
        _state.update { it.copy(statusMessage = null) }
    }

    fun notifyStatus(message: String) {
        _state.update { it.copy(statusMessage = message) }
    }

    /** 通知界面远程作品目录已更新，触发作品页与首页自动刷新。 */
    fun notifyCatalogUpdated() {
        _state.update { it.copy(catalogSyncVersion = CatalogData.remoteVersion) }
    }

    /** 切换在线播放音质（标准 / 高品质 / 无损），若当前正在播放线上歌曲则无缝从当前进度重载。 */
    fun setAudioQuality(quality: AudioQuality) {
        val request = qualityGeneration.incrementAndGet()
        val gen = loadGeneration.get()
        val before = _state.value
        if (before.audioQuality == quality) return
        val active = before.currentTrack
        val stub = active?.takeIf { it.uri.startsWith("online://") }?.let(::parseOnlineTrackStub)
        if (stub != null) {
            // Resolve before replacing the stream. Never change platform or recording on a quality request.
            val stream = runCatching { onlineMusicService.resolveStreamUrl(stub, quality) }.getOrNull()
            val now = _state.value
            if (qualityGeneration.get() != request || loadGeneration.get() != gen || now.currentTrackId != active.id) return
            if (stream.isNullOrBlank()) {
                notifyStatus(strings.streamUnavailable)
                return
            }
            // The in-memory URLs from other tracks still belong to the previous preference.
            resolvedStreamUrls.clear()
            resolvedStreamUrls[active.id] = stream
            syncPlaybackFormat(active.id, null)
            engine.replaceStream(active, stream, now.positionMs, now.isPlaying)
        } else {
            resolvedStreamUrls.clear()
        }
        repository.saveAudioQuality(quality)
        _state.update { it.copy(audioQuality = quality, statusMessage = strings.qualityPreference + " · " + strings.qualityNames.getValue(quality)) }
    }

    fun importTracks(entries: List<Pair<String, String>>) {
        if (entries.isEmpty()) return
        val prefix = _state.value.defaultArtistPrefix
        val newTracks = mutableListOf<MediaTrack>()
        for ((rawName, uri) in entries) {
            val (parsedArtist, parsedTitle) = FolderScannerTools.parseArtistAndTitle(rawName, prefix)
            val cleanTitle = parsedTitle.ifEmpty { LibraryTools.cleanImportedTitle(rawName) }.ifEmpty { strings.untitledTrack }
            val track = MediaTrack(
                id = UUID.randomUUID().toString(),
                title = cleanTitle,
                artist = parsedArtist,
                uri = uri,
                durationMs = 240_000L,
                releaseId = CatalogData.matchReleaseId(cleanTitle, artist = parsedArtist),
            )
            repository.upsertTrack(track)
            newTracks += track
        }
        val refreshed = repository.loadTracks()
        _state.update {
            it.copy(
                tracks = refreshed,
                statusMessage = strings.libraryImported(entries.size),
            )
        }
    }

    // ---- Wave 3B-1: Folder scan import, default artist prefix & background metadata enrichment ----

    fun setDefaultArtistPrefix(prefix: String) {
        val clean = prefix.trim().ifEmpty { "ヨルシカ" }
        repository.saveDefaultArtistPrefix(clean)
        _state.update { it.copy(defaultArtistPrefix = clean) }
    }

    fun setFolderScanning(scanning: Boolean) {
        _state.update {
            it.copy(
                folderImportReport = if (scanning) FolderImportReport(scanning = true) else it.folderImportReport?.copy(scanning = false),
            )
        }
    }

    fun dismissFolderImportReport() {
        _state.update { it.copy(folderImportReport = null) }
    }

    /** Imports recursively scanned folder entries with natural order, dedup by URI, and structured report. Returns newly imported track IDs. */
    fun importScannedFolder(entries: List<ScannedAudioEntry>, failedFolders: List<String> = emptyList()): List<String> {
        val existingUris = _state.value.tracks.mapTo(HashSet()) { it.uri }
        val prefix = _state.value.defaultArtistPrefix
        val toInsert = mutableListOf<MediaTrack>()
        var duplicates = 0
        val now = System.currentTimeMillis()
        entries.forEachIndexed { idx, entry ->
            if (!existingUris.add(entry.uri)) {
                duplicates++
            } else {
                val (parsedArtist, parsedTitle) = FolderScannerTools.parseArtistAndTitle(entry.displayName, prefix)
                val cleanTitle = parsedTitle.ifEmpty { strings.untitledTrack }
                toInsert += MediaTrack(
                    id = UUID.randomUUID().toString(),
                    title = cleanTitle,
                    artist = parsedArtist,
                    uri = entry.uri,
                    durationMs = 240_000L,
                    releaseId = CatalogData.matchReleaseId(cleanTitle, artist = parsedArtist),
                    addedAtMs = now + idx,
                )
            }
        }
        if (toInsert.isNotEmpty()) {
            repository.upsertTracks(toInsert)
        }
        val report = FolderImportReport(
            scanning = false,
            importedCount = toInsert.size,
            duplicateCount = duplicates,
            failedCount = failedFolders.size,
            failedFolders = failedFolders,
        )
        _state.update {
            it.copy(
                tracks = repository.loadTracks(),
                folderImportReport = report,
                statusMessage = strings.folderScanSummary(toInsert.size, duplicates, failedFolders.size),
            )
        }
        return toInsert.map { it.id }
    }

    /**
     * Background auto-enrichment from NetEase for newly imported tracks:
     * NEVER overwrites existing manual/imported coverUrl or existing lyrics; offline-safe.
     */
    fun autoEnrichTracks(trackIds: List<String>): Pair<Int, Int> {
        if (trackIds.isEmpty()) return 0 to 0
        var coversFilled = 0
        var lyricsFilled = 0
        val targetSet = trackIds.toSet()
        val targets = _state.value.tracks.filter { it.id in targetSet && !it.uri.startsWith("online://") }.take(40)
        for (track in targets) {
            val needCover = track.coverUrl.isBlank()
            val existingLrc = repository.loadLyrics(track.id)
            val needLyrics = existingLrc == null || existingLrc.lines.isEmpty()
            if (!needCover && !needLyrics) continue

            val queries = OnlineTrackMatcher.buildSearchQueries(track.title, track.artist, OnlinePlatform.NETEASE)
            var matched: OnlineTrack? = null
            for (q in queries.take(2)) {
                val raw = runCatching { onlineMusicService.searchTracks(OnlinePlatform.NETEASE, q) }.getOrDefault(emptyList())
                matched = OnlineTrackMatcher.recoveryTrackCandidates(
                    tracks = raw,
                    title = track.title,
                    artist = track.artist,
                    albumHint = track.album,
                    expectedDurationMs = track.durationMs,
                ).firstOrNull()
                if (matched != null) break
            }
            if (matched == null) continue

            // Re-read latest track so we never clobber concurrent user edits
            val latest = repository.loadTracks().firstOrNull { it.id == track.id } ?: continue
            if (latest.title != track.title || latest.artist != track.artist || latest.album != track.album) continue
            if (latest.coverUrl.isBlank() && matched.coverUrl.isNotBlank()) {
                repository.upsertTrack(latest.copy(coverUrl = matched.coverUrl))
                coversFilled++
            }
            val latestLrc = repository.loadLyrics(track.id)
            if (latestLrc == null || latestLrc.lines.isEmpty()) {
                val official = runCatching { onlineMusicService.fetchTrackLyrics(matched) }.getOrNull()
                if (official != null && !official.isEmpty) {
                    // An import, calibration or removal may have completed during the request.
                    val live = repository.loadTracks().firstOrNull { it.id == track.id } ?: continue
                    if (live.title != track.title || live.artist != track.artist || live.album != track.album) continue
                    val current = repository.loadLyrics(track.id) ?: LyricsData(track.id)
                    if (current.lines.isNotEmpty()) continue
                    val saved = current.fillMissing(official)
                    if (saved.lines.isNotEmpty()) {
                        repository.saveLyrics(saved)
                        repository.saveCachedLyricsByTitle(live.artist, live.title, saved)
                        lyricsFilled++
                    }
                }
            }
        }
        if (coversFilled > 0 || lyricsFilled > 0) {
            val refreshed = repository.loadTracks()
            _state.update {
                it.copy(
                    tracks = refreshed,
                    currentLyrics = it.currentTrackId?.let { id -> loadLyricsForTrack(id) } ?: it.currentLyrics,
                    statusMessage = strings.autoEnrichDone(coversFilled, lyricsFilled),
                )
            }
        }
        return coversFilled to lyricsFilled
    }

    // ---- Wave 3B-2: Home cover carousel & user profile personalization ----

    fun setHomeCoverCarouselEnabled(enabled: Boolean) {
        repository.saveHomeCoverCarouselEnabled(enabled)
        _state.update { it.copy(homeCoverCarouselEnabled = enabled) }
    }

    fun toggleOfficialHomeCover(releaseId: String) {
        val next = _state.value.hiddenHomeCoverIds.toMutableSet()
        if (!next.add(releaseId)) next.remove(releaseId)
        repository.saveHiddenHomeCoverIds(next)
        _state.update { it.copy(hiddenHomeCoverIds = next) }
    }

    fun addCustomHomeCovers(entries: List<Pair<String, String>>) {
        if (entries.isEmpty()) return
        val existing = _state.value.customHomeCovers.toMutableList()
        val remaining = (HomeCarouselTools.MAX_CUSTOM_COVERS - existing.size).coerceAtLeast(0)
        if (remaining == 0) return
        entries.take(remaining).forEach { (uri, title) ->
            if (uri.isNotBlank()) {
                existing += CustomHomeCover(id = "hc-${UUID.randomUUID()}", imageUri = uri, title = title.trim())
            }
        }
        repository.saveCustomHomeCovers(existing)
        _state.update { it.copy(customHomeCovers = existing) }
    }

    fun moveCustomHomeCover(id: String, delta: Int) {
        val next = HomeCarouselTools.moveCustomCover(_state.value.customHomeCovers, id, delta)
        repository.saveCustomHomeCovers(next)
        _state.update { it.copy(customHomeCovers = next) }
    }

    fun removeCustomHomeCover(id: String) {
        val next = _state.value.customHomeCovers.filterNot { it.id == id }
        repository.saveCustomHomeCovers(next)
        _state.update { it.copy(customHomeCovers = next) }
    }

    fun resetHomeCovers() {
        repository.saveHiddenHomeCoverIds(emptySet())
        repository.saveCustomHomeCovers(emptyList())
        repository.saveHomeCoverCarouselEnabled(true)
        _state.update {
            it.copy(
                homeCoverCarouselEnabled = true,
                hiddenHomeCoverIds = emptySet(),
                customHomeCovers = emptyList(),
            )
        }
    }

    fun setUserAvatar(uri: String) {
        val clean = uri.trim()
        repository.saveUserAvatarUri(clean)
        _state.update { it.copy(userAvatarUri = clean) }
    }

    fun resetUserAvatar() {
        repository.saveUserAvatarUri("")
        _state.update { it.copy(userAvatarUri = "") }
    }

    fun setUserDisplayName(name: String) {
        val clean = name.trim().ifEmpty { "Yorushika" }
        repository.saveUserDisplayName(clean)
        _state.update { it.copy(userDisplayName = clean) }
    }

    fun deleteTrack(trackId: String) = removeTracks(setOf(trackId))

    fun toggleLike(trackId: String) {
        val target = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        val updated = target.copy(liked = !target.liked)
        repository.upsertTrack(updated)
        _state.update { it.copy(tracks = repository.loadTracks()) }
    }

    @Volatile private var storyExcerptEnd: Pair<String,Long>? = null
    @Volatile private var pendingStoryExcerpt: Pair<Long,Long>? = null

    fun playStoryExcerpt(trackId: String, startMs: Long) {
        val track = _state.value.tracks.find { it.id == trackId } ?: return
        val start = startMs.coerceIn(0, (track.durationMs - 1).coerceAtLeast(0))
        playTrack(trackId, listOf(trackId), start, excerptEndMs = start + 30_000)
    }

    fun stopStoryExcerpt() {
        val pending = pendingStoryExcerpt
        pendingStoryExcerpt = null
        if (pending != null) loadGeneration.compareAndSet(pending.first, pending.first + 1)
        val excerpt = storyExcerptEnd ?: return
        storyExcerptEnd = null
        if (_state.value.currentTrackId == excerpt.first) pauseForVideo()
    }

    private fun bindStoryExcerpt(generation: Long, trackId: String) {
        val pending = pendingStoryExcerpt ?: return
        if (pending.first != generation || loadGeneration.get() != generation) return
        storyExcerptEnd = trackId to pending.second
        pendingStoryExcerpt = null
    }

    fun playTrack(trackId: String, queue: List<String>? = null, startPositionMs: Long = 0L, excerptEndMs: Long? = null) {
        storyExcerptEnd = null
        pendingStoryExcerpt = null
        if (trackId in _state.value.missingTrackIds) return notifyStatus(strings.searchMissingFile)
        val track = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        val gen = loadGeneration.incrementAndGet()
        if (excerptEndMs != null) pendingStoryExcerpt = gen to excerptEndMs
        if (track.uri.startsWith("online://external/")) {
            if (track.artist.isBlank()) return notifyStatus(strings.streamUnavailable)
            val placeholder = YorushikaRelease(id = track.id, title = track.album, romaji = "", year = "",
                kind = "", artist = track.artist, description = "", coverKey = "", tracks = listOf(track.title))
            playCatalogTrackOnline(placeholder, track.title, queue ?: _state.value.tracks.map { it.id }, track.id, gen, startPositionMs)
            return
        }
        // Lazy online catalog placeholder queued by Play Album (C08/C09)
        if (track.uri.startsWith("online://catalog/")) {
            val rest = track.uri.removePrefix("online://catalog/")
            val releaseId = rest.substringBefore("/")
            val encodedTitle = rest.substringAfter("/", "")
            val decodedTitle = runCatching { URLDecoder.decode(encodedTitle, "UTF-8") }.getOrDefault(track.title)
            val release = CatalogData.releases.firstOrNull { it.id == releaseId }
            if (release != null) {
                playCatalogTrackOnline(release, decodedTitle, queueOverride = queue, placeholderTrackId = track.id, generationOverride = gen, startPositionMs = startPositionMs)
                return
            }
        }
        // If this is an online track (canonical online:// URI or legacy online track ID without cached stream),
        // dynamically resolve a fresh playable stream URL so expired URLs always recover cleanly.
        if (track.uri.startsWith("online://")) {
            val platformName = track.uri.removePrefix("online://").substringBefore("/")
            val remoteId = track.uri.substringAfterLast("/")
            val platform = OnlinePlatform.entries.firstOrNull { it.name.equals(platformName, ignoreCase = true) }
                ?: OnlinePlatform.NETEASE
            playOnlineTrackWithFailover(
                track = OnlineTrack(
                    id = track.id,
                    platform = platform,
                    remoteId = remoteId,
                    title = track.title,
                    artist = track.artist,
                    album = track.album,
                    durationMs = track.durationMs,
                    streamUrl = resolvedStreamUrls[track.id].orEmpty(),
                    coverUrl = track.coverUrl,
                ),
                queueOverride = queue,
                startPositionMs = startPositionMs,
                generationOverride = gen,
            )
            return
        }
        val nextQueue = (queue ?: _state.value.tracks.map { it.id }).take(1000)
        var lyrics = loadLyricsWithFallback(track)
        if (lyrics == null || lyrics.lines.isEmpty() || lyrics.translationLines.isEmpty()) {
            parseOnlineTrackStub(track)?.let { stub ->
                lyrics = fetchAndSaveOfficialLyrics(track.id, stub, existingLyrics = lyrics) ?: lyrics
            }
        }
        if (loadGeneration.get() != gen) return
        val now = System.currentTimeMillis()
        val updatedTrack = track.copy(lastPlayedAtMs = now)
        repository.upsertTrack(updatedTrack)
        resetPlayCountSession(track.id, startPositionMs)
        engine.setVolume(_state.value.effectiveVolume)
        engine.loadAndPlay(updatedTrack, streamUrlOverride = null, startPositionMs = startPositionMs)
        repository.saveLastQueueIds(nextQueue)
        if (_state.value.rememberProgress) repository.saveLastPlayback(track.id, startPositionMs)
        // K02: Story chapters now unlock via real listening duration (35%, 8–30s) in recordPlaybackTick(),
        // never instantaneously on track click.
        val refreshedTracks = repository.loadTracks()
        _state.update {
            it.copy(
                tracks = refreshedTracks,
                currentTrackId = track.id,
                queueIds = nextQueue,
                playbackFormat = null,
                isPlaying = true,
                positionMs = startPositionMs,
                durationMs = if (track.durationMs > 0L) track.durationMs else 240_000L,
                measuredPlaybackDurationMs = null,
                currentLyrics = lyrics,
                onlineLyricResults = emptyList(),
                activeOnlinePlatform = parseOnlineTrackStub(track)?.platform,
                audioPlayGeneration = it.audioPlayGeneration + 1L,
            )
        }
        bindStoryExcerpt(gen, track.id)
        reportRoomOperation("GOTO")
    }

    fun playFromQueue(trackId: String) {
        val currentQueue = _state.value.queueIds.ifEmpty { _state.value.tracks.map { it.id } }
        playTrack(trackId, queue = currentQueue)
    }

    fun togglePlayPause() {
        val current = _state.value
        if (current.currentTrackId == null) {
            val first = current.tracks.firstOrNull { it.id !in current.missingTrackIds } ?: return
            playTrack(first.id)
            return
        }
        if (!current.isPlaying && current.currentTrackId in current.missingTrackIds) return notifyStatus(strings.searchMissingFile)
        if (!current.isPlaying && relinkedPendingLoad.remove(current.currentTrackId)) {
            playTrack(current.currentTrackId, queue = current.queueIds.ifEmpty { null }, startPositionMs = current.positionMs)
            return
        }
        val nextPlaying = !current.isPlaying
        if (nextPlaying) {
            engine.setVolume(current.effectiveVolume)
        }
        engine.setPlaying(nextPlaying)
        _state.update {
            it.copy(
                isPlaying = nextPlaying,
                audioPlayGeneration = if (nextPlaying) it.audioPlayGeneration + 1L else it.audioPlayGeneration,
            )
        }
        reportRoomOperation(if(nextPlaying)"PLAY" else "PAUSE")
    }

    fun onTrackEnded(trackId: String? = _state.value.currentTrackId, generation: Long = loadGeneration.get()) {
        if (trackId == null || trackId != _state.value.currentTrackId || generation != loadGeneration.get()) return
        if (storyExcerptEnd?.first == trackId) { stopStoryExcerpt(); return }
        skipNext(fromTrackEnd = true)
    }

    fun skipNext(fromTrackEnd: Boolean = false) {
        if(roomStep(1))return
        val current = _state.value
        val queue = current.queueIds.ifEmpty { current.tracks.map { it.id } }.filterNot { it in current.missingTrackIds }
        if (queue.isEmpty()) return
        // 若精确 ID 未命中（如跨平台容灾切换了 track.id 或占位 ID 被替换），回退按歌名+歌手匹配避免误跳回第一首
        val rawIndex = queue.indexOf(current.currentTrackId)
        val currentIndex = if (rawIndex >= 0) rawIndex else {
            val active = current.currentTrack
            if (active != null) {
                queue.indexOfFirst { id ->
                    val candidate = current.tracks.firstOrNull { it.id == id }
                    candidate != null &&
                        candidate.title.equals(active.title, ignoreCase = true) &&
                        candidate.artist.equals(active.artist, ignoreCase = true)
                }
            } else -1
        }
        // A stale end callback or a missing queue entry must not jump to the first song.
        if (fromTrackEnd && currentIndex < 0) return
        val effectiveIndex = if (currentIndex >= 0) currentIndex else 0
        val nextId = when (current.playbackMode) {
            PlaybackMode.REPEAT_ONE -> {
                if (fromTrackEnd) current.currentTrackId ?: queue.first()
                else queue[(effectiveIndex + 1).mod(queue.size)]
            }
            PlaybackMode.SHUFFLE -> queue.filterNot { it == current.currentTrackId }.randomOrNull() ?: queue.first()
            PlaybackMode.REPEAT_ALL -> queue[(effectiveIndex + 1).mod(queue.size)]
            PlaybackMode.SEQUENTIAL -> {
                if (effectiveIndex + 1 < queue.size) queue[effectiveIndex + 1] else {
                    engine.setPlaying(false)
                    _state.update { it.copy(isPlaying = false) }
                    return
                }
            }
        }
        playTrack(nextId, queue)
    }

    fun skipPrevious() {
        if(roomStep(-1))return
        val current = _state.value
        val queue = current.queueIds.ifEmpty { current.tracks.map { it.id } }.filterNot { it in current.missingTrackIds }
        if (queue.isEmpty()) return
        val currentIndex = queue.indexOf(current.currentTrackId).coerceAtLeast(0)
        val prevId = when (current.playbackMode) {
            PlaybackMode.SHUFFLE -> queue.filterNot { it == current.currentTrackId }.randomOrNull() ?: queue.first()
            PlaybackMode.SEQUENTIAL -> {
                if (currentIndex > 0) queue[currentIndex - 1] else return
            }
            PlaybackMode.REPEAT_ALL, PlaybackMode.REPEAT_ONE -> queue[(currentIndex - 1 + queue.size) % queue.size]
        }
        playTrack(prevId, queue)
    }

    fun seekTo(positionMs: Long) {
        val dur = _state.value.durationMs
        val clamped = if (dur > 0L) positionMs.coerceIn(0L, dur) else positionMs.coerceAtLeast(0L)
        lastSyncPositionMs = clamped
        engine.seekTo(clamped)
        if (_state.value.rememberProgress) {
            repository.saveLastPlayback(_state.value.currentTrackId, clamped)
        }
        _state.update { it.copy(positionMs = clamped) }
        reportRoomOperation("seek")
    }

    fun onSleepTimerExpired() {
        engine.setPlaying(false)
        _state.update {
            it.copy(
                isPlaying = false,
                sleepTimerMinutes = 0,
                statusMessage = "睡眠定时已到达，已自动暂停播放",
            )
        }
    }

    private fun resetPlayCountSession(trackId: String, startPositionMs: Long) {
        activeSessionTrackId = trackId
        lastSyncPositionMs = startPositionMs
        accumulatedPlayMs = 0L
        countedThisSession = false
        storyUnlockedThisSession = false
    }

    fun recordPlaybackTick(elapsedMs: Long, durationMs: Long) {
        val trackId = _state.value.currentTrackId ?: return
        if (activeSessionTrackId != trackId) {
            resetPlayCountSession(trackId, _state.value.positionMs)
        }
        if (elapsedMs <= 0L) return
        accumulatedPlayMs += elapsedMs
        val effectiveDuration = if (durationMs > 0L) durationMs else _state.value.durationMs
        if (effectiveDuration <= 0L) return

        // D13: Real play count threshold = min(30s, duration/2)
        if (!countedThisSession) {
            val countThresholdMs = min(30_000L, (effectiveDuration / 2L).coerceAtLeast(1_000L))
            if (accumulatedPlayMs >= countThresholdMs) {
                countedThisSession = true
                val track = _state.value.tracks.firstOrNull { it.id == trackId }
                if (track != null) {
                    repository.upsertTrack(track.copy(playCount = track.playCount + 1))
                    _state.update { it.copy(tracks = repository.loadTracks()) }
                }
            }
        }

        // K02 & K05: Story chapter real listening unlock threshold = clamp(duration * 35%, 8s..30s)
        if (!storyUnlockedThisSession) {
            val storyThresholdMs = StoryData.unlockThresholdMs(effectiveDuration)
            if (accumulatedPlayMs >= storyThresholdMs) {
                storyUnlockedThisSession = true
                val track = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
                val matching = StoryData.matchingChaptersForTrack(track.title, track.releaseId)
                if (matching.isNotEmpty()) {
                    val existing = _state.value.unlockedChapterIds
                    val newlyUnlocked = matching.filter { it.id !in existing }
                    if (newlyUnlocked.isNotEmpty()) {
                        val stamp = SimpleDateFormat("yyyy.MM.dd", Locale.US).format(Date())
                        newlyUnlocked.forEach { ch ->
                            repository.saveStoryUnlockRecord(
                                StoryUnlockRecord(
                                    chapterId = ch.id,
                                    unlockedAt = stamp,
                                    triggerSongTitle = track.title,
                                ),
                            )
                        }
                        val allUnlocked = repository.loadUnlockedChapters()
                        val allRecords = repository.loadStoryUnlockRecords()
                        val was451 = _state.value.theme451Unlocked
                        val now451 = was451 || StoryData.isAllTenChaptersUnlocked(allUnlocked)
                        if (now451 && !was451) {
                            repository.saveTheme451Unlocked(true)
                        }
                        val status = if (now451 && !was451) {
                            "已集齐全部 10 篇故事！隐藏主题「451」已永久解锁"
                        } else {
                            "拾得新篇章 · ${newlyUnlocked.first().title}"
                        }
                        _state.update {
                            it.copy(
                                unlockedChapterIds = allUnlocked,
                                storyUnlockRecords = allRecords,
                                theme451Unlocked = now451,
                                statusMessage = status,
                            )
                        }
                    }
                }
            }
        }
    }

    private var lastProgressSaveMs = 0L

    /** Reattach to the existing MediaSession without replacing its active item or queue. */
    fun attachActivePlayback(trackId: String, positionMs: Long, durationMs: Long, isPlaying: Boolean) {
        val state = _state.value
        val track = state.tracks.firstOrNull { it.id == trackId } ?: return
        val savedQueue = repository.loadLastQueueIds().filter { id -> state.tracks.any { it.id == id } }
        val queue = when {
            trackId in state.queueIds -> state.queueIds
            trackId in savedQueue -> savedQueue
            else -> listOf(trackId)
        }
        resetPlayCountSession(trackId, positionMs.coerceAtLeast(0))
        _state.update { it.copy(currentTrackId = trackId, queueIds = queue,
            positionMs = positionMs.coerceAtLeast(0), durationMs = durationMs.takeIf { it > 0 } ?: track.durationMs,
            measuredPlaybackDurationMs = durationMs.takeIf { it > 0 },
            currentLyrics = loadLyricsWithFallback(track), isPlaying = isPlaying,
            activeOnlinePlatform = parseOnlineTrackStub(track)?.platform) }
    }

    fun syncPlaybackFormat(trackId: String, format: String?) {
        _state.update { if (it.currentTrackId == trackId) it.copy(playbackFormat = format) else it }
    }

    fun syncPlaybackProgress(positionMs: Long, durationMs: Long, isPlaying: Boolean) {
        val excerpt = storyExcerptEnd
        if (excerpt != null && _state.value.currentTrackId == excerpt.first && positionMs >= excerpt.second && isPlaying) {
            stopStoryExcerpt()
            return
        }
        val safePos = positionMs.coerceAtLeast(0L)
        val currentTrackId = _state.value.currentTrackId
        if (isPlaying && currentTrackId != null) {
            if (activeSessionTrackId != currentTrackId) {
                resetPlayCountSession(currentTrackId, safePos)
            } else {
                val delta = safePos - lastSyncPositionMs
                // Count only genuine contiguous playback ticks (ignore seeks/jumps)
                if (delta in 1L..2_500L) {
                    recordPlaybackTick(delta, durationMs)
                }
            }
        }
        lastSyncPositionMs = safePos
        val timestamp = System.currentTimeMillis()
        if (_state.value.rememberProgress && currentTrackId != null &&
            (timestamp - lastProgressSaveMs >= 5_000 || (_state.value.isPlaying && !isPlaying))) {
            repository.saveLastPlayback(currentTrackId, safePos)
            lastProgressSaveMs = timestamp
        }
        _state.update {
            it.copy(
                positionMs = safePos,
                durationMs = if (durationMs > 0L) durationMs else it.durationMs,
                measuredPlaybackDurationMs = durationMs.takeIf { it > 0L } ?: it.measuredPlaybackDurationMs,
                isPlaying = isPlaying,
            )
        }
    }

    fun reloadCurrentOnlineTrackAt(targetPositionMs: Long): Boolean {
        val track = _state.value.currentTrack ?: return false
        val stub = parseOnlineTrackStub(track) ?: return false
        resolvedStreamUrls.remove(track.id)
        val gen = loadGeneration.incrementAndGet()
        playOnlineTrackWithFailover(
            track = stub,
            queueOverride = _state.value.queueIds.ifEmpty { null },
            startPositionMs = targetPositionMs.coerceAtLeast(0L),
            generationOverride = gen,
        )
        return true
    }

    fun cyclePlaybackMode() {
        val next = _state.value.playbackMode.next()
        repository.savePlaybackMode(next)
        _state.update { it.copy(playbackMode = next, statusMessage = "播放模式：${next.label}") }
    }

    fun exportBackup(): String = MobileBackup.export(_state.value, repository::loadLyrics)

    fun mergeBackup(plan: MobileBackup.Plan, applyTheme: Boolean) {
        val current = _state.value
        repository.upsertTracks(current.tracks.filter { it.id in plan.likes }.map { it.copy(liked = true) })
        plan.lists.forEach(repository::upsertPlaylist)
        plan.marks.forEach(repository::upsertBookmark)
        for ((id, offset) in plan.offsets) {
            val existing = loadLyricsForTrack(id) ?: LyricsData(trackId = id)
            if (existing.offsetMs == 0L) repository.saveLyrics(existing.copy(trackId = id, offsetMs = offset))
        }
        val favorites = current.favoriteReleaseIds + plan.favorites
        repository.saveFavoriteReleaseIds(favorites)
        val tracks = repository.loadTracks()
        val lists = repository.loadPlaylists()
        val marks = repository.loadBookmarks()
        _state.update { state ->
            val lyrics = state.currentTrackId?.let { loadLyricsForTrack(it) } ?: state.currentLyrics
            state.copy(tracks = tracks, playlists = lists, bookmarks = marks, favoriteReleaseIds = favorites,
                currentLyrics = lyrics, statusMessage = strings.backupMatches + " " + plan.matched + "/" + plan.total)
        }
        if (applyTheme) plan.theme?.let(::setThemePreset)
    }

    fun setThemePreset(preset: ThemePreset) {
        if (preset == ThemePreset.FIRE_451 && !_state.value.theme451Unlocked) {
            _state.update { it.copy(statusMessage = "集齐全部 10 篇故事后可解锁隐藏主题 451") }
            return
        }
        repository.saveThemePreset(preset)
        _state.update { it.copy(themePreset = preset) }
    }

    fun setSeekThumbPreset(preset: SeekThumbPreset) {
        repository.saveSeekThumbPreset(preset)
        _state.update { it.copy(seekThumbPreset = preset) }
    }

    fun setSeekCustomColors(playedHex: String, remainingHex: String) {
        repository.saveSeekCustomColors(playedHex, remainingHex)
        _state.update { it.copy(seekPlayedColorHex = playedHex.trim(), seekRemainingColorHex = remainingHex.trim()) }
    }

    fun resetSeekCustomColors() {
        repository.saveSeekCustomColors("", "")
        _state.update { it.copy(seekPlayedColorHex = "", seekRemainingColorHex = "") }
    }

    fun resetStoryProgress() {
        // K04 & K05: Clearing chapter unlock stamps NEVER revokes a permanently unlocked 451 theme.
        val keep451 = _state.value.theme451Unlocked || StoryData.isAllTenChaptersUnlocked(_state.value.unlockedChapterIds)
        if (keep451) {
            repository.saveTheme451Unlocked(true)
        }
        repository.resetStoryUnlockProgress()
        storyUnlockedThisSession = false
        _state.update {
            it.copy(
                unlockedChapterIds = emptySet(),
                storyUnlockRecords = emptyMap(),
                theme451Unlocked = keep451,
                skipStoryLock = false,
                statusMessage = "已重置故事探索进度",
            )
        }
    }

    // ---- Wave 2 Catalog Actions (C03, C07, C08, C09, C10, C12) ----

    fun toggleFavoriteRelease(releaseId: String) {
        val next = _state.value.favoriteReleaseIds.toMutableSet()
        if (!next.add(releaseId)) next.remove(releaseId)
        repository.saveFavoriteReleaseIds(next)
        _state.update { it.copy(favoriteReleaseIds = next) }
    }

    fun toggleCatalogFavoritesOnly() {
        _state.update { it.copy(catalogFavoritesOnly = !it.catalogFavoritesOnly) }
    }

    fun assignTrackToCatalogSlot(trackId: String, releaseId: String, trackTitle: String) {
        val nextAssign = _state.value.manualCatalogAssignments.toMutableMap()
        nextAssign[trackId] = CatalogData.assignmentKey(releaseId, trackTitle)
        val nextExcl = _state.value.catalogExclusions.filterNot { it.startsWith("$trackId::") }.toSet()
        repository.saveManualCatalogAssignments(nextAssign)
        repository.saveCatalogExclusions(nextExcl)
        _state.value.tracks.firstOrNull { it.id == trackId }?.let { track ->
            repository.upsertTrack(track.copy(releaseId = releaseId))
        }
        _state.update {
            it.copy(
                tracks = repository.loadTracks(),
                manualCatalogAssignments = nextAssign,
                catalogExclusions = nextExcl,
                statusMessage = "已手动归类到《${CatalogData.displayCatalogTitle(trackTitle)}》",
            )
        }
    }

    fun excludeTrackFromCatalogSlot(trackId: String, releaseId: String, trackTitle: String) {
        val nextAssign = _state.value.manualCatalogAssignments.toMutableMap()
        if (nextAssign[trackId] == CatalogData.assignmentKey(releaseId, trackTitle)) {
            nextAssign.remove(trackId)
        }
        val nextExcl = _state.value.catalogExclusions + CatalogData.exclusionKey(trackId, releaseId, trackTitle)
        repository.saveManualCatalogAssignments(nextAssign)
        repository.saveCatalogExclusions(nextExcl)
        _state.update {
            it.copy(
                manualCatalogAssignments = nextAssign,
                catalogExclusions = nextExcl,
                statusMessage = "已排除此曲目的作品匹配",
            )
        }
    }

    fun restoreAutoMatchForTrack(trackId: String) {
        val nextAssign = _state.value.manualCatalogAssignments - trackId
        val nextExcl = _state.value.catalogExclusions.filterNot { it.startsWith("$trackId::") }.toSet()
        repository.saveManualCatalogAssignments(nextAssign)
        repository.saveCatalogExclusions(nextExcl)
        _state.update {
            it.copy(
                manualCatalogAssignments = nextAssign,
                catalogExclusions = nextExcl,
                statusMessage = "已恢复自动匹配",
            )
        }
    }

    fun bindCatalogTrackMv(releaseId: String, trackTitle: String, mvId: String?) {
        val key = CatalogData.assignmentKey(releaseId, trackTitle)
        val next = _state.value.catalogTrackMvLinks.toMutableMap()
        if (mvId.isNullOrBlank()) next.remove(key) else next[key] = mvId
        repository.saveCatalogTrackMvLinks(next)
        _state.update {
            it.copy(
                catalogTrackMvLinks = next,
                statusMessage = if (mvId.isNullOrBlank()) "已解除曲目 MV 绑定" else "已绑定本地 MV",
            )
        }
    }

    fun addReleaseMatchedTracksToPlaylist(releaseId: String, playlistId: String) {
        val release = CatalogData.releases.firstOrNull { it.id == releaseId } ?: return
        val playlist = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val matchedIds = release.tracks.mapNotNull { slot ->
            CatalogData.matchingTracks(
                tracks = _state.value.tracks,
                release = release,
                trackTitle = slot,
                manualAssignments = _state.value.manualCatalogAssignments,
                exclusions = _state.value.catalogExclusions,
            ).firstOrNull()?.id
        }.distinct()
        if (matchedIds.isEmpty()) {
            _state.update { it.copy(statusMessage = "该作品暂无已匹配的本地曲目") }
            return
        }
        val merged = (playlist.trackIds + matchedIds).distinct()
        val addedCount = merged.size - playlist.trackIds.size
        repository.upsertPlaylist(playlist.copy(trackIds = merged))
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                statusMessage = "已将 $addedCount 首本地曲目加入「${playlist.name}」",
            )
        }
    }

    fun playCatalogRelease(release: YorushikaRelease, startIndex: Int = 0) {
        if (release.tracks.isEmpty()) return
        val existingTracks = _state.value.tracks
        val queueIds = mutableListOf<String>()
        val newPlaceholders = mutableListOf<MediaTrack>()
        for ((idx, slot) in release.tracks.withIndex()) {
            val local = CatalogData.matchingTracks(
                tracks = existingTracks,
                release = release,
                trackTitle = slot,
                manualAssignments = _state.value.manualCatalogAssignments,
                exclusions = _state.value.catalogExclusions,
            ).firstOrNull()
            if (local != null) {
                queueIds += local.id
            } else {
                val placeholderId = "catalog:${release.id}:$idx"
                if (existingTracks.none { it.id == placeholderId }) {
                    val encoded = URLEncoder.encode(slot, "UTF-8")
                    newPlaceholders += MediaTrack(
                        id = placeholderId,
                        title = CatalogData.displayCatalogTitle(slot),
                        artist = release.artist.ifBlank { "ヨルシカ" },
                        album = release.title,
                        uri = "online://catalog/${release.id}/$encoded",
                        durationMs = 240_000L,
                        releaseId = release.id,
                        coverUrl = release.coverUrl,
                    )
                }
                queueIds += placeholderId
            }
        }
        if (newPlaceholders.isNotEmpty()) {
            repository.upsertTracks(newPlaceholders)
            _state.update { it.copy(tracks = repository.loadTracks()) }
        }
        val targetIdx = startIndex.coerceIn(0, queueIds.lastIndex)
        playTrack(queueIds[targetIdx], queue = queueIds)
    }

    fun playCatalogTrackOnline(
        release: YorushikaRelease,
        trackTitle: String,
        queueOverride: List<String>? = null,
        placeholderTrackId: String? = null,
        generationOverride: Long? = null,
        startPositionMs: Long = 0L,
    ) {
        val gen = generationOverride ?: loadGeneration.incrementAndGet()
        val displayTitle = CatalogData.displayCatalogTitle(trackTitle)
        val artistHint = release.artist.ifBlank { "ヨルシカ" }
        _state.update { it.copy(onlineLoading = true, statusMessage = "正在多平台找源：《$displayTitle》…") }
        val order = SourceRouting.normalizeOrder(_state.value.sourcePriority)
        var bestCandidate: OnlineTrack? = null
        for (platform in order) {
            val queries = OnlineTrackMatcher.buildSearchQueries(displayTitle, artistHint, platform)
            val pooled = mutableListOf<OnlineTrack>()
            for (q in queries.take(2)) {
                pooled += runCatching { onlineMusicService.searchTracks(platform, q) }.getOrDefault(emptyList())
                val strict = OnlineTrackMatcher.recoveryTrackCandidates(pooled, displayTitle, artistHint, release.title)
                if (strict.isNotEmpty()) {
                    bestCandidate = strict.first()
                    break
                }
            }
            if (bestCandidate != null) break
        }
        _state.update { it.copy(onlineLoading = false) }
        if (loadGeneration.get() != gen) return
        if (bestCandidate == null) {
            _state.update { it.copy(onlineLoading = false, statusMessage = "三平台暂未检索到《$displayTitle》") }
            return
        }
        val resolvedQueue = queueOverride?.map { id ->
            if (placeholderTrackId != null && id == placeholderTrackId) bestCandidate.id else id
        }
        playOnlineTrackWithFailover(
            track = bestCandidate.copy(
                album = bestCandidate.album.ifBlank { release.title },
                coverUrl = bestCandidate.coverUrl.ifBlank { release.coverUrl },
            ),
            queueOverride = resolvedQueue,
            startPositionMs = startPositionMs,
            generationOverride = gen,
        )
    }

    fun playSongByTitle(songTitle: String, releaseId: String? = null) {
        val release = releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
            ?: CatalogData.releases.firstOrNull { r -> r.tracks.any { CatalogData.sameSongTitle(it, songTitle) } }
        val matched = if (release != null) {
            CatalogData.matchingTracks(
                tracks = _state.value.tracks,
                release = release,
                trackTitle = songTitle,
                manualAssignments = _state.value.manualCatalogAssignments,
                exclusions = _state.value.catalogExclusions,
            ).firstOrNull()
        } else {
            _state.value.tracks.firstOrNull { CatalogData.sameSongTitle(it.title, songTitle) }
        }
        if (matched != null) {
            playTrack(matched.id)
        } else if (release != null) {
            playCatalogTrackOnline(release, songTitle)
        } else {
            _state.update { it.copy(statusMessage = "未找到《$songTitle》") }
        }
    }

    fun toggleRememberProgress(enabled: Boolean) {
        repository.saveRememberProgress(enabled)
        _state.update { it.copy(rememberProgress = enabled) }
    }

    fun cycleSleepTimer() {
        val options = listOf(0, 15, 30, 45, 60)
        val current = _state.value.sleepTimerMinutes
        val next = options[(options.indexOf(current).coerceAtLeast(0) + 1) % options.size]
        _state.update {
            it.copy(
                sleepTimerMinutes = next,
                statusMessage = if (next == 0) "睡眠定时已关闭" else "睡眠定时：$next 分钟后停止",
            )
        }
    }

    fun cyclePortraitDefaultPage() {
        val options = listOf("自动", "封面", "歌词")
        val next = options[(options.indexOf(_state.value.portraitDefaultPage).coerceAtLeast(0) + 1) % options.size]
        repository.savePortraitDefaultPage(next)
        _state.update { it.copy(portraitDefaultPage = next) }
    }

    fun cycleLyricFontScale() {
        val options = listOf("紧凑", "标准", "较大")
        val next = options[(options.indexOf(_state.value.lyricFontScale).coerceAtLeast(0) + 1) % options.size]
        repository.saveLyricFontScale(next)
        _state.update { it.copy(lyricFontScale = next) }
    }

    fun refreshLocalMetadata() {
        val refreshed = _state.value.tracks.map { track ->
            val matched = track.releaseId ?: CatalogData.matchReleaseId(track.title, track.album, track.artist)
            if (matched != track.releaseId) {
                val updated = track.copy(releaseId = matched)
                repository.upsertTrack(updated)
                updated
            } else {
                track
            }
        }
        _state.update {
            it.copy(
                tracks = refreshed,
                statusMessage = "已刷新 ${refreshed.size} 首本地曲目标签与封面关联",
            )
        }
    }

    fun createPlaylist(name: String, description: String = "") {
        val clean = name.trim()
        if (clean.isEmpty()) return
        val playlist = Playlist(
            id = UUID.randomUUID().toString(),
            name = clean,
            description = description.trim(),
        )
        repository.upsertPlaylist(playlist)
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                statusMessage = "已创建歌单「$clean」",
            )
        }
    }

    fun deletePlaylist(playlistId: String) {
        repository.deletePlaylist(playlistId)
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                selectedPlaylistId = if (it.selectedPlaylistId == playlistId) null else it.selectedPlaylistId,
                statusMessage = "已删除歌单",
            )
        }
    }

    fun setPlaylistCover(playlistId:String,uri:String){
        val target=_state.value.playlists.firstOrNull{it.id==playlistId}?:return
        repository.upsertPlaylist(target.copy(coverUrl=uri))
        _state.update { it.copy(playlists=repository.loadPlaylists()) }
    }

    fun updatePlaylistMetadata(playlistId: String, name: String, description: String) {
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val cleanName = name.trim()
        if (cleanName.isEmpty()) return
        repository.upsertPlaylist(target.copy(name = cleanName, description = description.trim()))
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                statusMessage = "已更新歌单「$cleanName」",
            )
        }
    }

    fun addTrackToPlaylist(playlistId: String, trackId: String) {
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        if (trackId in target.trackIds) return
        repository.upsertPlaylist(target.copy(trackIds = target.trackIds + trackId))
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                statusMessage = "已加入歌单「${target.name}」",
            )
        }
    }

    fun removeTrackFromPlaylist(playlistId: String, trackId: String) {
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        repository.upsertPlaylist(target.copy(trackIds = target.trackIds.filterNot { it == trackId }))
        _state.update { it.copy(playlists = repository.loadPlaylists()) }
    }

    fun removeTracksFromPlaylist(playlistId: String, trackIds: Set<String>) {
        if (trackIds.isEmpty()) return
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val remaining = target.trackIds.filterNot { it in trackIds }
        repository.upsertPlaylist(target.copy(trackIds = remaining))
        _state.update {
            it.copy(
                playlists = repository.loadPlaylists(),
                statusMessage = "已从歌单移出 ${target.trackIds.size - remaining.size} 首歌曲",
            )
        }
    }

    fun moveTrackInPlaylist(playlistId: String, trackId: String, delta: Int) {
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val mutable = target.trackIds.toMutableList()
        val idx = mutable.indexOf(trackId)
        val dest = (idx + delta).coerceIn(0, mutable.lastIndex)
        if (idx < 0 || idx == dest) return
        val item = mutable.removeAt(idx)
        mutable.add(dest, item)
        repository.upsertPlaylist(target.copy(trackIds = mutable))
        _state.update { it.copy(playlists = repository.loadPlaylists()) }
    }

    fun sortPlaylistTracks(playlistId: String, sortMode: PlaylistSortMode) {
        if (sortMode == PlaylistSortMode.CUSTOM) return
        val target = _state.value.playlists.firstOrNull { it.id == playlistId } ?: return
        val trackMap = _state.value.tracks.associateBy { it.id }
        val sorted = when (sortMode) {
            PlaylistSortMode.ADDED_ASC -> target.trackIds.sortedBy { trackMap[it]?.addedAtMs ?: Long.MAX_VALUE }
            PlaylistSortMode.ADDED_DESC -> target.trackIds.sortedByDescending { trackMap[it]?.addedAtMs ?: 0L }
            PlaylistSortMode.CUSTOM -> target.trackIds
        }
        repository.upsertPlaylist(target.copy(trackIds = sorted))
        _state.update { it.copy(playlists = repository.loadPlaylists()) }
    }

    fun importLyricsForCurrent(rawLrc: String, trackType: LyricTrackType = LyricTrackType.ORIGINAL) {
        val track = _state.value.currentTrack ?: return
        val trackId = track.id
        val existing = repository.loadLyrics(trackId) ?: LyricsData(trackId = trackId)
        val parsed = LyricsParser.parse(rawLrc)
        val updated = when (trackType) {
            LyricTrackType.ORIGINAL -> existing.copy(rawLrc = rawLrc, lines = parsed)
            LyricTrackType.TRANSLATION -> existing.copy(rawTranslation = rawLrc, translationLines = parsed)
            LyricTrackType.ROMAJI -> existing.copy(rawRomaji = rawLrc, romajiLines = parsed)
        }
        repository.saveLyrics(updated)
        repository.saveCachedLyricsByTitle(track.artist, track.title, updated)
        _state.update { it.copy(currentLyrics = updated, statusMessage = "已导入${trackType.label}歌词（${parsed.size} 行）") }
    }

    fun addLyricBookmark(lineText: String, timeMs: Long) {
        val track = _state.value.currentTrack ?: return
        val clean = lineText.trim()
        if (clean.isEmpty()) return
        val bookmark = LyricBookmark(
            id = UUID.randomUUID().toString(),
            trackId = track.id,
            trackTitle = track.title,
            artist = track.artist,
            lineText = clean,
            timeMs = timeMs.coerceAtLeast(0L),
        )
        repository.upsertBookmark(bookmark)
        _state.update {
            it.copy(
                bookmarks = repository.loadBookmarks(),
                statusMessage = "已留住这句歌词",
            )
        }
    }

    fun deleteBookmark(bookmarkId: String) {
        repository.deleteBookmark(bookmarkId)
        _state.update { it.copy(bookmarks = repository.loadBookmarks(), statusMessage = "已移除歌词书签") }
    }

    /** G15: Cross-source bookmark recovery: exact local ID -> matching local title -> strict online recovery at saved timestamp. */
    fun playFromBookmark(bookmark: LyricBookmark) {
        val current = _state.value
        val direct = current.tracks.firstOrNull { it.id == bookmark.trackId }
        if (direct != null && direct.id !in current.missingTrackIds) {
            playTrack(direct.id, startPositionMs = bookmark.timeMs)
            openNowPlaying(true)
            return
        }
        val localReplacement = current.tracks.firstOrNull {
            !it.uri.startsWith("online://") &&
                it.id !in current.missingTrackIds &&
                CatalogData.sameSongTitle(it.title, bookmark.trackTitle)
        }
        if (localReplacement != null) {
            playTrack(localReplacement.id, startPositionMs = bookmark.timeMs)
            openNowPlaying(true)
            return
        }
        // Online cross-source recovery preserving saved bookmark timestamp
        _state.update { it.copy(statusMessage = strings.bookmarkRecoveringMsg) }
        val order = SourceRouting.normalizeOrder(current.sourcePriority)
        var recovered: OnlineTrack? = null
        for (platform in order) {
            val queries = OnlineTrackMatcher.buildSearchQueries(bookmark.trackTitle, bookmark.artist, platform)
            val pooled = mutableListOf<OnlineTrack>()
            for (q in queries.take(2)) {
                pooled += runCatching { onlineMusicService.searchTracks(platform, q) }.getOrDefault(emptyList())
                val strict = OnlineTrackMatcher.recoveryTrackCandidates(pooled, bookmark.trackTitle, bookmark.artist)
                if (strict.isNotEmpty()) {
                    recovered = strict.first()
                    break
                }
            }
            if (recovered != null) break
        }
        if (recovered != null) {
            playOnlineTrackWithFailover(recovered, startPositionMs = bookmark.timeMs, singleTrack = true)
            openNowPlaying(true)
        } else {
            _state.update { it.copy(statusMessage = strings.streamUnavailable) }
        }
    }

    fun toggleGalleryFavorite(itemId: String) {
        val item = _state.value.galleryItems.firstOrNull { it.id == itemId } ?: return
        repository.upsertGalleryItem(item.copy(favorite = !item.favorite))
        _state.update { it.copy(galleryItems = repository.loadGalleryItems()) }
    }

    fun importGalleryImage(title: String, uri: String) {
        importGalleryImages(listOf(title to uri))
    }

    fun importGalleryImages(entries: List<Pair<String, String>>) {
        if (entries.isEmpty()) return
        entries.forEach { (title, uri) ->
            val item = GalleryItem(
                id = "user-${UUID.randomUUID()}",
                title = title.substringBeforeLast('.').ifBlank { "我的收藏" },
                subtitle = "本地收藏图片",
                category = "同人图",
                room = GalleryRoom.FANART,
                imageUri = uri,
                favorite = true,
            )
            repository.upsertGalleryItem(item)
        }
        _state.update {
            it.copy(
                galleryItems = repository.loadGalleryItems(),
                statusMessage = "已添加 ${entries.size} 张图片到画廊",
            )
        }
    }

    fun renameGalleryItem(itemId: String, newTitle: String) {
        val clean = newTitle.trim()
        if (clean.isEmpty()) return
        val item = _state.value.galleryItems.firstOrNull { it.id == itemId } ?: return
        repository.upsertGalleryItem(item.copy(title = clean))
        _state.update { it.copy(galleryItems = repository.loadGalleryItems(), statusMessage = "已重命名为「$clean」") }
    }

    fun deleteGalleryItem(itemId: String) {
        repository.deleteGalleryItem(itemId)
        _state.update { it.copy(galleryItems = repository.loadGalleryItems(), statusMessage = "已从画廊移除") }
    }

    fun searchOnlineLyricsForCurrent(customQuery: String? = null) {
        val track = _state.value.currentTrack ?: return
        val keyword = customQuery?.trim().orEmpty()
        _state.update { it.copy(onlineLyricLoading = true, onlineLyricResults = emptyList()) }
        val officialCandidates = mutableListOf<OnlineLyricCandidate>()
        if (keyword.isEmpty()) {
            parseOnlineTrackStub(track)?.let { stub ->
                val official = runCatching { onlineMusicService.fetchTrackLyrics(stub) }.getOrNull()
                if (official != null && !official.isEmpty) {
                    officialCandidates += OnlineLyricCandidate(
                        id = -1L,
                        title = "${track.title} (${stub.platform.shortLabel})",
                        artist = track.artist,
                        album = track.album,
                        durationSeconds = (track.durationMs / 1000L).toInt(),
                        syncedLrc = official.lrc,
                        plainLyrics = official.lrc,
                        translationLrc = official.translationLrc,
                        romajiLrc = official.romajiLrc,
                        coverUrl = track.coverUrl,
                    )
                }
            }
        }
        val queryTitle = keyword.ifEmpty { track.title }
        val queryArtist = if (keyword.isEmpty()) track.artist else ""
        val lrclibResults = runCatching { onlineLyricsService.search(queryTitle, queryArtist) }.getOrDefault(emptyList())
        if (keyword.isNotEmpty() || lrclibResults.isEmpty()) {
            val neteaseHits = runCatching {
                onlineMusicService.searchTracks(OnlinePlatform.NETEASE, "$queryTitle $queryArtist".trim()).take(3)
            }.getOrDefault(emptyList())
            neteaseHits.forEachIndexed { idx, hit ->
                val lyr = runCatching { onlineMusicService.fetchTrackLyrics(hit) }.getOrNull()
                if ((lyr != null && !lyr.isEmpty) || hit.coverUrl.isNotBlank()) {
                    officialCandidates += OnlineLyricCandidate(
                        id = -100L - idx,
                        title = "${hit.title} (网易云)",
                        artist = hit.artist,
                        album = hit.album,
                        durationSeconds = (hit.durationMs / 1000L).toInt(),
                        syncedLrc = lyr?.lrc.orEmpty(),
                        plainLyrics = lyr?.lrc.orEmpty(),
                        translationLrc = lyr?.translationLrc.orEmpty(),
                        romajiLrc = lyr?.romajiLrc.orEmpty(),
                        coverUrl = hit.coverUrl,
                    )
                }
            }
        }
        val results = officialCandidates + lrclibResults
        _state.update {
            it.copy(
                onlineLyricLoading = false,
                onlineLyricResults = results,
                statusMessage = if (results.isEmpty()) strings.searchNoResult else "${results.size}",
            )
        }
    }

    /** G08: Independently apply lyrics and/or cover from a search candidate without losing existing lyrics offset. */
    fun applyOnlineLyricCandidate(
        candidate: OnlineLyricCandidate,
        applyLyrics: Boolean = true,
        applyCover: Boolean = false,
    ) {
        val track = _state.value.currentTrack ?: return
        val trackId = track.id
        var updatedLyrics: LyricsData? = _state.value.currentLyrics
        if (applyLyrics) {
            val raw = candidate.syncedLrc.ifBlank { candidate.plainLyrics }
            if (raw.isNotBlank()) {
                val existing = repository.loadLyrics(trackId) ?: LyricsData(trackId = trackId)
                val parsedOrig = LyricsParser.parse(raw)
                val parsedTrans = if (candidate.translationLrc.isNotBlank()) LyricsParser.parse(candidate.translationLrc) else existing.translationLines
                val parsedRomaji = if (candidate.romajiLrc.isNotBlank()) LyricsParser.parse(candidate.romajiLrc) else existing.romajiLines
                val nextLyrics = existing.copy(
                    rawLrc = raw,
                    lines = parsedOrig,
                    rawTranslation = candidate.translationLrc.ifBlank { existing.rawTranslation },
                    translationLines = parsedTrans,
                    rawRomaji = candidate.romajiLrc.ifBlank { existing.rawRomaji },
                    romajiLines = parsedRomaji,
                )
                repository.saveLyrics(nextLyrics)
                repository.saveCachedLyricsByTitle(track.artist, track.title, nextLyrics)
                updatedLyrics = nextLyrics
            }
        }
        var refreshedTracks = _state.value.tracks
        if (applyCover && candidate.coverUrl.isNotBlank()) {
            repository.upsertTrack(track.copy(coverUrl = candidate.coverUrl))
            refreshedTracks = repository.loadTracks()
        }
        val msg = when {
            applyLyrics && applyCover -> "${strings.applyLyricsOnlyAction} + ${strings.applyCoverOnlyAction}"
            applyCover -> strings.applyCoverOnlyAction
            else -> strings.applyLyricsOnlyAction
        }
        _state.update {
            it.copy(
                tracks = refreshedTracks,
                currentLyrics = updatedLyrics,
                onlineLyricResults = if (applyLyrics) emptyList() else it.onlineLyricResults,
                statusMessage = msg,
            )
        }
    }

    fun shiftLyricsFrom(index: Int, deltaMs: Long, mvId: String? = null) {
        val lyrics = if (mvId == null) _state.value.currentLyrics else loadLyricsForMv(mvId)
        if (lyrics == null || lyrics.lines.getOrNull(index)?.timeMs == null) return
        val shifted = com.yorushika.player.core.LyricTiming.shift(lyrics, index, deltaMs)
        // A linked MV inherits the audio lyrics until it receives its first independent edit.
        if (mvId != null) {
            repository.saveLyrics(shifted.copy(trackId = "mv:$mvId", offsetMs = 0))
            _state.update { it.copy(mvLyricsRevision = it.mvLyricsRevision + 1) }
        } else {
            repository.saveLyrics(shifted)
            _state.update { if (it.currentTrackId == shifted.trackId) it.copy(currentLyrics = shifted) else it }
        }
        notifyStatus(strings.adjustedLyrics)
    }

    fun adjustLyricsOffset(deltaMs: Long) {
        val current = _state.value.currentLyrics ?: return
        val clamped = (current.offsetMs + deltaMs).coerceIn(-600_000L, 600_000L)
        val updated = current.copy(offsetMs = clamped)
        repository.saveLyrics(updated)
        _state.update { it.copy(currentLyrics = updated) }
    }

    fun resetLyricsOffset() {
        val current = _state.value.currentLyrics ?: return
        val updated = current.copy(offsetMs = 0L)
        repository.saveLyrics(updated)
        _state.update { it.copy(currentLyrics = updated) }
    }

    fun adjustMvLyricsOffset(mvId: String, deltaMs: Long) {
        val target = _state.value.mvItems.firstOrNull { it.id == mvId } ?: return
        val clamped = (target.lyricsOffsetMs + deltaMs).coerceIn(-600_000L, 600_000L)
        repository.upsertMvItem(target.copy(lyricsOffsetMs = clamped))
        _state.update { it.copy(mvItems = repository.loadMvItems()) }
    }

    fun resetMvLyricsOffset(mvId: String) {
        val target = _state.value.mvItems.firstOrNull { it.id == mvId } ?: return
        repository.upsertMvItem(target.copy(lyricsOffsetMs = 0L))
        _state.update { it.copy(mvItems = repository.loadMvItems()) }
    }

    fun importLyricsForMv(mvId: String, rawLrc: String, trackType: LyricTrackType = LyricTrackType.ORIGINAL) {
        val mvKey = "mv:$mvId"
        val existing = repository.loadLyrics(mvKey) ?: LyricsData(trackId = mvKey)
        val parsed = LyricsParser.parse(rawLrc)
        val updated = when (trackType) {
            LyricTrackType.ORIGINAL -> existing.copy(rawLrc = rawLrc, lines = parsed)
            LyricTrackType.TRANSLATION -> existing.copy(rawTranslation = rawLrc, translationLines = parsed)
            LyricTrackType.ROMAJI -> existing.copy(rawRomaji = rawLrc, romajiLines = parsed)
        }
        repository.saveLyrics(updated)
        _state.update { it.copy(mvLyricsRevision = it.mvLyricsRevision + 1, statusMessage = "已为 MV 导入${trackType.label}歌词（${parsed.size} 行）") }
    }

    fun setAppLanguage(language: AppLanguage) {
        repository.saveAppLanguage(language)
        _state.update { it.copy(appLanguage = language, statusMessage = "语言：${language.label}") }
    }

    fun toggleThemeEffects(enabled: Boolean) {
        repository.saveThemeEffectsEnabled(enabled)
        _state.update { it.copy(themeEffectsEnabled = enabled) }
    }

    fun setPlaybackScene(scene: PlaybackScene) {
        repository.savePlaybackScene(scene)
        _state.update { it.copy(playbackScene = scene, statusMessage = "播放场景：${scene.label}") }
    }

    fun cyclePlaybackScene() {
        setPlaybackScene(_state.value.playbackScene.next())
    }

    fun setCatalogViewMode(mode: CatalogViewMode) {
        repository.saveCatalogViewMode(mode)
        _state.update { it.copy(catalogViewMode = mode) }
    }

    fun importMvVideos(entries: List<Pair<String, String>>) {
        if (entries.isEmpty()) return
        val tracks = _state.value.tracks
        for ((rawName, uri) in entries) {
            val cleanTitle = rawName.substringBeforeLast('.').trim().ifEmpty { "未命名 MV" }
            val autoLinked = tracks.firstOrNull { t ->
                val normMv = cleanTitle.lowercase()
                val normTrack = t.title.lowercase()
                normMv.contains(normTrack) || normTrack.contains(normMv)
            }?.id
            val item = MvItem(
                id = UUID.randomUUID().toString(),
                title = cleanTitle,
                uri = uri,
                linkedTrackId = autoLinked,
            )
            repository.upsertMvItem(item)
        }
        val refreshed = repository.loadMvItems()
        _state.update {
            it.copy(
                mvItems = refreshed,
                activeMvId = it.activeMvId ?: refreshed.firstOrNull()?.id,
                statusMessage = "已导入 ${entries.size} 个本地 MV",
            )
        }
    }

    fun deleteMvItem(mvId: String) {
        repository.deleteMvItem(mvId)
        updateCreative { it.copy(preferredVideos = it.preferredVideos.filterValues { id -> id != mvId },
            videoTitles = it.videoTitles - mvId, videoCategories = it.videoCategories - mvId) }
        val refreshed = repository.loadMvItems()
        _state.update { current ->
            current.copy(
                mvItems = refreshed,
                activeMvId = if (current.activeMvId == mvId) refreshed.firstOrNull()?.id else current.activeMvId,
                statusMessage = "已删除 MV",
            )
        }
    }

    fun linkMvToTrack(mvId: String, trackId: String?) {
        val target = _state.value.mvItems.firstOrNull { it.id == mvId } ?: return
        if (target.linkedTrackId != trackId) {
            updateCreative { it.copy(preferredVideos = it.preferredVideos.filterValues { id -> id != mvId }) }
        }
        val updated = target.copy(linkedTrackId = trackId)
        repository.upsertMvItem(updated)
        val refreshed = repository.loadMvItems()
        val trackName = trackId?.let { id -> _state.value.tracks.firstOrNull { it.id == id }?.title }
        _state.update {
            it.copy(
                mvItems = refreshed,
                statusMessage = if (trackName != null) "已关联音频《$trackName》" else "已取消曲目关联",
            )
        }
    }

    fun selectActiveMv(mvId: String?) {
        _state.update { it.copy(activeMvId = mvId) }
    }

    fun loadLyricsForTrack(trackId: String): LyricsData? {
        val direct = repository.loadLyrics(trackId)
        if (direct != null && direct.lines.isNotEmpty()) return direct
        val track = _state.value.tracks.firstOrNull { it.id == trackId } ?: return direct
        return loadLyricsWithFallback(track)
    }

    fun loadLyricsForMv(mvId: String): LyricsData? {
        val mv = _state.value.mvItems.firstOrNull { it.id == mvId } ?: return null
        val override = repository.loadLyrics("mv:$mvId")
        if (override != null && override.lines.isNotEmpty()) {
            return override.copy(offsetMs = mv.lyricsOffsetMs)
        }
        val inherited = mv.linkedTrackId?.let { loadLyricsForTrack(it) }
            ?: repository.loadCachedLyricsByTitle("ヨルシカ", mv.title)
        return inherited?.copy(offsetMs = mv.lyricsOffsetMs)
    }

    private fun loadLyricsWithFallback(track: MediaTrack): LyricsData? {
        val byId = repository.loadLyrics(track.id)
        if (byId != null && byId.lines.isNotEmpty()) return byId
        val cached = repository.loadCachedLyricsByTitle(track.artist, track.title)
        if (cached != null && cached.lines.isNotEmpty()) {
            return cached.copy(trackId = track.id, offsetMs = byId?.offsetMs ?: 0L)
        }
        return byId
    }

    // --- Batch 3: 3-platform online search, playlists, credentials & multi-source failover ---

    fun selectOnlinePlatform(platform: OnlinePlatform) {
        _state.update { it.copy(onlineActivePlatform = platform) }
    }

    fun updateOnlineQuery(query: String) {
        _state.update { it.copy(onlineQuery = query) }
    }

    fun moveSourcePriority(platform: OnlinePlatform, delta: Int) {
        val next = SourceRouting.moveOrder(_state.value.sourcePriority, platform, delta)
        repository.saveSourcePriority(next)
        _state.update { it.copy(sourcePriority = next, statusMessage = "音源顺位：${next.joinToString(" → ") { p -> p.shortLabel }}") }
    }

    fun toggleRespectUserSourceOrder(respect: Boolean) {
        repository.saveRespectUserSourceOrder(respect)
        _state.update { it.copy(respectUserSourceOrder = respect) }
    }

    fun saveOnlineCredential(platform: OnlinePlatform, cookie: String, nickname: String, customApiBaseUrl: String) {
        credentialStore.saveCredential(platform, cookie, nickname, customApiBaseUrl)
        var resolvedNick = nickname
        var loadedUserPlaylists: List<OnlinePlaylistSummary> = emptyList()
        var verifiedMember = MemberStatus.UNKNOWN
        var verifiedError = ""
        if (cookie.isNotBlank()) {
            val verified = runCatching { onlineMusicService.verifyAccountStatus(platform) }.getOrNull()
            if (verified != null && verified.loggedIn) {
                verifiedMember = verified.memberStatus
                resolvedNick = verified.nickname.ifBlank { nickname }
                credentialStore.saveCredential(platform, cookie, resolvedNick, customApiBaseUrl)
                loadedUserPlaylists = runCatching { onlineMusicService.fetchUserPlaylists(platform) }.getOrDefault(emptyList())
            } else if (platform == OnlinePlatform.NETEASE) {
                val profile = runCatching { onlineMusicService.verifyNeteaseAccount() }.getOrNull()
                if (profile != null) {
                    verifiedMember = if (profile.vipType > 0) MemberStatus.YES else MemberStatus.NO
                    resolvedNick = profile.nickname
                    credentialStore.saveCredential(platform, cookie, resolvedNick, customApiBaseUrl)
                    loadedUserPlaylists = runCatching { onlineMusicService.fetchNeteaseUserPlaylists(profile.userId) }.getOrDefault(emptyList())
                }
            } else if (verified != null && verified.statusError.isNotBlank()) {
                verifiedError = verified.statusError
            }
        }
        val accounts = credentialStore.loadAccountStates().toMutableMap()
        accounts[platform]?.let { acc ->
            accounts[platform] = acc.copy(
                hasMemberHint = verifiedMember == MemberStatus.YES || acc.hasMemberHint,
                memberStatus = verifiedMember,
                statusError = verifiedError,
                statusCheckedAtMs = System.currentTimeMillis(),
            )
        }
        _state.update { current ->
            val mergedPlaylists = if (loadedUserPlaylists.isNotEmpty()) {
                loadedUserPlaylists + current.onlinePlaylists.filter { old -> loadedUserPlaylists.none { it.id == old.id } }
            } else {
                current.onlinePlaylists
            }
            current.copy(
                onlineAccounts = accounts,
                onlinePlaylists = mergedPlaylists,
                statusMessage = if (resolvedNick.isNotBlank()) "${platform.label} · $resolvedNick" else "${platform.label} ✓",
            )
        }
    }

    /** Wave 3B-3: Conservative 3-platform connection & VIP check (network errors keep local session). */
    fun checkAllOnlineAccountStatuses() {
        _state.update { it.copy(checkingOnlineStatus = true) }
        val updated = _state.value.onlineAccounts.toMutableMap()
        val now = System.currentTimeMillis()
        for (platform in OnlinePlatform.entries) {
            val existing = updated[platform] ?: OnlineAccountState(platform)
            val cookie = credentialStore.loadCookie(platform)
            if (cookie.isBlank()) {
                updated[platform] = existing.copy(
                    connected = false,
                    memberStatus = MemberStatus.UNKNOWN,
                    hasMemberHint = false,
                    statusError = "",
                    statusCheckedAtMs = now,
                )
                continue
            }
            val result = runCatching { onlineMusicService.verifyAccountStatus(platform) }.getOrNull()
            updated[platform] = when {
                result == null || result.statusError.isNotBlank() -> existing.copy(
                    connected = existing.connected || cookie.isNotBlank(),
                    statusError = result?.statusError?.ifBlank { "账号状态暂无法确认" } ?: "账号状态暂无法确认",
                    statusCheckedAtMs = now,
                )
                result.loggedIn -> existing.copy(
                    connected = true,
                    nickname = result.nickname.ifBlank { existing.nickname },
                    memberStatus = result.memberStatus,
                    hasMemberHint = result.memberStatus == MemberStatus.YES,
                    statusError = "",
                    statusCheckedAtMs = now,
                )
                else -> existing.copy(
                    connected = false,
                    memberStatus = MemberStatus.UNKNOWN,
                    hasMemberHint = false,
                    statusError = strings.accountExpiredHint,
                    statusCheckedAtMs = now,
                )
            }
        }
        _state.update {
            it.copy(
                checkingOnlineStatus = false,
                onlineAccounts = updated,
                statusMessage = strings.statusCheckedDone,
            )
        }
    }

    /** Wave 3B-3: Load & categorize logged-in account playlists (Liked / Created / Collected) for any platform. */
    fun refreshAccountPlaylists(platform: OnlinePlatform) {
        _state.update { it.copy(onlineLoading = true) }
        val fetched = runCatching { onlineMusicService.fetchUserPlaylists(platform) }.getOrDefault(emptyList())
        _state.update { current ->
            val others = current.onlinePlaylists.filter { it.platform != platform }
            current.copy(
                onlineLoading = false,
                onlinePlaylists = fetched + others,
                statusMessage = "${strings.platformShortLabel(platform)} · ${fetched.size}",
            )
        }
    }

    fun clearOnlineCredential(platform: OnlinePlatform) {
        credentialStore.clearCredential(platform)
        _state.update {
            it.copy(
                onlineAccounts = credentialStore.loadAccountStates(),
                statusMessage = "已清除 ${platform.label} 凭据",
            )
        }
    }

    private val qrGeneration = AtomicLong()
    private val qrPolling = java.util.concurrent.atomic.AtomicBoolean(false)
    @Volatile private var qrFailures = 0

    fun startQrLogin(platform: OnlinePlatform, mode: QrLoginMode = QrLoginMode.DEFAULT) {
        val generation = qrGeneration.incrementAndGet()
        qrFailures = 0
        _state.update { it.copy(qrLoginSession = QrLoginSession(platform = platform, status = QrLoginStatus.LOADING, mode = mode)) }
        val created = runCatching { onlineMusicService.createQrLogin(platform, mode) }.getOrNull()
        _state.update { current ->
            if (qrGeneration.get() != generation) return@update current
            current.copy(qrLoginSession = created?.copy(mode = mode)
                ?: QrLoginSession(platform = platform, status = QrLoginStatus.ERROR, mode = mode))
        }
    }

    fun pollQrLoginOnce() {
        val session = _state.value.qrLoginSession ?: return
        if (session.sessionKey.isBlank() || session.status !in listOf(QrLoginStatus.WAITING_SCAN, QrLoginStatus.SCANNED_CONFIRM)) return
        if (!qrPolling.compareAndSet(false, true)) return
        val generation = qrGeneration.get()
        try {
            val result = runCatching { onlineMusicService.pollQrLogin(session) }.getOrElse { com.yorushika.player.core.QrPollResult(QrLoginStatus.ERROR) }
            val latest = _state.value.qrLoginSession ?: return
            if (qrGeneration.get() != generation || latest.sessionKey != session.sessionKey) return
            // A single failed network poll must not invalidate the QR session.
            if (result.status == QrLoginStatus.ERROR) {
                if (++qrFailures < 3) return
            } else qrFailures = 0
            if (result.status == QrLoginStatus.CONFIRMED && result.cookie.isNotBlank()) {
                val existingBaseUrl = _state.value.onlineAccounts[session.platform]?.customApiBaseUrl.orEmpty()
                _state.update { it.copy(qrLoginSession = null) }
                saveOnlineCredential(platform = session.platform, cookie = result.cookie, nickname = result.nickname.ifBlank { latest.nickname }, customApiBaseUrl = existingBaseUrl)
                return
            }
            _state.update { current ->
                if (qrGeneration.get() != generation || current.qrLoginSession?.sessionKey != session.sessionKey) return@update current
                current.copy(qrLoginSession = current.qrLoginSession.copy(
                    status = result.status,
                    nickname = result.nickname.ifBlank { current.qrLoginSession.nickname },
                    message = result.message))
            }
        } finally { qrPolling.set(false) }
    }

    fun cancelQrLogin() {
        qrGeneration.incrementAndGet()
        _state.update { it.copy(qrLoginSession = null) }
    }

    fun searchOnlineTracks(queryOverride: String? = null) {
        val query = (queryOverride ?: _state.value.onlineQuery).trim()
        if (query.isEmpty()) return
        val platform = _state.value.onlineActivePlatform
        _state.update { it.copy(onlineQuery = query, onlineLoading = true) }
        val results = runCatching { onlineMusicService.searchTracks(platform, query) }.getOrDefault(emptyList())
        _state.update {
            it.copy(
                onlineLoading = false,
                onlineSearchResults = results,
                statusMessage = if (results.isEmpty()) "${platform.shortLabel}未找到「$query」" else "${platform.shortLabel}找到 ${results.size} 首曲目",
            )
        }
    }

    fun fetchOnlinePlaylist(playlistId: String) {
        val selected = _state.value.onlineActivePlatform
        val input = PlaylistInput.parse(playlistId, selected) ?: return notifyStatus(strings.searchNoResult)
        val platform = input.platform ?: selected
        val cleanId = input.id
        _state.update { it.copy(onlineLoading = true) }
        val summary = runCatching {
            if (input.platform == null) input.fetchPublic(selected) else onlineMusicService.fetchPlaylist(platform, cleanId)
        }.getOrNull()
        _state.update { current ->
            if (summary == null) {
                current.copy(onlineLoading = false, statusMessage = "未读取到${platform.shortLabel}歌单 #$cleanId")
            } else {
                val merged = listOf(summary) + current.onlinePlaylists.filterNot { it.id == summary.id }
                current.copy(
                    onlineLoading = false,
                    onlinePlaylists = merged,
                    statusMessage = "已加载在线歌单「${summary.name}」(${summary.tracks.size} 首)",
                )
            }
        }
    }

    fun importOnlinePlaylistToLocal(summary: OnlinePlaylistSummary) {
        val needsFullFetch = summary.tracks.isEmpty() || (summary.trackCount > summary.tracks.size)
        val resolvedSummary = if (needsFullFetch) {
            _state.update { it.copy(onlineLoading = true) }
            val fetched = runCatching { onlineMusicService.fetchPlaylist(summary.platform, summary.remoteId) }.getOrNull()
            _state.update { it.copy(onlineLoading = false) }
            fetched ?: summary
        } else {
            summary
        }
        if (resolvedSummary.tracks.isEmpty()) return notifyStatus(strings.searchNoResult)
        val external = resolvedSummary.id.startsWith("external:")
        val existingById = _state.value.tracks.associateBy { it.id }
        val now = System.currentTimeMillis()
        val toUpsert = mutableListOf<MediaTrack>()
        val addedTrackIds = mutableListOf<String>()
        resolvedSummary.tracks.distinctBy { it.id }.forEachIndexed { index, online ->
            val prev = existingById[online.id]
            if (online.streamUrl.isNotBlank()) {
                resolvedStreamUrls[online.id] = online.streamUrl
            }
            val localTrack = MediaTrack(
                id = online.id,
                title = online.title,
                artist = online.artist,
                album = online.album,
                uri = if (external) "online://external/" + online.remoteId else "online://${online.platform.name.lowercase()}/${online.remoteId}",
                durationMs = online.durationMs,
                liked = prev?.liked ?: false,
                releaseId = CatalogData.matchReleaseId(online.title, online.album, online.artist),
                coverUrl = online.coverUrl.ifBlank { prev?.coverUrl.orEmpty() },
                addedAtMs = prev?.addedAtMs ?: (now + index),
                playCount = prev?.playCount ?: 0,
                lastPlayedAtMs = prev?.lastPlayedAtMs ?: 0L,
            )
            toUpsert += localTrack
            addedTrackIds += localTrack.id
        }
        repository.upsertTracks(toUpsert)
        val playlistCover = resolvedSummary.coverUrl.ifBlank {
            resolvedSummary.tracks.firstOrNull { it.coverUrl.isNotBlank() }?.coverUrl.orEmpty()
        }
        val playlist = Playlist(
            id = UUID.randomUUID().toString(),
            name = resolvedSummary.name,
            description = "导入自" + if (external) resolvedSummary.creator else resolvedSummary.platform.label,
            trackIds = addedTrackIds,
            coverUrl = playlistCover,
        )
        repository.upsertPlaylist(playlist)
        _state.update {
            it.copy(
                tracks = repository.loadTracks(),
                playlists = repository.loadPlaylists(),
                statusMessage = "已导入歌单「${resolvedSummary.name}」到本地 (${addedTrackIds.size} 首)",
            )
        }
    }

    fun playGlobalOnlineTrack(track: OnlineTrack) {
        playOnlineTrackWithFailover(track, singleTrack = true)
    }

    fun playOnlineTrackWithFailover(
        track: OnlineTrack,
        excludePlatforms: Set<OnlinePlatform> = emptySet(),
        queueOverride: List<String>? = null,
        startPositionMs: Long = 0L,
        generationOverride: Long? = null,
        singleTrack: Boolean = false,
        skipCache: Boolean = false,
    ) {
        if (generationOverride == null) { storyExcerptEnd = null; pendingStoryExcerpt = null }
        val gen = generationOverride ?: loadGeneration.incrementAndGet()
        val current = _state.value
        val resolution = MultiPlatformOnlineMusicService.resolveWithFailover(
            service = onlineMusicService,
            track = track,
            accounts = current.onlineAccounts,
            preferredOrder = current.sourcePriority,
            respectUserOrder = current.respectUserSourceOrder,
            excludePlatforms = excludePlatforms,
            quality = current.audioQuality,
        )
        // Discard stale async resolution if user tapped another song meanwhile (D12)
        if (loadGeneration.get() != gen) return
        if (resolution == null) {
            _state.update { it.copy(statusMessage = strings.streamUnavailable) }
            return
        }
        val resolved = resolution.track
        val prev = current.tracks.firstOrNull { it.id == resolved.id }
        val now = System.currentTimeMillis()
        // Persist canonical online:// identity instead of temporary signed stream URL (D11)
        val canonicalUri = "online://${resolution.resolvedPlatform.name.lowercase()}/${resolved.remoteId}"
        resolvedStreamUrls[resolved.id] = resolution.streamUrl
        val mediaTrack = MediaTrack(
            id = resolved.id,
            title = resolved.title,
            artist = resolved.artist,
            album = resolved.album,
            uri = canonicalUri,
            durationMs = resolved.durationMs,
            liked = prev?.liked ?: false,
            releaseId = CatalogData.matchReleaseId(resolved.title, resolved.album, resolved.artist),
            coverUrl = resolved.coverUrl.ifBlank { track.coverUrl }.ifBlank { prev?.coverUrl.orEmpty() },
            addedAtMs = prev?.addedAtMs ?: now,
            playCount = prev?.playCount ?: 0,
            lastPlayedAtMs = now,
        )
        repository.upsertTrack(mediaTrack)
        val refreshed = repository.loadTracks()

        // Auto-load official platform lyrics (original + translation + romaji), with title cache & LRCLIB fallback
        var lyrics = loadLyricsWithFallback(mediaTrack)
        if (lyrics == null || lyrics.lines.isEmpty() || lyrics.translationLines.isEmpty()) {
            lyrics = fetchAndSaveOfficialLyrics(mediaTrack.id, resolved, existingLyrics = lyrics) ?: lyrics
        }
        if (loadGeneration.get() != gen) return

        val cacheId = resolved.remoteId + ":" + current.audioQuality.name
        val cachedFile = if (skipCache) null else audioFileCache?.getCachedFile(resolution.resolvedPlatform, cacheId)
        val effectivePlayUrl = cachedFile?.let { "file://${it.absolutePath}" } ?: resolution.streamUrl
        if (cachedFile == null && audioFileCache != null) {
            Thread {
                audioFileCache.cacheStreamInBackground(resolution.resolvedPlatform, cacheId, resolution.streamUrl)
                _state.update { it.copy(audioCacheBytes = audioFileCache.totalBytes()) }
            }.start()
        }
        val nextQueue = if (singleTrack) listOf(mediaTrack.id)
            else {
                // 跨平台容灾切换后将队列中的旧 track.id 同步替换为实际解析出的 mediaTrack.id，确保上下曲定位正确
                val baseQueue = (queueOverride?.takeIf { it.isNotEmpty() } ?: refreshed.map { t -> t.id })
                    .map { id -> if (id == track.id) mediaTrack.id else id }
                val ensuredQueue = if (mediaTrack.id in baseQueue) baseQueue else baseQueue + mediaTrack.id
                ensuredQueue.distinct().take(1000)
            }
        resetPlayCountSession(mediaTrack.id, startPositionMs)
        engine.setVolume(_state.value.effectiveVolume)
        engine.loadAndPlay(mediaTrack, streamUrlOverride = effectivePlayUrl, startPositionMs = startPositionMs)
        repository.saveLastQueueIds(nextQueue)
        if (_state.value.rememberProgress) repository.saveLastPlayback(mediaTrack.id, startPositionMs)
        val platform = strings.platformShortLabel(resolution.resolvedPlatform)
        val notice = if (resolution.fallbackFrom != null) {
            strings.sourceSwitched + " · " + platform
        } else {
            strings.nowPlayingBadge + " · " + platform + " · " + resolved.title
        }
        _state.update {
            it.copy(
                tracks = refreshed,
                currentTrackId = mediaTrack.id,
                queueIds = nextQueue,
                playbackFormat = null,
                isPlaying = true,
                positionMs = startPositionMs,
                durationMs = mediaTrack.durationMs,
                measuredPlaybackDurationMs = null,
                currentLyrics = lyrics,
                onlineLyricResults = emptyList(),
                activeOnlinePlatform = resolution.resolvedPlatform,
                audioPlayGeneration = it.audioPlayGeneration + 1L,
                statusMessage = notice,
            )
        }
        bindStoryExcerpt(gen, mediaTrack.id)
        reportRoomOperation("GOTO")
    }

    private fun parseOnlineTrackStub(track: MediaTrack): OnlineTrack? {
        val prefix = track.id.substringBefore(':', "")
        val remoteId = track.id.substringAfter(':', "")
        if (prefix.isEmpty() || remoteId.isEmpty()) return null
        val platform = OnlinePlatform.entries.firstOrNull { it.name.equals(prefix, ignoreCase = true) } ?: return null
        return OnlineTrack(
            id = track.id,
            platform = platform,
            remoteId = remoteId,
            title = track.title,
            artist = track.artist,
            album = track.album,
            durationMs = track.durationMs,
            coverUrl = track.coverUrl,
        )
    }

    private fun fetchAndSaveOfficialLyrics(
        trackId: String,
        onlineTrack: OnlineTrack,
        existingLyrics: LyricsData? = null,
    ): LyricsData? {
        var official = runCatching { onlineMusicService.fetchTrackLyrics(onlineTrack) }.getOrNull()
        // 若当前平台（如酷狗/QQ 或旧缓存）缺少翻译，自动补充检索网易云同曲官方翻译与罗马音
        if ((official == null || official.translationLrc.isBlank()) && onlineTrack.platform != OnlinePlatform.NETEASE) {
            val neteaseMatch = runCatching {
                val matches = onlineMusicService.searchTracks(OnlinePlatform.NETEASE, "${onlineTrack.title} ${onlineTrack.artist}".trim())
                OnlineTrackMatcher.recoveryTrackCandidates(matches, onlineTrack.title, onlineTrack.artist,
                    onlineTrack.album, onlineTrack.durationMs).firstOrNull()
            }.getOrNull()
            if (neteaseMatch != null) {
                val neLyrics = runCatching { onlineMusicService.fetchTrackLyrics(neteaseMatch) }.getOrNull()
                if (neLyrics != null && neLyrics.translationLrc.isNotBlank()) {
                    official = if (official != null && official.lrc.isNotBlank()) {
                        official.copy(
                            translationLrc = neLyrics.translationLrc,
                            romajiLrc = official.romajiLrc.ifBlank { neLyrics.romajiLrc },
                        )
                    } else {
                        neLyrics
                    }
                }
            }
        }
        val saved = repository.loadLyrics(trackId)
        val current = when {
            saved == null -> existingLyrics ?: LyricsData(trackId)
            saved.lines.isNotEmpty() || existingLyrics == null -> saved
            else -> saved.fillMissing(OnlineTrackLyrics(existingLyrics.rawLrc, existingLyrics.rawTranslation, existingLyrics.rawRomaji))
        }
        if (official != null && !official.isEmpty) {
            val data = current.fillMissing(official)
            if (data.lines.isNotEmpty()) {
                repository.saveLyrics(data)
                repository.saveCachedLyricsByTitle(onlineTrack.artist, onlineTrack.title, data)
                return data
            }
        }
        if (current.lines.isNotEmpty()) return current
        val fallback = runCatching { onlineLyricsService.search(onlineTrack.title, onlineTrack.artist).firstOrNull() }.getOrNull()
        val rawFallback = fallback?.syncedLrc?.ifBlank { fallback.plainLyrics }.orEmpty()
        if (rawFallback.isNotBlank()) {
            val lines = LyricsParser.parse(rawFallback)
            if (lines.isNotEmpty()) {
                val latest = repository.loadLyrics(trackId) ?: current
                if (latest.lines.isNotEmpty()) return latest
                val data = latest.copy(rawLrc = rawFallback, lines = lines)
                repository.saveLyrics(data)
                repository.saveCachedLyricsByTitle(onlineTrack.artist, onlineTrack.title, data)
                return data
            }
        }
        return null
    }

    fun switchCurrentTrackSource() {
        val track = _state.value.currentTrack ?: return
        val currentPlatform = _state.value.activeOnlinePlatform ?: OnlinePlatform.NETEASE
        val resumePos = _state.value.positionMs
        val onlineStub = OnlineTrack(
            id = track.id,
            platform = currentPlatform,
            remoteId = track.id.substringAfter(':', track.id),
            title = track.title,
            artist = track.artist,
            album = track.album,
            durationMs = track.durationMs,
            coverUrl = track.coverUrl,
        )
        playOnlineTrackWithFailover(onlineStub, excludePlatforms = setOf(currentPlatform), startPositionMs = resumePos)
    }

    // ---- Wave 3B-5: Audio Cache & Saved Online Links Library ----

    fun refreshAudioCacheSize() {
        _state.update { it.copy(audioCacheBytes = audioFileCache?.totalBytes() ?: 0L) }
    }

    fun clearAudioCache() {
        audioFileCache?.clearAll()
        _state.update { it.copy(audioCacheBytes = 0L, statusMessage = strings.cacheClearedMsg) }
    }

    fun addOnlineLink(rawInput: String, customTitle: String = ""): Boolean {
        return when (val res = OnlineLinkParser.parse(rawInput, customTitle)) {
            is OnlineLinkParseResult.Failure -> {
                _state.update { it.copy(statusMessage = res.reason) }
                false
            }
            is OnlineLinkParseResult.Success -> {
                val link = res.link
                val next = listOf(link) + _state.value.savedOnlineLinks.filterNot { it.key == link.key }
                repository.saveSavedOnlineLinks(next)
                _state.update { it.copy(savedOnlineLinks = next, statusMessage = strings.onlineLinkSavedMsg) }
                true
            }
        }
    }

    /** A14: One-tap save from Global Search online result into Saved Online Links. */
    fun saveOnlineTrackAsLink(track: OnlineTrack): Boolean {
        val url = when (track.platform) {
            OnlinePlatform.NETEASE -> "https://music.163.com/#/song?id=${track.remoteId}"
            OnlinePlatform.QQ -> "https://y.qq.com/n/ryqq/songDetail/${track.remoteId}"
            OnlinePlatform.KUGOU -> return false
        }
        val title = "${track.artist} - ${track.title}".trim(' ', '-')
        return addOnlineLink(url, customTitle = title)
    }

    fun removeOnlineLink(key: String) {
        val next = _state.value.savedOnlineLinks.filterNot { it.key == key }
        repository.saveSavedOnlineLinks(next)
        _state.update { it.copy(savedOnlineLinks = next) }
    }

    /** 0.1.8: rename the saved display label without changing the source identity. */
    fun renameOnlineLink(key: String, newTitle: String): Boolean {
        val clean = newTitle.trim()
        if (clean.isEmpty() || clean.length > 200) {
            _state.update { it.copy(statusMessage = "名称不能为空，且不能超过 200 个字符") }
            return false
        }
        val current = _state.value.savedOnlineLinks
        val next = current.map { if (it.key == key) it.copy(title = clean) else it }
        if (next == current) return current.any { it.key == key }
        repository.saveSavedOnlineLinks(next)
        _state.update { it.copy(savedOnlineLinks = next, statusMessage = "名称已保存") }
        return true
    }

    /** Plays a saved NetEase/QQ single link in-app; returns Bilibili URL for external open if Bilibili. */
    fun playSavedOnlineLink(link: SavedOnlineLink): String? {
        val platform = when (link.platform) {
            OnlineLinkPlatform.NETEASE -> OnlinePlatform.NETEASE
            OnlineLinkPlatform.QQ -> OnlinePlatform.QQ
            OnlineLinkPlatform.BILIBILI -> return link.url
        }
        val fetched = runCatching { onlineMusicService.fetchSingleTrack(platform, link.remoteId) }.getOrNull()
        val stub = fetched ?: OnlineTrack(
            id = "${platform.name.lowercase()}:${link.remoteId}",
            platform = platform,
            remoteId = link.remoteId,
            title = link.title,
            artist = "ヨルシカ",
        )
        playOnlineTrackWithFailover(stub, singleTrack = true)
        return null
    }

    /** Fetches lyrics from a saved NetEase/QQ link and applies them to the currently playing track without losing offset. */
    fun applyLyricsFromSavedLink(link: SavedOnlineLink): Boolean {
        val track = _state.value.currentTrack ?: return false
        val platform = when (link.platform) {
            OnlineLinkPlatform.NETEASE -> OnlinePlatform.NETEASE
            OnlineLinkPlatform.QQ -> OnlinePlatform.QQ
            OnlineLinkPlatform.BILIBILI -> return false
        }
        val stub = OnlineTrack(
            id = "${platform.name.lowercase()}:${link.remoteId}",
            platform = platform,
            remoteId = link.remoteId,
            title = link.title,
            artist = track.artist,
        )
        val official = runCatching { onlineMusicService.fetchTrackLyrics(stub) }.getOrNull()
        if (official == null || official.isEmpty) {
            _state.update { it.copy(statusMessage = strings.searchNoResult) }
            return false
        }
        applyOnlineLyricCandidate(
            OnlineLyricCandidate(
                id = -999L,
                title = link.title,
                artist = track.artist,
                album = track.album,
                durationSeconds = (track.durationMs / 1000L).toInt(),
                syncedLrc = official.lrc,
                plainLyrics = official.lrc,
                translationLrc = official.translationLrc,
                romajiLrc = official.romajiLrc,
            ),
            applyLyrics = true,
            applyCover = false,
        )
        return true
    }
}
