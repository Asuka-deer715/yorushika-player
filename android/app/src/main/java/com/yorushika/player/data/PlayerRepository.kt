package com.yorushika.player.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import com.yorushika.player.core.AudioQuality
import com.yorushika.player.core.CreativeState
import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.CatalogViewMode
import com.yorushika.player.core.CustomHomeCover
import com.yorushika.player.core.GalleryItem
import com.yorushika.player.core.GalleryRoom
import com.yorushika.player.core.LyricBookmark
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.MvItem
import com.yorushika.player.core.OnlineLinkPlatform
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.PlaybackScene
import com.yorushika.player.core.Playlist
import com.yorushika.player.core.SavedOnlineLink
import com.yorushika.player.core.SeekThumbPreset
import com.yorushika.player.core.StoryData
import com.yorushika.player.core.StoryUnlockRecord
import com.yorushika.player.core.ThemePreset
import org.json.JSONArray
import org.json.JSONObject

interface PlayerRepository {
    fun loadTracks(): List<MediaTrack>
    fun upsertTrack(track: MediaTrack)
    fun upsertTracks(tracks: List<MediaTrack>) = tracks.forEach(::upsertTrack)
    fun deleteTrack(trackId: String)
    fun deleteTracks(ids: Set<String>) = ids.forEach(::deleteTrack)
    fun loadPlaylists(): List<Playlist>
    fun upsertPlaylist(playlist: Playlist)
    fun deletePlaylist(playlistId: String)
    fun loadLyrics(trackId: String): LyricsData?
    fun saveLyrics(lyrics: LyricsData)
    fun loadBookmarks(): List<LyricBookmark>
    fun upsertBookmark(bookmark: LyricBookmark)
    fun deleteBookmark(bookmarkId: String)
    fun loadUnlockedChapters(): Set<String>
    fun unlockChapter(chapterId: String)
    fun loadGalleryItems(): List<GalleryItem>
    fun upsertGalleryItem(item: GalleryItem)
    fun deleteGalleryItem(itemId: String)
    fun loadThemePreset(): ThemePreset
    fun saveThemePreset(preset: ThemePreset)
    fun loadPlaybackMode(): PlaybackMode
    fun savePlaybackMode(mode: PlaybackMode)
    fun loadRememberProgress(): Boolean
    fun saveRememberProgress(enabled: Boolean)
    fun loadPortraitDefaultPage(): String
    fun savePortraitDefaultPage(value: String)
    fun loadLyricFontScale(): String
    fun saveLyricFontScale(value: String)
    fun loadLastPlayback(): Pair<String?, Long>
    fun saveLastPlayback(trackId: String?, positionMs: Long)
    fun loadMvItems(): List<MvItem>
    fun upsertMvItem(item: MvItem)
    fun deleteMvItem(mvId: String)
    fun loadAppLanguage(): AppLanguage
    fun saveAppLanguage(language: AppLanguage)
    fun loadThemeEffectsEnabled(): Boolean
    fun saveThemeEffectsEnabled(enabled: Boolean)
    fun loadPlaybackScene(): PlaybackScene
    fun savePlaybackScene(scene: PlaybackScene)
    fun loadCatalogViewMode(): CatalogViewMode
    fun saveCatalogViewMode(mode: CatalogViewMode)
    fun loadSourcePriority(): List<OnlinePlatform>
    fun saveSourcePriority(order: List<OnlinePlatform>)
    fun loadRespectUserSourceOrder(): Boolean
    fun saveRespectUserSourceOrder(respect: Boolean)
    fun loadCachedLyricsByTitle(artist: String, title: String): LyricsData? = null
    fun saveCachedLyricsByTitle(artist: String, title: String, lyrics: LyricsData) = Unit
    fun loadVolumeState(): Triple<Float, Boolean, Float> = Triple(0.75f, false, 0.75f)
    fun saveVolumeState(volume: Float, muted: Boolean, lastPositive: Float) = Unit
    fun loadLyricVisibility(): Triple<Boolean, Boolean, Boolean> = Triple(true, true, true)
    fun saveLyricVisibility(showLyrics: Boolean, showTranslation: Boolean, showRomaji: Boolean) = Unit
    fun loadAudioQuality(): AudioQuality = AudioQuality.HIGH
    fun saveAudioQuality(quality: AudioQuality) = Unit
    fun loadLastQueueIds(): List<String> = emptyList()
    fun saveLastQueueIds(ids: List<String>) = Unit
    fun loadFavoriteReleaseIds(): Set<String> = emptySet()
    fun saveFavoriteReleaseIds(ids: Set<String>) = Unit
    fun loadManualCatalogAssignments(): Map<String, String> = emptyMap()
    fun saveManualCatalogAssignments(map: Map<String, String>) = Unit
    fun loadCatalogExclusions(): Set<String> = emptySet()
    fun saveCatalogExclusions(keys: Set<String>) = Unit
    fun loadCatalogTrackMvLinks(): Map<String, String> = emptyMap()
    fun saveCatalogTrackMvLinks(links: Map<String, String>) = Unit
    fun loadStoryUnlockRecords(): Map<String, StoryUnlockRecord> = emptyMap()
    fun saveStoryUnlockRecord(record: StoryUnlockRecord) = Unit
    fun resetStoryUnlockProgress() = Unit
    fun loadTheme451Unlocked(): Boolean = false
    fun saveTheme451Unlocked(unlocked: Boolean) = Unit
    fun loadSeekThumbPreset(): SeekThumbPreset = SeekThumbPreset.DEFAULT_DOT
    fun saveSeekThumbPreset(preset: SeekThumbPreset) = Unit
    fun loadSeekCustomColors(): Pair<String, String> = "" to ""
    fun saveSeekCustomColors(playedHex: String, remainingHex: String) = Unit

