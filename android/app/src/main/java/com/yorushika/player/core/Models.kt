package com.yorushika.player.core

enum class PlaybackMode(val label: String) {
    SEQUENTIAL("顺序播放"),
    REPEAT_ALL("列表循环"),
    REPEAT_ONE("单曲循环"),
    SHUFFLE("随机播放"),
    ;

    fun next(): PlaybackMode = entries[(ordinal + 1) % entries.size]
}

enum class ThemePreset(val label: String, val subtitle: String) {
    RAIN_CAPPUCCINO("Rain with Cappuccino", "浅色 · 奶咖雨雾"),
    PAPER_LIGHT("稿纸晨雾", "浅色 · 温暖信纸"),
    MOONLIGHT_DARK("月光海", "深色 · 静谧夜色"),
    SAKURA_SPRING("春日樱色", "浅色 · 柔粉花瓣"),
}

enum class AppTab(val label: String) {
    HOME("首页"),
    LIBRARY("曲库"),
    CATALOG("作品"),
    PLAYLISTS("歌单"),
    SETTINGS("设置"),
}

enum class ReleaseCategory(val label: String) {
    ALL("全部"),
    BAND("ヨルシカ"),
    NBUNA("n-buna"),
    SUIS("suis"),
    COLLAB("合作"),
}

enum class LyricTrackType(val label: String) {
    ORIGINAL("原文"),
    TRANSLATION("翻译"),
    ROMAJI("罗马音"),
}

enum class SecondaryDestination {
    STORY,
    GALLERY,
    BOOKMARKS,
    MV,
    ONLINE,
}

enum class OnlinePlatform(val label: String, val shortLabel: String) {
    NETEASE("网易云音乐", "网易云"),
    QQ("QQ 音乐", "QQ"),
    KUGOU("酷狗音乐", "酷狗"),
}

data class OnlineAccountState(
    val platform: OnlinePlatform,
    val connected: Boolean = false,
    val nickname: String = "",
    val customApiBaseUrl: String = "",
    val hasMemberHint: Boolean = false,
)

data class OnlineTrack(
    val id: String,
    val platform: OnlinePlatform,
    val remoteId: String,
    val title: String,
    val artist: String,
    val album: String = "",
    val durationMs: Long = 240_000L,
    val streamUrl: String = "",
    val coverUrl: String = "",
    val feeLimited: Boolean = false,
)

data class OnlinePlaylistSummary(
    val id: String,
    val platform: OnlinePlatform,
    val remoteId: String,
    val name: String,
    val creator: String = "",
    val coverUrl: String = "",
    val trackCount: Int = 0,
    val tracks: List<OnlineTrack> = emptyList(),
)

data class OnlineTrackLyrics(
    val lrc: String = "",
    val translationLrc: String = "",
    val romajiLrc: String = "",
) {
    val isEmpty: Boolean
        get() = lrc.isBlank() && translationLrc.isBlank() && romajiLrc.isBlank()
}

data class OnlinePlaybackResolution(
    val track: OnlineTrack,
    val resolvedPlatform: OnlinePlatform,
    val streamUrl: String,
    val fallbackFrom: OnlinePlatform? = null,
)

enum class QrLoginStatus {
    LOADING,
    WAITING_SCAN,
    SCANNED_CONFIRM,
    CONFIRMED,
    EXPIRED,
    ERROR,
}

data class QrLoginSession(
    val platform: OnlinePlatform,
    val sessionKey: String = "",
    val qrUrl: String = "",
    val qrImageBase64: String = "",
    val extraToken: String = "",
    val status: QrLoginStatus = QrLoginStatus.LOADING,
    val message: String = "",
    val nickname: String = "",
)

data class QrPollResult(
    val status: QrLoginStatus,
    val cookie: String = "",
    val nickname: String = "",
    val message: String = "",
)

enum class AppLanguage(val label: String) {
    ZH_CN("简体中文"),
    ZH_TW("繁體中文"),
    JA("日本語"),
    EN("English"),
}

