package com.yorushika.player.core

import androidx.compose.runtime.staticCompositionLocalOf

data class AppStrings(
    // Common
    val back: String,
    val cancel: String,
    val confirm: String,
    val close: String,
    val delete: String,
    val play: String,
    val pause: String,
    val previous: String,
    val next: String,
    val like: String,
    val unlike: String,
    val all: String,
    val search: String,
    val selected: String,

    // Tabs
    val tabHome: String,
    val tabLibrary: String,
    val tabCatalog: String,
    val tabPlaylists: String,
    val tabSettings: String,

    // MiniPlayer
    val miniPlaceholderTitle: String,
    val miniPlaceholderArtist: String,

    // Home
    val homeTagline: String,
    val homeHeroTitle: String,
    val homeHeroSubtitle: String,
    val importAudio: String,
    val favorites: String,
    val statTracks: String,
    val statPlaylists: String,
    val statReleases: String,
    val storyTimeline: String,
    val galleryTitle: String,
    val mvLibrary: String,
    val onlineSources: String,
    val bookmarksTitle: String,
    val bookmarkEmptyPrompt: String,
    val tapToJumpBookmark: String,
    val featuredReleases: String,
    val recentlyAdded: String,
    val recentlyPlayedTitle: String,
    val startCollection: String,
    val homeEmptyHint: String,
    val unitChapters: String,
    val unitPhotos: String,
    val unitVideos: String,
    val unitTracksShort: String,

    // Library
    val libraryTitle: String,
    val importShort: String,
    val librarySearchHint: String,
    val libraryEmptyTitle: String,
    val libraryNoMatchTitle: String,
    val libraryEmptyHint: String,
    val libraryNoMatchHint: String,
    val addToPlaylist: String,

    // Catalog
    val catalogTitle: String,
    val catalogSubtitle: String,
    val viewList: String,
    val viewBookshelf: String,
    val releaseDetailTitle: String,
    val releaseMatchedTapPlay: String,
    val releaseNotInLibrary: String,

    // Playlists
    val playlistsTitle: String,
    val createPlaylist: String,
    val playlistNameHint: String,
    val createAction: String,
    val playlistsEmptyTitle: String,
    val playlistsEmptyHint: String,
    val deletePlaylistTitle: String,
    val confirmDelete: String,
    val addLocalTracksTitle: String,
    val allTracksInPlaylist: String,
    val playlistEmptyTracksHint: String,
    val addAction: String,
    val removeFromPlaylist: String,
    val shufflePlay: String,
    val playAll: String,
    val moreActions: String,
    val playlistSearchHint: String,
    val editPlaylistTitle: String,
    val playlistDescHint: String,
    val saveAction: String,
    val manageAction: String,
    val doneAction: String,
    val selectAllAction: String,
    val deselectAllAction: String,
    val sortCustom: String,
    val sortAddedAsc: String,
    val sortAddedDesc: String,

    // NowPlaying
    val nowPlayingHeader: String,
    val lyricsTitle: String,
    val collapsePlayer: String,
    val returnToCover: String,
    val expandLyrics: String,
    val searchOnlineLyrics: String,
    val importLrcLyrics: String,
    val importLocalLrcButton: String,
    val onlineLyricsCandidates: String,
    val syncedTag: String,
    val plainTag: String,
    val noLyricsYet: String,
    val lyricsTapToExpand: String,
    val bookmarkThisLine: String,
    val shareLyricCard: String,
    val noTrackSelected: String,
    val importInLibraryToPlay: String,
    val playLinkedMv: String,
    val switchSourceAction: String,
    val switchSceneAction: String,
    val playQueueTitle: String,
    val playQueueEmpty: String,
    val volumeLabel: String,
    val muteAction: String,
    val unmuteAction: String,
    val lyricTranslationShort: String,
    val lyricRomajiShort: String,
    val lyricToggleHide: String,
    val lyricToggleShow: String,
    val lyricImportDialogTitle: String,
    val lyricTrackOriginal: String,
    val lyricTrackTranslation: String,
    val lyricTrackRomaji: String,
    val tapResetZero: String,
    val mvImportLyrics: String,

    // Settings
    val settingsTitle: String,
    val groupPlayback: String,
    val groupLyricsDisplay: String,
    val groupLocalLibrary: String,
    val groupAppearance: String,
    val rememberProgressTitle: String,
    val rememberProgressSubtitle: String,
    val sleepTimerTitle: String,
    val sleepTimerOff: String,
    val defaultPlaybackModeTitle: String,
    val portraitDefaultPageTitle: String,
    val lyricFontSizeTitle: String,
    val refreshFlacTitle: String,
    val refreshFlacSubtitle: String,
    val themeTitle: String,
    val themeEffects: String,
    val themeEffectsSubtitle: String,
    val languageTitle: String,
    val playbackScene: String,

    // Story
    val storySkipLock: String,
    val storyAllShown: String,
    val storyUnlocked: String,
    val storyLocked: String,
    val storyUnlockHintPrefix: String,
    val storyUnlockHintSuffix: String,

    // Gallery
    val galleryAddImage: String,
    val galleryFavorites: String,
    val galleryViewRelease: String,

    // Bookmarks
    val bookmarksSubtitle: String,
    val bookmarksEmptyHint: String,
    val deleteBookmark: String,
    val jumpToLinePlay: String,

    // MV
    val mvImportVideo: String,
    val mvEmptyTitle: String,
    val mvEmptyHint: String,
    val mvUnlinked: String,
    val mvLinkedPrefix: String,
    val mvUnlinkAction: String,
    val mvLinkAction: String,
    val mvDeleteAction: String,
    val mvFullscreen: String,
    val mvExitFullscreen: String,

    // Online
    val onlineRoutingButton: String,
    val onlineRoutingTitle: String,
    val onlineRoutingHintSuffix: String,
    val onlineRespectOrder: String,
    val onlineConnectedShort: String,
    val onlineConnected: String,
    val onlineGuest: String,
    val onlinePlaylistImportTitle: String,
    val onlineLoadButton: String,
    val onlineImportLocalButton: String,
    val onlineSearchResultsTitle: String,
    val onlineFeeLimitedTag: String,
    val onlineCredTitleSuffix: String,
    val onlineCredKeystoreHint: String,
    val onlineCredNicknameHint: String,
    val onlineCredCookieHint: String,
    val onlineCredApiUrlHint: String,
    val onlineCredClear: String,
    val onlineCredSave: String,
    val moveUp: String,
    val moveDown: String,
    val configureCredential: String,
    val qrLoginAction: String,
    val qrLoginTitleSuffix: String,
    val qrLoading: String,
    val qrWaitScanNetease: String,
    val qrWaitScanQq: String,
    val qrWaitScanKugou: String,
    val qrScannedConfirm: String,
    val qrExpiredHint: String,
    val qrErrorHint: String,
    val qrRefresh: String,
    val qrSaveImage: String,
    val qrSavedToGallery: String,
    val qrSaveAndOpenApp: String,
    val qrSavedAppNotFound: String,
    val qrUseCookieFallback: String,
    val qrSinglePhoneTip: String,

    // Formatters
    val formatSleepTimerMins: (Int) -> String,
    val formatPlayCount: (Int) -> String,
    val formatBatchRemove: (Int) -> String,
    val formatMatchedLocalCount: (Int) -> String,
    val formatTracksCount: (Int) -> String,
    val formatPlaylistDuration: (Int, Long) -> String,
    val formatDeletePlaylistBody: (String) -> String,
    val formatLyricsOffset: (Double) -> String,
    val formatStoryProgress: (Int, Int) -> String,
    val formatSearchOnPlatform: (String) -> String,
    val formatEnterPlaylistId: (String) -> String,
    val formatCurrentPriority: (String) -> String,
    val playbackModeLabel: (PlaybackMode) -> String,
    val playbackSceneLabel: (PlaybackScene) -> String,
    val categoryLabel: (ReleaseCategory) -> String,
    val portraitPageLabel: (String) -> String,
    val lyricScaleLabel: (String) -> String,
    val platformLabel: (OnlinePlatform) -> String,
    val platformShortLabel: (OnlinePlatform) -> String,
)

