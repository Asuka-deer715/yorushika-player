package com.yorushika.player.core

import androidx.compose.runtime.staticCompositionLocalOf

interface AppStrings {
    val studio: StudioStrings

    // Common
    val back: String
    val cancel: String
    val confirm: String
    val close: String
    val delete: String
    val play: String
    val pause: String
    val previous: String
    val next: String
    val like: String
    val unlike: String
    val all: String
    val search: String
    val selected: String

    // Tabs
    val tabHome: String
    val tabLibrary: String
    val tabCatalog: String
    val tabPlaylists: String
    val tabSettings: String

    // MiniPlayer
    val miniPlaceholderTitle: String
    val miniPlaceholderArtist: String

    // Home
    val homeTagline: String
    val homeHeroTitle: String
    val homeHeroSubtitle: String
    val importAudio: String
    val favorites: String
    val statTracks: String
    val statPlaylists: String
    val statReleases: String
    val storyTimeline: String
    val galleryTitle: String
    val mvLibrary: String
    val onlineSources: String
    val bookmarksTitle: String
    val bookmarkEmptyPrompt: String
    val tapToJumpBookmark: String
    val featuredReleases: String
    val recentlyAdded: String
    val recentlyPlayedTitle: String
    val startCollection: String
    val homeEmptyHint: String
    val unitChapters: String
    val unitPhotos: String
    val unitVideos: String
    val unitTracksShort: String

    // Library
    val libraryTitle: String
    val importShort: String
    val librarySearchHint: String
    val libraryEmptyTitle: String
    val libraryNoMatchTitle: String
    val libraryEmptyHint: String
    val libraryNoMatchHint: String
    val addToPlaylist: String

    // Catalog
    val catalogTitle: String
    val catalogSubtitle: String
    val viewList: String
    val viewBookshelf: String
    val releaseDetailTitle: String
    val releaseMatchedTapPlay: String
    val releaseNotInLibrary: String

    // Playlists
    val playlistsTitle: String
    val createPlaylist: String
    val playlistNameHint: String
    val createAction: String
    val playlistsEmptyTitle: String
    val playlistsEmptyHint: String
    val deletePlaylistTitle: String
    val confirmDelete: String
    val addLocalTracksTitle: String
    val allTracksInPlaylist: String
    val playlistEmptyTracksHint: String
    val addAction: String
    val removeFromPlaylist: String
    val shufflePlay: String
    val playAll: String
    val moreActions: String
    val playlistSearchHint: String
    val editPlaylistTitle: String
    val playlistDescHint: String
    val saveAction: String
    val manageAction: String
    val doneAction: String
    val selectAllAction: String
    val deselectAllAction: String
    val sortCustom: String
    val sortAddedAsc: String
    val sortAddedDesc: String

    // NowPlaying
    val nowPlayingHeader: String
    val lyricsTitle: String
    val collapsePlayer: String
    val returnToCover: String
    val expandLyrics: String
    val searchOnlineLyrics: String
    val importLrcLyrics: String
    val importLocalLrcButton: String
    val onlineLyricsCandidates: String
    val syncedTag: String
    val plainTag: String
    val noLyricsYet: String
    val lyricsTapToExpand: String
    val bookmarkThisLine: String
    val shareLyricCard: String
    val noTrackSelected: String
    val importInLibraryToPlay: String
    val playLinkedMv: String
    val switchSourceAction: String
    val switchSceneAction: String
    val playQueueTitle: String
    val playQueueEmpty: String
    val volumeLabel: String
    val muteAction: String
    val unmuteAction: String
    val lyricTranslationShort: String
    val lyricRomajiShort: String
    val lyricToggleHide: String
    val lyricToggleShow: String
    val lyricImportDialogTitle: String
    val lyricTrackOriginal: String
    val lyricTrackTranslation: String
    val lyricTrackRomaji: String
    val tapResetZero: String
    val mvImportLyrics: String

    // Settings
    val settingsTitle: String
    val groupPlayback: String
    val groupLyricsDisplay: String
    val groupLocalLibrary: String
    val groupAppearance: String
    val rememberProgressTitle: String
    val rememberProgressSubtitle: String
    val sleepTimerTitle: String
    val sleepTimerOff: String
    val defaultPlaybackModeTitle: String
    val portraitDefaultPageTitle: String
    val lyricFontSizeTitle: String
    val refreshFlacTitle: String
    val refreshFlacSubtitle: String
    val themeTitle: String
    val themeEffects: String
    val themeEffectsSubtitle: String
    val languageTitle: String
    val playbackScene: String

    // Story
    val storySkipLock: String
    val storyAllShown: String
    val storyUnlocked: String
    val storyLocked: String
    val storyUnlockHintPrefix: String
    val storyUnlockHintSuffix: String

    // Gallery
    val galleryAddImage: String
    val galleryFavorites: String
    val galleryViewRelease: String

    // Bookmarks
    val bookmarksSubtitle: String
    val bookmarksEmptyHint: String
    val deleteBookmark: String
    val jumpToLinePlay: String

    // MV
    val mvImportVideo: String
    val mvEmptyTitle: String
    val mvEmptyHint: String
    val mvUnlinked: String
    val mvLinkedPrefix: String
    val mvUnlinkAction: String
    val mvLinkAction: String
    val mvDeleteAction: String
    val mvFullscreen: String
    val mvExitFullscreen: String

    // Online
    val onlineRoutingButton: String
    val onlineRoutingTitle: String
    val onlineRoutingHintSuffix: String
    val onlineRespectOrder: String
    val onlineConnectedShort: String
    val onlineConnected: String
    val onlineGuest: String
    val onlinePlaylistImportTitle: String
    val onlineLoadButton: String
    val onlineImportLocalButton: String
    val onlineSearchResultsTitle: String
    val onlineFeeLimitedTag: String
    val onlineCredTitleSuffix: String
    val onlineCredKeystoreHint: String
    val onlineCredNicknameHint: String
    val onlineCredCookieHint: String
    val onlineCredApiUrlHint: String
    val onlineCredClear: String
    val onlineCredSave: String
    val moveUp: String
    val moveDown: String
    val configureCredential: String
    val qrLoginAction: String
    val qrLoginTitleSuffix: String
    val qrLoading: String
    val qrWaitScanNetease: String
    val qrWaitScanQq: String
    val qrWaitScanKugou: String
    val qrScannedConfirm: String
    val qrExpiredHint: String
    val qrErrorHint: String
    val qrRefresh: String
    val qrSaveImage: String
    val qrSavedToGallery: String
    val qrSaveAndOpenApp: String
    val qrSavedAppNotFound: String
    val qrUseCookieFallback: String
    val qrSinglePhoneTip: String

    // Formatters
    val formatSleepTimerMins: (Int) -> String
    val formatPlayCount: (Int) -> String
    val formatBatchRemove: (Int) -> String
    val formatMatchedLocalCount: (Int) -> String
    val formatTracksCount: (Int) -> String
    val formatPlaylistDuration: (Int, Long) -> String
    val formatDeletePlaylistBody: (String) -> String
    val formatLyricsOffset: (Double) -> String
    val formatStoryProgress: (Int, Int) -> String
    val formatSearchOnPlatform: (String) -> String
    val formatEnterPlaylistId: (String) -> String
    val formatCurrentPriority: (String) -> String
    val playbackModeLabel: (PlaybackMode) -> String
    val playbackSceneLabel: (PlaybackScene) -> String
    val categoryLabel: (ReleaseCategory) -> String
    val portraitPageLabel: (String) -> String
    val lyricScaleLabel: (String) -> String
    val platformLabel: (OnlinePlatform) -> String
    val platformShortLabel: (OnlinePlatform) -> String
    val galleryRoomLabel: (GalleryRoom) -> String
    val bookshelfCategoryLabel: (BookshelfCategory) -> String
    val seekThumbLabel: (SeekThumbPreset) -> String

    // Wave 2: Catalog C01–C12
    val viewTimeline: String
    val favoriteReleasesOnly: String
    val playAlbum: String
    val addAlbumToPlaylist: String
    val listenOnline: String
    val officialMvBadge: String
    val chooseLocalVersion: String
    val excludeMatchAction: String
    val restoreAutoMatchAction: String
    val assignToCatalogAction: String
    val bindCustomMvAction: String
    val unbindCustomMvAction: String
    val otherPoolEmptyHint: String
    val otherPoolSubtitle: String
    val formatVersionsCount: (Int) -> String

    // Wave 2: Story & Bookshelf K01–K11
    val storyTabTimeline: String
    val storyTabBookshelf: String
    val storyResetProgress: String
    val storyResetConfirmTitle: String
    val storyResetConfirmBody: String
    val storyTheme451UnlockedBadge: String
    val storyTheme451LockedHint: String
    val storyUnlockedByPrefix: String
    val bookshelfSubtitle: String
    val bookshelfViewCards: String
    val bookshelfViewSpines: String
    val bookshelfSearchHint: String
    val bookshelfListenSong: String
    val bookshelfOpenRelease: String
    val bookshelfSynopsisTitle: String

    // Wave 2: Gallery L01–L08
    val galleryRenameTitle: String
    val galleryDeleteAction: String
    val galleryPlayTrackHere: String
    val galleryEmptyRoomHint: String
    val galleryOfficialSource: String

    // Wave 2: Appearance M01/M06/M08
    val seekThumbTitle: String
    val seekColorTitle: String
    val seekPlayedColorLabel: String
    val seekRemainingColorLabel: String
    val followThemeColor: String
    // Wave 3A
    val relinkAction: String
    val relinkFailed: String
    val libraryOrganize: String
    val untitledTrack: String
    val libraryRemoved: (Int) -> String
    val libraryAdded: (Int) -> String
    val libraryImported: (Int) -> String
    val alreadyAdded: String
    val libraryChecked: String
    val searchOffline: String
    val streamUnavailable: String
    val sourceSwitched: String
    val greetingLateNight: String
    val greetingMorning: String
    val greetingNoon: String
    val greetingAfternoon: String
    val greetingEvening: String
    val homeSearchLabel: String
    val quoteNext: String
    val quotePlayFromHere: String
    val quoteBrowseWorks: String
    val nowPlayingBadge: String
    val sortDefault: String
    val sortName: String
    val sortPlays: String
    val fileFilterAll: String
    val fileFilterOk: String
    val fileFilterMissing: String
    val recheckFiles: String
    val missingFilesBanner: (Int) -> String
    val batchSelectedCount: (Int) -> String
    val batchRemoveAction: String
    val batchAddToPlaylistAction: String
    val renameTrackTitle: String
    val renameTrackHint: String
    val removeConfirmTitle: String
    val removeConfirmBody: (Int) -> String
    val fileInfoAction: String
    val fileInfoTitle: String
    val infoCodec: String
    val infoSampleRate: String
    val infoBitDepth: String
    val infoChannels: String
    val infoBitrate: String
    val infoDuration: String
    val infoSize: String
    val infoPath: String
    val infoUnavailable: String
    val collectionTitle: String
    val collectionScopeBand: String
    val collectionScopeAll: String
    val collectionProgressLine: (Int, Int, Int) -> String
    val collectionComplete: (Int) -> String
    val collectionShowMissing: String
    val collectionHideMissing: String
    val searchTitle: String
    val searchPlaceholder: String
    val searchLocalSection: String
    val searchCatalogSection: String
    val searchOnlineSection: String
    val preferredMv: String
    val playbackFormat: String
    val qualityPreference: String
    val qualityNames: Map<AudioQuality, String>
    val portableBackup: String
    val exportBackup: String
    val importBackup: String
    val reportIssue: String
    val backupHint: String
    val invalidBackup: String
    val applyAppearance: String
    val backupMatches: String
    val recentSearches: String
    val clearSearches: String
    val showFullResults: String
    val trackNotes: String
    val shiftFollowing: String
    val exportLrc: String
    val adjustedLyrics: String
    val byAlbum: String
    val loadMoreSongs: String
    val searchEmptyHint: String
    val searchNoResult: String
    val searchSearching: String
    val searchMissingFile: String

    // Wave 3B
    val importFolderAction: String
    val defaultPrefixTitle: String
    val defaultPrefixHint: String
    val folderScanning: String
    val folderScanSummary: (Int, Int, Int) -> String
    val autoEnrichRunning: String
    val autoEnrichDone: (Int, Int) -> String
    val profileTitle: String
    val changeAvatarAction: String
    val resetAvatarAction: String
    val editNicknameTitle: String
    val homeCarouselTitle: String
    val homeCarouselSubtitle: String
    val homeCarouselManage: String
    val homeCarouselNext: String
    val homeCarouselAddPhoto: String
    val homeCarouselReset: String
    val homeCarouselEmpty: String
    val customCoverLabel: (Int) -> String
    val officialCoverTag: String
    val qrModeNative: String
    val qrModeWechat: String
    val qrWaitScanWechat: String
    val checkAllStatusAction: String
    val vipBadgeYes: String
    val vipBadgeNo: String
    val vipBadgeUnknown: String
    val accountExpiredHint: String
    val accountPlaylistsTitle: String
    val refreshPlaylistsAction: String
    val playlistCatLiked: String
    val playlistCatCreated: String
    val playlistCatCollected: String
    val statusCheckedDone: String
    val audioCacheTitle: String
    val audioCacheSubtitle: String
    val clearCacheAction: String
    val cacheClearedMsg: String
    val onlineLinksTitle: String
    val onlineLinkPlaceholder: String
    val onlineLinkTitleHint: String
    val saveOnlineLinkAction: String
    val onlineLinkSavedMsg: String
    val openExternalLinkAction: String
    val applyLyricsToCurrentAction: String
    val applyCoverOnlyAction: String
    val applyLyricsOnlyAction: String
    val lyricsSearchKeywordHint: String
    val bookmarkRecoveringMsg: String
    val trialSkippedMsg: String
    val onlineLinksEmptyHint: String
}

object AppStringsCatalog {
    fun forLanguage(language: AppLanguage): AppStrings = when (language) {
        AppLanguage.ZH_CN -> zhCn
        AppLanguage.ZH_TW -> zhTw
        AppLanguage.JA -> ja
        AppLanguage.EN -> en
    }

