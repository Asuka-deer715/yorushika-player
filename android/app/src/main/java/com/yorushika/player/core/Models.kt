package com.yorushika.player.core

enum class PlaybackMode(val label: String) {
    SEQUENTIAL("顺序播放"),
    REPEAT_ALL("列表循环"),
    REPEAT_ONE("单曲循环"),
    SHUFFLE("随机播放"),
    ;

    fun next(): PlaybackMode = entries[(ordinal + 1) % entries.size]
}

/** 在线播放音质档位（自动向下兼容降级，无 VIP 时回退至最高可用音质）。 */
enum class AudioQuality(
    val label: String,
    val neteaseLevel: String,
    val qqPrefix: String,
    val qqExt: String,
) {
    STANDARD("标准", "standard", "M500", "mp3"),
    HIGH("高品质", "exhigh", "M800", "mp3"),
    LOSSLESS("无损", "lossless", "F000", "flac"),
    ;

    companion object {
        fun fromName(raw: String?): AudioQuality =
            entries.firstOrNull { it.name.equals(raw, ignoreCase = true) } ?: HIGH
    }
}

enum class ThemePreset(
    val label: String,
    val subtitle: String,
    val previewColors: List<Long>,
    val isHiddenUntilUnlocked: Boolean = false,
) {
    RAIN_CAPPUCCINO(
        "Rain with Cappuccino",
        "浅色 · 奶咖雨雾",
        listOf(0xFFF7F0E5, 0xFFE5EEED, 0xFF86563B, 0xFF3E494B),
    ),
    PAPER_LIGHT(
        "暖白 · Paper",
        "浅色 · 温暖信纸",
        listOf(0xFFF5F5F1, 0xFFFFFFFF, 0xFF356D8B, 0xFF202C35),
    ),
    CHARCOAL_DARK(
        "柔黑 · Charcoal",
        "深色 · 炭墨微光",
        listOf(0xFF1C1D20, 0xFF26282C, 0xFFC9B18B, 0xFFEEEAE3),
    ),
    SAKURA_SPRING(
        "春泥棒 · 春日樱色",
        "浅色 · 柔粉花瓣",
        listOf(0xFFE9DED8, 0xFFD8C5C2, 0xFF873B53, 0xFF302D34),
    ),
    MOONLIGHT_DARK(
        "蓝调夜色 · Blue Hour",
        "深色 · 静谧夜色",
        listOf(0xFF192630, 0xFF233540, 0xFF97C8CF, 0xFFE5ECEB),
    ),
    MAKEINU(
        "負け犬にアンコールはいらない",
        "浅色 · 复古胶片",
        listOf(0xFFF2ECE2, 0xFFE8DFD1, 0xFFA66336, 0xFF231C17),
    ),
    MANUSCRIPT(
        "原稿墨流 · 手书文字流",
        "浅色 · 素宣稿纸",
        listOf(0xFFDFD7D2, 0xFFEBE4E0, 0xFF8E4C5C, 0xFF24272C),
    ),
    TSUKI(
        "月を歩いている",
        "深色 · 月夜童话",
        listOf(0xFF0E1D42, 0xFF152857, 0xFFF3E4A2, 0xFFF4ECD4),
    ),
    FIRE_451(
        "451 · 紙が燃える温度",
        "隐藏 · 灼焰书页",
        listOf(0xFF120E0F, 0xFF1D1618, 0xFFE64A4F, 0xFFECE7DF),
        isHiddenUntilUnlocked = true,
    ),
    ;

    companion object {
        val DEFAULT: ThemePreset = RAIN_CAPPUCCINO

        fun visibleEntries(theme451Unlocked: Boolean): List<ThemePreset> =
            entries.filter { !it.isHiddenUntilUnlocked || theme451Unlocked }

        fun normalize(preset: ThemePreset, theme451Unlocked: Boolean = true): ThemePreset = when {
            preset == FIRE_451 && !theme451Unlocked -> DEFAULT
            else -> preset
        }
    }
}

enum class SeekThumbPreset(val label: String) {
    DEFAULT_DOT("默认圆点"),
    YORUSHIKA_MARK("夜鹿徽标"),
    SAKURA_PETAL("春樱花瓣"),
    CRESCENT_MOON("新月"),
    VINYL("黑胶"),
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
    COLLAB_N("合作曲(n)"),
    COLLAB_S("合作曲(s)"),
    OTHER("其他"),
}

