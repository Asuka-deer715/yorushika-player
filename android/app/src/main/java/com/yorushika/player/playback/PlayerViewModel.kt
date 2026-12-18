package com.yorushika.player.playback

import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppTab
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.CatalogViewMode
import com.yorushika.player.core.GalleryItem
import com.yorushika.player.core.LyricBookmark
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.MvItem
import com.yorushika.player.core.OnlineLyricCandidate
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.PlaybackScene
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.Playlist
import com.yorushika.player.core.QrLoginSession
import com.yorushika.player.core.QrLoginStatus
import com.yorushika.player.core.ReleaseCategory
import com.yorushika.player.core.SecondaryDestination
import com.yorushika.player.core.StoryData
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.data.InMemoryCredentialStore
import com.yorushika.player.data.PlayerRepository
import com.yorushika.player.data.SecureCredentialStore
import com.yorushika.player.online.LrclibOnlineLyricsService
import com.yorushika.player.online.MultiPlatformOnlineMusicService
import com.yorushika.player.online.OnlineLyricsService
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.online.SourceRouting
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.util.UUID

interface PlaybackEngine {
    fun loadAndPlay(track: MediaTrack)
    fun setPlaying(playing: Boolean)
    fun seekTo(positionMs: Long)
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
) {
    private val _state = MutableStateFlow(buildInitialState())
    val state: StateFlow<PlayerUiState> = _state.asStateFlow()

    private fun buildInitialState(): PlayerUiState {
        val tracks = repository.loadTracks()
        val rememberProgress = repository.loadRememberProgress()
        val (savedTrackId, savedPos) = if (rememberProgress) repository.loadLastPlayback() else (null to 0L)
        val restoredTrack = savedTrackId?.let { id -> tracks.firstOrNull { it.id == id } }
        return PlayerUiState(
            tracks = tracks,
            playlists = repository.loadPlaylists(),
            bookmarks = repository.loadBookmarks(),
            unlockedChapterIds = repository.loadUnlockedChapters(),
            galleryItems = repository.loadGalleryItems(),
            currentTrackId = restoredTrack?.id,
            queueIds = if (restoredTrack != null) tracks.map { it.id } else emptyList(),
            isPlaying = false,
            positionMs = if (restoredTrack != null) savedPos else 0L,
            durationMs = restoredTrack?.durationMs?.takeIf { it > 0L } ?: 0L,
            currentLyrics = restoredTrack?.let { repository.loadLyrics(it.id) },
            themePreset = repository.loadThemePreset(),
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

    fun toggleShowTranslation() {
        _state.update { it.copy(showTranslation = !it.showTranslation) }
    }

    fun toggleShowRomaji() {
        _state.update { it.copy(showRomaji = !it.showRomaji) }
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

    fun clearStatusMessage() {
        _state.update { it.copy(statusMessage = null) }
    }

    fun notifyStatus(message: String) {
        _state.update { it.copy(statusMessage = message) }
    }

    fun importTracks(entries: List<Pair<String, String>>) {
        if (entries.isEmpty()) return
        for ((rawName, uri) in entries) {
            val cleanTitle = rawName.substringBeforeLast('.').trim().ifEmpty { "未命名曲目" }
            val track = MediaTrack(
                id = UUID.randomUUID().toString(),
                title = cleanTitle,
                artist = "ヨルシカ",
                uri = uri,
                durationMs = 240_000L,
                releaseId = CatalogData.matchReleaseId(cleanTitle),
            )
            repository.upsertTrack(track)
        }
        val refreshed = repository.loadTracks()
        _state.update {
            it.copy(
                tracks = refreshed,
                statusMessage = "已导入 ${entries.size} 首本地音频",
            )
        }
    }

    fun deleteTrack(trackId: String) {
        repository.deleteTrack(trackId)
        val refreshedTracks = repository.loadTracks()
        val refreshedPlaylists = repository.loadPlaylists()
        _state.update { current ->
            val removedActive = current.currentTrackId == trackId
            current.copy(
                tracks = refreshedTracks,
                playlists = refreshedPlaylists,
                queueIds = current.queueIds.filterNot { it == trackId },
                currentTrackId = if (removedActive) null else current.currentTrackId,
                isPlaying = if (removedActive) false else current.isPlaying,
                currentLyrics = if (removedActive) null else current.currentLyrics,
                statusMessage = "已从曲库移除",
            )
        }
    }

    fun toggleLike(trackId: String) {
        val target = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        val updated = target.copy(liked = !target.liked)
        repository.upsertTrack(updated)
        _state.update { it.copy(tracks = repository.loadTracks()) }
    }

    fun playTrack(trackId: String, queue: List<String>? = null) {
        val track = _state.value.tracks.firstOrNull { it.id == trackId } ?: return
        // If this is an imported online track with a placeholder online:// URI, resolve its real playable stream URL first!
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
                    coverUrl = track.coverUrl,
                ),
                queueOverride = queue,
            )
            return
        }
        val nextQueue = queue ?: _state.value.tracks.map { it.id }
        var lyrics = repository.loadLyrics(track.id)
        if (lyrics == null || lyrics.lines.isEmpty()) {
            parseOnlineTrackStub(track)?.let { stub ->
                lyrics = fetchAndSaveOfficialLyrics(track.id, stub) ?: lyrics
            }
        }
        engine.loadAndPlay(track)
        if (_state.value.rememberProgress) {
            repository.saveLastPlayback(track.id, 0L)
        }
        // Playing a track belonging to a story chapter unlocks that chapter automatically.
        val matchingChapters = StoryData.chapters.filter { ch ->
            ch.releaseId == track.releaseId || ch.keyTracks.any { track.title.lowercase().contains(it.lowercase()) }
        }
        matchingChapters.forEach { repository.unlockChapter(it.id) }
        val updatedUnlocked = if (matchingChapters.isNotEmpty()) repository.loadUnlockedChapters() else _state.value.unlockedChapterIds
        _state.update {
            it.copy(
                currentTrackId = track.id,
                queueIds = nextQueue,
                isPlaying = true,
                positionMs = 0L,
                durationMs = if (track.durationMs > 0L) track.durationMs else 240_000L,
                currentLyrics = lyrics,
                unlockedChapterIds = updatedUnlocked,
                onlineLyricResults = emptyList(),
            )
        }
    }

    fun togglePlayPause() {
        val current = _state.value
        if (current.currentTrackId == null) {
            val first = current.tracks.firstOrNull() ?: return
            playTrack(first.id)
            return
        }
        val nextPlaying = !current.isPlaying
        engine.setPlaying(nextPlaying)
        _state.update { it.copy(isPlaying = nextPlaying) }
    }

    fun skipNext() {
        val current = _state.value
        val queue = current.queueIds.ifEmpty { current.tracks.map { it.id } }
        if (queue.isEmpty()) return
        val currentIndex = queue.indexOf(current.currentTrackId)
        val nextId = when (current.playbackMode) {
            PlaybackMode.REPEAT_ONE -> current.currentTrackId ?: queue.first()
            PlaybackMode.SHUFFLE -> queue.filterNot { it == current.currentTrackId }.randomOrNull() ?: queue.first()
            PlaybackMode.REPEAT_ALL -> queue[(currentIndex + 1).mod(queue.size)]
            PlaybackMode.SEQUENTIAL -> {
                if (currentIndex + 1 < queue.size) queue[currentIndex + 1] else {
                    engine.setPlaying(false)
                    _state.update { it.copy(isPlaying = false) }
                    return
                }
            }
        }
        playTrack(nextId, queue)
    }

    fun skipPrevious() {
        val current = _state.value
        val queue = current.queueIds.ifEmpty { current.tracks.map { it.id } }
        if (queue.isEmpty()) return
        val currentIndex = queue.indexOf(current.currentTrackId).coerceAtLeast(0)
        val prevId = queue[(currentIndex - 1 + queue.size) % queue.size]
        playTrack(prevId, queue)
    }

    fun seekTo(positionMs: Long) {
        val clamped = positionMs.coerceIn(0L, _state.value.durationMs.coerceAtLeast(1L))
        engine.seekTo(clamped)
        if (_state.value.rememberProgress) {
            repository.saveLastPlayback(_state.value.currentTrackId, clamped)
        }
        _state.update { it.copy(positionMs = clamped) }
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

    fun syncPlaybackProgress(positionMs: Long, durationMs: Long, isPlaying: Boolean) {
        _state.update {
            it.copy(
                positionMs = positionMs.coerceAtLeast(0L),
                durationMs = if (durationMs > 0L) durationMs else it.durationMs,
                isPlaying = isPlaying,
            )
        }
    }

    fun cyclePlaybackMode() {
        val next = _state.value.playbackMode.next()
        repository.savePlaybackMode(next)
        _state.update { it.copy(playbackMode = next, statusMessage = "播放模式：${next.label}") }
    }

    fun setThemePreset(preset: ThemePreset) {
        repository.saveThemePreset(preset)
        _state.update { it.copy(themePreset = preset) }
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
            val matched = track.releaseId ?: CatalogData.matchReleaseId(track.title, track.album)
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

    fun importLyricsForCurrent(rawLrc: String, trackType: LyricTrackType = LyricTrackType.ORIGINAL) {
        val trackId = _state.value.currentTrackId ?: return
        val existing = repository.loadLyrics(trackId) ?: LyricsData(trackId = trackId)
        val parsed = LyricsParser.parse(rawLrc)
        val updated = when (trackType) {
            LyricTrackType.ORIGINAL -> existing.copy(rawLrc = rawLrc, lines = parsed)
            LyricTrackType.TRANSLATION -> existing.copy(rawTranslation = rawLrc, translationLines = parsed)
            LyricTrackType.ROMAJI -> existing.copy(rawRomaji = rawLrc, romajiLines = parsed)
        }
        repository.saveLyrics(updated)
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

    fun playFromBookmark(bookmark: LyricBookmark) {
        if (_state.value.tracks.none { it.id == bookmark.trackId }) {
            _state.update { it.copy(statusMessage = "未在本地曲库中找到该书签对应的歌曲") }
            return
        }
        playTrack(bookmark.trackId)
        seekTo(bookmark.timeMs)
        openNowPlaying(true)
    }

    fun toggleGalleryFavorite(itemId: String) {
        val item = _state.value.galleryItems.firstOrNull { it.id == itemId } ?: return
        repository.upsertGalleryItem(item.copy(favorite = !item.favorite))
        _state.update { it.copy(galleryItems = repository.loadGalleryItems()) }
    }

    fun importGalleryImage(title: String, uri: String) {
        val item = GalleryItem(
            id = "user-${UUID.randomUUID()}",
            title = title.substringBeforeLast('.').ifBlank { "我的收藏" },
            subtitle = "本地收藏图片",
            category = "我的收藏",
            imageUri = uri,
            favorite = true,
        )
        repository.upsertGalleryItem(item)
        _state.update { it.copy(galleryItems = repository.loadGalleryItems(), statusMessage = "已添加到画廊收藏") }
    }

    fun searchOnlineLyricsForCurrent() {
        val track = _state.value.currentTrack ?: return
        _state.update { it.copy(onlineLyricLoading = true, onlineLyricResults = emptyList()) }
        val officialCandidates = mutableListOf<OnlineLyricCandidate>()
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
                )
            }
        }
        val lrclibResults = runCatching { onlineLyricsService.search(track.title, track.artist) }.getOrDefault(emptyList())
        val results = officialCandidates + lrclibResults
        _state.update {
            it.copy(
                onlineLyricLoading = false,
                onlineLyricResults = results,
                statusMessage = if (results.isEmpty()) "未找到在线歌词候选" else "找到 ${results.size} 条在线歌词",
            )
        }
    }

    fun applyOnlineLyricCandidate(candidate: OnlineLyricCandidate) {
        val raw = candidate.syncedLrc.ifBlank { candidate.plainLyrics }
        if (raw.isBlank()) return
        val trackId = _state.value.currentTrackId ?: return
        val existing = repository.loadLyrics(trackId) ?: LyricsData(trackId = trackId)
        val parsedOrig = LyricsParser.parse(raw)
        val parsedTrans = if (candidate.translationLrc.isNotBlank()) LyricsParser.parse(candidate.translationLrc) else existing.translationLines
        val parsedRomaji = if (candidate.romajiLrc.isNotBlank()) LyricsParser.parse(candidate.romajiLrc) else existing.romajiLines
        val updated = existing.copy(
            rawLrc = raw,
            lines = parsedOrig,
            rawTranslation = candidate.translationLrc.ifBlank { existing.rawTranslation },
            translationLines = parsedTrans,
            rawRomaji = candidate.romajiLrc.ifBlank { existing.rawRomaji },
            romajiLines = parsedRomaji,
        )
        repository.saveLyrics(updated)
        _state.update {
            it.copy(
                currentLyrics = updated,
                onlineLyricResults = emptyList(),
                statusMessage = "已导入歌词（${parsedOrig.size} 行）",
            )
        }
    }

    fun adjustLyricsOffset(deltaMs: Long) {
        val current = _state.value.currentLyrics ?: return
        val updated = current.copy(offsetMs = current.offsetMs + deltaMs)
        repository.saveLyrics(updated)
        _state.update { it.copy(currentLyrics = updated) }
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

    fun loadLyricsForTrack(trackId: String): LyricsData? = repository.loadLyrics(trackId)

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
        if (platform == OnlinePlatform.NETEASE && cookie.isNotBlank()) {
            val profile = runCatching { onlineMusicService.verifyNeteaseAccount() }.getOrNull()
            if (profile != null) {
                resolvedNick = if (profile.vipType > 0) "${profile.nickname} (VIP)" else profile.nickname
                credentialStore.saveCredential(platform, cookie, resolvedNick, customApiBaseUrl)
                loadedUserPlaylists = runCatching { onlineMusicService.fetchNeteaseUserPlaylists(profile.userId) }.getOrDefault(emptyList())
            }
        }
        _state.update { current ->
            val mergedPlaylists = if (loadedUserPlaylists.isNotEmpty()) {
                loadedUserPlaylists + current.onlinePlaylists.filter { old -> loadedUserPlaylists.none { it.id == old.id } }
            } else {
                current.onlinePlaylists
            }
            current.copy(
                onlineAccounts = credentialStore.loadAccountStates(),
                onlinePlaylists = mergedPlaylists,
                statusMessage = if (resolvedNick.isNotBlank()) "${platform.label} 已登录：$resolvedNick" else "${platform.label} 凭据已加密保存",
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

    fun startQrLogin(platform: OnlinePlatform) {
        _state.update {
            it.copy(qrLoginSession = QrLoginSession(platform = platform, status = QrLoginStatus.LOADING))
        }
        val created = runCatching { onlineMusicService.createQrLogin(platform) }.getOrNull()
        _state.update { current ->
            if (current.qrLoginSession?.platform != platform) return@update current
            current.copy(
                qrLoginSession = created ?: QrLoginSession(platform = platform, status = QrLoginStatus.ERROR),
            )
        }
    }

    fun pollQrLoginOnce() {
        val session = _state.value.qrLoginSession ?: return
        if (session.sessionKey.isBlank()) return
        if (session.status != QrLoginStatus.WAITING_SCAN && session.status != QrLoginStatus.SCANNED_CONFIRM) return
        val result = runCatching { onlineMusicService.pollQrLogin(session) }.getOrNull() ?: return
        val latest = _state.value.qrLoginSession ?: return
        if (latest.sessionKey != session.sessionKey) return

        if (result.status == QrLoginStatus.CONFIRMED && result.cookie.isNotBlank()) {
            val existingBaseUrl = _state.value.onlineAccounts[session.platform]?.customApiBaseUrl.orEmpty()
            _state.update { it.copy(qrLoginSession = null) }
            saveOnlineCredential(
                platform = session.platform,
                cookie = result.cookie,
                nickname = result.nickname.ifBlank { latest.nickname },
                customApiBaseUrl = existingBaseUrl,
            )
            return
        }

        _state.update { current ->
            if (current.qrLoginSession?.sessionKey != session.sessionKey) return@update current
            current.copy(
                qrLoginSession = current.qrLoginSession.copy(
                    status = result.status,
                    nickname = result.nickname.ifBlank { current.qrLoginSession.nickname },
                    message = result.message,
                ),
            )
        }
    }

    fun cancelQrLogin() {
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
        val cleanId = playlistId.trim()
        if (cleanId.isEmpty()) return
        val platform = _state.value.onlineActivePlatform
        _state.update { it.copy(onlineLoading = true) }
        val summary = runCatching { onlineMusicService.fetchPlaylist(platform, cleanId) }.getOrNull()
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
        val existingById = _state.value.tracks.associateBy { it.id }
        val now = System.currentTimeMillis()
        val toUpsert = mutableListOf<MediaTrack>()
        val addedTrackIds = mutableListOf<String>()
        resolvedSummary.tracks.forEachIndexed { index, online ->
            val prev = existingById[online.id]
            val localTrack = MediaTrack(
                id = online.id,
                title = online.title,
                artist = online.artist,
                album = online.album,
                uri = online.streamUrl.ifBlank { "online://${online.platform.name.lowercase()}/${online.remoteId}" },
                durationMs = online.durationMs,
                liked = prev?.liked ?: false,
                releaseId = CatalogData.matchReleaseId(online.title, online.album),
                coverUrl = online.coverUrl.ifBlank { prev?.coverUrl.orEmpty() },
                addedAtMs = prev?.addedAtMs ?: (now + index),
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
            name = "${resolvedSummary.name} (${resolvedSummary.platform.shortLabel})",
            description = "导入自${resolvedSummary.platform.label}",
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

    fun playOnlineTrackWithFailover(
        track: OnlineTrack,
        excludePlatforms: Set<OnlinePlatform> = emptySet(),
        queueOverride: List<String>? = null,
    ) {
        val current = _state.value
        val resolution = MultiPlatformOnlineMusicService.resolveWithFailover(
            service = onlineMusicService,
            track = track,
            accounts = current.onlineAccounts,
            preferredOrder = current.sourcePriority,
            respectUserOrder = current.respectUserSourceOrder,
            excludePlatforms = excludePlatforms,
        )
        if (resolution == null) {
            _state.update { it.copy(statusMessage = "三平台均暂不可播，请检查账号凭据或自定义 API") }
            return
        }
        val resolved = resolution.track
        val prev = current.tracks.firstOrNull { it.id == resolved.id }
        val mediaTrack = MediaTrack(
            id = resolved.id,
            title = resolved.title,
            artist = resolved.artist,
            album = resolved.album,
            uri = resolution.streamUrl,
            durationMs = resolved.durationMs,
            liked = prev?.liked ?: false,
            releaseId = CatalogData.matchReleaseId(resolved.title, resolved.album),
            coverUrl = resolved.coverUrl.ifBlank { track.coverUrl }.ifBlank { prev?.coverUrl.orEmpty() },
            addedAtMs = prev?.addedAtMs ?: System.currentTimeMillis(),
        )
        repository.upsertTrack(mediaTrack)
        val refreshed = repository.loadTracks()

        // Auto-load official platform lyrics (original + translation + romaji), with LRCLIB fallback
        var lyrics = repository.loadLyrics(mediaTrack.id)
        if (lyrics == null || lyrics.lines.isEmpty()) {
            lyrics = fetchAndSaveOfficialLyrics(mediaTrack.id, resolved) ?: lyrics
        }

        engine.loadAndPlay(mediaTrack)
        val notice = if (resolution.fallbackFrom != null) {
            "${resolution.fallbackFrom.shortLabel}受限，已自动切源至 ${resolution.resolvedPlatform.shortLabel}"
        } else {
            "正在通过 ${resolution.resolvedPlatform.shortLabel} 播放《${resolved.title}》"
        }
        val nextQueue = queueOverride?.takeIf { it.isNotEmpty() } ?: refreshed.map { t -> t.id }
        _state.update {
            it.copy(
                tracks = refreshed,
                currentTrackId = mediaTrack.id,
                queueIds = nextQueue,
                isPlaying = true,
                positionMs = 0L,
                durationMs = mediaTrack.durationMs,
                currentLyrics = lyrics,
                onlineLyricResults = emptyList(),
                activeOnlinePlatform = resolution.resolvedPlatform,
                statusMessage = notice,
            )
        }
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

    private fun fetchAndSaveOfficialLyrics(trackId: String, onlineTrack: OnlineTrack): LyricsData? {
        val official = runCatching { onlineMusicService.fetchTrackLyrics(onlineTrack) }.getOrNull()
        if (official != null && !official.isEmpty) {
            val origLines = LyricsParser.parse(official.lrc)
            val transLines = if (official.translationLrc.isNotBlank()) LyricsParser.parse(official.translationLrc) else emptyList()
            val romajiLines = if (official.romajiLrc.isNotBlank()) LyricsParser.parse(official.romajiLrc) else emptyList()
            if (origLines.isNotEmpty()) {
                val data = LyricsData(
                    trackId = trackId,
                    offsetMs = 0L,
                    rawLrc = official.lrc,
                    lines = origLines,
                    rawTranslation = official.translationLrc,
                    translationLines = transLines,
                    rawRomaji = official.romajiLrc,
                    romajiLines = romajiLines,
                )
                repository.saveLyrics(data)
                return data
            }
        }
        val fallback = runCatching { onlineLyricsService.search(onlineTrack.title, onlineTrack.artist).firstOrNull() }.getOrNull()
        val rawFallback = fallback?.syncedLrc?.ifBlank { fallback.plainLyrics }.orEmpty()
        if (rawFallback.isNotBlank()) {
            val lines = LyricsParser.parse(rawFallback)
            if (lines.isNotEmpty()) {
                val data = LyricsData(trackId = trackId, offsetMs = 0L, rawLrc = rawFallback, lines = lines)
                repository.saveLyrics(data)
                return data
            }
        }
        return null
    }

    fun switchCurrentTrackSource() {
        val track = _state.value.currentTrack ?: return
        val currentPlatform = _state.value.activeOnlinePlatform ?: OnlinePlatform.NETEASE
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
        playOnlineTrackWithFailover(onlineStub, excludePlatforms = setOf(currentPlatform))
    }
}