    private open class ZhCnStrings : AppStrings {
        override val studio = StudioStrings(AppLanguage.ZH_CN)
        override val back = "返回"
        override val cancel = "取消"
        override val confirm = "确认"
        override val close = "关闭"
        override val delete = "删除"
        override val play = "播放"
        override val pause = "暂停"
        override val previous = "上一首"
        override val next = "下一首"
        override val like = "喜欢"
        override val unlike = "取消喜欢"
        override val all = "全部"
        override val search = "搜索"
        override val selected = "已选中"
        override val tabHome = "首页"
        override val tabLibrary = "曲库"
        override val tabCatalog = "作品"
        override val tabPlaylists = "歌单"
        override val tabSettings = "设置"
        override val miniPlaceholderTitle = "选择一首，开始聆听"
        override val miniPlaceholderArtist = "本地音乐 · Yorushika"
        override val homeTagline = "为喜欢的声音留一个位置"
        override val homeHeroTitle = "让故事，在旋律里继续"
        override val homeHeroSubtitle = "本地音乐优先，支持 AndroidX Media3 后台播放、三轨歌词、物语画廊与本地 MV。"
        override val importAudio = "导入本地音乐"
        override val favorites = "我喜欢"
        override val statTracks = "本地曲目"
        override val statPlaylists = "个人歌单"
        override val statReleases = "收录作品"
        override val storyTimeline = "故事时间线"
        override val galleryTitle = "夜鹿画廊"
        override val mvLibrary = "本地 MV"
        override val onlineSources = "在线三平台"
        override val bookmarksTitle = "留住的一句"
        override val bookmarkEmptyPrompt = "在播放页收藏你喜欢的歌词句子"
        override val tapToJumpBookmark = "点击跳回此句"
        override val featuredReleases = "夜鹿作品选集"
        override val recentlyAdded = "最近添加"
        override val recentlyPlayedTitle = "拾音手記"
        override val startCollection = "开始你的本地收藏"
        override val homeEmptyHint = "尚未导入本地歌曲，点击上方「导入本地音乐」选择 FLAC / MP3 / M4A 文件。"
        override val unitChapters = "篇"
        override val unitPhotos = "张"
        override val unitVideos = "部"
        override val unitTracksShort = "曲"
        override val libraryTitle = "本地曲库"
        override val importShort = "导入"
        override val librarySearchHint = "搜索曲名、歌手或专辑"
        override val libraryEmptyTitle = "曲库为空"
        override val libraryNoMatchTitle = "没有匹配的歌曲"
        override val libraryEmptyHint = "点击右上角「导入」从本机选择音频文件。"
        override val libraryNoMatchHint = "试试调整搜索关键词或筛选条件。"
        override val addToPlaylist = "加入歌单"
        override val catalogTitle = "夜鹿作品目录"
        override val catalogSubtitle = "按发行作品翻阅曲目，支持列表与书架两种视图。"
        override val viewList = "列表"
        override val viewBookshelf = "书架"
        override val releaseDetailTitle = "作品详情"
        override val releaseMatchedTapPlay = "本机已匹配 · 点击播放"
        override val releaseNotInLibrary = "未在本地曲库中找到"
        override val playlistsTitle = "个人歌单"
        override val createPlaylist = "新建歌单"
        override val playlistNameHint = "输入歌单名"
        override val createAction = "创建"
        override val playlistsEmptyTitle = "还没有个人歌单"
        override val playlistsEmptyHint = "点击右上角「新建歌单」，将本地收藏按心情或季节整理。"
        override val deletePlaylistTitle = "确认删除歌单？"
        override val confirmDelete = "确认删除"
        override val addLocalTracksTitle = "从本地曲库添加"
        override val allTracksInPlaylist = "所有本地曲目均已在此歌单中。"
        override val playlistEmptyTracksHint = "歌单暂无歌曲，点击上方「+」从本地曲库添加。"
        override val addAction = "添加"
        override val removeFromPlaylist = "移出歌单"
        override val shufflePlay = "随机播放"
        override val playAll = "播放全部"
        override val moreActions = "更多操作"
        override val playlistSearchHint = "搜索歌单名、简介或曲目"
        override val editPlaylistTitle = "编辑歌单"
        override val playlistDescHint = "简介 / 扉页短记（可选）"
        override val saveAction = "保存"
        override val manageAction = "管理"
        override val doneAction = "完成"
        override val selectAllAction = "全选"
        override val deselectAllAction = "取消全选"
        override val sortCustom = "自定义排序"
        override val sortAddedAsc = "最早加入"
        override val sortAddedDesc = "最新加入"
        override val nowPlayingHeader = "正在播放"
        override val lyricsTitle = "歌词"
        override val collapsePlayer = "收起播放页"
        override val returnToCover = "返回封面"
        override val expandLyrics = "展开全屏歌词"
        override val searchOnlineLyrics = "搜索在线歌词"
        override val importLrcLyrics = "导入 LRC 歌词"
        override val importLocalLrcButton = "导入本地 LRC 歌词"
        override val onlineLyricsCandidates = "在线歌词候选（点击应用）"
        override val syncedTag = "同步"
        override val plainTag = "纯文本"
        override val noLyricsYet = "暂无歌词"
        override val lyricsTapToExpand = "歌词 · 点击展开全屏"
        override val bookmarkThisLine = "留住这句"
        override val shareLyricCard = "生成歌词分享卡片"
        override val noTrackSelected = "尚未选择曲目"
        override val importInLibraryToPlay = "在曲库导入本地音频后开始播放"
        override val playLinkedMv = "播放关联 MV"
        override val switchSourceAction = "切源"
        override val switchSceneAction = "切换播放场景"
        override val playQueueTitle = "当前播放队列"
        override val playQueueEmpty = "当前播放队列为空"
        override val volumeLabel = "应用音量"
        override val muteAction = "静音"
        override val unmuteAction = "恢复音量"
        override val lyricTranslationShort = "译"
        override val lyricRomajiShort = "罗"
        override val lyricToggleHide = "隐词"
        override val lyricToggleShow = "显词"
        override val lyricImportDialogTitle = "选择导入歌词轨道"
        override val lyricTrackOriginal = "原文歌词"
        override val lyricTrackTranslation = "译文歌词"
        override val lyricTrackRomaji = "罗马音歌词"
        override val tapResetZero = "归零"
        override val mvImportLyrics = "导入 MV 歌词"
        override val settingsTitle = "设置"
        override val groupPlayback = "播放"
        override val groupLyricsDisplay = "歌词与显示"
        override val groupLocalLibrary = "本地曲库"
        override val groupAppearance = "外观与语言"
        override val rememberProgressTitle = "记住播放进度"
        override val rememberProgressSubtitle = "下次打开时从原位置待播，不会自动播放。"
        override val sleepTimerTitle = "睡眠定时"
        override val sleepTimerOff = "未开启"
        override val defaultPlaybackModeTitle = "默认播放模式"
        override val portraitDefaultPageTitle = "竖屏默认页"
        override val lyricFontSizeTitle = "普通歌词字号"
        override val refreshFlacTitle = "刷新 FLAC 标签与封面"
        override val refreshFlacSubtitle = "只读已导入副本，不修改音频或歌单。"
        override val themeTitle = "主题"
        override val themeEffects = "主题动态效果"
        override val themeEffectsSubtitle = "在界面背景呈现雨雾、樱花、星尘与墨韵动效。"
        override val languageTitle = "界面语言"
        override val playbackScene = "播放场景"
        override val storySkipLock = "跳过解锁"
        override val storyAllShown = "已展示全部"
        override val storyUnlocked = "已解锁"
        override val storyLocked = "未解锁"
        override val storyUnlockHintPrefix = "尚未点亮：播放「"
        override val storyUnlockHintSuffix = "」等曲目解锁本篇信笺，或点击右上角跳过解锁。"
        override val galleryAddImage = "添加图片"
        override val galleryFavorites = "收藏"
        override val galleryViewRelease = "点击查看关联作品"
        override val bookmarksSubtitle = "收藏你心动的歌词瞬间，点击即可跳回原曲对应秒数继续聆听。"
        override val bookmarksEmptyHint = "还没有收藏的歌词。在全屏播放页点击「留住这句」即可保存。"
        override val deleteBookmark = "删除书签"
        override val jumpToLinePlay = "跳到此句播放"
        override val mvImportVideo = "导入视频"
        override val mvEmptyTitle = "尚未导入本地 MV 视频"
        override val mvEmptyHint = "支持 MP4 / MKV / WebM，导入后可关联音频曲目并在播放时沿用同步歌词。"
        override val mvUnlinked = "未关联音频曲目"
        override val mvLinkedPrefix = "已关联音频："
        override val mvUnlinkAction = "取消关联"
        override val mvLinkAction = "关联音频曲目"
        override val mvDeleteAction = "删除 MV"
        override val mvFullscreen = "全屏播放"
        override val mvExitFullscreen = "退出全屏"
        override val onlineRoutingButton = "顺位与凭据"
        override val onlineRoutingTitle = "多音源顺位与自动容灾切源"
        override val onlineRoutingHintSuffix = "（主源受限时自动切至下一可用平台）"
        override val onlineRespectOrder = "严格按手动顺位优先"
        override val onlineConnectedShort = "已连"
        override val onlineConnected = "已连接"
        override val onlineGuest = "游客"
        override val onlinePlaylistImportTitle = "在线歌单导入"
        override val onlineLoadButton = "加载"
        override val onlineImportLocalButton = "导入本地"
        override val onlineSearchResultsTitle = "搜索结果"
        override val onlineFeeLimitedTag = "受限·可切源"
        override val onlineCredTitleSuffix = " 凭据与接口"
        override val onlineCredKeystoreHint = "Cookie 通过 Android Keystore AES-256-GCM 加密保存在本机。"
        override val onlineCredNicknameHint = "账号备注（可选）"
        override val onlineCredCookieHint = "Cookie / Token（网易云可直接粘贴 MUSIC_U）"
        override val onlineCredApiUrlHint = "自建 API 地址（可选，如 https://...）"
        override val onlineCredClear = "清除凭据"
        override val onlineCredSave = "加密保存"
        override val moveUp = "上移"
        override val moveDown = "下移"
        override val configureCredential = "配置凭据"
        override val qrLoginAction = "扫码登录"
        override val qrLoginTitleSuffix = " 扫码登录"
        override val qrLoading = "正在获取二维码…"
        override val qrWaitScanNetease = "请使用网易云音乐 App 扫码登录"
        override val qrWaitScanQq = "请使用手机 QQ 扫码登录"
        override val qrWaitScanKugou = "请使用酷狗音乐 App 扫码登录"
        override val qrScannedConfirm = "已扫码，请在手机 App 上点击确认"
        override val qrExpiredHint = "二维码已过期，请点击刷新"
        override val qrErrorHint = "获取或校验二维码失败，请刷新重试"
        override val qrRefresh = "刷新二维码"
        override val qrSaveImage = "保存到相册"
        override val qrSavedToGallery = "二维码已保存到相册，可用官方 App 相册扫码"
        override val qrSaveAndOpenApp = "存码并打开"
        override val qrSavedAppNotFound = "二维码已存相册，未检测到对应官方 App，请手动打开扫码"
        override val qrUseCookieFallback = "改用 Cookie"
        override val qrSinglePhoneTip = "单台手机可点「存码并打开」，进入官方 App 后选「扫一扫 → 相册」确认即可。"
        override val formatSleepTimerMins: (Int) -> String = { "$it 分钟后停止" }
        override val formatPlayCount: (Int) -> String = { "$it 次" }
        override val formatBatchRemove: (Int) -> String = { "移出所选 ($it)" }
        override val formatMatchedLocalCount: (Int) -> String = { "本机已匹配 $it 首" }
        override val formatTracksCount: (Int) -> String = { "$it 首歌曲" }
        override val formatPlaylistDuration: (Int, Long) -> String = { count, mins -> "Yorushika · $count 首歌曲" + if (count > 0) " · 约 $mins 分钟" else "" }
        override val formatDeletePlaylistBody: (String) -> String = { "将删除歌单「$it」，此操作无法撤销（不会删除本地音频文件）。" }
        override val formatLyricsOffset: (Double) -> String = { "歌词偏移 ${it}s" }
        override val formatStoryProgress: (Int, Int) -> String = { u, t -> "聆听对应篇章的歌曲即可自动点亮章节（已解锁 $u / $t）。" }
        override val formatSearchOnPlatform: (String) -> String = { "在 $it 搜索歌曲" }
        override val formatEnterPlaylistId: (String) -> String = { "输入${it}歌单 ID" }
        override val formatCurrentPriority: (String) -> String = { "当前顺位：$it" }
        override val playbackModeLabel: (PlaybackMode) -> String = { it.label }
        override val playbackSceneLabel: (PlaybackScene) -> String = { it.label }
        override val categoryLabel: (ReleaseCategory) -> String = { it.label }
        override val portraitPageLabel: (String) -> String = { it }
        override val lyricScaleLabel: (String) -> String = { it }
        override val platformLabel: (OnlinePlatform) -> String = { it.label }
        override val platformShortLabel: (OnlinePlatform) -> String = { it.shortLabel }
        override val galleryRoomLabel: (GalleryRoom) -> String = { it.label }
        override val bookshelfCategoryLabel: (BookshelfCategory) -> String = { it.label }
        override val seekThumbLabel: (SeekThumbPreset) -> String = { it.label }
        override val viewTimeline = "时间线"
        override val favoriteReleasesOnly = "收藏作品"
        override val playAlbum = "播放全专"
        override val addAlbumToPlaylist = "整张加入歌单"
        override val listenOnline = "在线收听"
        override val officialMvBadge = "官方 MV"
        override val chooseLocalVersion = "选择本地版本"
        override val excludeMatchAction = "排除误配"
        override val restoreAutoMatchAction = "恢复自动匹配"
        override val assignToCatalogAction = "手动归类到作品"
        override val bindCustomMvAction = "绑定本地 MV"
        override val unbindCustomMvAction = "解除 MV 绑定"
        override val otherPoolEmptyHint = "全部本地曲目均已自动归入对应作品。"
        override val otherPoolSubtitle = "以下本地曲目尚未匹配到官方发行，可点击手动归类。"
        override val formatVersionsCount: (Int) -> String = { "${it} 个本地版本" }
        override val storyTabTimeline = "故事时间线"
        override val storyTabBookshelf = "n-buna 的书架"
        override val storyResetProgress = "重置进度"
        override val storyResetConfirmTitle = "重置探索进度？"
        override val storyResetConfirmBody = "将清空十篇故事的听歌解锁记录（已点亮的隐藏主题 451 会永久保留）。"
        override val storyTheme451UnlockedBadge = "451 隐藏主题已永久点亮"
        override val storyTheme451LockedHint = "实听集齐全部 10 篇故事即可永久解锁隐藏主题「451」"
        override val storyUnlockedByPrefix = "拾得于："
        override val bookshelfSubtitle = "每一首歌的背后，都藏着一册被反复翻旧的书页与诗行。"
        override val bookshelfViewCards = "借书卡"
        override val bookshelfViewSpines = "书脊架"
        override val bookshelfSearchHint = "搜歌名、原著书名或作家…"
        override val bookshelfListenSong = "听这首歌"
        override val bookshelfOpenRelease = "查看所属作品"
        override val bookshelfSynopsisTitle = "原著概要"
        override val galleryRenameTitle = "重命名图片"
        override val galleryDeleteAction = "移除图片"
        override val galleryPlayTrackHere = "在此听歌"
        override val galleryEmptyRoomHint = "此展室暂无藏品。"
        override val galleryOfficialSource = "官方展签"
        override val seekThumbTitle = "进度滑块图案"
        override val seekColorTitle = "进度条双色"
        override val seekPlayedColorLabel = "已播放"
        override val seekRemainingColorLabel = "未播放"
        override val followThemeColor = "跟随主题"
        override val relinkAction = "重新关联"
        override val relinkFailed = "无法读取所选文件"
        override val libraryOrganize = "整理"
        override val untitledTrack = "未命名曲目"
        override val libraryRemoved: (Int) -> String = { "已移出 $it 首" }
        override val libraryAdded: (Int) -> String = { "已加入歌单 $it 首" }
        override val libraryImported: (Int) -> String = { "已导入 $it 首本地音频" }
        override val alreadyAdded = "所选曲目已在歌单中"
        override val libraryChecked = "文件检查完成"
        override val searchOffline = "未找到在线结果，请检查网络或更换关键词"
        override val streamUnavailable = "暂时无法播放，请检查账号和网络"
        override val sourceSwitched = "已自动切源"
        override val greetingLateNight: String = "夜深了"
        override val greetingMorning: String = "早上好"
        override val greetingNoon: String = "中午好"
        override val greetingAfternoon: String = "下午好"
        override val greetingEvening: String = "晚上好"
        override val homeSearchLabel: String = "全局搜索"
        override val quoteNext: String = "换一句"
        override val quotePlayFromHere: String = "从此句起播 →"
        override val quoteBrowseWorks: String = "翻阅作品 →"
        override val nowPlayingBadge: String = "播放中"
        override val sortDefault: String = "默认"
        override val sortName: String = "名称"
        override val sortPlays: String = "常听"
        override val fileFilterAll: String = "全部"
        override val fileFilterOk: String = "可用"
        override val fileFilterMissing: String = "缺失"
        override val recheckFiles: String = "重新检查文件"
        override val missingFilesBanner: (Int) -> String = { a -> "发现 ${a} 个原文件已失联，可重新选择文件关联。" }
        override val batchSelectedCount: (Int) -> String = { a -> "已选 ${a} 首" }
        override val batchRemoveAction: String = "移出曲库"
        override val batchAddToPlaylistAction: String = "加入歌单"
        override val renameTrackTitle: String = "重命名"
        override val renameTrackHint: String = "显示名称（不改动原文件）"
        override val removeConfirmTitle: String = "确认移出曲库？"
        override val removeConfirmBody: (Int) -> String = { a -> "将从曲库移出 ${a} 首，不会删除原音频文件。" }
        override val fileInfoAction: String = "文件信息"
        override val fileInfoTitle: String = "文件与输出信息"
        override val infoCodec: String = "编码"
        override val infoSampleRate: String = "采样率"
        override val infoBitDepth: String = "位深"
        override val infoChannels: String = "声道"
        override val infoBitrate: String = "码率"
        override val infoDuration: String = "时长"
        override val infoSize: String = "大小"
        override val infoPath: String = "来源"
        override val infoUnavailable: String = "无法读取"
        override val collectionTitle: String = "曲目收集进度"
        override val collectionScopeBand: String = "夜鹿本篇"
        override val collectionScopeAll: String = "全企划"
        override val collectionProgressLine: (Int, Int, Int) -> String = { a, b, c -> "已收集 ${a} / ${b} 首 · 还剩 ${c} 首未收集" }
        override val collectionComplete: (Int) -> String = { a -> "已全部收集 ${a} 首" }
        override val collectionShowMissing: String = "展开未收集清单"
        override val collectionHideMissing: String = "收起未收集清单"
        override val searchTitle: String = "全局搜索"
        override val searchPlaceholder: String = "搜曲名、歌手、专辑或作品"
        override val searchLocalSection: String = "本地曲库"
        override val searchCatalogSection: String = "夜鹿作品"
        override val searchOnlineSection: String = "在线音乐"
        override val preferredMv = "优先播放此视频"
        override val playbackFormat = "当前音频"
        override val qualityPreference = "音质偏好"
        override val qualityNames = mapOf(AudioQuality.STANDARD to "标准", AudioQuality.HIGH to "高音质", AudioQuality.LOSSLESS to "无损")
        override val portableBackup = "资料备份与迁移"
        override val exportBackup = "导出资料"
        override val importBackup = "合并备份"
        override val reportIssue = "报告问题"
        override val backupHint = "先导入相同曲目，再合并歌单、喜欢、书签和歌词偏移。已有资料优先，不含音频和账号。"
        override val invalidBackup = "无法读取备份"
        override val applyAppearance = "应用备份主题"
        override val backupMatches = "匹配曲目"
        override val recentSearches = "最近搜索"
        override val clearSearches = "清空记录"
        override val showFullResults = "查看全部结果"
        override val trackNotes = "作品图录"
        override val shiftFollowing = "从本句起调整"
        override val exportLrc = "导出校准歌词"
        override val adjustedLyrics = "已调整歌词时间"
        override val byAlbum = "按歌手和专辑分组"
        override val loadMoreSongs = "加载更多歌曲"
        override val searchEmptyHint: String = "输入关键词，同时搜索本地曲库、夜鹿作品与在线三平台。"
        override val searchNoResult: String = "没有找到相关结果"
        override val searchSearching: String = "正在搜索在线平台…"
        override val searchMissingFile: String = "原文件缺失"
        override val importFolderAction: String = "扫描文件夹"
        override val defaultPrefixTitle: String = "默认歌手前缀"
        override val defaultPrefixHint: String = "无歌手标注的导入文件将使用此歌手名"
        override val folderScanning: String = "正在递归扫描文件夹…"
        override val folderScanSummary: (Int, Int, Int) -> String = { a, b, c -> "已导入 ${a} 首 · 重复跳过 ${b} 首 · 失败 ${c} 项" }
        override val autoEnrichRunning: String = "正在后台补全封面与歌词…"
        override val autoEnrichDone: (Int, Int) -> String = { a, b -> "后台补全完成：封面 ${a} · 歌词 ${b}" }
        override val profileTitle: String = "我的"
        override val changeAvatarAction: String = "更换头像"
        override val resetAvatarAction: String = "恢复默认"
        override val editNicknameTitle: String = "编辑昵称"
        override val homeCarouselTitle: String = "首页封面轮播"
        override val homeCarouselSubtitle: String = "在首页轮换展示官方作品封面与自定义图片"
        override val homeCarouselManage: String = "自定义封面"
        override val homeCarouselNext: String = "换一张"
        override val homeCarouselAddPhoto: String = "添加封面图"
        override val homeCarouselReset: String = "恢复默认封面"
        override val homeCarouselEmpty: String = "请在「我的」中启用或添加首页封面"
        override val customCoverLabel: (Int) -> String = { a -> "自定义封面 ${a}" }
        override val officialCoverTag: String = "官方作品"
        override val qrModeNative: String = "原生扫码"
        override val qrModeWechat: String = "微信扫码"
        override val qrWaitScanWechat: String = "请使用微信扫一扫登录"
        override val checkAllStatusAction: String = "一键检测状态"
        override val vipBadgeYes: String = "会员有效"
        override val vipBadgeNo: String = "普通账号"
        override val vipBadgeUnknown: String = "会员未知"
        override val accountExpiredHint: String = "会话可能已失效，请重新扫码登录"
        override val accountPlaylistsTitle: String = "账号歌单"
        override val refreshPlaylistsAction: String = "刷新歌单"
        override val playlistCatLiked: String = "我喜欢"
        override val playlistCatCreated: String = "自建"
        override val playlistCatCollected: String = "收藏"
        override val statusCheckedDone: String = "已完成三平台连接与会员检测"
        override val audioCacheTitle: String = "在线音频缓存"
        override val audioCacheSubtitle: String = "缓存上限 256 MB（单曲 64 MB），仅缓存完整合法音频"
        override val clearCacheAction: String = "清理缓存"
        override val cacheClearedMsg: String = "已清理在线音频缓存"
        override val onlineLinksTitle: String = "在线链接收藏"
        override val onlineLinkPlaceholder: String = "粘贴网易云单曲 / QQ songmid / B站 BV 链接"
        override val onlineLinkTitleHint: String = "自定义标题（可选）"
        override val saveOnlineLinkAction: String = "收藏链接"
        override val onlineLinkSavedMsg: String = "已收进在线链接库"
        override val openExternalLinkAction: String = "外部打开"
        override val applyLyricsToCurrentAction: String = "套用歌词"
        override val applyCoverOnlyAction: String = "仅套封面"
        override val applyLyricsOnlyAction: String = "仅套歌词"
        override val lyricsSearchKeywordHint: String = "自定义搜词关键词"
        override val bookmarkRecoveringMsg: String = "原文件不可用，正在跨源恢复书签曲目…"
        override val trialSkippedMsg: String = "已跳过试听片段，自动切换完整音源"
        override val onlineLinksEmptyHint: String = "尚未收藏在线链接。可粘贴单曲链接或在全局搜索中一键收藏。"
    }