object AppStringsCatalog {
    fun forLanguage(language: AppLanguage): AppStrings = when (language) {
        AppLanguage.ZH_CN -> zhCn
        AppLanguage.ZH_TW -> zhTw
        AppLanguage.JA -> ja
        AppLanguage.EN -> en
    }

    private val zhCn = AppStrings(
        back = "返回", cancel = "取消", confirm = "确认", close = "关闭", delete = "删除",
        play = "播放", pause = "暂停", previous = "上一首", next = "下一首",
        like = "喜欢", unlike = "取消喜欢", all = "全部", search = "搜索", selected = "已选中",
        tabHome = "首页", tabLibrary = "曲库", tabCatalog = "作品", tabPlaylists = "歌单", tabSettings = "设置",
        miniPlaceholderTitle = "选择一首，开始聆听", miniPlaceholderArtist = "本地音乐 · Yorushika",
        homeTagline = "为喜欢的声音留一个位置",
        homeHeroTitle = "让故事，在旋律里继续",
        homeHeroSubtitle = "本地音乐优先，支持 AndroidX Media3 后台播放、三轨歌词、物语画廊与本地 MV。",
        importAudio = "导入本地音乐", favorites = "我喜欢",
        statTracks = "本地曲目", statPlaylists = "个人歌单", statReleases = "收录作品",
        storyTimeline = "故事时间线", galleryTitle = "夜鹿画廊", mvLibrary = "本地 MV", onlineSources = "在线三平台",
        bookmarksTitle = "留住的一句", bookmarkEmptyPrompt = "在播放页收藏你喜欢的歌词句子", tapToJumpBookmark = "点击跳回此句",
        featuredReleases = "夜鹿作品选集", recentlyAdded = "最近添加", recentlyPlayedTitle = "拾音手記", startCollection = "开始你的本地收藏",
        homeEmptyHint = "尚未导入本地歌曲，点击上方「导入本地音乐」选择 FLAC / MP3 / M4A 文件。",
        unitChapters = "篇", unitPhotos = "张", unitVideos = "部", unitTracksShort = "曲",
        libraryTitle = "本地曲库", importShort = "导入", librarySearchHint = "搜索曲名、歌手或专辑",
        libraryEmptyTitle = "曲库为空", libraryNoMatchTitle = "没有匹配的歌曲",
        libraryEmptyHint = "点击右上角「导入」从本机选择音频文件。", libraryNoMatchHint = "试试调整搜索关键词或筛选条件。",
        addToPlaylist = "加入歌单",
        catalogTitle = "夜鹿作品目录", catalogSubtitle = "按发行作品翻阅曲目，支持列表与书架两种视图。",
        viewList = "列表", viewBookshelf = "书架", releaseDetailTitle = "作品详情",
        releaseMatchedTapPlay = "本机已匹配 · 点击播放", releaseNotInLibrary = "未在本地曲库中找到",
        playlistsTitle = "个人歌单", createPlaylist = "新建歌单", playlistNameHint = "输入歌单名", createAction = "创建",
        playlistsEmptyTitle = "还没有个人歌单", playlistsEmptyHint = "点击右上角「新建歌单」，将本地收藏按心情或季节整理。",
        deletePlaylistTitle = "确认删除歌单？", confirmDelete = "确认删除",
        addLocalTracksTitle = "从本地曲库添加", allTracksInPlaylist = "所有本地曲目均已在此歌单中。",
        playlistEmptyTracksHint = "歌单暂无歌曲，点击上方「+」从本地曲库添加。",
        addAction = "添加", removeFromPlaylist = "移出歌单", shufflePlay = "随机播放", playAll = "播放全部", moreActions = "更多操作",
        playlistSearchHint = "搜索歌单名、简介或曲目", editPlaylistTitle = "编辑歌单", playlistDescHint = "简介 / 扉页短记（可选）",
        saveAction = "保存", manageAction = "管理", doneAction = "完成", selectAllAction = "全选", deselectAllAction = "取消全选",
        sortCustom = "自定义排序", sortAddedAsc = "最早加入", sortAddedDesc = "最新加入",
        nowPlayingHeader = "正在播放", lyricsTitle = "歌词", collapsePlayer = "收起播放页", returnToCover = "返回封面",
        expandLyrics = "展开全屏歌词", searchOnlineLyrics = "搜索在线歌词", importLrcLyrics = "导入 LRC 歌词",
        importLocalLrcButton = "导入本地 LRC 歌词", onlineLyricsCandidates = "在线歌词候选（点击应用）",
        syncedTag = "同步", plainTag = "纯文本", noLyricsYet = "暂无歌词", lyricsTapToExpand = "歌词 · 点击展开全屏",
        bookmarkThisLine = "留住这句", shareLyricCard = "生成歌词分享卡片",
        noTrackSelected = "尚未选择曲目", importInLibraryToPlay = "在曲库导入本地音频后开始播放",
        playLinkedMv = "播放关联 MV", switchSourceAction = "切源", switchSceneAction = "切换播放场景",
        playQueueTitle = "当前播放队列", playQueueEmpty = "当前播放队列为空", volumeLabel = "应用音量", muteAction = "静音", unmuteAction = "恢复音量",
        lyricTranslationShort = "译", lyricRomajiShort = "罗", lyricToggleHide = "隐词", lyricToggleShow = "显词",
        lyricImportDialogTitle = "选择导入歌词轨道", lyricTrackOriginal = "原文歌词", lyricTrackTranslation = "译文歌词", lyricTrackRomaji = "罗马音歌词",
        tapResetZero = "归零", mvImportLyrics = "导入 MV 歌词",
        settingsTitle = "设置", groupPlayback = "播放", groupLyricsDisplay = "歌词与显示",
        groupLocalLibrary = "本地曲库", groupAppearance = "外观与语言",
        rememberProgressTitle = "记住播放进度", rememberProgressSubtitle = "下次打开时从原位置待播，不会自动播放。",
        sleepTimerTitle = "睡眠定时", sleepTimerOff = "未开启", defaultPlaybackModeTitle = "默认播放模式",
        portraitDefaultPageTitle = "竖屏默认页", lyricFontSizeTitle = "普通歌词字号",
        refreshFlacTitle = "刷新 FLAC 标签与封面", refreshFlacSubtitle = "只读已导入副本，不修改音频或歌单。",
        themeTitle = "主题", themeEffects = "主题动态效果", themeEffectsSubtitle = "在界面背景呈现雨雾、樱花、星尘与墨韵动效。",
        languageTitle = "界面语言", playbackScene = "播放场景",
        storySkipLock = "跳过解锁", storyAllShown = "已展示全部", storyUnlocked = "已解锁", storyLocked = "未解锁",
        storyUnlockHintPrefix = "尚未点亮：播放「", storyUnlockHintSuffix = "」等曲目解锁本篇信笺，或点击右上角跳过解锁。",
        galleryAddImage = "添加图片", galleryFavorites = "收藏", galleryViewRelease = "点击查看关联作品",
        bookmarksSubtitle = "收藏你心动的歌词瞬间，点击即可跳回原曲对应秒数继续聆听。",
        bookmarksEmptyHint = "还没有收藏的歌词。在全屏播放页点击「留住这句」即可保存。",
        deleteBookmark = "删除书签", jumpToLinePlay = "跳到此句播放",
        mvImportVideo = "导入视频", mvEmptyTitle = "尚未导入本地 MV 视频",
        mvEmptyHint = "支持 MP4 / MKV / WebM，导入后可关联音频曲目并在播放时沿用同步歌词。",
        mvUnlinked = "未关联音频曲目", mvLinkedPrefix = "已关联音频：", mvUnlinkAction = "取消关联",
        mvLinkAction = "关联音频曲目", mvDeleteAction = "删除 MV", mvFullscreen = "全屏播放", mvExitFullscreen = "退出全屏",
        onlineRoutingButton = "顺位与凭据", onlineRoutingTitle = "多音源顺位与自动容灾切源",
        onlineRoutingHintSuffix = "（主源受限时自动切至下一可用平台）", onlineRespectOrder = "严格按手动顺位优先",
        onlineConnectedShort = "已连", onlineConnected = "已连接", onlineGuest = "游客",
        onlinePlaylistImportTitle = "在线歌单导入", onlineLoadButton = "加载", onlineImportLocalButton = "导入本地",
        onlineSearchResultsTitle = "搜索结果", onlineFeeLimitedTag = "受限·可切源",
        onlineCredTitleSuffix = " 凭据与接口", onlineCredKeystoreHint = "Cookie 通过 Android Keystore AES-256-GCM 加密保存在本机。",
        onlineCredNicknameHint = "账号备注（可选）", onlineCredCookieHint = "Cookie / Token（网易云可直接粘贴 MUSIC_U）",
        onlineCredApiUrlHint = "自建 API 地址（可选，如 https://...）", onlineCredClear = "清除凭据", onlineCredSave = "加密保存",
        moveUp = "上移", moveDown = "下移", configureCredential = "配置凭据",
        qrLoginAction = "扫码登录", qrLoginTitleSuffix = " 扫码登录", qrLoading = "正在获取二维码…",
        qrWaitScanNetease = "请使用网易云音乐 App 扫码登录", qrWaitScanQq = "请使用手机 QQ 扫码登录", qrWaitScanKugou = "请使用酷狗音乐 App 扫码登录",
        qrScannedConfirm = "已扫码，请在手机 App 上点击确认", qrExpiredHint = "二维码已过期，请点击刷新", qrErrorHint = "获取或校验二维码失败，请刷新重试",
        qrRefresh = "刷新二维码", qrSaveImage = "保存到相册", qrSavedToGallery = "二维码已保存到相册，可用官方 App 相册扫码",
        qrSaveAndOpenApp = "存码并打开", qrSavedAppNotFound = "二维码已存相册，未检测到对应官方 App，请手动打开扫码",
        qrUseCookieFallback = "改用 Cookie", qrSinglePhoneTip = "单台手机可点「存码并打开」，进入官方 App 后选「扫一扫 → 相册」确认即可。",
        formatSleepTimerMins = { "$it 分钟后停止" },
        formatPlayCount = { "$it 次" },
        formatBatchRemove = { "移出所选 ($it)" },
        formatMatchedLocalCount = { "本机已匹配 $it 首" },
        formatTracksCount = { "$it 首歌曲" },
        formatPlaylistDuration = { count, mins -> "Yorushika · $count 首歌曲" + if (count > 0) " · 约 $mins 分钟" else "" },
        formatDeletePlaylistBody = { "将删除歌单「$it」，此操作无法撤销（不会删除本地音频文件）。" },
        formatLyricsOffset = { "歌词偏移 ${it}s" },
        formatStoryProgress = { u, t -> "聆听对应篇章的歌曲即可自动点亮章节（已解锁 $u / $t）。" },
        formatSearchOnPlatform = { "在 $it 搜索歌曲" },
        formatEnterPlaylistId = { "输入${it}歌单 ID" },
        formatCurrentPriority = { "当前顺位：$it" },
        playbackModeLabel = { it.label },
        playbackSceneLabel = { it.label },
        categoryLabel = { it.label },
        portraitPageLabel = { it },
        lyricScaleLabel = { it },
        platformLabel = { it.label },
        platformShortLabel = { it.shortLabel },
    )