    // Wave 3B persistence
    fun loadCreativeState(): CreativeState = CreativeState()
    fun saveCreativeState(value: CreativeState) = Unit
    fun loadDefaultArtistPrefix(): String = "ヨルシカ"
    fun saveDefaultArtistPrefix(prefix: String) = Unit
    fun loadHomeCoverCarouselEnabled(): Boolean = true
    fun saveHomeCoverCarouselEnabled(enabled: Boolean) = Unit
    fun loadHiddenHomeCoverIds(): Set<String> = emptySet()
    fun saveHiddenHomeCoverIds(ids: Set<String>) = Unit
    fun loadCustomHomeCovers(): List<CustomHomeCover> = emptyList()
    fun saveCustomHomeCovers(covers: List<CustomHomeCover>) = Unit
    fun loadUserAvatarUri(): String = ""
    fun saveUserAvatarUri(uri: String) = Unit
    fun loadUserDisplayName(): String = "Yorushika"
    fun saveUserDisplayName(name: String) = Unit
    fun loadSavedOnlineLinks(): List<SavedOnlineLink> = emptyList()
    fun saveSavedOnlineLinks(links: List<SavedOnlineLink>) = Unit
}

internal fun normalizeLyricsCacheKey(artist: String, title: String): String {
    val cleanArtist = artist.trim().lowercase().replace(Regex("\\s+"), " ")
    val cleanTitle = title.trim().lowercase().replace(Regex("\\s+"), " ")
    return "$cleanArtist::$cleanTitle"
}