    private val zhCn: AppStrings = ZhCnStrings()

    private val zhTw: AppStrings = object : ZhCnStrings() {
        override val studio = StudioStrings(AppLanguage.ZH_TW)
        override val cancel = "取消"
        override val confirm = "確認"
        override val close = "關閉"
        override val delete = "刪除"
        override val unlike = "取消喜歡"
        override val search = "搜尋"
        override val selected = "已選中"
        override val tabHome = "首頁"
        override val tabLibrary = "曲庫"
        override val tabCatalog = "作品"
        override val tabPlaylists = "歌單"
        override val tabSettings = "設定"
        override val miniPlaceholderTitle = "選擇一首，開始聆聽"
        override val miniPlaceholderArtist = "本地音樂 · Yorushika"
        override val homeTagline = "為喜歡的聲音留一個位置"
        override val homeHeroTitle = "讓故事，在旋律裡繼續"
        override val homeHeroSubtitle = "本地音樂優先，支援 AndroidX Media3 背景播放、三軌歌詞、物語畫廊與本地 MV。"
        override val importAudio = "匯入本地音樂"
        override val favorites = "我喜歡"
        override val statTracks = "本地曲目"
        override val statPlaylists = "個人歌單"
        override val statReleases = "收錄作品"
        override val storyTimeline = "故事時間線"
        override val galleryTitle = "夜鹿畫廊"
        override val mvLibrary = "本地 MV"
        override val onlineSources = "線上三平台"
        override val bookmarksTitle = "留住的一句"
        override val bookmarkEmptyPrompt = "在播放頁收藏你喜歡的歌詞句子"
        override val tapToJumpBookmark = "點擊跳回此句"
        override val featuredReleases = "夜鹿作品選集"
        override val recentlyAdded = "最近加入"
        override val recentlyPlayedTitle = "拾音手記"
        override val startCollection = "開始你的本地收藏"
        override val homeEmptyHint = "尚未匯入本地歌曲，點擊上方「匯入本地音樂」選擇 FLAC / MP3 / M4A 檔案。"
        override val libraryTitle = "本地曲庫"
        override val importShort = "匯入"
        override val librarySearchHint = "搜尋曲名、歌手或專輯"
        override val libraryEmptyTitle = "曲庫為空"
        override val libraryNoMatchTitle = "沒有符合的歌曲"
        override val libraryEmptyHint = "點擊右上角「匯入」從本機選擇音訊檔案。"
        override val libraryNoMatchHint = "試試調整搜尋關鍵字或篩選條件。"
        override val addToPlaylist = "加入歌單"
        override val catalogTitle = "夜鹿作品目錄"
        override val catalogSubtitle = "按發行作品翻閱曲目，支援列表與書架兩種檢視。"
        override val viewList = "列表"
        override val viewBookshelf = "書架"
        override val releaseDetailTitle = "作品詳情"
        override val releaseMatchedTapPlay = "本機已符合 · 點擊播放"
        override val releaseNotInLibrary = "未在本地曲庫中找到"
        override val playlistsTitle = "個人歌單"
        override val createPlaylist = "新增歌單"
        override val playlistNameHint = "輸入歌單名稱"
        override val createAction = "建立"
        override val playlistsEmptyTitle = "還沒有個人歌單"
        override val playlistsEmptyHint = "點擊右上角「新增歌單」，將本地收藏按心情整理。"
        override val deletePlaylistTitle = "確認刪除歌單？"
        override val confirmDelete = "確認刪除"
        override val addLocalTracksTitle = "從本地曲庫加入"
        override val allTracksInPlaylist = "所有本地曲目均已在此歌單中。"
        override val playlistEmptyTracksHint = "歌單尚無歌曲，點擊上方「+」從本地曲庫加入。"
        override val addAction = "加入"
        override val removeFromPlaylist = "移出歌單"
        override val shufflePlay = "隨機播放"
        override val playAll = "播放全部"
        override val moreActions = "更多操作"
        override val playlistSearchHint = "搜尋歌單名、簡介或曲目"
        override val editPlaylistTitle = "編輯歌單"
        override val playlistDescHint = "簡介 / 扉頁短記（可選）"
        override val saveAction = "儲存"
        override val manageAction = "管理"
        override val doneAction = "完成"
        override val selectAllAction = "全選"
        override val deselectAllAction = "取消全選"
        override val sortCustom = "自訂排序"
        override val sortAddedAsc = "最早加入"
        override val sortAddedDesc = "最新加入"
        override val nowPlayingHeader = "正在播放"
        override val lyricsTitle = "歌詞"
        override val collapsePlayer = "收起播放頁"
        override val returnToCover = "返回封面"
        override val expandLyrics = "展開全螢幕歌詞"
        override val searchOnlineLyrics = "搜尋線上歌詞"
        override val importLrcLyrics = "匯入 LRC 歌詞"
        override val importLocalLrcButton = "匯入本地 LRC 歌詞"
        override val onlineLyricsCandidates = "線上歌詞候選（點擊套用）"
        override val syncedTag = "同步"
        override val plainTag = "純文字"
        override val noLyricsYet = "尚無歌詞"
        override val lyricsTapToExpand = "歌詞 · 點擊展開全螢幕"
        override val bookmarkThisLine = "留住這句"
        override val shareLyricCard = "產生歌詞分享卡"
        override val noTrackSelected = "尚未選擇曲目"
        override val importInLibraryToPlay = "在曲庫匯入本地音訊後開始播放"
        override val playLinkedMv = "播放關聯 MV"
        override val switchSourceAction = "切源"
        override val switchSceneAction = "切換播放場景"
        override val playQueueTitle = "目前播放佇列"
        override val playQueueEmpty = "目前播放佇列為空"
        override val volumeLabel = "應用音量"
        override val muteAction = "靜音"
        override val unmuteAction = "恢復音量"
        override val lyricTranslationShort = "譯"
        override val lyricRomajiShort = "羅"
        override val lyricToggleHide = "隱詞"
        override val lyricToggleShow = "顯詞"
        override val lyricImportDialogTitle = "選擇匯入歌詞軌道"
        override val lyricTrackOriginal = "原文歌詞"
        override val lyricTrackTranslation = "譯文歌詞"
        override val lyricTrackRomaji = "羅馬音歌詞"
        override val tapResetZero = "歸零"
        override val mvImportLyrics = "匯入 MV 歌詞"
        override val settingsTitle = "設定"
        override val groupPlayback = "播放"
        override val groupLyricsDisplay = "歌詞與顯示"
        override val groupLocalLibrary = "本地曲庫"
        override val groupAppearance = "外觀與語言"
        override val rememberProgressTitle = "記住播放進度"
        override val rememberProgressSubtitle = "下次開啟時從原位置待播，不會自動播放。"
        override val sleepTimerTitle = "睡眠定時"
        override val sleepTimerOff = "未開啟"
        override val defaultPlaybackModeTitle = "預設播放模式"
        override val portraitDefaultPageTitle = "直向預設頁"
        override val lyricFontSizeTitle = "一般歌詞字號"
        override val refreshFlacTitle = "重新整理 FLAC 標籤與封面"
        override val refreshFlacSubtitle = "僅讀取已匯入副本，不修改音訊或歌單。"
        override val themeTitle = "主題"
        override val themeEffects = "主題動態效果"
        override val themeEffectsSubtitle = "在介面背景呈現雨霧、櫻花、星塵與墨韻動效。"
        override val languageTitle = "介面語言"
        override val playbackScene = "播放場景"
        override val storySkipLock = "跳過解鎖"
        override val storyAllShown = "已顯示全部"
        override val storyUnlocked = "已解鎖"
        override val storyLocked = "未解鎖"
        override val storyUnlockHintPrefix = "尚未點亮：播放「"
        override val storyUnlockHintSuffix = "」等曲目解鎖本篇信箋，或點擊右上角跳過解鎖。"
        override val galleryAddImage = "新增圖片"
        override val galleryFavorites = "收藏"
        override val galleryViewRelease = "點擊查看關聯作品"
        override val bookmarksSubtitle = "收藏你心動的歌詞瞬間，點擊即可跳回原曲對應秒數繼續聆聽。"
        override val bookmarksEmptyHint = "還沒有收藏的歌詞。在全螢幕播放頁點擊「留住這句」即可儲存。"
        override val deleteBookmark = "刪除書籤"
        override val jumpToLinePlay = "跳至此句播放"
        override val mvImportVideo = "匯入影片"
        override val mvEmptyTitle = "尚未匯入本地 MV 影片"
        override val mvEmptyHint = "支援 MP4 / MKV / WebM，匯入後可關聯音訊曲目並在播放時沿用同步歌詞。"
        override val mvUnlinked = "未關聯音訊曲目"
        override val mvLinkedPrefix = "已關聯音訊："
        override val mvUnlinkAction = "取消關聯"
        override val mvLinkAction = "關聯音訊曲目"
        override val mvDeleteAction = "刪除 MV"
        override val mvFullscreen = "全螢幕播放"
        override val mvExitFullscreen = "離開全螢幕"
        override val onlineRoutingButton = "順位與憑證"
        override val onlineRoutingTitle = "多音源順位與自動容災切源"
        override val onlineRoutingHintSuffix = "（主源受限時自動切至下一可用平台）"
        override val onlineRespectOrder = "嚴格按手動順位優先"
        override val onlineConnectedShort = "已連"
        override val onlineConnected = "已連線"
        override val onlineGuest = "訪客"
        override val onlinePlaylistImportTitle = "線上歌單匯入"
        override val onlineLoadButton = "載入"
        override val onlineImportLocalButton = "匯入本地"
        override val onlineSearchResultsTitle = "搜尋結果"
        override val onlineFeeLimitedTag = "受限·可切源"
        override val onlineCredTitleSuffix = " 憑證與介面"
        override val onlineCredKeystoreHint = "Cookie 透過 Android Keystore AES-256-GCM 加密儲存於本機。"
        override val onlineCredNicknameHint = "帳號備註（可選）"
        override val onlineCredCookieHint = "Cookie / Token（網易雲可直接貼上 MUSIC_U）"
        override val onlineCredApiUrlHint = "自建 API 位址（可選，如 https://...）"
        override val onlineCredClear = "清除憑證"
        override val onlineCredSave = "加密儲存"
        override val moveUp = "上移"
        override val moveDown = "下移"
        override val configureCredential = "設定憑證"
        override val qrLoginAction = "掃碼登入"
        override val qrLoginTitleSuffix = " 掃碼登入"
        override val qrLoading = "正在取得二維碼…"
        override val qrWaitScanNetease = "請使用網易雲音樂 App 掃碼登入"
        override val qrWaitScanQq = "請使用手機 QQ 掃碼登入"
        override val qrWaitScanKugou = "請使用酷狗音樂 App 掃碼登入"
        override val qrScannedConfirm = "已掃碼，請在手機 App 上點擊確認"
        override val qrExpiredHint = "二維碼已過期，請點擊重新整理"
        override val qrErrorHint = "取得或驗證二維碼失敗，請重試"
        override val qrRefresh = "重新整理"
        override val qrSaveImage = "儲存到相簿"
        override val qrSavedToGallery = "二維碼已儲存到相簿，可用官方 App 相簿掃碼"
        override val qrSaveAndOpenApp = "存碼並開啟"
        override val qrSavedAppNotFound = "二維碼已存相簿，未偵測到對應官方 App，請手動開啟掃碼"
        override val qrUseCookieFallback = "改用 Cookie"
        override val qrSinglePhoneTip = "單台手機可點「存碼並開啟」，進入官方 App 後選「掃一掃 → 相簿」確認即可。"
        override val formatSleepTimerMins: (Int) -> String = { "$it 分鐘後停止" }
        override val formatPlayCount: (Int) -> String = { "$it 次" }
        override val formatBatchRemove: (Int) -> String = { "移出所選 ($it)" }
        override val formatMatchedLocalCount: (Int) -> String = { "本機已符合 $it 首" }
        override val formatTracksCount: (Int) -> String = { "$it 首歌曲" }
        override val formatPlaylistDuration: (Int, Long) -> String = { count, mins -> "Yorushika · $count 首歌曲" + if (count > 0) " · 約 $mins 分鐘" else "" }
        override val formatDeletePlaylistBody: (String) -> String = { "將刪除歌單「$it」，此操作無法復原（不會刪除本地音訊檔案）。" }
        override val formatLyricsOffset: (Double) -> String = { "歌詞偏移 ${it}s" }
        override val formatStoryProgress: (Int, Int) -> String = { u, t -> "聆聽對應篇章的歌曲即可自動點亮章節（已解鎖 $u / $t）。" }
        override val formatSearchOnPlatform: (String) -> String = { "在 $it 搜尋歌曲" }
        override val formatEnterPlaylistId: (String) -> String = { "輸入${it}歌單 ID" }
        override val formatCurrentPriority: (String) -> String = { "目前順位：$it" }
        override val playbackModeLabel: (PlaybackMode) -> String = {
                when (it) {
                    PlaybackMode.SEQUENTIAL -> "順序播放"
                    PlaybackMode.REPEAT_ALL -> "列表循環"
                    PlaybackMode.REPEAT_ONE -> "單曲循環"
                    PlaybackMode.SHUFFLE -> "隨機播放"
                }
            }
        override val playbackSceneLabel: (PlaybackScene) -> String = {
                when (it) {
                    PlaybackScene.MINIMAL -> "極簡封面"
                    PlaybackScene.RAIN -> "雨窗咖啡"
                    PlaybackScene.SAKURA -> "春日櫻花"
                    PlaybackScene.MOONLIGHT -> "月光星塵"
                    PlaybackScene.SPECTRUM -> "律動頻譜"
                }
            }
        override val categoryLabel: (ReleaseCategory) -> String = {
                when (it) {
                    ReleaseCategory.ALL -> "全部"
                    ReleaseCategory.BAND -> "ヨルシカ"
                    ReleaseCategory.NBUNA -> "n-buna"
                    ReleaseCategory.SUIS -> "suis"
                    ReleaseCategory.COLLAB_N -> "合作曲(n)"
                    ReleaseCategory.COLLAB_S -> "合作曲(s)"
                    ReleaseCategory.OTHER -> "其他"
                }
            }
        override val portraitPageLabel: (String) -> String = {
                when (it) {
                    "自动" -> "自動"
                    "歌词" -> "歌詞"
                    else -> it
                }
            }
        override val lyricScaleLabel: (String) -> String = {
                when (it) {
                    "紧凑" -> "緊湊"
                    "标准" -> "標準"
                    "较大" -> "較大"
                    else -> it
                }
            }
        override val platformLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "網易雲音樂"
                    OnlinePlatform.QQ -> "QQ 音樂"
                    OnlinePlatform.KUGOU -> "酷狗音樂"
                }
            }
        override val platformShortLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "網易雲"
                    OnlinePlatform.QQ -> "QQ"
                    OnlinePlatform.KUGOU -> "酷狗"
                }
            }
        override val galleryRoomLabel: (GalleryRoom) -> String = {
                when (it) {
                    GalleryRoom.FAVORITES -> "我的收藏"
                    GalleryRoom.FANART -> "同人圖"
                    GalleryRoom.OFFICIAL_COVERS -> "官方作品封面"
                    GalleryRoom.COLLABORATIONS -> "官方聯動"
                    GalleryRoom.EXHIBITIONS -> "畫集與展覽"
                }
            }
        override val bookshelfCategoryLabel: (BookshelfCategory) -> String = {
                when (it) {
                    BookshelfCategory.ALL -> "全部藏書"
                    BookshelfCategory.FOREIGN -> "外國文學"
                    BookshelfCategory.JAPAN -> "日本文學"
                    BookshelfCategory.POETRY -> "詩歌與古典"
                }
            }
        override val seekThumbLabel: (SeekThumbPreset) -> String = {
                when (it) {
                    SeekThumbPreset.DEFAULT_DOT -> "預設圓點"
                    SeekThumbPreset.YORUSHIKA_MARK -> "夜鹿徽標"
                    SeekThumbPreset.SAKURA_PETAL -> "春櫻花瓣"
                    SeekThumbPreset.CRESCENT_MOON -> "新月"
                    SeekThumbPreset.VINYL -> "黑膠"
                }
            }
        override val viewTimeline = "時間線"
        override val favoriteReleasesOnly = "收藏作品"
        override val playAlbum = "播放全專"
        override val addAlbumToPlaylist = "整張加入歌單"
        override val listenOnline = "線上收聽"
        override val officialMvBadge = "官方 MV"
        override val chooseLocalVersion = "選擇本地版本"
        override val excludeMatchAction = "排除誤配"
        override val restoreAutoMatchAction = "恢復自動匹配"
        override val assignToCatalogAction = "手動歸類到作品"
        override val bindCustomMvAction = "綁定本地 MV"
        override val unbindCustomMvAction = "解除 MV 綁定"
        override val otherPoolEmptyHint = "全部本地曲目均已自動歸入對應作品。"
        override val otherPoolSubtitle = "以下本地曲目尚未匹配到官方發行，可點擊手動歸類。"
        override val formatVersionsCount: (Int) -> String = { "${it} 個本地版本" }
        override val storyTabTimeline = "故事時間線"
        override val storyTabBookshelf = "n-buna 的書架"
        override val storyResetProgress = "重設進度"
        override val storyResetConfirmTitle = "重設探索進度？"
        override val storyResetConfirmBody = "將清空十篇故事的聽歌解鎖紀錄（已點亮的隱藏主題 451 會永久保留）。"
        override val storyTheme451UnlockedBadge = "451 隱藏主題已永久點亮"
        override val storyTheme451LockedHint = "實聽集齊全部 10 篇故事即可永久解鎖隱藏主題「451」"
        override val storyUnlockedByPrefix = "拾得於："
        override val bookshelfSubtitle = "每一首歌的背後，都藏著一冊被反覆翻舊的書頁與詩行。"
        override val bookshelfViewCards = "借書卡"
        override val bookshelfViewSpines = "書脊架"
        override val bookshelfSearchHint = "搜尋歌名、原著書名或作家…"
        override val bookshelfListenSong = "聽這首歌"
        override val bookshelfOpenRelease = "檢視所屬作品"
        override val bookshelfSynopsisTitle = "原著概要"
        override val galleryRenameTitle = "重新命名圖片"
        override val galleryDeleteAction = "移除圖片"
        override val galleryPlayTrackHere = "在此聽歌"
        override val galleryEmptyRoomHint = "此展室暫無藏品。"
        override val galleryOfficialSource = "官方展籤"
        override val seekThumbTitle = "進度滑塊圖案"
        override val seekColorTitle = "進度條雙色"
        override val seekPlayedColorLabel = "已播放"
        override val seekRemainingColorLabel = "未播放"
        override val followThemeColor = "跟隨主題"
        override val relinkAction = "重新關聯"
        override val relinkFailed = "無法讀取所選檔案"
        override val libraryOrganize = "整理"
        override val untitledTrack = "未命名曲目"
        override val libraryRemoved: (Int) -> String = { "已移出 $it 首" }
        override val libraryAdded: (Int) -> String = { "已加入歌單 $it 首" }
        override val libraryImported: (Int) -> String = { "已匯入 $it 首本機音訊" }
        override val alreadyAdded = "所選曲目已在歌單中"
        override val libraryChecked = "檔案檢查完成"
        override val searchOffline = "未找到線上結果，請檢查網路或更換關鍵字"
        override val streamUnavailable = "暫時無法播放，請檢查帳號和網路"
        override val sourceSwitched = "已自動切換音源"
        override val greetingLateNight: String = "夜深了"
        override val greetingMorning: String = "早安"
        override val greetingNoon: String = "午安"
        override val greetingAfternoon: String = "午安"
        override val greetingEvening: String = "晚安"
        override val homeSearchLabel: String = "全域搜尋"
        override val quoteNext: String = "換一句"
        override val quotePlayFromHere: String = "從此句起播 →"
        override val quoteBrowseWorks: String = "翻閱作品 →"
        override val nowPlayingBadge: String = "播放中"
        override val sortDefault: String = "預設"
        override val sortName: String = "名稱"
        override val sortPlays: String = "常聽"
        override val fileFilterAll: String = "全部"
        override val fileFilterOk: String = "可用"
        override val fileFilterMissing: String = "缺失"
        override val recheckFiles: String = "重新檢查檔案"
        override val missingFilesBanner: (Int) -> String = { a -> "發現 ${a} 個原檔案已失聯，可重新選擇檔案關聯。" }
        override val batchSelectedCount: (Int) -> String = { a -> "已選 ${a} 首" }
        override val batchRemoveAction: String = "移出曲庫"
        override val batchAddToPlaylistAction: String = "加入歌單"
        override val renameTrackTitle: String = "重新命名"
        override val renameTrackHint: String = "顯示名稱（不更動原檔案）"
        override val removeConfirmTitle: String = "確認移出曲庫？"
        override val removeConfirmBody: (Int) -> String = { a -> "將從曲庫移出 ${a} 首，不會刪除原音訊檔案。" }
        override val fileInfoAction: String = "檔案資訊"
        override val fileInfoTitle: String = "檔案與輸出資訊"
        override val infoCodec: String = "編碼"
        override val infoSampleRate: String = "取樣率"
        override val infoBitDepth: String = "位元深度"
        override val infoChannels: String = "聲道"
        override val infoBitrate: String = "位元率"
        override val infoDuration: String = "時長"
        override val infoSize: String = "大小"
        override val infoPath: String = "來源"
        override val infoUnavailable: String = "無法讀取"
        override val collectionTitle: String = "曲目收集進度"
        override val collectionScopeBand: String = "夜鹿本篇"
        override val collectionScopeAll: String = "全企劃"
        override val collectionProgressLine: (Int, Int, Int) -> String = { a, b, c -> "已收集 ${a} / ${b} 首 · 還剩 ${c} 首未收集" }
        override val collectionComplete: (Int) -> String = { a -> "已全部收集 ${a} 首" }
        override val collectionShowMissing: String = "展開未收集清單"
        override val collectionHideMissing: String = "收起未收集清單"
        override val searchTitle: String = "全域搜尋"
        override val searchPlaceholder: String = "搜曲名、歌手、專輯或作品"
        override val searchLocalSection: String = "本地曲庫"
        override val searchCatalogSection: String = "夜鹿作品"
        override val searchOnlineSection: String = "線上音樂"
        override val preferredMv = "優先播放此影片"
        override val playbackFormat = "目前音訊"
        override val qualityPreference = "音質偏好"
        override val qualityNames = mapOf(AudioQuality.STANDARD to "標準", AudioQuality.HIGH to "高音質", AudioQuality.LOSSLESS to "無損")
        override val portableBackup = "資料備份與遷移"
        override val exportBackup = "匯出資料"
        override val importBackup = "合併備份"
        override val reportIssue = "回報問題"
        override val backupHint = "先匯入相同曲目，再合併歌單、喜歡、書籤和歌詞偏移。已有資料優先，不含音訊和帳號。"
        override val invalidBackup = "無法讀取備份"
        override val applyAppearance = "套用備份主題"
        override val backupMatches = "符合的曲目"
        override val recentSearches = "最近搜尋"
        override val clearSearches = "清除紀錄"
        override val showFullResults = "查看全部結果"
        override val trackNotes = "作品圖錄"
        override val shiftFollowing = "從本句起調整"
        override val exportLrc = "匯出校準歌詞"
        override val adjustedLyrics = "已調整歌詞時間"
        override val byAlbum = "按歌手與專輯分組"
        override val loadMoreSongs = "載入更多歌曲"
        override val searchEmptyHint: String = "輸入關鍵字，同時搜尋本地曲庫、夜鹿作品與線上三平台。"
        override val searchNoResult: String = "沒有找到相關結果"
        override val searchSearching: String = "正在搜尋線上平台…"
        override val searchMissingFile: String = "原檔案缺失"
        override val importFolderAction: String = "掃描資料夾"
        override val defaultPrefixTitle: String = "預設歌手前綴"
        override val defaultPrefixHint: String = "無歌手標註的匯入檔案將使用此歌手名"
        override val folderScanning: String = "正在遞迴掃描資料夾…"
        override val folderScanSummary: (Int, Int, Int) -> String = { a, b, c -> "已匯入 ${a} 首 · 重複略過 ${b} 首 · 失敗 ${c} 項" }
        override val autoEnrichRunning: String = "正在背景補全封面與歌詞…"
        override val autoEnrichDone: (Int, Int) -> String = { a, b -> "背景補全完成：封面 ${a} · 歌詞 ${b}" }
        override val profileTitle: String = "我的"
        override val changeAvatarAction: String = "更換頭像"
        override val resetAvatarAction: String = "恢復預設"
        override val editNicknameTitle: String = "編輯暱稱"
        override val homeCarouselTitle: String = "首頁封面輪播"
        override val homeCarouselSubtitle: String = "在首頁輪換顯示官方作品封面與自訂圖片"
        override val homeCarouselManage: String = "自訂封面"
        override val homeCarouselNext: String = "換一張"
        override val homeCarouselAddPhoto: String = "新增封面圖"
        override val homeCarouselReset: String = "恢復預設封面"
        override val homeCarouselEmpty: String = "請在「我的」中啟用或新增首頁封面"
        override val customCoverLabel: (Int) -> String = { a -> "自訂封面 ${a}" }
        override val officialCoverTag: String = "官方作品"
        override val qrModeNative: String = "原生掃碼"
        override val qrModeWechat: String = "微信掃碼"
        override val qrWaitScanWechat: String = "請使用微信掃一掃登入"
        override val checkAllStatusAction: String = "一鍵檢測狀態"
        override val vipBadgeYes: String = "會員有效"
        override val vipBadgeNo: String = "一般帳號"
        override val vipBadgeUnknown: String = "會員未知"
        override val accountExpiredHint: String = "工作階段可能已失效，請重新掃碼登入"
        override val accountPlaylistsTitle: String = "帳號歌單"
        override val refreshPlaylistsAction: String = "重新整理歌單"
        override val playlistCatLiked: String = "我喜歡"
        override val playlistCatCreated: String = "自建"
        override val playlistCatCollected: String = "收藏"
        override val statusCheckedDone: String = "已完成三平台連線與會員檢測"
        override val audioCacheTitle: String = "線上音訊快取"
        override val audioCacheSubtitle: String = "快取上限 256 MB（單曲 64 MB），僅快取完整合法音訊"
        override val clearCacheAction: String = "清理快取"
        override val cacheClearedMsg: String = "已清理線上音訊快取"
        override val onlineLinksTitle: String = "線上連結收藏"
        override val onlineLinkPlaceholder: String = "貼上網易雲單曲 / QQ songmid / B站 BV 連結"
        override val onlineLinkTitleHint: String = "自訂標題（可選）"
        override val saveOnlineLinkAction: String = "收藏連結"
        override val onlineLinkSavedMsg: String = "已收進線上連結庫"
        override val openExternalLinkAction: String = "外部開啟"
        override val applyLyricsToCurrentAction: String = "套用歌詞"
        override val applyCoverOnlyAction: String = "僅套封面"
        override val applyLyricsOnlyAction: String = "僅套歌詞"
        override val lyricsSearchKeywordHint: String = "自訂搜詞關鍵字"
        override val bookmarkRecoveringMsg: String = "原檔案不可用，正在跨源恢復書籤曲目…"
        override val trialSkippedMsg: String = "已略過試聽片段，自動切換完整音源"
        override val onlineLinksEmptyHint: String = "尚未收藏線上連結。可貼上單曲連結或在全域搜尋中一鍵收藏。"
    }

    private val ja: AppStrings = object : AppStrings {
        override val studio = StudioStrings(AppLanguage.JA)
        override val back = "戻る"
        override val cancel = "キャンセル"
        override val confirm = "確認"
        override val close = "閉じる"
        override val delete = "削除"
        override val play = "再生"
        override val pause = "一時停止"
        override val previous = "前の曲"
        override val next = "次の曲"
        override val like = "お気に入り"
        override val unlike = "お気に入り解除"
        override val all = "すべて"
        override val search = "検索"
        override val selected = "選択中"
        override val tabHome = "ホーム"
        override val tabLibrary = "曲庫"
        override val tabCatalog = "作品"
        override val tabPlaylists = "プレイリスト"
        override val tabSettings = "設定"
        override val miniPlaceholderTitle = "曲を選んで再生を始める"
        override val miniPlaceholderArtist = "ローカル音源 · Yorushika"
        override val homeTagline = "好きな音のために、ひとつの場所を"
        override val homeHeroTitle = "物語は、旋律の中で続く"
        override val homeHeroSubtitle = "ローカル音源優先。Media3 バックグラウンド再生、3トラック歌詞、物語・ギャラリー・ローカルMV対応。"
        override val importAudio = "ローカル音源を追加"
        override val favorites = "お気に入り"
        override val statTracks = "ローカル曲"
        override val statPlaylists = "プレイリスト"
        override val statReleases = "収録作品"
        override val storyTimeline = "物語年表"
        override val galleryTitle = "ギャラリー"
        override val mvLibrary = "ローカル MV"
        override val onlineSources = "オンライン音源"
        override val bookmarksTitle = "留めた一行"
        override val bookmarkEmptyPrompt = "再生画面でお気に入りの歌詞を保存できます"
        override val tapToJumpBookmark = "タップしてこの行へ"
        override val featuredReleases = "ヨルシカ作品選集"
        override val recentlyAdded = "最近追加した曲"
        override val recentlyPlayedTitle = "拾音手記"
        override val startCollection = "ローカルコレクションを始める"
        override val homeEmptyHint = "まだ曲がありません。「ローカル音源を追加」から FLAC / MP3 / M4A を選択してください。"
        override val unitChapters = "篇"
        override val unitPhotos = "枚"
        override val unitVideos = "本"
        override val unitTracksShort = "曲"
        override val libraryTitle = "ローカル曲庫"
        override val importShort = "追加"
        override val librarySearchHint = "曲名・アーティスト・アルバムを検索"
        override val libraryEmptyTitle = "曲庫は空です"
        override val libraryNoMatchTitle = "一致する曲がありません"
        override val libraryEmptyHint = "右上の「追加」から端末の音声ファイルを選択してください。"
        override val libraryNoMatchHint = "検索キーワードやフィルターを変更してみてください。"
        override val addToPlaylist = "プレイリストに追加"
        override val catalogTitle = "ヨルシカ作品目録"
        override val catalogSubtitle = "作品ごとに楽曲を閲覧。リストと本棚表示を切り替えられます。"
        override val viewList = "リスト"
        override val viewBookshelf = "本棚"
        override val releaseDetailTitle = "作品詳細"
        override val releaseMatchedTapPlay = "端末に一致 · タップで再生"
        override val releaseNotInLibrary = "ローカル曲庫に未登録"
        override val playlistsTitle = "プレイリスト"
        override val createPlaylist = "新規作成"
        override val playlistNameHint = "プレイリスト名を入力"
        override val createAction = "作成"
        override val playlistsEmptyTitle = "プレイリストがありません"
        override val playlistsEmptyHint = "右上の「新規作成」からお気に入りの曲をまとめましょう。"
        override val deletePlaylistTitle = "プレイリストを削除しますか？"
        override val confirmDelete = "削除する"
        override val addLocalTracksTitle = "ローカル曲庫から追加"
        override val allTracksInPlaylist = "すべてのローカル曲が追加済みです。"
        override val playlistEmptyTracksHint = "曲がありません。上の「+」から追加してください。"
        override val addAction = "追加"
        override val removeFromPlaylist = "リストから削除"
        override val shufflePlay = "シャッフル再生"
        override val playAll = "すべて再生"
        override val moreActions = "その他"
        override val playlistSearchHint = "プレイリスト名・説明・曲名で検索"
        override val editPlaylistTitle = "プレイリストを編集"
        override val playlistDescHint = "説明・メモ（任意）"
        override val saveAction = "保存"
        override val manageAction = "管理"
        override val doneAction = "完了"
        override val selectAllAction = "すべて選択"
        override val deselectAllAction = "選択解除"
        override val sortCustom = "カスタム順"
        override val sortAddedAsc = "追加が古い順"
        override val sortAddedDesc = "追加が新しい順"
        override val nowPlayingHeader = "再生中"
        override val lyricsTitle = "歌詞"
        override val collapsePlayer = "再生画面を閉じる"
        override val returnToCover = "ジャケットに戻る"
        override val expandLyrics = "全画面歌詞を表示"
        override val searchOnlineLyrics = "オンライン歌詞を検索"
        override val importLrcLyrics = "LRC 歌詞を読み込む"
        override val importLocalLrcButton = "ローカル LRC を読み込む"
        override val onlineLyricsCandidates = "オンライン歌詞候補（タップで適用）"
        override val syncedTag = "同期"
        override val plainTag = "テキスト"
        override val noLyricsYet = "歌詞がありません"
        override val lyricsTapToExpand = "歌詞 · タップで全画面表示"
        override val bookmarkThisLine = "この一行を留める"
        override val shareLyricCard = "歌詞カードを書き出す"
        override val noTrackSelected = "曲が選択されていません"
        override val importInLibraryToPlay = "曲庫からローカル音源を追加してください"
        override val playLinkedMv = "関連 MV を再生"
        override val switchSourceAction = "音源切替"
        override val switchSceneAction = "再生シーン切替"
        override val playQueueTitle = "再生キュー"
        override val playQueueEmpty = "再生キューは空です"
        override val volumeLabel = "アプリ音量"
        override val muteAction = "ミュート"
        override val unmuteAction = "ミュート解除"
        override val lyricTranslationShort = "訳"
        override val lyricRomajiShort = "ロ"
        override val lyricToggleHide = "隠す"
        override val lyricToggleShow = "表示"
        override val lyricImportDialogTitle = "読み込む歌詞トラックを選択"
        override val lyricTrackOriginal = "原文歌詞"
        override val lyricTrackTranslation = "翻訳歌詞"
        override val lyricTrackRomaji = "ローマ字歌詞"
        override val tapResetZero = "リセット"
        override val mvImportLyrics = "MV 歌詞を読込"
        override val settingsTitle = "設定"
        override val groupPlayback = "再生"
        override val groupLyricsDisplay = "歌詞と表示"
        override val groupLocalLibrary = "ローカル曲庫"
        override val groupAppearance = "外観と言語"
        override val rememberProgressTitle = "再生位置を記憶"
        override val rememberProgressSubtitle = "次回起動時に前回の位置から待機します（自動再生なし）。"
        override val sleepTimerTitle = "スリープタイマー"
        override val sleepTimerOff = "オフ"
        override val defaultPlaybackModeTitle = "デフォルト再生モード"
        override val portraitDefaultPageTitle = "縦画面の初期表示"
        override val lyricFontSizeTitle = "歌詞の文字サイズ"
        override val refreshFlacTitle = "FLAC タグとジャケットを更新"
        override val refreshFlacSubtitle = "取り込み済みのコピーのみ読み取ります。"
        override val themeTitle = "テーマ"
        override val themeEffects = "テーマ背景エフェクト"
        override val themeEffectsSubtitle = "雨粒・桜吹雪・月光・墨の粒子アニメーションを表示します。"
        override val languageTitle = "表示言語"
        override val playbackScene = "再生シーン"
        override val storySkipLock = "ロック解除"
        override val storyAllShown = "全章表示中"
        override val storyUnlocked = "解放済み"
        override val storyLocked = "未解放"
        override val storyUnlockHintPrefix = "未解放：「"
        override val storyUnlockHintSuffix = "」などの収録曲を再生するか、右上でロック解除してください。"
        override val galleryAddImage = "画像を追加"
        override val galleryFavorites = "お気に入り"
        override val galleryViewRelease = "関連作品を見る"
        override val bookmarksSubtitle = "心に残った歌詞を保存し、タップでその秒数から再生できます。"
        override val bookmarksEmptyHint = "保存された歌詞はありません。全画面歌詞で「この一行を留める」を押してください。"
        override val deleteBookmark = "ブックマークを削除"
        override val jumpToLinePlay = "この行から再生"
        override val mvImportVideo = "動画を追加"
        override val mvEmptyTitle = "ローカル MV がありません"
        override val mvEmptyHint = "MP4 / MKV / WebM 対応。ローカル曲と紐づけると同期歌詞を重ねて表示できます。"
        override val mvUnlinked = "紐づけなし"
        override val mvLinkedPrefix = "紐づけ曲："
        override val mvUnlinkAction = "紐づけ解除"
        override val mvLinkAction = "楽曲を紐づける"
        override val mvDeleteAction = "MV を削除"
        override val mvFullscreen = "全画面"
        override val mvExitFullscreen = "全画面終了"
        override val onlineRoutingButton = "優先順位と認証"
        override val onlineRoutingTitle = "マルチ音源の優先順位と自動フェイルオーバー"
        override val onlineRoutingHintSuffix = "（再生制限時は次のプラットフォームへ自動切替）"
        override val onlineRespectOrder = "手動の優先順位を最優先"
        override val onlineConnectedShort = "接続済"
        override val onlineConnected = "接続済み"
        override val onlineGuest = "ゲスト"
        override val onlinePlaylistImportTitle = "オンラインプレイリスト取込"
        override val onlineLoadButton = "読込"
        override val onlineImportLocalButton = "ローカルへ取込"
        override val onlineSearchResultsTitle = "検索結果"
        override val onlineFeeLimitedTag = "制限あり・切替可"
        override val onlineCredTitleSuffix = " 認証と API 設定"
        override val onlineCredKeystoreHint = "Cookie は Android Keystore AES-256-GCM で端末内に暗号化保存されます。"
        override val onlineCredNicknameHint = "メモ（任意）"
        override val onlineCredCookieHint = "Cookie / Token（Netease は MUSIC_U のみ貼付可）"
        override val onlineCredApiUrlHint = "セルフホスト API URL（任意）"
        override val onlineCredClear = "認証を削除"
        override val onlineCredSave = "暗号化保存"
        override val moveUp = "上へ"
        override val moveDown = "下へ"
        override val configureCredential = "認証設定"
        override val qrLoginAction = "QR ログイン"
        override val qrLoginTitleSuffix = " QR ログイン"
        override val qrLoading = "QR コードを取得中…"
        override val qrWaitScanNetease = "Netease Music アプリで QR をスキャンしてください"
        override val qrWaitScanQq = "QQ アプリで QR をスキャンしてください"
        override val qrWaitScanKugou = "Kugou Music アプリで QR をスキャンしてください"
        override val qrScannedConfirm = "スキャン済み・アプリ側で承認してください"
        override val qrExpiredHint = "QR コードの有効期限切れです。更新してください"
        override val qrErrorHint = "QR コードの取得または確認に失敗しました"
        override val qrRefresh = "更新"
        override val qrSaveImage = "画像を保存"
        override val qrSavedToGallery = "QR 画像をアルバムに保存しました"
        override val qrSaveAndOpenApp = "保存して開く"
        override val qrSavedAppNotFound = "QR を保存しました。公式アプリが見つからないため手動で開いてください"
        override val qrUseCookieFallback = "Cookie 入力"
        override val qrSinglePhoneTip = "1台の端末の場合は「保存して開く」を押し、公式アプリの画像スキャンから読み取ってください。"
        override val formatSleepTimerMins: (Int) -> String = { "${it} 分後に停止" }
        override val formatPlayCount: (Int) -> String = { "${it} 回" }
        override val formatBatchRemove: (Int) -> String = { "選択を削除 ($it)" }
        override val formatMatchedLocalCount: (Int) -> String = { "端末に $it 曲一致" }
        override val formatTracksCount: (Int) -> String = { "$it 曲" }
        override val formatPlaylistDuration: (Int, Long) -> String = { count, mins -> "Yorushika · $count 曲" + if (count > 0) " · 約 $mins 分" else "" }
        override val formatDeletePlaylistBody: (String) -> String = { "プレイリスト「$it」を削除しますか？（端末の音声ファイルは削除されません）" }
        override val formatLyricsOffset: (Double) -> String = { "歌詞オフセット ${it}s" }
        override val formatStoryProgress: (Int, Int) -> String = { u, t -> "対応する楽曲を再生すると章が自動解放されます（解放済み $u / $t）。" }
        override val formatSearchOnPlatform: (String) -> String = { "$it で曲を検索" }
        override val formatEnterPlaylistId: (String) -> String = { "${it} のプレイリスト ID を入力" }
        override val formatCurrentPriority: (String) -> String = { "現在の優先順：$it" }
        override val playbackModeLabel: (PlaybackMode) -> String = {
                when (it) {
                    PlaybackMode.SEQUENTIAL -> "順番再生"
                    PlaybackMode.REPEAT_ALL -> "全曲リピート"
                    PlaybackMode.REPEAT_ONE -> "1曲リピート"
                    PlaybackMode.SHUFFLE -> "シャッフル"
                }
            }
        override val playbackSceneLabel: (PlaybackScene) -> String = {
                when (it) {
                    PlaybackScene.MINIMAL -> "ミニマル"
                    PlaybackScene.RAIN -> "雨とカプチーノ"
                    PlaybackScene.SAKURA -> "春と桜"
                    PlaybackScene.MOONLIGHT -> "月光と星屑"
                    PlaybackScene.SPECTRUM -> "スペクトラム"
                }
            }
        override val categoryLabel: (ReleaseCategory) -> String = {
                when (it) {
                    ReleaseCategory.ALL -> "すべて"
                    ReleaseCategory.BAND -> "ヨルシカ"
                    ReleaseCategory.NBUNA -> "n-buna"
                    ReleaseCategory.SUIS -> "suis"
                    ReleaseCategory.COLLAB_N -> "コラボ(n)"
                    ReleaseCategory.COLLAB_S -> "コラボ(s)"
                    ReleaseCategory.OTHER -> "その他"
                }
            }
        override val portraitPageLabel: (String) -> String = {
                when (it) {
                    "自动" -> "自動"
                    "封面" -> "ジャケット"
                    "歌词" -> "歌詞"
                    else -> it
                }
            }
        override val lyricScaleLabel: (String) -> String = {
                when (it) {
                    "紧凑" -> "小"
                    "标准" -> "標準"
                    "较大" -> "大"
                    else -> it
                }
            }
        override val platformLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "Netease Cloud Music"
                    OnlinePlatform.QQ -> "QQ Music"
                    OnlinePlatform.KUGOU -> "Kugou Music"
                }
            }
        override val platformShortLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "Netease"
                    OnlinePlatform.QQ -> "QQ"
                    OnlinePlatform.KUGOU -> "Kugou"
                }
            }
        override val galleryRoomLabel: (GalleryRoom) -> String = {
                when (it) {
                    GalleryRoom.FAVORITES -> "お気に入り"
                    GalleryRoom.FANART -> "ファンアート"
                    GalleryRoom.OFFICIAL_COVERS -> "公式ジャケット"
                    GalleryRoom.COLLABORATIONS -> "公式コラボ"
                    GalleryRoom.EXHIBITIONS -> "画集・展示"
                }
            }
        override val bookshelfCategoryLabel: (BookshelfCategory) -> String = {
                when (it) {
                    BookshelfCategory.ALL -> "すべて"
                    BookshelfCategory.FOREIGN -> "海外文学"
                    BookshelfCategory.JAPAN -> "日本文学"
                    BookshelfCategory.POETRY -> "詩歌・古典"
                }
            }
        override val seekThumbLabel: (SeekThumbPreset) -> String = {
                when (it) {
                    SeekThumbPreset.DEFAULT_DOT -> "標準ドット"
                    SeekThumbPreset.YORUSHIKA_MARK -> "ヨルシカ紋章"
                    SeekThumbPreset.SAKURA_PETAL -> "桜の花びら"
                    SeekThumbPreset.CRESCENT_MOON -> "三日月"
                    SeekThumbPreset.VINYL -> "レコード"
                }
            }
        override val viewTimeline = "年表"
        override val favoriteReleasesOnly = "お気に入り作品"
        override val playAlbum = "アルバム再生"
        override val addAlbumToPlaylist = "作品をリストへ"
        override val listenOnline = "オンライン試聴"
        override val officialMvBadge = "公式 MV"
        override val chooseLocalVersion = "ローカル版を選択"
        override val excludeMatchAction = "誤一致を除外"
        override val restoreAutoMatchAction = "自動一致を復元"
        override val assignToCatalogAction = "作品に手動割当"
        override val bindCustomMvAction = "ローカル MV を紐づけ"
        override val unbindCustomMvAction = "MV 紐づけ解除"
        override val otherPoolEmptyHint = "すべてのローカル曲が作品目録に一致しています。"
        override val otherPoolSubtitle = "未一致のローカル曲です。タップして作品へ手動割当できます。"
        override val formatVersionsCount: (Int) -> String = { "${it} 件のローカル版" }
        override val storyTabTimeline = "物語年表"
        override val storyTabBookshelf = "n-buna の本棚"
        override val storyResetProgress = "進捗リセット"
        override val storyResetConfirmTitle = "探索進捗をリセットしますか？"
        override val storyResetConfirmBody = "全10章の解放記録を初期化します（解放済みの隠しテーマ「451」は保持されます）。"
        override val storyTheme451UnlockedBadge = "隠しテーマ「451」解放済み"
        override val storyTheme451LockedHint = "全10章を聴いて集めると隠しテーマ「451」が永久解放されます"
        override val storyUnlockedByPrefix = "解放曲："
        override val bookshelfSubtitle = "楽曲の奥にある文学作品と詩行の出典索引です。"
        override val bookshelfViewCards = "貸出カード"
        override val bookshelfViewSpines = "背表紙棚"
        override val bookshelfSearchHint = "曲名・書名・著者で検索…"
        override val bookshelfListenSong = "この曲を聴く"
        override val bookshelfOpenRelease = "収録作品を見る"
        override val bookshelfSynopsisTitle = "原著あらすじ"
        override val galleryRenameTitle = "画像名を変更"
        override val galleryDeleteAction = "画像を削除"
        override val galleryPlayTrackHere = "このまま再生"
        override val galleryEmptyRoomHint = "この展示室にはまだ作品がありません。"
        override val galleryOfficialSource = "公式キャプション"
        override val seekThumbTitle = "シークつまみ形状"
        override val seekColorTitle = "シークバー配色"
        override val seekPlayedColorLabel = "再生済み"
        override val seekRemainingColorLabel = "未再生"
        override val followThemeColor = "テーマ連動"
        override val relinkAction = "ファイルを再指定"
        override val relinkFailed = "選択したファイルを読み込めません"
        override val libraryOrganize = "整理"
        override val untitledTrack = "無題の曲"
        override val libraryRemoved: (Int) -> String = { "$it 曲を削除しました" }
        override val libraryAdded: (Int) -> String = { "$it 曲を追加しました" }
        override val libraryImported: (Int) -> String = { "$it 曲を読み込みました" }
        override val alreadyAdded = "選択した曲は追加済みです"
        override val libraryChecked = "ファイルの確認が完了しました"
        override val searchOffline = "オンラインの結果がありません。接続や検索語を確認してください"
        override val streamUnavailable = "再生できません。アカウントと接続を確認してください"
        override val sourceSwitched = "音源を切り替えました"
        override val greetingLateNight: String = "夜更けですね"
        override val greetingMorning: String = "おはようございます"
        override val greetingNoon: String = "こんにちは"
        override val greetingAfternoon: String = "こんにちは"
        override val greetingEvening: String = "こんばんは"
        override val homeSearchLabel: String = "全体検索"
        override val quoteNext: String = "次の一行"
        override val quotePlayFromHere: String = "この行から再生 →"
        override val quoteBrowseWorks: String = "作品を見る →"
        override val nowPlayingBadge: String = "再生中"
        override val sortDefault: String = "標準"
        override val sortName: String = "名前"
        override val sortPlays: String = "よく聴く"
        override val fileFilterAll: String = "すべて"
        override val fileFilterOk: String = "利用可"
        override val fileFilterMissing: String = "欠損"
        override val recheckFiles: String = "ファイルを再確認"
        override val missingFilesBanner: (Int) -> String = { a -> "${a} 件の元ファイルが見つかりません。" }
        override val batchSelectedCount: (Int) -> String = { a -> "${a} 曲を選択" }
        override val batchRemoveAction: String = "ライブラリから削除"
        override val batchAddToPlaylistAction: String = "プレイリストに追加"
        override val renameTrackTitle: String = "名前を変更"
        override val renameTrackHint: String = "表示名（元ファイルは変更しません）"
        override val removeConfirmTitle: String = "ライブラリから削除しますか？"
        override val removeConfirmBody: (Int) -> String = { a -> "${a} 曲をライブラリから削除します。元の音源ファイルは削除されません。" }
        override val fileInfoAction: String = "ファイル情報"
        override val fileInfoTitle: String = "ファイルと出力情報"
        override val infoCodec: String = "形式"
        override val infoSampleRate: String = "サンプルレート"
        override val infoBitDepth: String = "ビット深度"
        override val infoChannels: String = "チャンネル"
        override val infoBitrate: String = "ビットレート"
        override val infoDuration: String = "長さ"
        override val infoSize: String = "サイズ"
        override val infoPath: String = "ソース"
        override val infoUnavailable: String = "取得できません"
        override val collectionTitle: String = "楽曲コレクション進捗"
        override val collectionScopeBand: String = "ヨルシカ本編"
        override val collectionScopeAll: String = "全プロジェクト"
        override val collectionProgressLine: (Int, Int, Int) -> String = { a, b, c -> "収集済み ${a} / ${b} 曲 · 未収集 ${c} 曲" }
        override val collectionComplete: (Int) -> String = { a -> "コンプリート済み（${a} 曲）" }
        override val collectionShowMissing: String = "未収集リストを開く"
        override val collectionHideMissing: String = "未収集リストを閉じる"
        override val searchTitle: String = "全体検索"
        override val searchPlaceholder: String = "曲名・アーティスト・アルバム・作品"
        override val searchLocalSection: String = "ローカル"
        override val searchCatalogSection: String = "ヨルシカ作品"
        override val searchOnlineSection: String = "オンライン"
        override val preferredMv = "この動画を優先"
        override val playbackFormat = "再生中の音声"
        override val qualityPreference = "優先する音質"
        override val qualityNames = mapOf(AudioQuality.STANDARD to "標準", AudioQuality.HIGH to "高音質", AudioQuality.LOSSLESS to "ロスレス")
        override val portableBackup = "バックアップと移行"
        override val exportBackup = "書き出す"
        override val importBackup = "読み込んで統合"
        override val reportIssue = "問題を報告"
        override val backupHint = "先に曲を取り込んでください。プレイリスト、お気に入り、しおりと歌詞のずれを統合します。音源とアカウントは含みません。"
        override val invalidBackup = "読み込みに失敗しました"
        override val applyAppearance = "テーマを適用"
        override val backupMatches = "一致した曲"
        override val recentSearches = "最近の検索"
        override val clearSearches = "履歴を消去"
        override val showFullResults = "すべての結果"
        override val trackNotes = "作品図録"
        override val shiftFollowing = "この行以降を調整"
        override val exportLrc = "調整した歌詞を書き出す"
        override val adjustedLyrics = "歌詞のタイミングを調整しました"
        override val byAlbum = "アーティスト・アルバム別"
        override val loadMoreSongs = "さらに曲を読み込む"
        override val searchEmptyHint: String = "キーワードでローカル・作品・オンライン3音源を横断検索します。"
        override val searchNoResult: String = "該当する結果がありません"
        override val searchSearching: String = "オンライン検索中…"
        override val searchMissingFile: String = "元ファイルなし"
        override val importFolderAction: String = "フォルダをスキャン"
        override val defaultPrefixTitle: String = "既定アーティスト名"
        override val defaultPrefixHint: String = "アーティスト未記載の曲に適用されます"
        override val folderScanning: String = "フォルダをスキャン中…"
        override val folderScanSummary: (Int, Int, Int) -> String = { a, b, c -> "${a} 曲追加 · 重複 ${b} 件 · 失敗 ${c} 件" }
        override val autoEnrichRunning: String = "カバーと歌詞を自動補完中…"
        override val autoEnrichDone: (Int, Int) -> String = { a, b -> "自動補完完了：ジャケット ${a} · 歌詞 ${b}" }
        override val profileTitle: String = "マイページ"
        override val changeAvatarAction: String = "アバターを変更"
        override val resetAvatarAction: String = "デフォルトに戻す"
        override val editNicknameTitle: String = "ニックネームを編集"
        override val homeCarouselTitle: String = "ホーム表紙スライド"
        override val homeCarouselSubtitle: String = "公式ジャケットや画像をホームで順番に表示します"
        override val homeCarouselManage: String = "表紙を管理"
        override val homeCarouselNext: String = "次へ"
        override val homeCarouselAddPhoto: String = "画像を追加"
        override val homeCarouselReset: String = "初期設定に戻す"
        override val homeCarouselEmpty: String = "マイページで表紙を有効にするか追加してください"
        override val customCoverLabel: (Int) -> String = { a -> "カスタム表紙 ${a}" }
        override val officialCoverTag: String = "公式ジャケット"
        override val qrModeNative: String = "公式QR"
        override val qrModeWechat: String = "WeChat QR"
        override val qrWaitScanWechat: String = "WeChat でQRをスキャンしてください"
        override val checkAllStatusAction: String = "接続状態を一括確認"
        override val vipBadgeYes: String = "VIP有効"
        override val vipBadgeNo: String = "通常会員"
        override val vipBadgeUnknown: String = "状態不明"
        override val accountExpiredHint: String = "セッション期限切れの可能性があります。再ログインしてください"
        override val accountPlaylistsTitle: String = "アカウントのプレイリスト"
        override val refreshPlaylistsAction: String = "更新"
        override val playlistCatLiked: String = "お気に入り"
        override val playlistCatCreated: String = "作成"
        override val playlistCatCollected: String = "保存"
        override val statusCheckedDone: String = "3プラットフォームの状態確認が完了しました"
        override val audioCacheTitle: String = "オンライン音声キャッシュ"
        override val audioCacheSubtitle: String = "上限 256 MB（1曲 64 MB）。完全な音源のみ保存します"
        override val clearCacheAction: String = "キャッシュを削除"
        override val cacheClearedMsg: String = "音声キャッシュを削除しました"
        override val onlineLinksTitle: String = "オンラインリンク集"
        override val onlineLinkPlaceholder: String = "NetEase / QQ songmid / Bilibili BV URL"
        override val onlineLinkTitleHint: String = "タイトル（任意）"
        override val saveOnlineLinkAction: String = "リンクを保存"
        override val onlineLinkSavedMsg: String = "リンクを保存しました"
        override val openExternalLinkAction: String = "外部で開く"
        override val applyLyricsToCurrentAction: String = "歌詞を適用"
        override val applyCoverOnlyAction: String = "ジャケットのみ"
        override val applyLyricsOnlyAction: String = "歌詞のみ"
        override val lyricsSearchKeywordHint: String = "歌詞検索キーワード"
        override val bookmarkRecoveringMsg: String = "元ファイル不在のため他音源から復元中…"
        override val trialSkippedMsg: String = "試聴版をスキップし完全版へ切替えました"
        override val onlineLinksEmptyHint: String = "保存済みリンクはありません。URL入力または検索結果から保存できます。"
    }

    private val en: AppStrings = object : AppStrings {
        override val studio = StudioStrings(AppLanguage.EN)
        override val back = "Back"
        override val cancel = "Cancel"
        override val confirm = "Confirm"
        override val close = "Close"
        override val delete = "Delete"
        override val play = "Play"
        override val pause = "Pause"
        override val previous = "Previous"
        override val next = "Next"
        override val like = "Like"
        override val unlike = "Unlike"
        override val all = "All"
        override val search = "Search"
        override val selected = "Selected"
        override val tabHome = "Home"
        override val tabLibrary = "Library"
        override val tabCatalog = "Catalog"
        override val tabPlaylists = "Playlists"
        override val tabSettings = "Settings"
        override val miniPlaceholderTitle = "Pick a song to begin"
        override val miniPlaceholderArtist = "Local Audio · Yorushika"
        override val homeTagline = "A quiet place for the songs you keep"
        override val homeHeroTitle = "Let the story live in melody"
        override val homeHeroSubtitle = "Local-first playback with Media3 background audio, 3-track lyrics, story timeline, gallery & local MV."
        override val importAudio = "Import Audio"
        override val favorites = "Favorites"
        override val statTracks = "Tracks"
        override val statPlaylists = "Playlists"
        override val statReleases = "Releases"
        override val storyTimeline = "Story"
        override val galleryTitle = "Gallery"
        override val mvLibrary = "Local MV"
        override val onlineSources = "Online Sources"
        override val bookmarksTitle = "Saved Line"
        override val bookmarkEmptyPrompt = "Save your favorite lyric lines while playing"
        override val tapToJumpBookmark = "Tap to jump to line"
        override val featuredReleases = "Yorushika Discography"
        override val recentlyAdded = "Recently Added"
        override val recentlyPlayedTitle = "Listening Log"
        override val startCollection = "Start your local collection"
        override val homeEmptyHint = "No local tracks yet. Tap Import Audio above to pick FLAC / MP3 / M4A files."
        override val unitChapters = "ch."
        override val unitPhotos = "items"
        override val unitVideos = "videos"
        override val unitTracksShort = "tracks"
        override val libraryTitle = "Local Library"
        override val importShort = "Import"
        override val librarySearchHint = "Search title, artist, or album"
        override val libraryEmptyTitle = "Library is empty"
        override val libraryNoMatchTitle = "No matching tracks"
        override val libraryEmptyHint = "Tap Import above to pick audio files from your device."
        override val libraryNoMatchHint = "Try another keyword or clear filters."
        override val addToPlaylist = "Add to playlist"
        override val catalogTitle = "Yorushika Catalog"
        override val catalogSubtitle = "Browse releases in list or bookshelf view; local tracks auto-link."
        override val viewList = "List"
        override val viewBookshelf = "Bookshelf"
        override val releaseDetailTitle = "Release Detail"
        override val releaseMatchedTapPlay = "Matched locally · Tap to play"
        override val releaseNotInLibrary = "Not in local library"
        override val playlistsTitle = "Playlists"
        override val createPlaylist = "New Playlist"
        override val playlistNameHint = "Playlist name"
        override val createAction = "Create"
        override val playlistsEmptyTitle = "No playlists yet"
        override val playlistsEmptyHint = "Tap New Playlist above to organize your local tracks."
        override val deletePlaylistTitle = "Delete playlist?"
        override val confirmDelete = "Delete"
        override val addLocalTracksTitle = "Add from local library"
        override val allTracksInPlaylist = "All local tracks are already in this playlist."
        override val playlistEmptyTracksHint = "No tracks yet. Tap + above to add local songs."
        override val addAction = "Add"
        override val removeFromPlaylist = "Remove from playlist"
        override val shufflePlay = "Shuffle"
        override val playAll = "Play all"
        override val moreActions = "More"
        override val playlistSearchHint = "Search playlists, notes, or tracks"
        override val editPlaylistTitle = "Edit Playlist"
        override val playlistDescHint = "Description (optional)"
        override val saveAction = "Save"
        override val manageAction = "Manage"
        override val doneAction = "Done"
        override val selectAllAction = "Select all"
        override val deselectAllAction = "Deselect"
        override val sortCustom = "Custom"
        override val sortAddedAsc = "Oldest"
        override val sortAddedDesc = "Newest"
        override val nowPlayingHeader = "Now Playing"
        override val lyricsTitle = "Lyrics"
        override val collapsePlayer = "Collapse player"
        override val returnToCover = "Back to cover"
        override val expandLyrics = "Expand lyrics"
        override val searchOnlineLyrics = "Search online lyrics"
        override val importLrcLyrics = "Import LRC"
        override val importLocalLrcButton = "Import local LRC"
        override val onlineLyricsCandidates = "Online lyrics (tap to apply)"
        override val syncedTag = "Synced"
        override val plainTag = "Plain"
        override val noLyricsYet = "No lyrics yet"
        override val lyricsTapToExpand = "Lyrics · Tap to expand"
        override val bookmarkThisLine = "Save line"
        override val shareLyricCard = "Export lyric card"
        override val noTrackSelected = "No track selected"
        override val importInLibraryToPlay = "Import local audio in Library to start playing"
        override val playLinkedMv = "Play linked MV"
        override val switchSourceAction = "Switch source"
        override val switchSceneAction = "Switch scene"
        override val playQueueTitle = "Play Queue"
        override val playQueueEmpty = "Play queue is empty"
        override val volumeLabel = "App Volume"
        override val muteAction = "Mute"
        override val unmuteAction = "Unmute"
        override val lyricTranslationShort = "TR"
        override val lyricRomajiShort = "RO"
        override val lyricToggleHide = "Hide"
        override val lyricToggleShow = "Show"
        override val lyricImportDialogTitle = "Import Lyrics Track"
        override val lyricTrackOriginal = "Original Lyrics"
        override val lyricTrackTranslation = "Translation Lyrics"
        override val lyricTrackRomaji = "Romaji Lyrics"
        override val tapResetZero = "Reset"
        override val mvImportLyrics = "Import MV LRC"
        override val settingsTitle = "Settings"
        override val groupPlayback = "Playback"
        override val groupLyricsDisplay = "Lyrics & Display"
        override val groupLocalLibrary = "Local Library"
        override val groupAppearance = "Appearance & Language"
        override val rememberProgressTitle = "Remember playback position"
        override val rememberProgressSubtitle = "Restore last position on launch without auto-playing."
        override val sleepTimerTitle = "Sleep timer"
        override val sleepTimerOff = "Off"
        override val defaultPlaybackModeTitle = "Default playback mode"
        override val portraitDefaultPageTitle = "Portrait default page"
        override val lyricFontSizeTitle = "Lyric font size"
        override val refreshFlacTitle = "Refresh FLAC tags & covers"
        override val refreshFlacSubtitle = "Read-only scan; never modifies audio or playlists."
        override val themeTitle = "Theme"
        override val themeEffects = "Ambient Theme Effects"
        override val themeEffectsSubtitle = "Render rain, sakura petals, moonlight dust, and ink atmosphere."
        override val languageTitle = "Language"
        override val playbackScene = "Playback Scene"
        override val storySkipLock = "Unlock all"
        override val storyAllShown = "All unlocked"
        override val storyUnlocked = "Unlocked"
        override val storyLocked = "Locked"
        override val storyUnlockHintPrefix = "Locked: play \""
        override val storyUnlockHintSuffix = "\" to unlock, or tap Unlock all above."
        override val galleryAddImage = "Add Photo"
        override val galleryFavorites = "Favorites"
        override val galleryViewRelease = "View release"
        override val bookmarksSubtitle = "Keep memorable lyric lines and jump straight back to that timestamp."
        override val bookmarksEmptyHint = "No saved lines yet. Tap Save line in full-screen lyrics."
        override val deleteBookmark = "Delete bookmark"
        override val jumpToLinePlay = "Play from this line"
        override val mvImportVideo = "Import Video"
        override val mvEmptyTitle = "No local MV videos yet"
        override val mvEmptyHint = "Supports MP4 / MKV / WebM. Link a local track to overlay synced lyrics."
        override val mvUnlinked = "Not linked to a track"
        override val mvLinkedPrefix = "Linked: "
        override val mvUnlinkAction = "Unlink"
        override val mvLinkAction = "Link audio track"
        override val mvDeleteAction = "Delete MV"
        override val mvFullscreen = "Fullscreen"
        override val mvExitFullscreen = "Exit fullscreen"
        override val onlineRoutingButton = "Routing & Auth"
        override val onlineRoutingTitle = "Multi-source priority & auto-failover"
        override val onlineRoutingHintSuffix = " (auto-switches when primary source is restricted)"
        override val onlineRespectOrder = "Strictly follow manual order"
        override val onlineConnectedShort = "Linked"
        override val onlineConnected = "Connected"
        override val onlineGuest = "Guest"
        override val onlinePlaylistImportTitle = "Import Online Playlist"
        override val onlineLoadButton = "Load"
        override val onlineImportLocalButton = "Import"
        override val onlineSearchResultsTitle = "Search Results"
        override val onlineFeeLimitedTag = "VIP / Switchable"
        override val onlineCredTitleSuffix = " Credentials & API"
        override val onlineCredKeystoreHint = "Encrypted locally with Android Keystore AES-256-GCM."
        override val onlineCredNicknameHint = "Account note (optional)"
        override val onlineCredCookieHint = "Cookie / Token (raw MUSIC_U supported)"
        override val onlineCredApiUrlHint = "Custom API base URL (optional)"
        override val onlineCredClear = "Clear"
        override val onlineCredSave = "Save Encrypted"
        override val moveUp = "Move up"
        override val moveDown = "Move down"
        override val configureCredential = "Configure"
        override val qrLoginAction = "QR Login"
        override val qrLoginTitleSuffix = " QR Login"
        override val qrLoading = "Loading QR code…"
        override val qrWaitScanNetease = "Scan with NetEase Cloud Music app"
        override val qrWaitScanQq = "Scan with Mobile QQ app"
        override val qrWaitScanKugou = "Scan with Kugou Music app"
        override val qrScannedConfirm = "Scanned! Confirm login in the app"
        override val qrExpiredHint = "QR code expired. Tap Refresh."
        override val qrErrorHint = "Failed to load or check QR code. Please retry."
        override val qrRefresh = "Refresh"
        override val qrSaveImage = "Save QR"
        override val qrSavedToGallery = "QR saved to Gallery. Scan from album in the official app."
        override val qrSaveAndOpenApp = "Save & Open"
        override val qrSavedAppNotFound = "QR saved to Gallery. Official app not found; please open it manually."
        override val qrUseCookieFallback = "Use Cookie"
        override val qrSinglePhoneTip = "On one phone, tap Save & Open, then scan the saved QR from Photos inside the app."
        override val formatSleepTimerMins: (Int) -> String = { "Stop in $it min" }
        override val formatPlayCount: (Int) -> String = { "${it}×" }
        override val formatBatchRemove: (Int) -> String = { "Remove ($it)" }
        override val formatMatchedLocalCount: (Int) -> String = { "$it local tracks matched" }
        override val formatTracksCount: (Int) -> String = { "$it tracks" }
        override val formatPlaylistDuration: (Int, Long) -> String = { count, mins -> "Yorushika · $count tracks" + if (count > 0) " · ~$mins min" else "" }
        override val formatDeletePlaylistBody: (String) -> String = { "Delete playlist \"$it\"? This cannot be undone (local audio files are kept)." }
        override val formatLyricsOffset: (Double) -> String = { "Offset ${it}s" }
        override val formatStoryProgress: (Int, Int) -> String = { u, t -> "Listen to matching tracks to unlock chapters ($u / $t unlocked)." }
        override val formatSearchOnPlatform: (String) -> String = { "Search on $it" }
        override val formatEnterPlaylistId: (String) -> String = { "Enter $it playlist ID" }
        override val formatCurrentPriority: (String) -> String = { "Priority: $it" }
        override val playbackModeLabel: (PlaybackMode) -> String = {
                when (it) {
                    PlaybackMode.SEQUENTIAL -> "Sequential"
                    PlaybackMode.REPEAT_ALL -> "Repeat All"
                    PlaybackMode.REPEAT_ONE -> "Repeat One"
                    PlaybackMode.SHUFFLE -> "Shuffle"
                }
            }
        override val playbackSceneLabel: (PlaybackScene) -> String = {
                when (it) {
                    PlaybackScene.MINIMAL -> "Minimal"
                    PlaybackScene.RAIN -> "Rain Window"
                    PlaybackScene.SAKURA -> "Sakura Breeze"
                    PlaybackScene.MOONLIGHT -> "Moonlight Dust"
                    PlaybackScene.SPECTRUM -> "Spectrum"
                }
            }
        override val categoryLabel: (ReleaseCategory) -> String = {
                when (it) {
                    ReleaseCategory.ALL -> "All"
                    ReleaseCategory.BAND -> "Yorushika"
                    ReleaseCategory.NBUNA -> "n-buna"
                    ReleaseCategory.SUIS -> "suis"
                    ReleaseCategory.COLLAB_N -> "Collab (n)"
                    ReleaseCategory.COLLAB_S -> "Collab (s)"
                    ReleaseCategory.OTHER -> "Other"
                }
            }
        override val portraitPageLabel: (String) -> String = {
                when (it) {
                    "自动" -> "Auto"
                    "封面" -> "Cover"
                    "歌词" -> "Lyrics"
                    else -> it
                }
            }
        override val lyricScaleLabel: (String) -> String = {
                when (it) {
                    "紧凑" -> "Compact"
                    "标准" -> "Standard"
                    "较大" -> "Large"
                    else -> it
                }
            }
        override val platformLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "Netease Music"
                    OnlinePlatform.QQ -> "QQ Music"
                    OnlinePlatform.KUGOU -> "Kugou Music"
                }
            }
        override val platformShortLabel: (OnlinePlatform) -> String = {
                when (it) {
                    OnlinePlatform.NETEASE -> "Netease"
                    OnlinePlatform.QQ -> "QQ"
                    OnlinePlatform.KUGOU -> "Kugou"
                }
            }
        override val galleryRoomLabel: (GalleryRoom) -> String = {
                when (it) {
                    GalleryRoom.FAVORITES -> "Favorites"
                    GalleryRoom.FANART -> "Fanart"
                    GalleryRoom.OFFICIAL_COVERS -> "Official Covers"
                    GalleryRoom.COLLABORATIONS -> "Collaborations"
                    GalleryRoom.EXHIBITIONS -> "Artbooks & Exhibits"
                }
            }
        override val bookshelfCategoryLabel: (BookshelfCategory) -> String = {
                when (it) {
                    BookshelfCategory.ALL -> "All Books"
                    BookshelfCategory.FOREIGN -> "World Lit"
                    BookshelfCategory.JAPAN -> "Japanese Lit"
                    BookshelfCategory.POETRY -> "Poetry & Classics"
                }
            }
        override val seekThumbLabel: (SeekThumbPreset) -> String = {
                when (it) {
                    SeekThumbPreset.DEFAULT_DOT -> "Default Dot"
                    SeekThumbPreset.YORUSHIKA_MARK -> "Yorushika Mark"
                    SeekThumbPreset.SAKURA_PETAL -> "Sakura Petal"
                    SeekThumbPreset.CRESCENT_MOON -> "Crescent Moon"
                    SeekThumbPreset.VINYL -> "Vinyl"
                }
            }
        override val viewTimeline = "Timeline"
        override val favoriteReleasesOnly = "Favorite Releases"
        override val playAlbum = "Play Album"
        override val addAlbumToPlaylist = "Add Release to Playlist"
        override val listenOnline = "Listen Online"
        override val officialMvBadge = "Official MV"
        override val chooseLocalVersion = "Choose Local Version"
        override val excludeMatchAction = "Exclude Mismatch"
        override val restoreAutoMatchAction = "Restore Auto Match"
        override val assignToCatalogAction = "Assign to Release"
        override val bindCustomMvAction = "Link Local MV"
        override val unbindCustomMvAction = "Unlink MV"
        override val otherPoolEmptyHint = "All local tracks are matched to official releases."
        override val otherPoolSubtitle = "Unmatched local audio files. Tap a track to assign it to a release."
        override val formatVersionsCount: (Int) -> String = { "$it local versions" }
        override val storyTabTimeline = "Timeline"
        override val storyTabBookshelf = "n-buna's Shelf"
        override val storyResetProgress = "Reset Progress"
        override val storyResetConfirmTitle = "Reset story progress?"
        override val storyResetConfirmBody = "Clears listening unlock stamps for all 10 chapters (Theme 451 remains permanently unlocked once earned)."
        override val storyTheme451UnlockedBadge = "Hidden Theme 451 Unlocked"
        override val storyTheme451LockedHint = "Unlock all 10 chapters by listening to permanently reveal hidden Theme 451."
        override val storyUnlockedByPrefix = "Unlocked via: "
        override val bookshelfSubtitle = "Literary works and poetry behind Yorushika songs."
        override val bookshelfViewCards = "Library Cards"
        override val bookshelfViewSpines = "Book Spines"
        override val bookshelfSearchHint = "Search songs, books, or authors…"
        override val bookshelfListenSong = "Listen to Song"
        override val bookshelfOpenRelease = "View Release"
        override val bookshelfSynopsisTitle = "Synopsis"
        override val galleryRenameTitle = "Rename Image"
        override val galleryDeleteAction = "Remove Image"
        override val galleryPlayTrackHere = "Play Here"
        override val galleryEmptyRoomHint = "No artworks in this room yet."
        override val galleryOfficialSource = "Official Placard"
        override val seekThumbTitle = "Progress Thumb Style"
        override val seekColorTitle = "Progress Bar Colors"
        override val seekPlayedColorLabel = "Played"
        override val seekRemainingColorLabel = "Remaining"
        override val followThemeColor = "Follow Theme"
        override val relinkAction = "Relink file"
        override val relinkFailed = "Cannot read the selected file"
        override val libraryOrganize = "Organize"
        override val untitledTrack = "Untitled track"
        override val libraryRemoved: (Int) -> String = { "Removed $it tracks" }
        override val libraryAdded: (Int) -> String = { "Added $it tracks to playlist" }
        override val libraryImported: (Int) -> String = { "Imported $it local tracks" }
        override val alreadyAdded = "Selected tracks already in playlist"
        override val libraryChecked = "File check complete"
        override val searchOffline = "No online results. Check your connection or try another search."
        override val streamUnavailable = "Cannot play this track. Check your account and connection."
        override val sourceSwitched = "Switched source"
        override val greetingLateNight: String = "Late night"
        override val greetingMorning: String = "Good morning"
        override val greetingNoon: String = "Good afternoon"
        override val greetingAfternoon: String = "Good afternoon"
        override val greetingEvening: String = "Good evening"
        override val homeSearchLabel: String = "Search"
        override val quoteNext: String = "Next line"
        override val quotePlayFromHere: String = "Play from here →"
        override val quoteBrowseWorks: String = "Browse releases →"
        override val nowPlayingBadge: String = "Playing"
        override val sortDefault: String = "Default"
        override val sortName: String = "Name"
        override val sortPlays: String = "Most played"
        override val fileFilterAll: String = "All"
        override val fileFilterOk: String = "Available"
        override val fileFilterMissing: String = "Missing"
        override val recheckFiles: String = "Re-check files"
        override val missingFilesBanner: (Int) -> String = { a -> "${a} source files are missing." }
        override val batchSelectedCount: (Int) -> String = { a -> "${a} selected" }
        override val batchRemoveAction: String = "Remove from library"
        override val batchAddToPlaylistAction: String = "Add to playlist"
        override val renameTrackTitle: String = "Rename"
        override val renameTrackHint: String = "Display name (source file unchanged)"
        override val removeConfirmTitle: String = "Remove from library?"
        override val removeConfirmBody: (Int) -> String = { a -> "Removes ${a} track(s) from the library. Source audio files are kept." }
        override val fileInfoAction: String = "File info"
        override val fileInfoTitle: String = "File & output info"
        override val infoCodec: String = "Format"
        override val infoSampleRate: String = "Sample rate"
        override val infoBitDepth: String = "Bit depth"
        override val infoChannels: String = "Channels"
        override val infoBitrate: String = "Bitrate"
        override val infoDuration: String = "Duration"
        override val infoSize: String = "Size"
        override val infoPath: String = "Source"
        override val infoUnavailable: String = "Unavailable"
        override val collectionTitle: String = "Track collection"
        override val collectionScopeBand: String = "Yorushika"
        override val collectionScopeAll: String = "All projects"
        override val collectionProgressLine: (Int, Int, Int) -> String = { a, b, c -> "Collected ${a} / ${b} · ${c} missing" }
        override val collectionComplete: (Int) -> String = { a -> "Collection complete (${a} tracks)" }
        override val collectionShowMissing: String = "Show missing tracks"
        override val collectionHideMissing: String = "Hide missing tracks"
        override val searchTitle: String = "Search"
        override val searchPlaceholder: String = "Songs, artists, albums or releases"
        override val searchLocalSection: String = "Local library"
        override val searchCatalogSection: String = "Releases"
        override val searchOnlineSection: String = "Online"
        override val preferredMv = "Prefer this video"
        override val playbackFormat = "Playing now"
        override val qualityPreference = "Preferred quality"
        override val qualityNames = mapOf(AudioQuality.STANDARD to "Standard", AudioQuality.HIGH to "High", AudioQuality.LOSSLESS to "Lossless")
        override val portableBackup = "Backup and migration"
        override val exportBackup = "Export backup"
        override val importBackup = "Merge backup"
        override val reportIssue = "Report an issue"
        override val backupHint = "Import matching tracks first. Merge playlists, likes, bookmarks and lyric offsets. Existing data takes priority. Audio and accounts are excluded."
        override val invalidBackup = "Could not read backup"
        override val applyAppearance = "Apply theme from backup"
        override val backupMatches = "Matched tracks"
        override val recentSearches = "Recent searches"
        override val clearSearches = "Clear history"
        override val showFullResults = "Show all results"
        override val trackNotes = "Song atlas"
        override val shiftFollowing = "Shift from this line"
        override val exportLrc = "Export adjusted LRC"
        override val adjustedLyrics = "Lyric timing adjusted"
        override val byAlbum = "Group by artist and album"
        override val loadMoreSongs = "Load more songs"
        override val searchEmptyHint: String = "Search your library, releases and the three online sources at once."
        override val searchNoResult: String = "No results"
        override val searchSearching: String = "Searching online…"
        override val searchMissingFile: String = "File missing"
        override val importFolderAction: String = "Scan Folder"
        override val defaultPrefixTitle: String = "Default Artist"
        override val defaultPrefixHint: String = "Applied to imported files without artist tags"
        override val folderScanning: String = "Scanning folder…"
        override val folderScanSummary: (Int, Int, Int) -> String = { a, b, c -> "Imported ${a} · Skipped ${b} dup · ${c} failed" }
        override val autoEnrichRunning: String = "Fetching covers & lyrics in background…"
        override val autoEnrichDone: (Int, Int) -> String = { a, b -> "Auto-enriched: ${a} covers · ${b} lyrics" }
        override val profileTitle: String = "Profile"
        override val changeAvatarAction: String = "Change Avatar"
        override val resetAvatarAction: String = "Reset Default"
        override val editNicknameTitle: String = "Edit Nickname"
        override val homeCarouselTitle: String = "Home Cover Carousel"
        override val homeCarouselSubtitle: String = "Rotate official album covers and custom photos on Home"
        override val homeCarouselManage: String = "Customize Covers"
        override val homeCarouselNext: String = "Next"
        override val homeCarouselAddPhoto: String = "Add Photo"
        override val homeCarouselReset: String = "Reset Defaults"
        override val homeCarouselEmpty: String = "Enable or add covers in Profile"
        override val customCoverLabel: (Int) -> String = { a -> "Custom Cover ${a}" }
        override val officialCoverTag: String = "Official"
        override val qrModeNative: String = "Native QR"
        override val qrModeWechat: String = "WeChat QR"
        override val qrWaitScanWechat: String = "Scan with WeChat to sign in"
        override val checkAllStatusAction: String = "Check All Status"
        override val vipBadgeYes: String = "VIP"
        override val vipBadgeNo: String = "Standard"
        override val vipBadgeUnknown: String = "Status ?"
        override val accountExpiredHint: String = "Session may have expired; please sign in again"
        override val accountPlaylistsTitle: String = "Account Playlists"
        override val refreshPlaylistsAction: String = "Refresh"
        override val playlistCatLiked: String = "Liked"
        override val playlistCatCreated: String = "Created"
        override val playlistCatCollected: String = "Collected"
        override val statusCheckedDone: String = "Checked all 3 platform connections"
        override val audioCacheTitle: String = "Audio Stream Cache"
        override val audioCacheSubtitle: String = "Up to 256 MB total (64 MB/track), full files only"
        override val clearCacheAction: String = "Clear Cache"
        override val cacheClearedMsg: String = "Audio cache cleared"
        override val onlineLinksTitle: String = "Saved Online Links"
        override val onlineLinkPlaceholder: String = "Paste NetEase / QQ songmid / Bilibili BV URL"
        override val onlineLinkTitleHint: String = "Custom title (optional)"
        override val saveOnlineLinkAction: String = "Save Link"
        override val onlineLinkSavedMsg: String = "Saved to Online Links"
        override val openExternalLinkAction: String = "Open External"
        override val applyLyricsToCurrentAction: String = "Apply Lyrics"
        override val applyCoverOnlyAction: String = "Cover Only"
        override val applyLyricsOnlyAction: String = "Lyrics Only"
        override val lyricsSearchKeywordHint: String = "Custom lyrics search query"
        override val bookmarkRecoveringMsg: String = "Source missing; recovering bookmark across sources…"
        override val trialSkippedMsg: String = "Skipped trial clip; switched to full source"
        override val onlineLinksEmptyHint: String = "No saved links yet. Paste a link above or save from Global Search."
    }
}