enum class GalleryRoom(val label: String) {
    FAVORITES("我的收藏"),
    FANART("同人图"),
    OFFICIAL_COVERS("官方作品封面"),
    COLLABORATIONS("官方联动"),
    EXHIBITIONS("画集与展览"),
}

enum class BookshelfCategory(val label: String) {
    ALL("全部藏书"),
    FOREIGN("外国文学"),
    JAPAN("日本文学"),
    POETRY("诗歌与古典"),
}

enum class BookshelfViewMode(val label: String) {
    CARDS("借书卡"),
    SPINES("书脊架"),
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
    SEARCH,
    PROFILE,
    PERSONAL_STORIES,
    INTERVIEWS,
    ADVANCED,
    TOGETHER,
    IMMERSIVE,
}

enum class QrLoginMode {
    DEFAULT,
    WECHAT,
}

enum class MemberStatus {
    YES,
    NO,
    UNKNOWN,
}

enum class OnlinePlaylistCategory {
    LIKED,
    CREATED,
    COLLECTED,
}

enum class OnlineLinkPlatform(val raw: String) {
    NETEASE("netease"),
    QQ("qq"),
    BILIBILI("bilibili"),
}

data class SavedOnlineLink(
    val key: String,
    val platform: OnlineLinkPlatform,
    val remoteId: String,
    val url: String,
    val title: String,
    val part: Int = 1,
    val addedAtMs: Long = System.currentTimeMillis(),
)

data class CustomHomeCover(
    val id: String,
    val imageUri: String,
    val title: String = "",
)

data class FolderImportReport(
    val scanning: Boolean = false,
    val importedCount: Int = 0,
    val duplicateCount: Int = 0,
    val failedCount: Int = 0,
    val failedFolders: List<String> = emptyList(),
)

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
    val memberStatus: MemberStatus = MemberStatus.UNKNOWN,
    val statusError: String = "",
    val statusCheckedAtMs: Long = 0L,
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
    val category: OnlinePlaylistCategory = OnlinePlaylistCategory.CREATED,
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
    val mode: QrLoginMode = QrLoginMode.DEFAULT,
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
    TIMELINE("时间线"),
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
    val words: List<LyricWord> = emptyList(),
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
    val additionalNote: String = "",
    val cautionNote: String = "",
    val letterExcerpt: String,
    val releaseId: String,
    val keyTracks: List<String>,
    val sourceUrls: List<Pair<String, String>> = emptyList(),
)

data class StoryUnlockRecord(
    val chapterId: String,
    val unlockedAt: String,
    val triggerSongTitle: String,
)

data class BookshelfEntry(
    val id: String,
    val no: String,
    val category: BookshelfCategory,
    val bookTitle: String,
    val originalTitle: String,
    val author: String,
    val songTitle: String,
    val albumTitle: String,
    val releaseId: String,
    val spineColorHex: Long,
    val lyricExcerpt: String,
    val synopsis: String,
    val coverUrl: String = "",
)

data class GalleryItem(
    val id: String,
    val title: String,
    val subtitle: String,
    val category: String,
    val room: GalleryRoom = GalleryRoom.OFFICIAL_COVERS,
    val coverKey: String? = null,
    val imageUri: String? = null,
    val remoteUrl: String = "",
    val releaseId: String? = null,
    val linkedTrackTitle: String = "",
    val credit: String = "",
    val sourceUrl: String = "",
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
    val coverUrl: String = "",
)

data class YorushikaRelease(
    val id: String,
    val title: String,
    val romaji: String,
    val year: String,
    val releaseDate: String = year,
    val kind: String,
    val category: ReleaseCategory = ReleaseCategory.BAND,
    val description: String,
    val coverKey: String,
    val coverUrl: String = "",
    val artist: String = "ヨルシカ",
    val credit: String = "",
    val sourceUrl: String = "",
    val tracks: List<String>,
)

data class VideoNowPlaying(val title:String,val positionMs:Long,val durationMs:Long,val playing:Boolean)