enum class PlaybackScene(val label: String) {
    MINIMAL("极简封面"),
    RAIN("雨窗咖啡"),
    SAKURA("春日樱花"),
    MOONLIGHT("月光星尘"),
    SPECTRUM("律动频谱"),
    ;

    fun next(): PlaybackScene = entries[(ordinal + 1) % entries.size]
}

enum class CatalogViewMode(val label: String) {
    LIST("列表"),
    BOOKSHELF("书架"),
}

enum class PlaylistSortMode(val label: String) {
    CUSTOM("自定义排序"),
    ADDED_ASC("最早加入"),
    ADDED_DESC("最新加入"),
}

data class MvItem(
    val id: String,
    val title: String,
    val uri: String,
    val linkedTrackId: String? = null,
    val addedAtMs: Long = System.currentTimeMillis(),
    val lyricsOffsetMs: Long = 0L,
)

data class MediaTrack(
    val id: String,
    val title: String,
    val artist: String = "ヨルシカ",
    val album: String = "",
    val uri: String,
    val durationMs: Long = 0L,
    val liked: Boolean = false,
    val releaseId: String? = null,
    val coverUrl: String = "",
    val addedAtMs: Long = System.currentTimeMillis(),
    val playCount: Int = 0,
    val lastPlayedAtMs: Long = 0L,
)

data class Playlist(
    val id: String,
    val name: String,
    val description: String = "",
    val trackIds: List<String> = emptyList(),
    val coverUrl: String = "",
    val createdAtMs: Long = System.currentTimeMillis(),
)

data class LyricLine(
    val timeMs: Long?,
    val text: String,
)

data class LyricsData(
    val trackId: String,
    val offsetMs: Long = 0L,
    val rawLrc: String = "",
    val lines: List<LyricLine> = emptyList(),
    val rawTranslation: String = "",
    val translationLines: List<LyricLine> = emptyList(),
    val rawRomaji: String = "",
    val romajiLines: List<LyricLine> = emptyList(),
)

data class LyricBookmark(
    val id: String,
    val trackId: String,
    val trackTitle: String,
    val artist: String,
    val lineText: String,
    val timeMs: Long,
    val createdAtMs: Long = System.currentTimeMillis(),
)

data class StoryChapter(
    val id: String,
    val era: String,
    val title: String,
    val subtitle: String,
    val summary: String,
    val letterExcerpt: String,
    val releaseId: String,
    val keyTracks: List<String>,
)

data class GalleryItem(
    val id: String,
    val title: String,
    val subtitle: String,
    val category: String,
    val coverKey: String? = null,
    val imageUri: String? = null,
    val releaseId: String? = null,
    val favorite: Boolean = false,
)

data class OnlineLyricCandidate(
    val id: Long,
    val title: String,
    val artist: String,
    val album: String,
    val durationSeconds: Int,
    val syncedLrc: String,
    val plainLyrics: String,
    val translationLrc: String = "",
    val romajiLrc: String = "",
)

data class YorushikaRelease(
    val id: String,
    val title: String,
    val romaji: String,
    val year: String,
    val kind: String,
    val category: ReleaseCategory = ReleaseCategory.BAND,
    val description: String,
    val coverKey: String,
    val tracks: List<String>,
)