val LocalAppStrings = staticCompositionLocalOf { AppStringsCatalog.forLanguage(AppLanguage.ZH_CN) }

class StudioStrings(language: AppLanguage) {
    private val index = AppLanguage.entries.indexOf(language)
    val studio = listOf("歌词分享卡工坊", "歌詞分享卡工坊", "歌詞カード工房", "Lyric card studio")[index]
    val layout = listOf("模板", "範本", "テンプレート", "Template")[index]
    val compact = listOf("紧凑", "緊湊", "コンパクト", "Compact")[index]
    val classic = listOf("经典", "經典", "クラシック", "Classic")[index]
    val immersive = listOf("沉浸", "沉浸", "没入", "Immersive")[index]
    val depth = listOf("景深", "景深", "奥行き", "Depth")[index]
    val space = listOf("留白", "留白", "余白", "Whitespace")[index]
    val aspect = listOf("画幅", "畫幅", "縦横比", "Aspect ratio")[index]
    val wholeSong = listOf("整首", "整首", "全曲", "Whole song")[index]
    val snippet = listOf("片段（最多5句）", "片段（最多5句）", "抜粋（最大5行）", "Excerpt (up to 5 lines)")[index]
    val ruby = listOf("日文振假名","日文振假名","ルビ","Furigana")[index]
    val bilingual = listOf("双语歌词","雙語歌詞","対訳","Bilingual lyrics")[index]
    val lyricsEdit = listOf("编辑歌词", "編輯歌詞", "歌詞を編集", "Edit lyrics")[index]
    val trackInfo = listOf("词曲信息", "詞曲資訊", "曲情報", "Track details")[index]
    val cover = listOf("更换封面", "更換封面", "カバーを変更", "Change cover")[index]
    val coverColor = listOf("封面取色", "封面取色", "カバーから配色", "Cover colors")[index]
    val font = listOf("字体", "字體", "書体", "Typeface")[index]
    val serif = listOf("衬线", "襯線", "明朝", "Serif")[index]
    val sans = listOf("无衬线", "無襯線", "ゴシック", "Sans serif")[index]
    val mono = listOf("等宽", "等寬", "等幅", "Monospace")[index]
    val hand = listOf("手写", "手寫", "手書き", "Handwritten")[index]
    val style = listOf("配色风格", "配色風格", "配色", "Color style")[index]
    val natural = listOf("自然", "自然", "ナチュラル", "Natural")[index]
    val light = listOf("暖白", "暖白", "明色", "Light")[index]
    val dark = listOf("深色", "深色", "暗色", "Dark")[index]
    val colorful = listOf("鲜艳", "鮮豔", "鮮やか", "Vivid")[index]
    val blur = listOf("背景虚化", "背景模糊", "背景ぼかし", "Background blur")[index]
    val focus = listOf("点击重点句", "點選重點句", "強調行を選択", "Select emphasis")[index]
    val progress = listOf("播放进度", "播放進度", "再生位置", "Playback progress")[index]
    val date = listOf("显示日期", "顯示日期", "日付を表示", "Show date")[index]
    val qr = listOf("网易云二维码", "網易雲二維碼", "NetEase QR", "NetEase QR")[index]
    val export = listOf("导出 PNG", "匯出 PNG", "PNGを書き出す", "Export PNG")[index]
    val share = listOf("系统分享", "系統分享", "共有", "Share")[index]
    val exportFailed = listOf("无法导出图片", "無法匯出圖片", "画像の書き出しに失敗", "Unable to export image")[index]
    val exportDone = listOf("图片已保存", "圖片已儲存", "画像を保存しました", "Image saved")[index]
    val story = listOf("个人故事", "個人故事", "私の物語", "Personal stories")[index]
    val newStory = listOf("新建故事", "新增故事", "物語を作成", "New story")[index]
    val storyTitle = listOf("标题", "標題", "題名", "Title")[index]
    val storyBody = listOf("正文", "內文", "本文", "Story text")[index]
    val storyEmpty = listOf("还没有个人故事", "還沒有個人故事", "物語はまだありません", "No personal stories yet")[index]
    val storyDelete = listOf("确认删除此故事？", "確認刪除此故事？", "この物語を削除しますか？", "Delete this story?")[index]
    val illustration = listOf("插图", "插圖", "挿絵", "Illustration")[index]
    val clip = listOf("音乐片段（30秒）", "音樂片段（30秒）", "音楽クリップ（30秒）", "Music excerpt (30 seconds)")[index]
    val clipStart = listOf("片段起点（秒）", "片段起點（秒）", "開始位置（秒）", "Excerpt start (seconds)")[index]
    val addClip = listOf("添加音乐片段", "新增音樂片段", "音楽クリップを追加", "Add music excerpt")[index]
    val stopClip = listOf("停止片段", "停止片段", "クリップを停止", "Stop excerpt")[index]
    val interviewNote = listOf("以下问答为粉丝根据公开资料整理，并非逐字实录。","以下問答為粉絲根據公開資料整理，並非逐字實錄。","以下は公開資料をもとにしたファンによる要約です。逐語録ではありません。","Fan summaries based on public sources. These are not verbatim interview transcripts.")[index]
    val interviews = listOf("访谈阅读", "訪談閱讀", "インタビュー", "Interviews")[index]
    val source = listOf("来源", "來源", "出典", "Source")[index]
    val advanced = listOf("进阶外观与设置", "進階外觀與設定", "詳細設定と外観", "Advanced appearance")[index]
    val customPalette = listOf("六色自定义", "六色自訂", "6色カスタマイズ", "Custom palette")[index]
    val background = listOf("背景", "背景", "背景", "Background")[index]
    val surface = listOf("卡片", "卡片", "カード", "Surface")[index]
    val text = listOf("主文字", "主文字", "本文", "Text")[index]
    val muted = listOf("次要文字", "次要文字", "補助文字", "Secondary text")[index]
    val accent = listOf("强调色", "強調色", "アクセント", "Accent")[index]
    val outline = listOf("边框", "邊框", "境界線", "Outline")[index]
    val contrast = listOf("文字与背景对比度过低", "文字與背景對比度過低", "コントラスト不足", "Low text contrast")[index]
    val lyricsSize = listOf("歌词字号", "歌詞字級", "歌詞の文字サイズ", "Lyric font sizes")[index]
    val original = listOf("原文", "原文", "原文", "Original")[index]
    val translation = listOf("翻译", "翻譯", "翻訳", "Translation")[index]
    val romaji = listOf("罗马音", "羅馬音", "ローマ字", "Romanization")[index]
    val highlight = listOf("高亮色", "高亮色", "強調色", "Highlight color")[index]
    val vertical = listOf("竖排歌词", "直排歌詞", "縦書き歌詞", "Vertical lyrics")[index]
    val titleLanguage = listOf("歌曲标题语言", "歌曲標題語言", "曲名の言語", "Song title language")[index]
    val follow = listOf("跟随界面", "跟隨介面", "画面に合わせる", "Follow interface")[index]
    val japanese = listOf("日语", "日語", "日本語", "Japanese")[index]
    val chinese = listOf("中文", "中文", "中国語", "Chinese")[index]
    val english = listOf("英语", "英語", "英語", "English")[index]
    val books = listOf("书册", "書冊", "ブック", "Books")[index]
    val spines = listOf("书脊", "書脊", "背表紙", "Spines")[index]
    val list = listOf("列表", "清單", "リスト", "List")[index]
    val checkUpdate = listOf("检查更新", "檢查更新", "更新を確認", "Check for updates")[index]
    val about = listOf("关于与反馈", "關於與意見回饋", "情報とフィードバック", "About & feedback")[index]
    val latest = listOf("当前最新版本", "目前最新版本", "最新バージョン", "Latest release")[index]
    val checkingUpdate = listOf("正在检查…", "正在檢查…", "確認中…", "Checking…")[index]
    val upToDate = listOf("未发现更新", "未發現更新", "更新はありません", "No update available")[index]
    val noPackage = listOf("暂无适用的安装包", "暫無適用的安裝包", "対応するパッケージがありません", "No compatible package yet")[index]
    val downloadUpdate = listOf("下载更新", "下載更新", "更新をダウンロード", "Download update")[index]
    val downloadingUpdate = listOf("正在下载并校验…", "正在下載並驗證…", "ダウンロードと検証中…", "Downloading and verifying…")[index]
    val downloadFailed = listOf("下载或校验失败，请重新检查", "下載或驗證失敗，請重新檢查", "ダウンロードまたは検証に失敗しました。再確認してください", "Download or verification failed. Check again.")[index]
    val installUpdate = listOf("安装更新", "安裝更新", "更新をインストール", "Install update")[index]
    val allowInstaller = listOf("允许此来源安装应用后，请返回再点安装。", "允許此來源安裝應用程式後，請返回再點安裝。", "この提供元を許可してから戻り、もう一度インストールを押してください。", "Allow installs from this source, then return and tap Install again.")[index]
    val installFailed = listOf("无法打开安装器，请重新检查更新", "無法開啟安裝程式，請重新檢查更新", "インストーラーを開けません。更新を再確認してください", "Unable to open installer. Check again.")[index]
    val updateFailed = listOf("无法检查更新", "無法檢查更新", "更新を確認できません", "Unable to check for updates")[index]
    val repo = listOf("项目仓库", "專案儲存庫", "リポジトリ", "Repository")[index]
    val feedback = listOf("问题反馈", "問題回報", "フィードバック", "Report an issue")[index]
    val credentialNote = listOf("账号凭据由设备安全存储管理。不要分享 Cookie。", "帳號憑證由裝置安全儲存管理。請勿分享 Cookie。", "認証情報は端末で管理されます。Cookieを共有しないでください。", "Credentials are managed on-device. Keep cookies private.")[index]
    val guide = listOf("使用引导", "使用引導", "使い方", "Guide")[index]
    val guideText = listOf("导入音乐后，在作品目录浏览专辑。播放页可收藏歌词并制作分享卡，也可在曲库整理文件。", "匯入音樂後，在作品目錄瀏覽專輯。播放頁可收藏歌詞並製作分享卡，也可在曲庫整理檔案。", "音楽を読み込んで作品一覧を閲覧。再生画面で歌詞を保存・共有カードを作成でき、ライブラリで整理できます。", "Import music and browse releases. Save lyrics or make a share card from the player, and organize files in the library.")[index]
    val officialMv = listOf("官方 MV", "官方 MV", "公式 MV", "Official MV")[index]
    val live = listOf("现场", "現場", "ライブ", "Live")[index]
    val unclassified = listOf("待分类", "待分類", "未分類", "Unclassified")[index]
    val category = listOf("分类", "分類", "分類", "Category")[index]
    val rename = listOf("重命名", "重新命名", "名前を変更", "Rename")[index]
    val onlineMv = listOf("在线 MV", "線上 MV", "オンライン MV", "Online MV")[index]
    val bilibili = listOf("B 站", "B 站", "Bilibili", "Bilibili")[index]
    val videoLink = listOf("视频链接或 BV 号", "影片連結或 BV 號", "動画URLまたはBV番号", "Video URL or BV ID")[index]
    val videoLogin = listOf("登录 B 站","登入 B 站","Bilibili ログイン","Sign in to Bilibili")[index]
    val danmaku = listOf("弹幕","彈幕","弾幕","Danmaku")[index]
    val videoPart = listOf("分 P", "分 P", "パート", "Part")[index]
    val reload = listOf("重载", "重新載入", "再読み込み", "Reload")[index]
    val retry = listOf("重试", "重試", "再試行", "Retry")[index]
    val allPlatforms = listOf("全平台", "全平台", "全プラットフォーム", "All")[index]
    val searchingMv = listOf("正在检索/解析 MV…", "正在搜尋/解析 MV…", "MV を検索/取得中…", "Searching/resolving MV…")[index]
    val mvCopyrightBlocked = listOf("版权方要求，当前资源暂时无法使用", "版權方要求，目前資源暫時無法使用", "著作権の制限により現在利用できません", "Temporarily unavailable due to copyright")[index]
    val openVideo = listOf("观看", "觀看", "視聴", "Watch")[index]
    val invalidLink = listOf("链接无效", "連結無效", "リンクが無効", "Invalid link")[index]
    val fullscreen = listOf("全屏", "全螢幕", "全画面", "Fullscreen")[index]
    val coverOnly = listOf("仅显示封面", "僅顯示封面", "カバー表示", "Cover only")[index]
    val together = listOf("网易云一起听", "網易雲一起聽", "NetEase 一緒に聴く", "NetEase Listen Together")[index]
    val room = listOf("房间", "房間", "ルーム", "Room")[index]
    val roomQueue = listOf("房间歌单", "房間歌單", "ルームの曲リスト", "Room playlist")[index]
    val roomQueueFull = listOf("歌单已满（最多 80 首）", "歌單已滿（最多 80 首）", "上限80曲に達しました", "Playlist is full (80 tracks)")[index]
    val roomTrackUnavailable = listOf("曲目信息暂不可用", "曲目資訊暫不可用", "曲情報を取得できません", "Track details unavailable")[index]
    val lyricTools = listOf("歌词工具", "歌詞工具", "歌詞ツール", "Lyric tools")[index]
    val playerTools = listOf("播放工具", "播放工具", "再生ツール", "Playback tools")[index]
    val createRoom = listOf("创建房间", "建立房間", "ルームを作成", "Create room")[index]
    val joinRoom = listOf("加入房间", "加入房間", "ルームに参加", "Join room")[index]
    val attachRoom = listOf("同步已有房间", "同步既有房間", "既存ルームに接続", "Attach existing room")[index]
    val leaveRoom = listOf("退出房间", "離開房間", "ルームを退出", "Leave room")[index]
    val invite = listOf("邀请链接", "邀請連結", "招待リンク", "Invitation")[index]
    val members = listOf("房间成员", "房間成員", "参加者", "Members")[index]
    val syncPlaylist = listOf("同步播放队列", "同步播放佇列", "キューを同期", "Sync queue")[index]
    val connecting = listOf("连接中", "連線中", "接続中", "Connecting")[index]
    val reconnecting = listOf("重新连接中", "重新連線中", "再接続中", "Reconnecting")[index]
    val togetherError = listOf("房间操作失败，请检查网易云登录和网络。", "房間操作失敗，請檢查網易雲登入和網路。", "操作に失敗しました。NetEaseのログインと通信を確認してください。", "Room operation failed. Check NetEase login and network.")[index]
    val togetherReady = listOf("已连接房间", "已連線房間", "ルームに接続済み", "Connected")[index]
    val scene = listOf("沉浸场景", "沉浸場景", "没入シーン", "Immersive scenes")[index]
    val window = listOf("蓝调夜色车窗", "藍調夜色車窗", "夜の車窓", "Night train window")[index]
    val film = listOf("負け犬胶片", "負け犬膠片", "フィルム上映", "Film room")[index]
    val ink = listOf("原稿墨流", "原稿墨流", "原稿のインク", "Ink manuscript")[index]
    val moon = listOf("月步绘本", "月步繪本", "月夜の絵本", "Moonlit picture book")[index]
    val fire = listOf("451 燃烧", "451 燃燒", "451 炎", "451 Fire")[index]
    val reduceMotion = listOf("减少动态效果", "減少動態效果", "視覚効果を減らす", "Reduce motion")[index]
    val next = listOf("下一张", "下一張", "次へ", "Next picture")[index]
    val onlineShort = listOf("在线", "線上", "オンライン", "Online")[index]
    val neteaseWebLogin = listOf("网易云官网登录", "網易雲官網登入", "NetEase 公式サイトログイン", "NetEase website login")[index]
    val neteaseWebLoginHint = listOf("登录成功后自动同步账号（支持验证码 / 密码 / 扫码）", "登入成功後自動同步帳號（支援驗證碼 / 密碼 / 掃碼）", "ログイン後にアカウントを同期します（認証コード・パスワード・QR）", "Sync your account after signing in (code, password or QR).")[index]
    val neteaseUseCurrentAccount = listOf("使用当前网页账号", "使用目前網頁帳號", "現在のアカウントを使用", "Use current website account")[index]
    val playbackConnectionFailed = listOf("播放服务连接失败", "播放服務連線失敗", "再生サービスに接続できません", "Unable to connect to playback service")[index]
    val desktopLyricsShow = listOf("开启桌面歌词", "開啟桌面歌詞", "フローティング歌詞を表示", "Show floating lyrics")[index]
    val desktopLyricsHide = listOf("关闭桌面歌词", "關閉桌面歌詞", "フローティング歌詞を閉じる", "Hide floating lyrics")[index]
    val desktopLyrics = listOf("桌面歌词", "桌面歌詞", "デスクトップ歌詞", "Floating lyrics")[index]
    val desktopLyricsDesc = listOf(
        "在应用外悬浮显示当前歌词，支持拖动与锁定防误触",
        "在應用程式外懸浮顯示目前歌詞，支援拖曳與鎖定防誤觸",
        "他のアプリの上に歌詞を重ねて表示（ドラッグ・ロック対応）",
        "Show floating lyrics over other apps with drag and lock",
    )[index]
    val desktopLyricsLock = listOf("锁定悬浮歌词", "鎖定懸浮歌詞", "歌詞ウィンドウをロック", "Lock floating lyrics")[index]
    val desktopLyricsUnlock = listOf("解锁悬浮歌词", "解鎖懸浮歌詞", "歌詞のロックを解除", "Unlock floating lyrics")[index]
    val desktopLyricsTranslation = listOf("悬浮歌词显示译文", "懸浮歌詞顯示譯文", "フローティング歌詞に翻訳を表示", "Show translation in floating lyrics")[index]
    val desktopLyricsPermission = listOf(
        "请在系统设置中允许「显示在其他应用上层」后再开启桌面歌词",
        "請在系統設定中允許「顯示在其他應用程式上層」後再開啟桌面歌詞",
        "システム設定で「他のアプリの上に重ねて表示」を許可してください",
        "Allow 'Display over other apps' in system settings first",
    )[index]
    val cardAutoRatio = listOf("长图", "長圖", "自動", "Auto")[index]
    val cardThemeMode = listOf("明暗", "明暗", "明暗", "Appearance")[index]
    val cardThemeAuto = listOf("自动", "自動", "自動", "Auto")[index]
    val cardVariantContent = listOf("忠实", "忠實", "忠実", "Faithful")[index]
    val cardVariantTonal = listOf("柔和", "柔和", "ソフト", "Tonal")[index]
    val cardVariantVibrant = listOf("鲜明", "鮮明", "鮮やか", "Vibrant")[index]
    val cardVariantMono = listOf("单色", "單色", "モノクロ", "Mono")[index]
    val cardBlurLight = listOf("轻", "輕", "弱", "Light")[index]
    val cardBlurMid = listOf("中", "中", "中", "Medium")[index]
    val cardBlurHeavy = listOf("重", "重", "強", "Heavy")[index]
    val cardNote = listOf("页脚短评", "頁尾短評", "メモ", "Footer note")[index]
    val cardGenRyu = listOf("源流明体", "源流明體", "源流明朝", "GenRyu")[index]
    val cardGenWan = listOf("源云明体", "源雲明體", "源雲明朝", "GenWan")[index]
}