    private val zhTw = zhCn.copy(
        cancel = "取消", confirm = "確認", close = "關閉", delete = "刪除",
        unlike = "取消喜歡", search = "搜尋", selected = "已選中",
        tabHome = "首頁", tabLibrary = "曲庫", tabCatalog = "作品", tabPlaylists = "歌單", tabSettings = "設定",
        miniPlaceholderTitle = "選擇一首，開始聆聽", miniPlaceholderArtist = "本地音樂 · Yorushika",
        homeTagline = "為喜歡的聲音留一個位置", homeHeroTitle = "讓故事，在旋律裡繼續",
        homeHeroSubtitle = "本地音樂優先，支援 AndroidX Media3 背景播放、三軌歌詞、物語畫廊與本地 MV。",
        importAudio = "匯入本地音樂", favorites = "我喜歡",
        statTracks = "本地曲目", statPlaylists = "個人歌單", statReleases = "收錄作品",
        storyTimeline = "故事時間線", galleryTitle = "夜鹿畫廊", mvLibrary = "本地 MV", onlineSources = "線上三平台",
        bookmarksTitle = "留住的一句", bookmarkEmptyPrompt = "在播放頁收藏你喜歡的歌詞句子", tapToJumpBookmark = "點擊跳回此句",
        featuredReleases = "夜鹿作品選集", recentlyAdded = "最近加入", recentlyPlayedTitle = "拾音手記", startCollection = "開始你的本地收藏",
        homeEmptyHint = "尚未匯入本地歌曲，點擊上方「匯入本地音樂」選擇 FLAC / MP3 / M4A 檔案。",
        libraryTitle = "本地曲庫", importShort = "匯入", librarySearchHint = "搜尋曲名、歌手或專輯",
        libraryEmptyTitle = "曲庫為空", libraryNoMatchTitle = "沒有符合的歌曲",
        libraryEmptyHint = "點擊右上角「匯入」從本機選擇音訊檔案。", libraryNoMatchHint = "試試調整搜尋關鍵字或篩選條件。",
        addToPlaylist = "加入歌單",
        catalogTitle = "夜鹿作品目錄", catalogSubtitle = "按發行作品翻閱曲目，支援列表與書架兩種檢視。",
        viewList = "列表", viewBookshelf = "書架", releaseDetailTitle = "作品詳情",
        releaseMatchedTapPlay = "本機已符合 · 點擊播放", releaseNotInLibrary = "未在本地曲庫中找到",
        playlistsTitle = "個人歌單", createPlaylist = "新增歌單", playlistNameHint = "輸入歌單名稱", createAction = "建立",
        playlistsEmptyTitle = "還沒有個人歌單", playlistsEmptyHint = "點擊右上角「新增歌單」，將本地收藏按心情整理。",
        deletePlaylistTitle = "確認刪除歌單？", confirmDelete = "確認刪除",
        addLocalTracksTitle = "從本地曲庫加入", allTracksInPlaylist = "所有本地曲目均已在此歌單中。",
        playlistEmptyTracksHint = "歌單尚無歌曲，點擊上方「+」從本地曲庫加入。",
        addAction = "加入", removeFromPlaylist = "移出歌單", shufflePlay = "隨機播放", playAll = "播放全部", moreActions = "更多操作",
        playlistSearchHint = "搜尋歌單名、簡介或曲目", editPlaylistTitle = "編輯歌單", playlistDescHint = "簡介 / 扉頁短記（可選）",
        saveAction = "儲存", manageAction = "管理", doneAction = "完成", selectAllAction = "全選", deselectAllAction = "取消全選",
        sortCustom = "自訂排序", sortAddedAsc = "最早加入", sortAddedDesc = "最新加入",
        nowPlayingHeader = "正在播放", lyricsTitle = "歌詞", collapsePlayer = "收起播放頁", returnToCover = "返回封面",
        expandLyrics = "展開全螢幕歌詞", searchOnlineLyrics = "搜尋線上歌詞", importLrcLyrics = "匯入 LRC 歌詞",
        importLocalLrcButton = "匯入本地 LRC 歌詞", onlineLyricsCandidates = "線上歌詞候選（點擊套用）",
        syncedTag = "同步", plainTag = "純文字", noLyricsYet = "尚無歌詞", lyricsTapToExpand = "歌詞 · 點擊展開全螢幕",
        bookmarkThisLine = "留住這句", shareLyricCard = "產生歌詞分享卡",
        noTrackSelected = "尚未選擇曲目", importInLibraryToPlay = "在曲庫匯入本地音訊後開始播放",
        playLinkedMv = "播放關聯 MV", switchSourceAction = "切源", switchSceneAction = "切換播放場景",
        playQueueTitle = "目前播放佇列", playQueueEmpty = "目前播放佇列為空", volumeLabel = "應用音量", muteAction = "靜音", unmuteAction = "恢復音量",
        lyricTranslationShort = "譯", lyricRomajiShort = "羅", lyricToggleHide = "隱詞", lyricToggleShow = "顯詞",
        lyricImportDialogTitle = "選擇匯入歌詞軌道", lyricTrackOriginal = "原文歌詞", lyricTrackTranslation = "譯文歌詞", lyricTrackRomaji = "羅馬音歌詞",
        tapResetZero = "歸零", mvImportLyrics = "匯入 MV 歌詞",
        settingsTitle = "設定", groupPlayback = "播放", groupLyricsDisplay = "歌詞與顯示",
        groupLocalLibrary = "本地曲庫", groupAppearance = "外觀與語言",
        rememberProgressTitle = "記住播放進度", rememberProgressSubtitle = "下次開啟時從原位置待播，不會自動播放。",
        sleepTimerTitle = "睡眠定時", sleepTimerOff = "未開啟", defaultPlaybackModeTitle = "預設播放模式",
        portraitDefaultPageTitle = "直向預設頁", lyricFontSizeTitle = "一般歌詞字號",
        refreshFlacTitle = "重新整理 FLAC 標籤與封面", refreshFlacSubtitle = "僅讀取已匯入副本，不修改音訊或歌單。",
        themeTitle = "主題", themeEffects = "主題動態效果", themeEffectsSubtitle = "在介面背景呈現雨霧、櫻花、星塵與墨韻動效。",
        languageTitle = "介面語言", playbackScene = "播放場景",
        storySkipLock = "跳過解鎖", storyAllShown = "已顯示全部", storyUnlocked = "已解鎖", storyLocked = "未解鎖",
        storyUnlockHintPrefix = "尚未點亮：播放「", storyUnlockHintSuffix = "」等曲目解鎖本篇信箋，或點擊右上角跳過解鎖。",
        galleryAddImage = "新增圖片", galleryFavorites = "收藏", galleryViewRelease = "點擊查看關聯作品",
        bookmarksSubtitle = "收藏你心動的歌詞瞬間，點擊即可跳回原曲對應秒數繼續聆聽。",
        bookmarksEmptyHint = "還沒有收藏的歌詞。在全螢幕播放頁點擊「留住這句」即可儲存。",
        deleteBookmark = "刪除書籤", jumpToLinePlay = "跳至此句播放",
        mvImportVideo = "匯入影片", mvEmptyTitle = "尚未匯入本地 MV 影片",
        mvEmptyHint = "支援 MP4 / MKV / WebM，匯入後可關聯音訊曲目並在播放時沿用同步歌詞。",
        mvUnlinked = "未關聯音訊曲目", mvLinkedPrefix = "已關聯音訊：", mvUnlinkAction = "取消關聯",
        mvLinkAction = "關聯音訊曲目", mvDeleteAction = "刪除 MV", mvFullscreen = "全螢幕播放", mvExitFullscreen = "離開全螢幕",
        onlineRoutingButton = "順位與憑證", onlineRoutingTitle = "多音源順位與自動容災切源",
        onlineRoutingHintSuffix = "（主源受限時自動切至下一可用平台）", onlineRespectOrder = "嚴格按手動順位優先",
        onlineConnectedShort = "已連", onlineConnected = "已連線", onlineGuest = "訪客",
        onlinePlaylistImportTitle = "線上歌單匯入", onlineLoadButton = "載入", onlineImportLocalButton = "匯入本地",
        onlineSearchResultsTitle = "搜尋結果", onlineFeeLimitedTag = "受限·可切源",
        onlineCredTitleSuffix = " 憑證與介面", onlineCredKeystoreHint = "Cookie 透過 Android Keystore AES-256-GCM 加密儲存於本機。",
        onlineCredNicknameHint = "帳號備註（可選）", onlineCredCookieHint = "Cookie / Token（網易雲可直接貼上 MUSIC_U）",
        onlineCredApiUrlHint = "自建 API 位址（可選，如 https://...）", onlineCredClear = "清除憑證", onlineCredSave = "加密儲存",
        moveUp = "上移", moveDown = "下移", configureCredential = "設定憑證",
        qrLoginAction = "掃碼登入", qrLoginTitleSuffix = " 掃碼登入", qrLoading = "正在取得二維碼…",
        qrWaitScanNetease = "請使用網易雲音樂 App 掃碼登入", qrWaitScanQq = "請使用手機 QQ 掃碼登入", qrWaitScanKugou = "請使用酷狗音樂 App 掃碼登入",
        qrScannedConfirm = "已掃碼，請在手機 App 上點擊確認", qrExpiredHint = "二維碼已過期，請點擊重新整理", qrErrorHint = "取得或驗證二維碼失敗，請重試",
        qrRefresh = "重新整理", qrSaveImage = "儲存到相簿", qrSavedToGallery = "二維碼已儲存到相簿，可用官方 App 相簿掃碼",
        qrSaveAndOpenApp = "存碼並開啟", qrSavedAppNotFound = "二維碼已存相簿，未偵測到對應官方 App，請手動開啟掃碼",
        qrUseCookieFallback = "改用 Cookie", qrSinglePhoneTip = "單台手機可點「存碼並開啟」，進入官方 App 後選「掃一掃 → 相簿」確認即可。",
        formatSleepTimerMins = { "$it 分鐘後停止" },
        formatPlayCount = { "$it 次" },
        formatBatchRemove = { "移出所選 ($it)" },
        formatMatchedLocalCount = { "本機已符合 $it 首" },
        formatTracksCount = { "$it 首歌曲" },
        formatPlaylistDuration = { count, mins -> "Yorushika · $count 首歌曲" + if (count > 0) " · 約 $mins 分鐘" else "" },
        formatDeletePlaylistBody = { "將刪除歌單「$it」，此操作無法復原（不會刪除本地音訊檔案）。" },
        formatLyricsOffset = { "歌詞偏移 ${it}s" },
        formatStoryProgress = { u, t -> "聆聽對應篇章的歌曲即可自動點亮章節（已解鎖 $u / $t）。" },
        formatSearchOnPlatform = { "在 $it 搜尋歌曲" },
        formatEnterPlaylistId = { "輸入${it}歌單 ID" },
        formatCurrentPriority = { "目前順位：$it" },
        playbackModeLabel = {
            when (it) {
                PlaybackMode.SEQUENTIAL -> "順序播放"
                PlaybackMode.REPEAT_ALL -> "列表循環"
                PlaybackMode.REPEAT_ONE -> "單曲循環"
                PlaybackMode.SHUFFLE -> "隨機播放"
            }
        },
        playbackSceneLabel = {
            when (it) {
                PlaybackScene.MINIMAL -> "極簡封面"
                PlaybackScene.RAIN -> "雨窗咖啡"
                PlaybackScene.SAKURA -> "春日櫻花"
                PlaybackScene.MOONLIGHT -> "月光星塵"
                PlaybackScene.SPECTRUM -> "律動頻譜"
            }
        },
        categoryLabel = {
            when (it) {
                ReleaseCategory.ALL -> "全部"
                ReleaseCategory.BAND -> "ヨルシカ"
                ReleaseCategory.NBUNA -> "n-buna"
                ReleaseCategory.SUIS -> "suis"
                ReleaseCategory.COLLAB -> "合作"
            }
        },
        portraitPageLabel = {
            when (it) {
                "自动" -> "自動"
                "歌词" -> "歌詞"
                else -> it
            }
        },
        lyricScaleLabel = {
            when (it) {
                "紧凑" -> "緊湊"
                "标准" -> "標準"
                "较大" -> "較大"
                else -> it
            }
        },
        platformLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "網易雲音樂"
                OnlinePlatform.QQ -> "QQ 音樂"
                OnlinePlatform.KUGOU -> "酷狗音樂"
            }
        },
        platformShortLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "網易雲"
                OnlinePlatform.QQ -> "QQ"
                OnlinePlatform.KUGOU -> "酷狗"
            }
        },
    )

    private val ja = AppStrings(
        back = "戻る", cancel = "キャンセル", confirm = "確認", close = "閉じる", delete = "削除",
        play = "再生", pause = "一時停止", previous = "前の曲", next = "次の曲",
        like = "お気に入り", unlike = "お気に入り解除", all = "すべて", search = "検索", selected = "選択中",
        tabHome = "ホーム", tabLibrary = "曲庫", tabCatalog = "作品", tabPlaylists = "プレイリスト", tabSettings = "設定",
        miniPlaceholderTitle = "曲を選んで再生を始める", miniPlaceholderArtist = "ローカル音源 · Yorushika",
        homeTagline = "好きな音のために、ひとつの場所を",
        homeHeroTitle = "物語は、旋律の中で続く",
        homeHeroSubtitle = "ローカル音源優先。Media3 バックグラウンド再生、3トラック歌詞、物語・ギャラリー・ローカルMV対応。",
        importAudio = "ローカル音源を追加", favorites = "お気に入り",
        statTracks = "ローカル曲", statPlaylists = "プレイリスト", statReleases = "収録作品",
        storyTimeline = "物語年表", galleryTitle = "ギャラリー", mvLibrary = "ローカル MV", onlineSources = "オンライン音源",
        bookmarksTitle = "留めた一行", bookmarkEmptyPrompt = "再生画面でお気に入りの歌詞を保存できます", tapToJumpBookmark = "タップしてこの行へ",
        featuredReleases = "ヨルシカ作品選集", recentlyAdded = "最近追加した曲", recentlyPlayedTitle = "拾音手記", startCollection = "ローカルコレクションを始める",
        homeEmptyHint = "まだ曲がありません。「ローカル音源を追加」から FLAC / MP3 / M4A を選択してください。",
        unitChapters = "篇", unitPhotos = "枚", unitVideos = "本", unitTracksShort = "曲",
        libraryTitle = "ローカル曲庫", importShort = "追加", librarySearchHint = "曲名・アーティスト・アルバムを検索",
        libraryEmptyTitle = "曲庫は空です", libraryNoMatchTitle = "一致する曲がありません",
        libraryEmptyHint = "右上の「追加」から端末の音声ファイルを選択してください。", libraryNoMatchHint = "検索キーワードやフィルターを変更してみてください。",
        addToPlaylist = "プレイリストに追加",
        catalogTitle = "ヨルシカ作品目録", catalogSubtitle = "作品ごとに楽曲を閲覧。リストと本棚表示を切り替えられます。",
        viewList = "リスト", viewBookshelf = "本棚", releaseDetailTitle = "作品詳細",
        releaseMatchedTapPlay = "端末に一致 · タップで再生", releaseNotInLibrary = "ローカル曲庫に未登録",
        playlistsTitle = "プレイリスト", createPlaylist = "新規作成", playlistNameHint = "プレイリスト名を入力", createAction = "作成",
        playlistsEmptyTitle = "プレイリストがありません", playlistsEmptyHint = "右上の「新規作成」からお気に入りの曲をまとめましょう。",
        deletePlaylistTitle = "プレイリストを削除しますか？", confirmDelete = "削除する",
        addLocalTracksTitle = "ローカル曲庫から追加", allTracksInPlaylist = "すべてのローカル曲が追加済みです。",
        playlistEmptyTracksHint = "曲がありません。上の「+」から追加してください。",
        addAction = "追加", removeFromPlaylist = "リストから削除", shufflePlay = "シャッフル再生", playAll = "すべて再生", moreActions = "その他",
        playlistSearchHint = "プレイリスト名・説明・曲名で検索", editPlaylistTitle = "プレイリストを編集", playlistDescHint = "説明・メモ（任意）",
        saveAction = "保存", manageAction = "管理", doneAction = "完了", selectAllAction = "すべて選択", deselectAllAction = "選択解除",
        sortCustom = "カスタム順", sortAddedAsc = "追加が古い順", sortAddedDesc = "追加が新しい順",
        nowPlayingHeader = "再生中", lyricsTitle = "歌詞", collapsePlayer = "再生画面を閉じる", returnToCover = "ジャケットに戻る",
        expandLyrics = "全画面歌詞を表示", searchOnlineLyrics = "オンライン歌詞を検索", importLrcLyrics = "LRC 歌詞を読み込む",
        importLocalLrcButton = "ローカル LRC を読み込む", onlineLyricsCandidates = "オンライン歌詞候補（タップで適用）",
        syncedTag = "同期", plainTag = "テキスト", noLyricsYet = "歌詞がありません", lyricsTapToExpand = "歌詞 · タップで全画面表示",
        bookmarkThisLine = "この一行を留める", shareLyricCard = "歌詞カードを書き出す",
        noTrackSelected = "曲が選択されていません", importInLibraryToPlay = "曲庫からローカル音源を追加してください",
        playLinkedMv = "関連 MV を再生", switchSourceAction = "音源切替", switchSceneAction = "再生シーン切替",
        playQueueTitle = "再生キュー", playQueueEmpty = "再生キューは空です", volumeLabel = "アプリ音量", muteAction = "ミュート", unmuteAction = "ミュート解除",
        lyricTranslationShort = "訳", lyricRomajiShort = "ロ", lyricToggleHide = "隠す", lyricToggleShow = "表示",
        lyricImportDialogTitle = "読み込む歌詞トラックを選択", lyricTrackOriginal = "原文歌詞", lyricTrackTranslation = "翻訳歌詞", lyricTrackRomaji = "ローマ字歌詞",
        tapResetZero = "リセット", mvImportLyrics = "MV 歌詞を読込",
        settingsTitle = "設定", groupPlayback = "再生", groupLyricsDisplay = "歌詞と表示",
        groupLocalLibrary = "ローカル曲庫", groupAppearance = "外観と言語",
        rememberProgressTitle = "再生位置を記憶", rememberProgressSubtitle = "次回起動時に前回の位置から待機します（自動再生なし）。",
        sleepTimerTitle = "スリープタイマー", sleepTimerOff = "オフ", defaultPlaybackModeTitle = "デフォルト再生モード",
        portraitDefaultPageTitle = "縦画面の初期表示", lyricFontSizeTitle = "歌詞の文字サイズ",
        refreshFlacTitle = "FLAC タグとジャケットを更新", refreshFlacSubtitle = "取り込み済みのコピーのみ読み取ります。",
        themeTitle = "テーマ", themeEffects = "テーマ背景エフェクト", themeEffectsSubtitle = "雨粒・桜吹雪・月光・墨の粒子アニメーションを表示します。",
        languageTitle = "表示言語", playbackScene = "再生シーン",
        storySkipLock = "ロック解除", storyAllShown = "全章表示中", storyUnlocked = "解放済み", storyLocked = "未解放",
        storyUnlockHintPrefix = "未解放：「", storyUnlockHintSuffix = "」などの収録曲を再生するか、右上でロック解除してください。",
        galleryAddImage = "画像を追加", galleryFavorites = "お気に入り", galleryViewRelease = "関連作品を見る",
        bookmarksSubtitle = "心に残った歌詞を保存し、タップでその秒数から再生できます。",
        bookmarksEmptyHint = "保存された歌詞はありません。全画面歌詞で「この一行を留める」を押してください。",
        deleteBookmark = "ブックマークを削除", jumpToLinePlay = "この行から再生",
        mvImportVideo = "動画を追加", mvEmptyTitle = "ローカル MV がありません",
        mvEmptyHint = "MP4 / MKV / WebM 対応。ローカル曲と紐づけると同期歌詞を重ねて表示できます。",
        mvUnlinked = "紐づけなし", mvLinkedPrefix = "紐づけ曲：", mvUnlinkAction = "紐づけ解除",
        mvLinkAction = "楽曲を紐づける", mvDeleteAction = "MV を削除", mvFullscreen = "全画面", mvExitFullscreen = "全画面終了",
        onlineRoutingButton = "優先順位と認証", onlineRoutingTitle = "マルチ音源の優先順位と自動フェイルオーバー",
        onlineRoutingHintSuffix = "（再生制限時は次のプラットフォームへ自動切替）", onlineRespectOrder = "手動の優先順位を最優先",
        onlineConnectedShort = "接続済", onlineConnected = "接続済み", onlineGuest = "ゲスト",
        onlinePlaylistImportTitle = "オンラインプレイリスト取込", onlineLoadButton = "読込", onlineImportLocalButton = "ローカルへ取込",
        onlineSearchResultsTitle = "検索結果", onlineFeeLimitedTag = "制限あり・切替可",
        onlineCredTitleSuffix = " 認証と API 設定", onlineCredKeystoreHint = "Cookie は Android Keystore AES-256-GCM で端末内に暗号化保存されます。",
        onlineCredNicknameHint = "メモ（任意）", onlineCredCookieHint = "Cookie / Token（Netease は MUSIC_U のみ貼付可）",
        onlineCredApiUrlHint = "セルフホスト API URL（任意）", onlineCredClear = "認証を削除", onlineCredSave = "暗号化保存",
        moveUp = "上へ", moveDown = "下へ", configureCredential = "認証設定",
        qrLoginAction = "QR ログイン", qrLoginTitleSuffix = " QR ログイン", qrLoading = "QR コードを取得中…",
        qrWaitScanNetease = "Netease Music アプリで QR をスキャンしてください", qrWaitScanQq = "QQ アプリで QR をスキャンしてください", qrWaitScanKugou = "Kugou Music アプリで QR をスキャンしてください",
        qrScannedConfirm = "スキャン済み・アプリ側で承認してください", qrExpiredHint = "QR コードの有効期限切れです。更新してください", qrErrorHint = "QR コードの取得または確認に失敗しました",
        qrRefresh = "更新", qrSaveImage = "画像を保存", qrSavedToGallery = "QR 画像をアルバムに保存しました",
        qrSaveAndOpenApp = "保存して開く", qrSavedAppNotFound = "QR を保存しました。公式アプリが見つからないため手動で開いてください",
        qrUseCookieFallback = "Cookie 入力", qrSinglePhoneTip = "1台の端末の場合は「保存して開く」を押し、公式アプリの画像スキャンから読み取ってください。",
        formatSleepTimerMins = { "${it} 分後に停止" },
        formatPlayCount = { "${it} 回" },
        formatBatchRemove = { "選択を削除 ($it)" },
        formatMatchedLocalCount = { "端末に $it 曲一致" },
        formatTracksCount = { "$it 曲" },
        formatPlaylistDuration = { count, mins -> "Yorushika · $count 曲" + if (count > 0) " · 約 $mins 分" else "" },
        formatDeletePlaylistBody = { "プレイリスト「$it」を削除しますか？（端末の音声ファイルは削除されません）" },
        formatLyricsOffset = { "歌詞オフセット ${it}s" },
        formatStoryProgress = { u, t -> "対応する楽曲を再生すると章が自動解放されます（解放済み $u / $t）。" },
        formatSearchOnPlatform = { "$it で曲を検索" },
        formatEnterPlaylistId = { "${it} のプレイリスト ID を入力" },
        formatCurrentPriority = { "現在の優先順：$it" },
        playbackModeLabel = {
            when (it) {
                PlaybackMode.SEQUENTIAL -> "順番再生"
                PlaybackMode.REPEAT_ALL -> "全曲リピート"
                PlaybackMode.REPEAT_ONE -> "1曲リピート"
                PlaybackMode.SHUFFLE -> "シャッフル"
            }
        },
        playbackSceneLabel = {
            when (it) {
                PlaybackScene.MINIMAL -> "ミニマル"
                PlaybackScene.RAIN -> "雨とカプチーノ"
                PlaybackScene.SAKURA -> "春と桜"
                PlaybackScene.MOONLIGHT -> "月光と星屑"
                PlaybackScene.SPECTRUM -> "スペクトラム"
            }
        },
        categoryLabel = {
            when (it) {
                ReleaseCategory.ALL -> "すべて"
                ReleaseCategory.BAND -> "ヨルシカ"
                ReleaseCategory.NBUNA -> "n-buna"
                ReleaseCategory.SUIS -> "suis"
                ReleaseCategory.COLLAB -> "コラボ"
            }
        },
        portraitPageLabel = {
            when (it) {
                "自动" -> "自動"
                "封面" -> "ジャケット"
                "歌词" -> "歌詞"
                else -> it
            }
        },
        lyricScaleLabel = {
            when (it) {
                "紧凑" -> "小"
                "标准" -> "標準"
                "较大" -> "大"
                else -> it
            }
        },
        platformLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "Netease Cloud Music"
                OnlinePlatform.QQ -> "QQ Music"
                OnlinePlatform.KUGOU -> "Kugou Music"
            }
        },
        platformShortLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "Netease"
                OnlinePlatform.QQ -> "QQ"
                OnlinePlatform.KUGOU -> "Kugou"
            }
        },
    )

    private val en = AppStrings(
        back = "Back", cancel = "Cancel", confirm = "Confirm", close = "Close", delete = "Delete",
        play = "Play", pause = "Pause", previous = "Previous", next = "Next",
        like = "Like", unlike = "Unlike", all = "All", search = "Search", selected = "Selected",
        tabHome = "Home", tabLibrary = "Library", tabCatalog = "Catalog", tabPlaylists = "Playlists", tabSettings = "Settings",
        miniPlaceholderTitle = "Pick a song to begin", miniPlaceholderArtist = "Local Audio · Yorushika",
        homeTagline = "A quiet place for the songs you keep",
        homeHeroTitle = "Let the story live in melody",
        homeHeroSubtitle = "Local-first playback with Media3 background audio, 3-track lyrics, story timeline, gallery & local MV.",
        importAudio = "Import Audio", favorites = "Favorites",
        statTracks = "Tracks", statPlaylists = "Playlists", statReleases = "Releases",
        storyTimeline = "Story", galleryTitle = "Gallery", mvLibrary = "Local MV", onlineSources = "Online Sources",
        bookmarksTitle = "Saved Line", bookmarkEmptyPrompt = "Save your favorite lyric lines while playing", tapToJumpBookmark = "Tap to jump to line",
        featuredReleases = "Yorushika Discography", recentlyAdded = "Recently Added", recentlyPlayedTitle = "Listening Log", startCollection = "Start your local collection",
        homeEmptyHint = "No local tracks yet. Tap Import Audio above to pick FLAC / MP3 / M4A files.",
        unitChapters = "ch.", unitPhotos = "items", unitVideos = "videos", unitTracksShort = "tracks",
        libraryTitle = "Local Library", importShort = "Import", librarySearchHint = "Search title, artist, or album",
        libraryEmptyTitle = "Library is empty", libraryNoMatchTitle = "No matching tracks",
        libraryEmptyHint = "Tap Import above to pick audio files from your device.", libraryNoMatchHint = "Try another keyword or clear filters.",
        addToPlaylist = "Add to playlist",
        catalogTitle = "Yorushika Catalog", catalogSubtitle = "Browse releases in list or bookshelf view; local tracks auto-link.",
        viewList = "List", viewBookshelf = "Bookshelf", releaseDetailTitle = "Release Detail",
        releaseMatchedTapPlay = "Matched locally · Tap to play", releaseNotInLibrary = "Not in local library",
        playlistsTitle = "Playlists", createPlaylist = "New Playlist", playlistNameHint = "Playlist name", createAction = "Create",
        playlistsEmptyTitle = "No playlists yet", playlistsEmptyHint = "Tap New Playlist above to organize your local tracks.",
        deletePlaylistTitle = "Delete playlist?", confirmDelete = "Delete",
        addLocalTracksTitle = "Add from local library", allTracksInPlaylist = "All local tracks are already in this playlist.",
        playlistEmptyTracksHint = "No tracks yet. Tap + above to add local songs.",
        addAction = "Add", removeFromPlaylist = "Remove from playlist", shufflePlay = "Shuffle", playAll = "Play all", moreActions = "More",
        playlistSearchHint = "Search playlists, notes, or tracks", editPlaylistTitle = "Edit Playlist", playlistDescHint = "Description (optional)",
        saveAction = "Save", manageAction = "Manage", doneAction = "Done", selectAllAction = "Select all", deselectAllAction = "Deselect",
        sortCustom = "Custom", sortAddedAsc = "Oldest", sortAddedDesc = "Newest",
        nowPlayingHeader = "Now Playing", lyricsTitle = "Lyrics", collapsePlayer = "Collapse player", returnToCover = "Back to cover",
        expandLyrics = "Expand lyrics", searchOnlineLyrics = "Search online lyrics", importLrcLyrics = "Import LRC",
        importLocalLrcButton = "Import local LRC", onlineLyricsCandidates = "Online lyrics (tap to apply)",
        syncedTag = "Synced", plainTag = "Plain", noLyricsYet = "No lyrics yet", lyricsTapToExpand = "Lyrics · Tap to expand",
        bookmarkThisLine = "Save line", shareLyricCard = "Export lyric card",
        noTrackSelected = "No track selected", importInLibraryToPlay = "Import local audio in Library to start playing",
        playLinkedMv = "Play linked MV", switchSourceAction = "Switch source", switchSceneAction = "Switch scene",
        playQueueTitle = "Play Queue", playQueueEmpty = "Play queue is empty", volumeLabel = "App Volume", muteAction = "Mute", unmuteAction = "Unmute",
        lyricTranslationShort = "TR", lyricRomajiShort = "RO", lyricToggleHide = "Hide", lyricToggleShow = "Show",
        lyricImportDialogTitle = "Import Lyrics Track", lyricTrackOriginal = "Original Lyrics", lyricTrackTranslation = "Translation Lyrics", lyricTrackRomaji = "Romaji Lyrics",
        tapResetZero = "Reset", mvImportLyrics = "Import MV LRC",
        settingsTitle = "Settings", groupPlayback = "Playback", groupLyricsDisplay = "Lyrics & Display",
        groupLocalLibrary = "Local Library", groupAppearance = "Appearance & Language",
        rememberProgressTitle = "Remember playback position", rememberProgressSubtitle = "Restore last position on launch without auto-playing.",
        sleepTimerTitle = "Sleep timer", sleepTimerOff = "Off", defaultPlaybackModeTitle = "Default playback mode",
        portraitDefaultPageTitle = "Portrait default page", lyricFontSizeTitle = "Lyric font size",
        refreshFlacTitle = "Refresh FLAC tags & covers", refreshFlacSubtitle = "Read-only scan; never modifies audio or playlists.",
        themeTitle = "Theme", themeEffects = "Ambient Theme Effects", themeEffectsSubtitle = "Render rain, sakura petals, moonlight dust, and ink atmosphere.",
        languageTitle = "Language", playbackScene = "Playback Scene",
        storySkipLock = "Unlock all", storyAllShown = "All unlocked", storyUnlocked = "Unlocked", storyLocked = "Locked",
        storyUnlockHintPrefix = "Locked: play \"", storyUnlockHintSuffix = "\" to unlock, or tap Unlock all above.",
        galleryAddImage = "Add Photo", galleryFavorites = "Favorites", galleryViewRelease = "View release",
        bookmarksSubtitle = "Keep memorable lyric lines and jump straight back to that timestamp.",
        bookmarksEmptyHint = "No saved lines yet. Tap Save line in full-screen lyrics.",
        deleteBookmark = "Delete bookmark", jumpToLinePlay = "Play from this line",
        mvImportVideo = "Import Video", mvEmptyTitle = "No local MV videos yet",
        mvEmptyHint = "Supports MP4 / MKV / WebM. Link a local track to overlay synced lyrics.",
        mvUnlinked = "Not linked to a track", mvLinkedPrefix = "Linked: ", mvUnlinkAction = "Unlink",
        mvLinkAction = "Link audio track", mvDeleteAction = "Delete MV", mvFullscreen = "Fullscreen", mvExitFullscreen = "Exit fullscreen",
        onlineRoutingButton = "Routing & Auth", onlineRoutingTitle = "Multi-source priority & auto-failover",
        onlineRoutingHintSuffix = " (auto-switches when primary source is restricted)", onlineRespectOrder = "Strictly follow manual order",
        onlineConnectedShort = "Linked", onlineConnected = "Connected", onlineGuest = "Guest",
        onlinePlaylistImportTitle = "Import Online Playlist", onlineLoadButton = "Load", onlineImportLocalButton = "Import",
        onlineSearchResultsTitle = "Search Results", onlineFeeLimitedTag = "VIP / Switchable",
        onlineCredTitleSuffix = " Credentials & API", onlineCredKeystoreHint = "Encrypted locally with Android Keystore AES-256-GCM.",
        onlineCredNicknameHint = "Account note (optional)", onlineCredCookieHint = "Cookie / Token (raw MUSIC_U supported)",
        onlineCredApiUrlHint = "Custom API base URL (optional)", onlineCredClear = "Clear", onlineCredSave = "Save Encrypted",
        moveUp = "Move up", moveDown = "Move down", configureCredential = "Configure",
        qrLoginAction = "QR Login", qrLoginTitleSuffix = " QR Login", qrLoading = "Loading QR code…",
        qrWaitScanNetease = "Scan with NetEase Cloud Music app", qrWaitScanQq = "Scan with Mobile QQ app", qrWaitScanKugou = "Scan with Kugou Music app",
        qrScannedConfirm = "Scanned! Confirm login in the app", qrExpiredHint = "QR code expired. Tap Refresh.", qrErrorHint = "Failed to load or check QR code. Please retry.",
        qrRefresh = "Refresh", qrSaveImage = "Save QR", qrSavedToGallery = "QR saved to Gallery. Scan from album in the official app.",
        qrSaveAndOpenApp = "Save & Open", qrSavedAppNotFound = "QR saved to Gallery. Official app not found; please open it manually.",
        qrUseCookieFallback = "Use Cookie", qrSinglePhoneTip = "On one phone, tap Save & Open, then scan the saved QR from Photos inside the app.",
        formatSleepTimerMins = { "Stop in $it min" },
        formatPlayCount = { "${it}×" },
        formatBatchRemove = { "Remove ($it)" },
        formatMatchedLocalCount = { "$it local tracks matched" },
        formatTracksCount = { "$it tracks" },
        formatPlaylistDuration = { count, mins -> "Yorushika · $count tracks" + if (count > 0) " · ~$mins min" else "" },
        formatDeletePlaylistBody = { "Delete playlist \"$it\"? This cannot be undone (local audio files are kept)." },
        formatLyricsOffset = { "Offset ${it}s" },
        formatStoryProgress = { u, t -> "Listen to matching tracks to unlock chapters ($u / $t unlocked)." },
        formatSearchOnPlatform = { "Search on $it" },
        formatEnterPlaylistId = { "Enter $it playlist ID" },
        formatCurrentPriority = { "Priority: $it" },
        playbackModeLabel = {
            when (it) {
                PlaybackMode.SEQUENTIAL -> "Sequential"
                PlaybackMode.REPEAT_ALL -> "Repeat All"
                PlaybackMode.REPEAT_ONE -> "Repeat One"
                PlaybackMode.SHUFFLE -> "Shuffle"
            }
        },
        playbackSceneLabel = {
            when (it) {
                PlaybackScene.MINIMAL -> "Minimal"
                PlaybackScene.RAIN -> "Rain Window"
                PlaybackScene.SAKURA -> "Sakura Breeze"
                PlaybackScene.MOONLIGHT -> "Moonlight Dust"
                PlaybackScene.SPECTRUM -> "Spectrum"
            }
        },
        categoryLabel = {
            when (it) {
                ReleaseCategory.ALL -> "All"
                ReleaseCategory.BAND -> "Yorushika"
                ReleaseCategory.NBUNA -> "n-buna"
                ReleaseCategory.SUIS -> "suis"
                ReleaseCategory.COLLAB -> "Collab"
            }
        },
        portraitPageLabel = {
            when (it) {
                "自动" -> "Auto"
                "封面" -> "Cover"
                "歌词" -> "Lyrics"
                else -> it
            }
        },
        lyricScaleLabel = {
            when (it) {
                "紧凑" -> "Compact"
                "标准" -> "Standard"
                "较大" -> "Large"
                else -> it
            }
        },
        platformLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "Netease Music"
                OnlinePlatform.QQ -> "QQ Music"
                OnlinePlatform.KUGOU -> "Kugou Music"
            }
        },
        platformShortLabel = {
            when (it) {
                OnlinePlatform.NETEASE -> "Netease"
                OnlinePlatform.QQ -> "QQ"
                OnlinePlatform.KUGOU -> "Kugou"
            }
        },
    )
}

val LocalAppStrings = staticCompositionLocalOf { AppStringsCatalog.forLanguage(AppLanguage.ZH_CN) }