data class PlayerUiState(
    val activeTab: AppTab = AppTab.HOME,
    val secondaryDestination: SecondaryDestination? = null,
    val tracks: List<MediaTrack> = emptyList(),
    val playlists: List<Playlist> = emptyList(),
    val bookmarks: List<LyricBookmark> = emptyList(),
    val unlockedChapterIds: Set<String> = emptySet(),
    val skipStoryLock: Boolean = false,
    val galleryItems: List<GalleryItem> = emptyList(),
    val currentTrackId: String? = null,
    val queueIds: List<String> = emptyList(),
    val isPlaying: Boolean = false,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val playbackMode: PlaybackMode = PlaybackMode.REPEAT_ALL,
    val themePreset: ThemePreset = ThemePreset.RAIN_CAPPUCCINO,
    val appLanguage: AppLanguage = AppLanguage.ZH_CN,
    val themeEffectsEnabled: Boolean = true,
    val playbackScene: PlaybackScene = PlaybackScene.RAIN,
    val catalogViewMode: CatalogViewMode = CatalogViewMode.LIST,
    val mvItems: List<MvItem> = emptyList(),
    val activeMvId: String? = null,
    val sourcePriority: List<OnlinePlatform> = listOf(OnlinePlatform.NETEASE, OnlinePlatform.QQ, OnlinePlatform.KUGOU),
    val respectUserSourceOrder: Boolean = true,
    val onlineAccounts: Map<OnlinePlatform, OnlineAccountState> = OnlinePlatform.entries.associateWith { OnlineAccountState(it) },
    val onlineActivePlatform: OnlinePlatform = OnlinePlatform.NETEASE,
    val onlineQuery: String = "",
    val onlineSearchResults: List<OnlineTrack> = emptyList(),
    val onlinePlaylists: List<OnlinePlaylistSummary> = emptyList(),
    val onlineLoading: Boolean = false,
    val activeOnlinePlatform: OnlinePlatform? = null,
    val qrLoginSession: QrLoginSession? = null,
    val rememberProgress: Boolean = true,
    val sleepTimerMinutes: Int = 0,
    val portraitDefaultPage: String = "自动",
    val lyricFontScale: String = "标准",
    val showLyrics: Boolean = true,
    val showTranslation: Boolean = true,
    val showRomaji: Boolean = true,
    val volume: Float = 0.75f,
    val muted: Boolean = false,
    val lastPositiveVolume: Float = 0.75f,
    val audioPlayGeneration: Long = 0L,
    val nowPlayingOpen: Boolean = false,
    val selectedReleaseId: String? = null,
    val catalogCategory: ReleaseCategory = ReleaseCategory.ALL,
    val selectedPlaylistId: String? = null,
    val playlistQuery: String = "",
    val libraryQuery: String = "",
    val libraryFavoritesOnly: Boolean = false,
    val currentLyrics: LyricsData? = null,
    val onlineLyricResults: List<OnlineLyricCandidate> = emptyList(),
    val onlineLyricLoading: Boolean = false,
    val statusMessage: String? = null,
) {
    val currentTrack: MediaTrack?
        get() = currentTrackId?.let { id -> tracks.firstOrNull { it.id == id } }

    val likedTracks: List<MediaTrack>
        get() = tracks.filter { it.liked }

    val effectiveVolume: Float
        get() = if (muted) 0f else volume.coerceIn(0f, 1f)

    val recentPlayedTracks: List<MediaTrack>
        get() = tracks
            .filter { it.lastPlayedAtMs > 0L }
            .sortedByDescending { it.lastPlayedAtMs }
            .take(6)

    val filteredPlaylists: List<Playlist>
        get() {
            val q = playlistQuery.trim().lowercase()
            if (q.isEmpty()) return playlists
            val trackMap = tracks.associateBy { it.id }
            return playlists.filter { pl ->
                pl.name.lowercase().contains(q) ||
                    pl.description.lowercase().contains(q) ||
                    pl.trackIds.any { id ->
                        val t = trackMap[id]
                        t != null && (t.title.lowercase().contains(q) || t.artist.lowercase().contains(q))
                    }
            }
        }

    val filteredTracks: List<MediaTrack>
        get() {
            val q = libraryQuery.trim().lowercase()
            return tracks.filter { track ->
                (!libraryFavoritesOnly || track.liked) &&
                    (q.isEmpty() ||
                        track.title.lowercase().contains(q) ||
                        track.artist.lowercase().contains(q) ||
                        track.album.lowercase().contains(q))
            }
        }
}