class InMemoryPlayerRepository(
    initialTracks: List<MediaTrack> = emptyList(),
    initialPlaylists: List<Playlist> = emptyList(),
    initialLyrics: Map<String, LyricsData> = emptyMap(),
    initialBookmarks: List<LyricBookmark> = emptyList(),
    initialGallery: List<GalleryItem> = StoryData.defaultOfficialGallery,
) : PlayerRepository {
    private val tracks = initialTracks.associateBy { it.id }.toMutableMap()
    private val playlists = initialPlaylists.associateBy { it.id }.toMutableMap()
    private val lyrics = initialLyrics.toMutableMap()
    private val lyricsByTitleCache = mutableMapOf<String, LyricsData>()
    private val bookmarks = initialBookmarks.associateBy { it.id }.toMutableMap()
    private val unlockedChapters = mutableSetOf<String>()
    private val gallery = initialGallery.associateBy { it.id }.toMutableMap()
    private val mvs = mutableMapOf<String, MvItem>()
    private var theme = ThemePreset.DEFAULT
    private var appLanguage = AppLanguage.ZH_CN
    private var themeEffectsEnabled = true
    private var playbackScene = PlaybackScene.RAIN
    private var catalogViewMode = CatalogViewMode.LIST
    private var sourcePriority = listOf(OnlinePlatform.NETEASE, OnlinePlatform.QQ, OnlinePlatform.KUGOU)
    private var respectUserSourceOrder = true
    private var mode = PlaybackMode.REPEAT_ALL
    private var rememberProgress = true
    private var portraitDefaultPage = "自动"
    private var lyricFontScale = "标准"
    private var lastTrackId: String? = null
    private var lastPositionMs: Long = 0L
    private var lastQueueIds: List<String> = emptyList()
    private var volumeState: Triple<Float, Boolean, Float> = Triple(0.75f, false, 0.75f)
    private var lyricVisibility: Triple<Boolean, Boolean, Boolean> = Triple(true, true, true)
    private var audioQuality: AudioQuality = AudioQuality.HIGH
    private var favoriteReleaseIds: Set<String> = emptySet()
    private var manualCatalogAssignments: Map<String, String> = emptyMap()
    private var catalogExclusions: Set<String> = emptySet()
    private var catalogTrackMvLinks: Map<String, String> = emptyMap()
    private val storyUnlockRecords = mutableMapOf<String, StoryUnlockRecord>()
    private var theme451Unlocked = false
    private var seekThumbPreset = SeekThumbPreset.DEFAULT_DOT
    private var seekCustomColors: Pair<String, String> = "" to ""
    private var defaultArtistPrefix = "ヨルシカ"
    private var homeCoverCarouselEnabled = true
    private var hiddenHomeCoverIds: Set<String> = emptySet()
    private var customHomeCovers: List<CustomHomeCover> = emptyList()
    private var userAvatarUri = ""
    private var userDisplayName = "Yorushika"
    private var savedOnlineLinks: List<SavedOnlineLink> = emptyList()

    override fun loadTracks(): List<MediaTrack> = tracks.values.sortedBy { it.addedAtMs }
    override fun upsertTrack(track: MediaTrack) { tracks[track.id] = track }
    override fun deleteTrack(trackId: String) {
        tracks.remove(trackId)
        playlists.replaceAll { _, p -> p.copy(trackIds = p.trackIds.filterNot { it == trackId }) }
    }

    override fun loadPlaylists(): List<Playlist> = playlists.values.sortedBy { it.createdAtMs }
    override fun upsertPlaylist(playlist: Playlist) { playlists[playlist.id] = playlist }
    override fun deletePlaylist(playlistId: String) { playlists.remove(playlistId) }
    override fun loadLyrics(trackId: String): LyricsData? = lyrics[trackId]
    override fun saveLyrics(lyrics: LyricsData) { this.lyrics[lyrics.trackId] = lyrics }
    override fun loadBookmarks(): List<LyricBookmark> = bookmarks.values.sortedByDescending { it.createdAtMs }
    override fun upsertBookmark(bookmark: LyricBookmark) { bookmarks[bookmark.id] = bookmark }
    override fun deleteBookmark(bookmarkId: String) { bookmarks.remove(bookmarkId) }
    override fun loadUnlockedChapters(): Set<String> = unlockedChapters.toSet()
    override fun unlockChapter(chapterId: String) { unlockedChapters += chapterId }
    override fun loadGalleryItems(): List<GalleryItem> = gallery.values.toList()
    override fun upsertGalleryItem(item: GalleryItem) { gallery[item.id] = item }
    override fun deleteGalleryItem(itemId: String) { gallery.remove(itemId) }
    override fun loadThemePreset(): ThemePreset = theme
    override fun saveThemePreset(preset: ThemePreset) { theme = preset }
    override fun loadPlaybackMode(): PlaybackMode = mode
    override fun savePlaybackMode(mode: PlaybackMode) { this.mode = mode }
    override fun loadRememberProgress(): Boolean = rememberProgress
    override fun saveRememberProgress(enabled: Boolean) { rememberProgress = enabled }
    override fun loadPortraitDefaultPage(): String = portraitDefaultPage
    override fun savePortraitDefaultPage(value: String) { portraitDefaultPage = value }
    override fun loadLyricFontScale(): String = lyricFontScale
    override fun saveLyricFontScale(value: String) { lyricFontScale = value }
    override fun loadLastPlayback(): Pair<String?, Long> = lastTrackId to lastPositionMs
    override fun saveLastPlayback(trackId: String?, positionMs: Long) {
        lastTrackId = trackId
        lastPositionMs = positionMs
    }
    override fun loadMvItems(): List<MvItem> = mvs.values.sortedByDescending { it.addedAtMs }
    override fun upsertMvItem(item: MvItem) { mvs[item.id] = item }
    override fun deleteMvItem(mvId: String) { mvs.remove(mvId) }
    override fun loadAppLanguage(): AppLanguage = appLanguage
    override fun saveAppLanguage(language: AppLanguage) { appLanguage = language }
    override fun loadThemeEffectsEnabled(): Boolean = themeEffectsEnabled
    override fun saveThemeEffectsEnabled(enabled: Boolean) { themeEffectsEnabled = enabled }
    override fun loadPlaybackScene(): PlaybackScene = playbackScene
    override fun savePlaybackScene(scene: PlaybackScene) { playbackScene = scene }
    override fun loadCatalogViewMode(): CatalogViewMode = catalogViewMode
    override fun saveCatalogViewMode(mode: CatalogViewMode) { catalogViewMode = mode }
    override fun loadSourcePriority(): List<OnlinePlatform> = sourcePriority
    override fun saveSourcePriority(order: List<OnlinePlatform>) { sourcePriority = order }
    override fun loadRespectUserSourceOrder(): Boolean = respectUserSourceOrder
    override fun saveRespectUserSourceOrder(respect: Boolean) { respectUserSourceOrder = respect }
    override fun loadCachedLyricsByTitle(artist: String, title: String): LyricsData? =
        lyricsByTitleCache[normalizeLyricsCacheKey(artist, title)]
    override fun saveCachedLyricsByTitle(artist: String, title: String, lyrics: LyricsData) {
        lyricsByTitleCache[normalizeLyricsCacheKey(artist, title)] = lyrics.copy(offsetMs = 0L)
    }
    override fun loadVolumeState(): Triple<Float, Boolean, Float> = volumeState
    override fun saveVolumeState(volume: Float, muted: Boolean, lastPositive: Float) {
        volumeState = Triple(volume, muted, lastPositive)
    }
    override fun loadLyricVisibility(): Triple<Boolean, Boolean, Boolean> = lyricVisibility
    override fun saveLyricVisibility(showLyrics: Boolean, showTranslation: Boolean, showRomaji: Boolean) {
        lyricVisibility = Triple(showLyrics, showTranslation, showRomaji)
    }
    override fun loadAudioQuality(): AudioQuality = audioQuality
    override fun saveAudioQuality(quality: AudioQuality) { audioQuality = quality }
    override fun loadLastQueueIds(): List<String> = lastQueueIds
    override fun saveLastQueueIds(ids: List<String>) { lastQueueIds = ids.take(1000) }
    override fun loadFavoriteReleaseIds(): Set<String> = favoriteReleaseIds
    override fun saveFavoriteReleaseIds(ids: Set<String>) { favoriteReleaseIds = ids }
    override fun loadManualCatalogAssignments(): Map<String, String> = manualCatalogAssignments
    override fun saveManualCatalogAssignments(map: Map<String, String>) { manualCatalogAssignments = map }
    override fun loadCatalogExclusions(): Set<String> = catalogExclusions
    override fun saveCatalogExclusions(keys: Set<String>) { catalogExclusions = keys }
    override fun loadCatalogTrackMvLinks(): Map<String, String> = catalogTrackMvLinks
    override fun saveCatalogTrackMvLinks(links: Map<String, String>) { catalogTrackMvLinks = links }
    override fun loadStoryUnlockRecords(): Map<String, StoryUnlockRecord> = storyUnlockRecords.toMap()
    override fun saveStoryUnlockRecord(record: StoryUnlockRecord) {
        unlockedChapters += record.chapterId
        storyUnlockRecords[record.chapterId] = record
    }
    override fun resetStoryUnlockProgress() {
        unlockedChapters.clear()
        storyUnlockRecords.clear()
    }
    override fun loadTheme451Unlocked(): Boolean = theme451Unlocked
    override fun saveTheme451Unlocked(unlocked: Boolean) { theme451Unlocked = unlocked }
    override fun loadSeekThumbPreset(): SeekThumbPreset = seekThumbPreset
    override fun saveSeekThumbPreset(preset: SeekThumbPreset) { seekThumbPreset = preset }
    override fun loadSeekCustomColors(): Pair<String, String> = seekCustomColors
    override fun saveSeekCustomColors(playedHex: String, remainingHex: String) {
        seekCustomColors = playedHex to remainingHex
    }
    private var creativeState = CreativeState()
    override fun loadCreativeState() = creativeState
    override fun saveCreativeState(value: CreativeState) { creativeState = value }

    override fun loadDefaultArtistPrefix(): String = defaultArtistPrefix
    override fun saveDefaultArtistPrefix(prefix: String) { defaultArtistPrefix = prefix }
    override fun loadHomeCoverCarouselEnabled(): Boolean = homeCoverCarouselEnabled
    override fun saveHomeCoverCarouselEnabled(enabled: Boolean) { homeCoverCarouselEnabled = enabled }
    override fun loadHiddenHomeCoverIds(): Set<String> = hiddenHomeCoverIds
    override fun saveHiddenHomeCoverIds(ids: Set<String>) { hiddenHomeCoverIds = ids }
    override fun loadCustomHomeCovers(): List<CustomHomeCover> = customHomeCovers
    override fun saveCustomHomeCovers(covers: List<CustomHomeCover>) { customHomeCovers = covers }
    override fun loadUserAvatarUri(): String = userAvatarUri
    override fun saveUserAvatarUri(uri: String) { userAvatarUri = uri }
    override fun loadUserDisplayName(): String = userDisplayName
    override fun saveUserDisplayName(name: String) { userDisplayName = name }
    override fun loadSavedOnlineLinks(): List<SavedOnlineLink> = savedOnlineLinks
    override fun saveSavedOnlineLinks(links: List<SavedOnlineLink>) { savedOnlineLinks = links }
}