data class PlayerUiState(
    val activeTab: AppTab = AppTab.HOME,
    val secondaryDestination: SecondaryDestination? = null,
    val tracks: List<MediaTrack> = emptyList(),
    val playlists: List<Playlist> = emptyList(),
    val bookmarks: List<LyricBookmark> = emptyList(),
    val unlockedChapterIds: Set<String> = emptySet(),
    val storyUnlockRecords: Map<String, StoryUnlockRecord> = emptyMap(),
    val theme451Unlocked: Boolean = false,
    val skipStoryLock: Boolean = false,
    val galleryItems: List<GalleryItem> = emptyList(),
    val favoriteReleaseIds: Set<String> = emptySet(),
    val catalogFavoritesOnly: Boolean = false,
    val manualCatalogAssignments: Map<String, String> = emptyMap(),
    val catalogExclusions: Set<String> = emptySet(),
    val catalogTrackMvLinks: Map<String, String> = emptyMap(),
    val currentTrackId: String? = null,
    val queueIds: List<String> = emptyList(),
    val isPlaying: Boolean = false,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val measuredPlaybackDurationMs: Long? = null,
    val playbackMode: PlaybackMode = PlaybackMode.REPEAT_ALL,
    val themePreset: ThemePreset = ThemePreset.DEFAULT,
    val seekThumbPreset: SeekThumbPreset = SeekThumbPreset.DEFAULT_DOT,
    val seekPlayedColorHex: String = "",
    val seekRemainingColorHex: String = "",
    val appLanguage: AppLanguage = AppLanguage.ZH_CN,
    val themeEffectsEnabled: Boolean = true,
    val playbackScene: PlaybackScene = PlaybackScene.RAIN,
    val catalogViewMode: CatalogViewMode = CatalogViewMode.LIST,
    val mvItems: List<MvItem> = emptyList(),
    val activeMvId: String? = null,
    val mvLyricsRevision: Int = 0,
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
    val librarySort: LibrarySortMode = LibrarySortMode.DEFAULT,
    val libraryFileState: FileStateFilter = FileStateFilter.ALL,
    val missingTrackIds: Set<String> = emptySet(),
    val globalOnlineResults: List<OnlineTrack> = emptyList(),
    val globalOnlineLoading: Boolean = false,
    val globalNextPage: GlobalSearch.NextPage? = null,
    val defaultArtistPrefix: String = "ヨルシカ",
    val folderImportReport: FolderImportReport? = null,
    val homeCoverCarouselEnabled: Boolean = true,
    val hiddenHomeCoverIds: Set<String> = emptySet(),
    val customHomeCovers: List<CustomHomeCover> = emptyList(),
    val userAvatarUri: String = "",
    val userDisplayName: String = "Yorushika",
    val savedOnlineLinks: List<SavedOnlineLink> = emptyList(),
    val audioCacheBytes: Long = 0L,
    val audioQuality: AudioQuality = AudioQuality.HIGH,
    val playbackFormat: String? = null,
    val catalogSyncVersion: Int = 0,
    val checkingOnlineStatus: Boolean = false,
    val currentLyrics: LyricsData? = null,
    val onlineLyricResults: List<OnlineLyricCandidate> = emptyList(),
    val onlineLyricLoading: Boolean = false,
    val creative: CreativeState = CreativeState(),
    val videoNowPlaying: VideoNowPlaying? = null,
    val videoCommand: Long = 0,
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

    fun preferredVideo(trackId: String): MvItem? {
        val linked = mvItems.filter { it.linkedTrackId == trackId }
        return linked.firstOrNull { it.id == creative.preferredVideos[trackId] }
            ?: linked.firstOrNull { creative.videoCategories[it.id] == 0 } ?: linked.firstOrNull()
    }

    val filteredPlaylists: List<Playlist>
        get() {
            val q = playlistQuery.trim().lowercase()
            val order = creative.playlistOrder.withIndex().associate { it.value to it.index }
            val ordered = playlists.sortedBy { order[it.id] ?: Int.MAX_VALUE }
            if (q.isEmpty()) return ordered
            val trackMap = tracks.associateBy { it.id }
            return ordered.filter { pl ->
                pl.name.lowercase().contains(q) ||
                    pl.description.lowercase().contains(q) ||
                    pl.trackIds.any { id ->
                        val t = trackMap[id]
                        t != null && (t.title.lowercase().contains(q) || t.artist.lowercase().contains(q))
                    }
            }
        }

    val filteredTracks: List<MediaTrack>
        get() = LibraryTools.filterAndSort(tracks, libraryQuery, libraryFavoritesOnly, libraryFileState, missingTrackIds, librarySort)
}