class SqlitePlayerRepository(context: Context) :
    SQLiteOpenHelper(context.applicationContext, "yorushika_android.db", null, 6),
    PlayerRepository {

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE tracks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                artist TEXT NOT NULL,
                album TEXT NOT NULL,
                uri TEXT NOT NULL,
                duration_ms INTEGER NOT NULL,
                liked INTEGER NOT NULL DEFAULT 0,
                release_id TEXT,
                added_at_ms INTEGER NOT NULL,
                cover_url TEXT NOT NULL DEFAULT '',
                play_count INTEGER NOT NULL DEFAULT 0,
                last_played_at_ms INTEGER NOT NULL DEFAULT 0
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE playlists (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL,
                track_ids TEXT NOT NULL,
                created_at_ms INTEGER NOT NULL,
                cover_url TEXT NOT NULL DEFAULT ''
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE lyrics (
                track_id TEXT PRIMARY KEY,
                offset_ms INTEGER NOT NULL DEFAULT 0,
                raw_lrc TEXT NOT NULL,
                raw_translation TEXT NOT NULL DEFAULT '',
                raw_romaji TEXT NOT NULL DEFAULT ''
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE prefs (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """.trimIndent(),
        )
        createV2Tables(db)
    }

    private fun createV2Tables(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS bookmarks (
                id TEXT PRIMARY KEY,
                track_id TEXT NOT NULL,
                track_title TEXT NOT NULL,
                artist TEXT NOT NULL,
                line_text TEXT NOT NULL,
                time_ms INTEGER NOT NULL,
                created_at_ms INTEGER NOT NULL
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS unlocked_chapters (
                chapter_id TEXT PRIMARY KEY
            )
            """.trimIndent(),
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS gallery_items (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                subtitle TEXT NOT NULL,
                category TEXT NOT NULL,
                cover_key TEXT,
                image_uri TEXT,
                release_id TEXT,
                favorite INTEGER NOT NULL DEFAULT 0
            )
            """.trimIndent(),
        )
        createV3Tables(db)
    }

    private fun createV3Tables(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS mv_items (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                uri TEXT NOT NULL,
                linked_track_id TEXT,
                added_at_ms INTEGER NOT NULL,
                lyrics_offset_ms INTEGER NOT NULL DEFAULT 0
            )
            """.trimIndent(),
        )
        createV5Tables(db)
    }

    private fun createV5Tables(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS lyrics_cache (
                norm_key TEXT PRIMARY KEY,
                raw_lrc TEXT NOT NULL,
                raw_translation TEXT NOT NULL DEFAULT '',
                raw_romaji TEXT NOT NULL DEFAULT ''
            )
            """.trimIndent(),
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion < 2) {
            runCatching { db.execSQL("ALTER TABLE lyrics ADD COLUMN raw_translation TEXT NOT NULL DEFAULT ''") }
            runCatching { db.execSQL("ALTER TABLE lyrics ADD COLUMN raw_romaji TEXT NOT NULL DEFAULT ''") }
            createV2Tables(db)
        }
        if (oldVersion < 3) {
            createV3Tables(db)
        }
        if (oldVersion < 4) {
            runCatching { db.execSQL("ALTER TABLE tracks ADD COLUMN cover_url TEXT NOT NULL DEFAULT ''") }
            runCatching { db.execSQL("ALTER TABLE playlists ADD COLUMN cover_url TEXT NOT NULL DEFAULT ''") }
        }
        if (oldVersion < 5) {
            runCatching { db.execSQL("ALTER TABLE tracks ADD COLUMN play_count INTEGER NOT NULL DEFAULT 0") }
            runCatching { db.execSQL("ALTER TABLE tracks ADD COLUMN last_played_at_ms INTEGER NOT NULL DEFAULT 0") }
            runCatching { db.execSQL("ALTER TABLE mv_items ADD COLUMN lyrics_offset_ms INTEGER NOT NULL DEFAULT 0") }
            createV5Tables(db)
        }
    }

    override fun loadTracks(): List<MediaTrack> {
        val list = mutableListOf<MediaTrack>()
        readableDatabase.rawQuery(
            "SELECT id, title, artist, album, uri, duration_ms, liked, release_id, added_at_ms, cover_url, play_count, last_played_at_ms FROM tracks ORDER BY added_at_ms ASC",
            null,
        ).use { c ->
            while (c.moveToNext()) {
                list += MediaTrack(
                    id = c.getString(0),
                    title = c.getString(1),
                    artist = c.getString(2),
                    album = c.getString(3),
                    uri = c.getString(4),
                    durationMs = c.getLong(5),
                    liked = c.getInt(6) != 0,
                    releaseId = c.getString(7),
                    addedAtMs = c.getLong(8),
                    coverUrl = c.getString(9).orEmpty(),
                    playCount = c.getInt(10),
                    lastPlayedAtMs = c.getLong(11),
                )
            }
        }
        return list
    }

    override fun upsertTrack(track: MediaTrack) {
        val values = trackContentValues(track)
        writableDatabase.insertWithOnConflict("tracks", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun upsertTracks(tracks: List<MediaTrack>) {
        if (tracks.isEmpty()) return
        val db = writableDatabase
        db.beginTransaction()
        try {
            for (track in tracks) {
                db.insertWithOnConflict("tracks", null, trackContentValues(track), SQLiteDatabase.CONFLICT_REPLACE)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private fun trackContentValues(track: MediaTrack): ContentValues = ContentValues().apply {
        put("id", track.id)
        put("title", track.title)
        put("artist", track.artist)
        put("album", track.album)
        put("uri", track.uri)
        put("duration_ms", track.durationMs)
        put("liked", if (track.liked) 1 else 0)
        put("release_id", track.releaseId)
        put("added_at_ms", track.addedAtMs)
        put("cover_url", track.coverUrl)
        put("play_count", track.playCount)
        put("last_played_at_ms", track.lastPlayedAtMs)
    }

    override fun deleteTrack(trackId: String) = deleteTracks(setOf(trackId))

    override fun deleteTracks(ids: Set<String>) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            ids.forEach { db.delete("tracks", "id = ?", arrayOf(it)) }
            for (playlist in loadPlaylists()) {
                if (playlist.trackIds.any { it in ids }) {
                    upsertPlaylist(playlist.copy(trackIds = playlist.trackIds.filterNot { it in ids }))
                }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    override fun loadPlaylists(): List<Playlist> {
        val list = mutableListOf<Playlist>()
        readableDatabase.rawQuery(
            "SELECT id, name, description, track_ids, created_at_ms, cover_url FROM playlists ORDER BY created_at_ms ASC",
            null,
        ).use { c ->
            while (c.moveToNext()) {
                val rawIds = c.getString(3)
                list += Playlist(
                    id = c.getString(0),
                    name = c.getString(1),
                    description = c.getString(2),
                    trackIds = if (rawIds.isBlank()) emptyList() else rawIds.split(","),
                    createdAtMs = c.getLong(4),
                    coverUrl = c.getString(5).orEmpty(),
                )
            }
        }
        return list
    }

    override fun upsertPlaylist(playlist: Playlist) {
        val values = ContentValues().apply {
            put("id", playlist.id)
            put("name", playlist.name)
            put("description", playlist.description)
            put("track_ids", playlist.trackIds.joinToString(","))
            put("created_at_ms", playlist.createdAtMs)
            put("cover_url", playlist.coverUrl)
        }
        writableDatabase.insertWithOnConflict("playlists", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun deletePlaylist(playlistId: String) {
        writableDatabase.delete("playlists", "id = ?", arrayOf(playlistId))
    }

    override fun loadLyrics(trackId: String): LyricsData? {
        readableDatabase.rawQuery(
            "SELECT offset_ms, raw_lrc, raw_translation, raw_romaji FROM lyrics WHERE track_id = ?",
            arrayOf(trackId),
        ).use { c ->
            if (!c.moveToFirst()) return null
            val offsetMs = c.getLong(0)
            val raw = c.getString(1)
            val rawTrans = c.getString(2)
            val rawRomaji = c.getString(3)
            return LyricsData(
                trackId = trackId,
                offsetMs = offsetMs,
                rawLrc = raw,
                lines = LyricsParser.parse(raw),
                rawTranslation = rawTrans,
                translationLines = LyricsParser.parse(rawTrans),
                rawRomaji = rawRomaji,
                romajiLines = LyricsParser.parse(rawRomaji),
            )
        }
    }

    override fun saveLyrics(lyrics: LyricsData) {
        val values = ContentValues().apply {
            put("track_id", lyrics.trackId)
            put("offset_ms", lyrics.offsetMs)
            put("raw_lrc", lyrics.rawLrc)
            put("raw_translation", lyrics.rawTranslation)
            put("raw_romaji", lyrics.rawRomaji)
        }
        writableDatabase.insertWithOnConflict("lyrics", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun loadBookmarks(): List<LyricBookmark> {
        val list = mutableListOf<LyricBookmark>()
        readableDatabase.rawQuery("SELECT * FROM bookmarks ORDER BY created_at_ms DESC", null).use { c ->
            while (c.moveToNext()) {
                list += LyricBookmark(
                    id = c.getString(0),
                    trackId = c.getString(1),
                    trackTitle = c.getString(2),
                    artist = c.getString(3),
                    lineText = c.getString(4),
                    timeMs = c.getLong(5),
                    createdAtMs = c.getLong(6),
                )
            }
        }
        return list
    }

    override fun upsertBookmark(bookmark: LyricBookmark) {
        val values = ContentValues().apply {
            put("id", bookmark.id)
            put("track_id", bookmark.trackId)
            put("track_title", bookmark.trackTitle)
            put("artist", bookmark.artist)
            put("line_text", bookmark.lineText)
            put("time_ms", bookmark.timeMs)
            put("created_at_ms", bookmark.createdAtMs)
        }
        writableDatabase.insertWithOnConflict("bookmarks", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun deleteBookmark(bookmarkId: String) {
        writableDatabase.delete("bookmarks", "id = ?", arrayOf(bookmarkId))
    }

    override fun loadUnlockedChapters(): Set<String> {
        val set = mutableSetOf<String>()
        readableDatabase.rawQuery("SELECT chapter_id FROM unlocked_chapters", null).use { c ->
            while (c.moveToNext()) set += c.getString(0)
        }
        return set
    }

    override fun unlockChapter(chapterId: String) {
        val values = ContentValues().apply { put("chapter_id", chapterId) }
        writableDatabase.insertWithOnConflict("unlocked_chapters", null, values, SQLiteDatabase.CONFLICT_IGNORE)
    }

    override fun loadGalleryItems(): List<GalleryItem> {
        val custom = mutableListOf<GalleryItem>()
        readableDatabase.rawQuery("SELECT * FROM gallery_items", null).use { c ->
            while (c.moveToNext()) {
                custom += GalleryItem(
                    id = c.getString(0),
                    title = c.getString(1),
                    subtitle = c.getString(2),
                    category = c.getString(3),
                    coverKey = c.getString(4),
                    imageUri = c.getString(5),
                    releaseId = c.getString(6),
                    favorite = c.getInt(7) != 0,
                )
            }
        }
        val customMap = custom.associateBy { it.id }
        val mergedOfficial = StoryData.defaultOfficialGallery.map { official ->
            val saved = customMap[official.id]
            if (saved != null) official.copy(favorite = saved.favorite) else official
        }
        val officialIds = StoryData.defaultOfficialGallery.map { it.id }.toSet()
        val userAdded = custom
            .filter { it.id !in officialIds }
            .map { item -> item.copy(room = GalleryRoom.FANART) }
        return mergedOfficial + userAdded
    }

    override fun upsertGalleryItem(item: GalleryItem) {
        val values = ContentValues().apply {
            put("id", item.id)
            put("title", item.title)
            put("subtitle", item.subtitle)
            put("category", item.category)
            put("cover_key", item.coverKey)
            put("image_uri", item.imageUri)
            put("release_id", item.releaseId)
            put("favorite", if (item.favorite) 1 else 0)
        }
        writableDatabase.insertWithOnConflict("gallery_items", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun deleteGalleryItem(itemId: String) {
        writableDatabase.delete("gallery_items", "id = ?", arrayOf(itemId))
    }

    private fun getPref(key: String): String? {
        readableDatabase.rawQuery("SELECT value FROM prefs WHERE key = ?", arrayOf(key)).use { c ->
            return if (c.moveToFirst()) c.getString(0) else null
        }
    }

    private fun setPref(key: String, value: String) {
        val values = ContentValues().apply {
            put("key", key)
            put("value", value)
        }
        writableDatabase.insertWithOnConflict("prefs", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun loadThemePreset(): ThemePreset =
        getPref("theme")
            ?.let { runCatching { ThemePreset.valueOf(it) }.getOrNull() }
            ?.let { ThemePreset.normalize(it) }
            ?: ThemePreset.DEFAULT

    override fun saveThemePreset(preset: ThemePreset) = setPref("theme", preset.name)

    override fun loadPlaybackMode(): PlaybackMode =
        getPref("playback_mode")?.let { runCatching { PlaybackMode.valueOf(it) }.getOrNull() } ?: PlaybackMode.REPEAT_ALL

    override fun savePlaybackMode(mode: PlaybackMode) = setPref("playback_mode", mode.name)

    override fun loadRememberProgress(): Boolean = getPref("remember_progress")?.toBooleanStrictOrNull() ?: true

    override fun saveRememberProgress(enabled: Boolean) = setPref("remember_progress", enabled.toString())

    override fun loadPortraitDefaultPage(): String = getPref("portrait_default_page") ?: "自动"

    override fun savePortraitDefaultPage(value: String) = setPref("portrait_default_page", value)

    override fun loadLyricFontScale(): String = getPref("lyric_font_scale") ?: "标准"

    override fun saveLyricFontScale(value: String) = setPref("lyric_font_scale", value)

    override fun loadLastPlayback(): Pair<String?, Long> {
        val trackId = getPref("last_track_id")?.takeIf { it.isNotBlank() }
        val pos = getPref("last_position_ms")?.toLongOrNull() ?: 0L
        return trackId to pos.coerceAtLeast(0L)
    }

    override fun saveLastPlayback(trackId: String?, positionMs: Long) {
        setPref("last_track_id", trackId.orEmpty())
        setPref("last_position_ms", positionMs.coerceAtLeast(0L).toString())
    }

    override fun loadMvItems(): List<MvItem> {
        val list = mutableListOf<MvItem>()
        readableDatabase.rawQuery("SELECT id, title, uri, linked_track_id, added_at_ms, lyrics_offset_ms FROM mv_items ORDER BY added_at_ms DESC", null).use { c ->
            while (c.moveToNext()) {
                list += MvItem(
                    id = c.getString(0),
                    title = c.getString(1),
                    uri = c.getString(2),
                    linkedTrackId = c.getString(3),
                    addedAtMs = c.getLong(4),
                    lyricsOffsetMs = c.getLong(5),
                )
            }
        }
        return list
    }

    override fun upsertMvItem(item: MvItem) {
        val values = ContentValues().apply {
            put("id", item.id)
            put("title", item.title)
            put("uri", item.uri)
            put("linked_track_id", item.linkedTrackId)
            put("added_at_ms", item.addedAtMs)
            put("lyrics_offset_ms", item.lyricsOffsetMs)
        }
        writableDatabase.insertWithOnConflict("mv_items", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun deleteMvItem(mvId: String) {
        writableDatabase.delete("mv_items", "id = ?", arrayOf(mvId))
    }

    override fun loadAppLanguage(): AppLanguage =
        getPref("app_language")?.let { runCatching { AppLanguage.valueOf(it) }.getOrNull() } ?: AppLanguage.ZH_CN

    override fun saveAppLanguage(language: AppLanguage) = setPref("app_language", language.name)

    override fun loadThemeEffectsEnabled(): Boolean =
        getPref("theme_effects_enabled")?.toBooleanStrictOrNull() ?: true

    override fun saveThemeEffectsEnabled(enabled: Boolean) =
        setPref("theme_effects_enabled", enabled.toString())

    override fun loadPlaybackScene(): PlaybackScene =
        getPref("playback_scene")?.let { runCatching { PlaybackScene.valueOf(it) }.getOrNull() } ?: PlaybackScene.RAIN

    override fun savePlaybackScene(scene: PlaybackScene) = setPref("playback_scene", scene.name)

    override fun loadCatalogViewMode(): CatalogViewMode =
        getPref("catalog_view_mode")?.let { runCatching { CatalogViewMode.valueOf(it) }.getOrNull() } ?: CatalogViewMode.LIST

    override fun saveCatalogViewMode(mode: CatalogViewMode) = setPref("catalog_view_mode", mode.name)

    override fun loadSourcePriority(): List<OnlinePlatform> {
        val raw = getPref("source_priority") ?: return listOf(OnlinePlatform.NETEASE, OnlinePlatform.QQ, OnlinePlatform.KUGOU)
        val parsed = raw.split(",").mapNotNull { runCatching { OnlinePlatform.valueOf(it.trim()) }.getOrNull() }
        val result = parsed.toMutableList()
        OnlinePlatform.entries.forEach { if (it !in result) result += it }
        return result
    }

    override fun saveSourcePriority(order: List<OnlinePlatform>) {
        setPref("source_priority", order.joinToString(",") { it.name })
    }

    override fun loadRespectUserSourceOrder(): Boolean =
        getPref("respect_user_source_order")?.toBooleanStrictOrNull() ?: true

    override fun saveRespectUserSourceOrder(respect: Boolean) =
        setPref("respect_user_source_order", respect.toString())

    override fun loadCachedLyricsByTitle(artist: String, title: String): LyricsData? {
        val key = normalizeLyricsCacheKey(artist, title)
        readableDatabase.rawQuery(
            "SELECT raw_lrc, raw_translation, raw_romaji FROM lyrics_cache WHERE norm_key = ?",
            arrayOf(key),
        ).use { c ->
            if (!c.moveToFirst()) return null
            val raw = c.getString(0)
            val rawTrans = c.getString(1)
            val rawRomaji = c.getString(2)
            return LyricsData(
                trackId = key,
                offsetMs = 0L,
                rawLrc = raw,
                lines = LyricsParser.parse(raw),
                rawTranslation = rawTrans,
                translationLines = LyricsParser.parse(rawTrans),
                rawRomaji = rawRomaji,
                romajiLines = LyricsParser.parse(rawRomaji),
            )
        }
    }

    override fun saveCachedLyricsByTitle(artist: String, title: String, lyrics: LyricsData) {
        if (lyrics.rawLrc.isBlank()) return
        val values = ContentValues().apply {
            put("norm_key", normalizeLyricsCacheKey(artist, title))
            put("raw_lrc", lyrics.rawLrc)
            put("raw_translation", lyrics.rawTranslation)
            put("raw_romaji", lyrics.rawRomaji)
        }
        writableDatabase.insertWithOnConflict("lyrics_cache", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    override fun loadVolumeState(): Triple<Float, Boolean, Float> {
        val volume = getPref("volume_level")?.toFloatOrNull()?.coerceIn(0f, 1f) ?: 0.75f
        val muted = getPref("volume_muted")?.toBooleanStrictOrNull() ?: false
        val lastPos = getPref("volume_last_positive")?.toFloatOrNull()?.coerceIn(0.05f, 1f) ?: 0.75f
        return Triple(volume, muted, lastPos)
    }

    override fun saveVolumeState(volume: Float, muted: Boolean, lastPositive: Float) {
        setPref("volume_level", volume.coerceIn(0f, 1f).toString())
        setPref("volume_muted", muted.toString())
        setPref("volume_last_positive", lastPositive.coerceIn(0.05f, 1f).toString())
    }

    override fun loadLyricVisibility(): Triple<Boolean, Boolean, Boolean> {
        val showLyrics = getPref("show_lyrics")?.toBooleanStrictOrNull() ?: true
        val showTrans = getPref("show_translation")?.toBooleanStrictOrNull() ?: true
        val showRomaji = getPref("show_romaji")?.toBooleanStrictOrNull() ?: true
        return Triple(showLyrics, showTrans, showRomaji)
    }

    override fun saveLyricVisibility(showLyrics: Boolean, showTranslation: Boolean, showRomaji: Boolean) {
        setPref("show_lyrics", showLyrics.toString())
        setPref("show_translation", showTranslation.toString())
        setPref("show_romaji", showRomaji.toString())
    }

    override fun loadAudioQuality(): AudioQuality = AudioQuality.fromName(getPref("audio_quality"))

    override fun saveAudioQuality(quality: AudioQuality) {
        setPref("audio_quality", quality.name)
    }

    override fun loadLastQueueIds(): List<String> {
        val raw = getPref("last_queue_ids") ?: return emptyList()
        return raw.split(",").filter { it.isNotBlank() }.take(1000)
    }

    override fun saveLastQueueIds(ids: List<String>) {
        setPref("last_queue_ids", ids.take(1000).joinToString(","))
    }

    override fun loadFavoriteReleaseIds(): Set<String> = loadStringSetPref("favorite_release_ids")

    override fun saveFavoriteReleaseIds(ids: Set<String>) = saveStringSetPref("favorite_release_ids", ids)

    override fun loadManualCatalogAssignments(): Map<String, String> = loadStringMapPref("manual_catalog_assignments")

    override fun saveManualCatalogAssignments(map: Map<String, String>) = saveStringMapPref("manual_catalog_assignments", map)

    override fun loadCatalogExclusions(): Set<String> = loadStringSetPref("catalog_exclusions")

    override fun saveCatalogExclusions(keys: Set<String>) = saveStringSetPref("catalog_exclusions", keys)

    override fun loadCatalogTrackMvLinks(): Map<String, String> = loadStringMapPref("catalog_track_mv_links")

    override fun saveCatalogTrackMvLinks(links: Map<String, String>) = saveStringMapPref("catalog_track_mv_links", links)

    override fun loadStoryUnlockRecords(): Map<String, StoryUnlockRecord> {
        val raw = getPref("story_unlock_records") ?: return emptyMap()
        return runCatching {
            val obj = JSONObject(raw)
            val result = mutableMapOf<String, StoryUnlockRecord>()
            val keys = obj.keys()
            while (keys.hasNext()) {
                val chapterId = keys.next()
                val item = obj.optJSONObject(chapterId) ?: continue
                result[chapterId] = StoryUnlockRecord(
                    chapterId = chapterId,
                    unlockedAt = item.optString("unlockedAt", ""),
                    triggerSongTitle = item.optString("triggerSongTitle", ""),
                )
            }
            result
        }.getOrDefault(emptyMap())
    }

    override fun saveStoryUnlockRecord(record: StoryUnlockRecord) {
        unlockChapter(record.chapterId)
        val current = loadStoryUnlockRecords().toMutableMap()
        current[record.chapterId] = record
        val obj = JSONObject()
        current.forEach { (k, v) ->
            obj.put(
                k,
                JSONObject()
                    .put("unlockedAt", v.unlockedAt)
                    .put("triggerSongTitle", v.triggerSongTitle),
            )
        }
        setPref("story_unlock_records", obj.toString())
    }

    override fun resetStoryUnlockProgress() {
        writableDatabase.delete("unlocked_chapters", null, null)
        setPref("story_unlock_records", "{}")
    }

    override fun loadTheme451Unlocked(): Boolean =
        getPref("theme_451_unlocked")?.toBooleanStrictOrNull() ?: false

    override fun saveTheme451Unlocked(unlocked: Boolean) =
        setPref("theme_451_unlocked", unlocked.toString())

    override fun loadSeekThumbPreset(): SeekThumbPreset =
        getPref("seek_thumb_preset")?.let { runCatching { SeekThumbPreset.valueOf(it) }.getOrNull() }
            ?: SeekThumbPreset.DEFAULT_DOT

    override fun saveSeekThumbPreset(preset: SeekThumbPreset) =
        setPref("seek_thumb_preset", preset.name)

    override fun loadSeekCustomColors(): Pair<String, String> =
        (getPref("seek_played_color") ?: "") to (getPref("seek_remaining_color") ?: "")

    override fun saveSeekCustomColors(playedHex: String, remainingHex: String) {
        setPref("seek_played_color", playedHex.trim())
        setPref("seek_remaining_color", remainingHex.trim())
    }

    override fun loadCreativeState() = CreativeState.decode(getPref("creative_state").orEmpty())
    override fun saveCreativeState(value: CreativeState) = setPref("creative_state", value.encode())

    override fun loadDefaultArtistPrefix(): String =
        getPref("default_artist_prefix")?.takeIf { it.isNotBlank() } ?: "ヨルシカ"

    override fun saveDefaultArtistPrefix(prefix: String) =
        setPref("default_artist_prefix", prefix.trim().ifEmpty { "ヨルシカ" })

    override fun loadHomeCoverCarouselEnabled(): Boolean =
        getPref("home_cover_carousel_enabled")?.toBooleanStrictOrNull() ?: true

    override fun saveHomeCoverCarouselEnabled(enabled: Boolean) =
        setPref("home_cover_carousel_enabled", enabled.toString())

    override fun loadHiddenHomeCoverIds(): Set<String> = loadStringSetPref("hidden_home_cover_ids")

    override fun saveHiddenHomeCoverIds(ids: Set<String>) = saveStringSetPref("hidden_home_cover_ids", ids)

    override fun loadCustomHomeCovers(): List<CustomHomeCover> {
        val raw = getPref("custom_home_covers") ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val id = obj.optString("id").trim()
                    val uri = obj.optString("imageUri").trim()
                    if (id.isNotEmpty() && uri.isNotEmpty()) {
                        add(CustomHomeCover(id = id, imageUri = uri, title = obj.optString("title")))
                    }
                }
            }
        }.getOrDefault(emptyList())
    }

    override fun saveCustomHomeCovers(covers: List<CustomHomeCover>) {
        val arr = JSONArray()
        covers.forEach {
            arr.put(JSONObject().put("id", it.id).put("imageUri", it.imageUri).put("title", it.title))
        }
        setPref("custom_home_covers", arr.toString())
    }

    override fun loadUserAvatarUri(): String = getPref("user_avatar_uri").orEmpty()

    override fun saveUserAvatarUri(uri: String) = setPref("user_avatar_uri", uri.trim())

    override fun loadUserDisplayName(): String =
        getPref("user_display_name")?.takeIf { it.isNotBlank() } ?: "Yorushika"

    override fun saveUserDisplayName(name: String) =
        setPref("user_display_name", name.trim().ifEmpty { "Yorushika" })

    override fun loadSavedOnlineLinks(): List<SavedOnlineLink> {
        val raw = getPref("saved_online_links") ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val key = obj.optString("key").trim()
                    val plat = runCatching { OnlineLinkPlatform.valueOf(obj.optString("platform")) }.getOrNull() ?: continue
                    val remoteId = obj.optString("remoteId").trim()
                    val url = obj.optString("url").trim()
                    if (key.isEmpty() || remoteId.isEmpty() || url.isEmpty()) continue
                    add(
                        SavedOnlineLink(
                            key = key,
                            platform = plat,
                            remoteId = remoteId,
                            url = url,
                            title = obj.optString("title").ifBlank { remoteId },
                            part = obj.optInt("part", 1).coerceAtLeast(1),
                            addedAtMs = obj.optLong("addedAtMs", 0L),
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    override fun saveSavedOnlineLinks(links: List<SavedOnlineLink>) {
        val arr = JSONArray()
        links.forEach {
            arr.put(
                JSONObject()
                    .put("key", it.key)
                    .put("platform", it.platform.name)
                    .put("remoteId", it.remoteId)
                    .put("url", it.url)
                    .put("title", it.title)
                    .put("part", it.part)
                    .put("addedAtMs", it.addedAtMs),
            )
        }
        setPref("saved_online_links", arr.toString())
    }

    private fun loadStringSetPref(key: String): Set<String> {
        val raw = getPref(key) ?: return emptySet()
        return runCatching {
            val arr = JSONArray(raw)
            buildSet {
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i)
                    if (v.isNotBlank()) add(v)
                }
            }
        }.getOrDefault(emptySet())
    }

    private fun saveStringSetPref(key: String, values: Set<String>) {
        val arr = JSONArray()
        values.forEach { arr.put(it) }
        setPref(key, arr.toString())
    }

    private fun loadStringMapPref(key: String): Map<String, String> {
        val raw = getPref(key) ?: return emptyMap()
        return runCatching {
            val obj = JSONObject(raw)
            buildMap {
                val keys = obj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    put(k, obj.optString(k, ""))
                }
            }
        }.getOrDefault(emptyMap())
    }

    private fun saveStringMapPref(key: String, values: Map<String, String>) {
        val obj = JSONObject()
        values.forEach { (k, v) -> obj.put(k, v) }
        setPref(key, obj.toString())
    }
}
