import Foundation

public struct AppStrings: Sendable {
    // Tabs
    public let tabHome: String
    public let tabLibrary: String
    public let tabCatalog: String
    public let tabPlaylists: String
    public let tabSettings: String

    // Home
    public let homeTagline: String
    public let homeHeroTitle: String
    public let homeHeroSubtitle: String
    public let importAudio: String
    public let favorites: String
    public let storyTimeline: String
    public let galleryTitle: String
    public let mvLibrary: String
    public let onlineSources: String
    public let bookmarksTitle: String
    public let bookmarksPlaceholder: String
    public let featuredReleases: String
    public let recentlyAdded: String
    public let recentlyPlayedTitle: String
    public let playCountSuffix: String
    public let allLabel: String
    public let unitChapters: String
    public let unitImages: String
    public let unitVideos: String
    public let unitTracks: String

    // MiniPlayer
    public let miniPlayerEmptyTitle: String
    public let miniPlayerEmptySubtitle: String

    // Library
    public let libraryTitle: String
    public let importAction: String
    public let searchLibraryPlaceholder: String
    public let libraryEmptyTitle: String
    public let libraryNoMatchTitle: String
    public let libraryEmptyHint: String
    public let libraryNoMatchHint: String
    public let addToPlaylistTitle: String
    public let cancel: String

    // Catalog
    public let catalogTitle: String
    public let catalogSubtitle: String
    public let viewList: String
    public let viewBookshelf: String
    public let releaseDetailTitle: String
    public let matchedLocalPrefix: String
    public let matchedLocalSuffix: String
    public let importedTapPlay: String
    public let notImportedLocal: String

    // Playlists
    public let playlistsTitle: String
    public let createPlaylist: String
    public let playlistsEmptyTitle: String
    public let playlistsEmptyHint: String
    public let tracksCountSuffix: String
    public let approxMinutesPrefix: String
    public let approxMinutesSuffix: String
    public let playlistNamePlaceholder: String
    public let createAction: String
    public let deletePlaylistConfirmTitle: String
    public let confirmDelete: String
    public let deletePlaylistWarningPrefix: String
    public let deletePlaylistWarningSuffix: String
    public let addFromLocalLibrary: String
    public let allTracksInPlaylist: String
    public let playlistEmptyTracksHint: String
    public let removeFromPlaylist: String
    public let playlistSearchPlaceholder: String
    public let editPlaylistTitle: String
    public let playlistDescPlaceholder: String
    public let saveAction: String
    public let manageAction: String
    public let doneAction: String
    public let selectAllAction: String
    public let deselectAllAction: String
    public let batchRemovePrefix: String
    public let sortCustom: String
    public let sortAddedAsc: String
    public let sortAddedDesc: String

    // Now Playing
    public let lyricsTitle: String
    public let nowPlayingTitle: String
    public let onlineLyricsCandidatesTitle: String
    public let plainTextBadge: String
    public let syncedLrcBadge: String
    public let lyricsTapExpand: String
    public let noLyrics: String
    public let importLocalLrc: String
    public let noTrackSelected: String
    public let importAudioPrompt: String
    public let lyricsOffsetLabel: String
    public let playQueueTitle: String
    public let playQueueEmpty: String
    public let volumeLabel: String
    public let lyricTranslationShort: String
    public let lyricRomajiShort: String
    public let lyricToggleHide: String
    public let lyricToggleShow: String
    public let lyricImportDialogTitle: String
    public let lyricTrackOriginal: String
    public let lyricTrackTranslation: String
    public let lyricTrackRomaji: String
    public let tapResetZero: String
    public let mvImportLyrics: String

    // Settings
    public let settingsTitle: String
    public let groupPlayback: String
    public let groupLyricsDisplay: String
    public let groupLocalLibrary: String
    public let groupAppearance: String
    public let rememberProgress: String
    public let rememberProgressSubtitle: String
    public let sleepTimer: String
    public let sleepTimerOff: String
    public let sleepTimerMinutesSuffix: String
    public let defaultPlaybackMode: String
    public let portraitDefaultPage: String
    public let lyricFontSize: String
    public let refreshFlacMetadata: String
    public let refreshFlacSubtitle: String
    public let themeTitle: String
    public let themeEffects: String
    public let themeEffectsSubtitle: String
    public let languageTitle: String
    public let playbackScene: String

    // Story / Gallery / Bookmarks / MV
    public let storyAllUnlocked: String
    public let storyReadDirectly: String
    public let storyUnlocked: String
    public let storyLockedHint: String
    public let openReleaseAction: String
    public let viewReleaseAction: String
    public let bookmarksEmptyHint: String
    public let importVideo: String
    public let mvEmptyHint: String
    public let mvLinkedPrefix: String
    public let mvUnlinked: String
    public let mvUnlinkAction: String

    // Online 3-Platform
    public let routingAndCredentials: String
    public let connectedBadge: String
    public let guestBadge: String
    public let routingTitle: String
    public let currentOrderPrefix: String
    public let strictManualOrder: String
    public let searchPlatformPrefix: String
    public let searchPlatformSuffix: String
    public let onlinePlaylistImport: String
    public let playlistIdPlaceholderPrefix: String
    public let playlistIdPlaceholderSuffix: String
    public let loadAction: String
    public let importToLocal: String
    public let searchResultsTitle: String
    public let feeLimitedHint: String
    public let keychainSectionTitle: String
    public let accountNicknamePlaceholder: String
    public let cookieTokenPlaceholder: String
    public let customApiUrlPlaceholder: String
    public let saveEncrypted: String
    public let clearCredential: String
    public let credentialSheetSuffix: String
    public let qrLoginAction: String
    public let qrLoginTitleSuffix: String
    public let qrLoading: String
    public let qrWaitScanNetease: String
    public let qrWaitScanQq: String
    public let qrWaitScanKugou: String
    public let qrScannedConfirm: String
    public let qrExpiredHint: String
    public let qrErrorHint: String
    public let qrRefresh: String
    public let qrSaveAndOpenApp: String
    public let qrSavedToGallery: String
    public let qrSavedAppNotFound: String
    public let qrUseCookieFallback: String
    public let qrSinglePhoneTip: String

    // Enum labels
    public let modeSequential: String
    public let modeRepeatAll: String
    public let modeRepeatOne: String
    public let modeShuffle: String

    public let portraitAuto: String
    public let portraitCover: String
    public let portraitLyrics: String

    public let fontCompact: String
    public let fontStandard: String
    public let fontLarge: String

    public let sceneMinimal: String
    public let sceneRain: String
    public let sceneSakura: String
    public let sceneMoonlight: String
    public let sceneSpectrum: String

    public let themeRainSubtitle: String
    public let themePaperLabel: String
    public let themePaperSubtitle: String
    public let themeMoonlightLabel: String
    public let themeMoonlightSubtitle: String
    public let themeSakuraLabel: String
    public let themeSakuraSubtitle: String

    public let categoryCollab: String

    public let neteaseLabel: String
    public let neteaseShort: String
    public let qqLabel: String
    public let qqShort: String
    public let kugouLabel: String
    public let kugouShort: String

    public func label(for mode: PlaybackMode) -> String {
        switch mode {
        case .sequential: return modeSequential
        case .repeatAll: return modeRepeatAll
        case .repeatOne: return modeRepeatOne
        case .shuffle: return modeShuffle
        }
    }

    public func label(for page: PortraitDefaultPage) -> String {
        switch page {
        case .auto: return portraitAuto
        case .cover: return portraitCover
        case .lyrics: return portraitLyrics
        }
    }

    public func label(for scale: LyricFontScale) -> String {
        switch scale {
        case .compact: return fontCompact
        case .standard: return fontStandard
        case .large: return fontLarge
        }
    }

    public func label(for scene: PlaybackScene) -> String {
        switch scene {
        case .minimal: return sceneMinimal
        case .rain: return sceneRain
        case .sakura: return sceneSakura
        case .moonlight: return sceneMoonlight
        case .spectrum: return sceneSpectrum
        }
    }

    public func label(for preset: ThemePreset) -> String {
        switch preset {
        case .rainCappuccino: return "Rain with Cappuccino"
        case .paperLight: return themePaperLabel
        case .moonlightDark: return themeMoonlightLabel
        case .sakuraSpring: return themeSakuraLabel
        }
    }

    public func subtitle(for preset: ThemePreset) -> String {
        switch preset {
        case .rainCappuccino: return themeRainSubtitle
        case .paperLight: return themePaperSubtitle
        case .moonlightDark: return themeMoonlightSubtitle
        case .sakuraSpring: return themeSakuraSubtitle
        }
    }

    public func label(for category: ReleaseCategory) -> String {
        switch category {
        case .all: return allLabel
        case .band: return "ヨルシカ"
        case .nbuna: return "n-buna"
        case .suis: return "suis"
        case .collab: return categoryCollab
        }
    }

    public func label(for platform: OnlinePlatform) -> String {
        switch platform {
        case .netease: return neteaseLabel
        case .qq: return qqLabel
        case .kugou: return kugouLabel
        }
    }

    public func shortLabel(for platform: OnlinePlatform) -> String {
        switch platform {
        case .netease: return neteaseShort
        case .qq: return qqShort
        case .kugou: return kugouShort
        }
    }

    public func sleepTimerValue(_ minutes: Int) -> String {
        minutes == 0 ? sleepTimerOff : "\(minutes)\(sleepTimerMinutesSuffix)"
    }

    public func label(for sort: PlaylistSortMode) -> String {
        switch sort {
        case .custom: return sortCustom
        case .addedAsc: return sortAddedAsc
        case .addedDesc: return sortAddedDesc
        }
    }

    public static func forLanguage(_ language: AppLanguage) -> AppStrings {
        switch language {
        case .zhCN:
            return AppStrings(
                tabHome: "首页", tabLibrary: "曲库", tabCatalog: "作品", tabPlaylists: "歌单", tabSettings: "设置",
                homeTagline: "为喜欢的声音留一个位置",
                homeHeroTitle: "让故事，在旋律里继续",
                homeHeroSubtitle: "本地音乐优先，支持 AVFoundation 后台播放、三轨歌词、物语画廊、本地 MV 与在线三平台。",
                importAudio: "导入本地音乐", favorites: "我喜欢",
                storyTimeline: "故事时间线", galleryTitle: "夜鹿画廊", mvLibrary: "本地 MV", onlineSources: "在线三平台",
                bookmarksTitle: "留住的一句", bookmarksPlaceholder: "在播放页收藏你喜欢的歌词句子",
                featuredReleases: "夜鹿作品选集", recentlyAdded: "最近添加", recentlyPlayedTitle: "拾音手記", playCountSuffix: " 次",
                allLabel: "全部", unitChapters: "篇", unitImages: "张", unitVideos: "部", unitTracks: "曲",
                miniPlayerEmptyTitle: "选择一首，开始聆听", miniPlayerEmptySubtitle: "本地音乐 · Yorushika",
                libraryTitle: "本地曲库", importAction: "导入", searchLibraryPlaceholder: "搜索曲名、歌手或专辑",
                libraryEmptyTitle: "曲库为空", libraryNoMatchTitle: "没有匹配的歌曲",
                libraryEmptyHint: "点击右上角「导入」从文件 App 选择本地音频。", libraryNoMatchHint: "试试调整搜索关键词或筛选条件。",
                addToPlaylistTitle: "加入歌单", cancel: "取消",
                catalogTitle: "夜鹿作品目录", catalogSubtitle: "支持列表与书架两种视图，本地曲目自动关联。",
                viewList: "列表", viewBookshelf: "书架", releaseDetailTitle: "作品详情",
                matchedLocalPrefix: "本机已匹配 ", matchedLocalSuffix: " 首",
                importedTapPlay: "已导入 · 点击播放", notImportedLocal: "未导入本地音频",
                playlistsTitle: "个人歌单", createPlaylist: "新建歌单",
                playlistsEmptyTitle: "还没有个人歌单", playlistsEmptyHint: "点击右上角「新建歌单」，将本地收藏按心情或季节整理。",
                tracksCountSuffix: " 首歌曲", approxMinutesPrefix: " · 约 ", approxMinutesSuffix: " 分钟",
                playlistNamePlaceholder: "输入歌单名", createAction: "创建",
                deletePlaylistConfirmTitle: "确认删除歌单？", confirmDelete: "确认删除",
                deletePlaylistWarningPrefix: "将删除歌单「", deletePlaylistWarningSuffix: "」，此操作无法撤销（不会删除本地音频文件）。",
                addFromLocalLibrary: "从本地曲库添加", allTracksInPlaylist: "所有本地曲目均已在此歌单中。",
                playlistEmptyTracksHint: "歌单暂无歌曲，点击上方「+」从本地曲库添加。", removeFromPlaylist: "移出歌单",
                playlistSearchPlaceholder: "搜索歌单名、简介或曲目", editPlaylistTitle: "编辑歌单", playlistDescPlaceholder: "简介 / 扉页短记（可选）",
                saveAction: "保存", manageAction: "管理", doneAction: "完成", selectAllAction: "全选", deselectAllAction: "取消全选",
                batchRemovePrefix: "移出所选", sortCustom: "自定义排序", sortAddedAsc: "最早加入", sortAddedDesc: "最新加入",
                lyricsTitle: "歌词", nowPlayingTitle: "正在播放",
                onlineLyricsCandidatesTitle: "在线歌词候选（点击套用）", plainTextBadge: "纯文本", syncedLrcBadge: "同步 LRC",
                lyricsTapExpand: "歌词 · 点击展开全屏", noLyrics: "暂无歌词", importLocalLrc: "导入本地 LRC 歌词",
                noTrackSelected: "尚未选择曲目", importAudioPrompt: "在曲库导入本地音频后开始播放", lyricsOffsetLabel: "歌词偏移",
                playQueueTitle: "当前播放队列", playQueueEmpty: "当前播放队列为空", volumeLabel: "应用音量",
                lyricTranslationShort: "译", lyricRomajiShort: "罗", lyricToggleHide: "隐词", lyricToggleShow: "显词",
                lyricImportDialogTitle: "选择导入歌词轨道", lyricTrackOriginal: "原文歌词", lyricTrackTranslation: "译文歌词", lyricTrackRomaji: "罗马音歌词",
                tapResetZero: "归零", mvImportLyrics: "导入 MV 歌词",
                settingsTitle: "设置", groupPlayback: "播放", groupLyricsDisplay: "歌词与显示",
                groupLocalLibrary: "本地曲库", groupAppearance: "外观与语言",
                rememberProgress: "记住播放进度", rememberProgressSubtitle: "下次打开时从原位置待播，不会自动播放。",
                sleepTimer: "睡眠定时", sleepTimerOff: "未开启", sleepTimerMinutesSuffix: " 分钟后停止",
                defaultPlaybackMode: "默认播放模式", portraitDefaultPage: "竖屏默认页", lyricFontSize: "普通歌词字号",
                refreshFlacMetadata: "刷新 FLAC 标签与封面", refreshFlacSubtitle: "只读已导入副本，不修改音频或歌单。",
                themeTitle: "主题", themeEffects: "主题动态效果", themeEffectsSubtitle: "在背景呈现雨雾、樱花、星尘与墨韵动效。",
                languageTitle: "界面语言", playbackScene: "播放场景",
                storyAllUnlocked: "已全部解锁", storyReadDirectly: "直接阅读", storyUnlocked: "已解锁",
                storyLockedHint: "播放对应专辑解锁", openReleaseAction: "前往对应作品 →", viewReleaseAction: "查看作品",
                bookmarksEmptyHint: "还没有收藏的歌词句子。在播放页点击书签图标即可留住触动你的一句。",
                importVideo: "导入视频", mvEmptyHint: "尚未导入本地 MV 视频。支持 MP4 / MOV，导入后可关联音频曲目并沿用同步歌词。",
                mvLinkedPrefix: "已关联音频：", mvUnlinked: "未关联音频曲目", mvUnlinkAction: "取消关联",
                routingAndCredentials: "顺位与凭据", connectedBadge: "已连", guestBadge: "游客",
                routingTitle: "多音源顺位与自动容灾切源", currentOrderPrefix: "当前顺位：", strictManualOrder: "严格按手动顺位优先",
                searchPlatformPrefix: "在 ", searchPlatformSuffix: " 搜索歌曲",
                onlinePlaylistImport: "在线歌单导入", playlistIdPlaceholderPrefix: "输入", playlistIdPlaceholderSuffix: "歌单 ID",
                loadAction: "加载", importToLocal: "导入本地", searchResultsTitle: "搜索结果", feeLimitedHint: "受限·可切源",
                keychainSectionTitle: "通过 iOS Keychain 加密保存", accountNicknamePlaceholder: "账号备注（可选）",
                cookieTokenPlaceholder: "Cookie / Token", customApiUrlPlaceholder: "自建 API 地址（可选）",
                saveEncrypted: "加密保存", clearCredential: "清除凭据", credentialSheetSuffix: " 凭据",
                qrLoginAction: "扫码登录", qrLoginTitleSuffix: " 扫码登录", qrLoading: "正在获取二维码…",
                qrWaitScanNetease: "请使用网易云音乐 App 扫码登录", qrWaitScanQq: "请使用手机 QQ 扫码登录", qrWaitScanKugou: "请使用酷狗音乐 App 扫码登录",
                qrScannedConfirm: "已扫码，请在手机 App 上点击确认", qrExpiredHint: "二维码已过期，请点击刷新", qrErrorHint: "获取或校验二维码失败，请刷新重试",
                qrRefresh: "刷新二维码", qrSaveAndOpenApp: "存码并打开",
                qrSavedToGallery: "二维码已保存到相册，请在官方 App 扫一扫中选择相册识别",
                qrSavedAppNotFound: "二维码已保存到相册，未检测到对应官方 App，请手动打开扫码",
                qrUseCookieFallback: "改用 Cookie", qrSinglePhoneTip: "单台手机可点「存码并打开」，进入官方 App 后选「扫一扫 → 相册」确认即可。",
                modeSequential: "顺序播放", modeRepeatAll: "列表循环", modeRepeatOne: "单曲循环", modeShuffle: "随机播放",
                portraitAuto: "自动", portraitCover: "封面", portraitLyrics: "歌词",
                fontCompact: "紧凑", fontStandard: "标准", fontLarge: "较大",
                sceneMinimal: "极简封面", sceneRain: "雨窗咖啡", sceneSakura: "春日樱花", sceneMoonlight: "月光星尘", sceneSpectrum: "律动频谱",
                themeRainSubtitle: "浅色 · 奶咖雨雾", themePaperLabel: "稿纸晨雾", themePaperSubtitle: "浅色 · 温暖信纸",
                themeMoonlightLabel: "月光海", themeMoonlightSubtitle: "深色 · 静谧夜色",
                themeSakuraLabel: "春日樱色", themeSakuraSubtitle: "浅色 · 柔粉花瓣",
                categoryCollab: "合作",
                neteaseLabel: "网易云音乐", neteaseShort: "网易云", qqLabel: "QQ 音乐", qqShort: "QQ", kugouLabel: "酷狗音乐", kugouShort: "酷狗"
            )
        case .zhTW:
            return AppStrings(
                tabHome: "首頁", tabLibrary: "曲庫", tabCatalog: "作品", tabPlaylists: "歌單", tabSettings: "設定",
                homeTagline: "為喜歡的聲音留一個位置",
                homeHeroTitle: "讓故事，在旋律裡繼續",
                homeHeroSubtitle: "本地音樂優先，支援背景播放、三軌歌詞、物語畫廊、本地 MV 與線上三平台。",
                importAudio: "匯入本地音樂", favorites: "我喜歡",
                storyTimeline: "故事時間線", galleryTitle: "夜鹿畫廊", mvLibrary: "本地 MV", onlineSources: "線上三平台",
                bookmarksTitle: "留住的一句", bookmarksPlaceholder: "在播放頁收藏你喜歡的歌詞句子",
                featuredReleases: "夜鹿作品選集", recentlyAdded: "最近加入", recentlyPlayedTitle: "拾音手記", playCountSuffix: " 次",
                allLabel: "全部", unitChapters: "篇", unitImages: "張", unitVideos: "部", unitTracks: "曲",
                miniPlayerEmptyTitle: "選擇一首，開始聆聽", miniPlayerEmptySubtitle: "本地音樂 · Yorushika",
                libraryTitle: "本地曲庫", importAction: "匯入", searchLibraryPlaceholder: "搜尋曲名、歌手或專輯",
                libraryEmptyTitle: "曲庫為空", libraryNoMatchTitle: "沒有符合的歌曲",
                libraryEmptyHint: "點擊右上角「匯入」從檔案 App 選擇本地音訊。", libraryNoMatchHint: "試著調整搜尋關鍵字或篩選條件。",
                addToPlaylistTitle: "加入歌單", cancel: "取消",
                catalogTitle: "夜鹿作品目錄", catalogSubtitle: "支援列表與書架檢視，本地曲目自動關聯。",
                viewList: "列表", viewBookshelf: "書架", releaseDetailTitle: "作品詳情",
                matchedLocalPrefix: "本機已符合 ", matchedLocalSuffix: " 首",
                importedTapPlay: "已匯入 · 點擊播放", notImportedLocal: "未匯入本地音訊",
                playlistsTitle: "個人歌單", createPlaylist: "新增歌單",
                playlistsEmptyTitle: "還沒有個人歌單", playlistsEmptyHint: "點擊右上角「新增歌單」，將本地收藏按心情或季節整理。",
                tracksCountSuffix: " 首歌曲", approxMinutesPrefix: " · 約 ", approxMinutesSuffix: " 分鐘",
                playlistNamePlaceholder: "輸入歌單名稱", createAction: "建立",
                deletePlaylistConfirmTitle: "確認刪除歌單？", confirmDelete: "確認刪除",
                deletePlaylistWarningPrefix: "將刪除歌單「", deletePlaylistWarningSuffix: "」，此操作無法復原（不會刪除本地音訊檔）。",
                addFromLocalLibrary: "從本地曲庫加入", allTracksInPlaylist: "所有本地曲目均已在此歌單中。",
                playlistEmptyTracksHint: "歌單暫無歌曲，點擊上方「+」從本地曲庫加入。", removeFromPlaylist: "移出歌單",
                playlistSearchPlaceholder: "搜尋歌單名、簡介或曲目", editPlaylistTitle: "編輯歌單", playlistDescPlaceholder: "簡介 / 扉頁短記（可選）",
                saveAction: "儲存", manageAction: "管理", doneAction: "完成", selectAllAction: "全選", deselectAllAction: "取消全選",
                batchRemovePrefix: "移出所選", sortCustom: "自訂排序", sortAddedAsc: "最早加入", sortAddedDesc: "最新加入",
                lyricsTitle: "歌詞", nowPlayingTitle: "正在播放",
                onlineLyricsCandidatesTitle: "線上歌詞候選（點擊套用）", plainTextBadge: "純文字", syncedLrcBadge: "同步 LRC",
                lyricsTapExpand: "歌詞 · 點擊展開全螢幕", noLyrics: "暫無歌詞", importLocalLrc: "匯入本地 LRC 歌詞",
                noTrackSelected: "尚未選擇曲目", importAudioPrompt: "在曲庫匯入本地音訊後開始播放", lyricsOffsetLabel: "歌詞偏移",
                playQueueTitle: "目前播放佇列", playQueueEmpty: "目前播放佇列為空", volumeLabel: "應用音量",
                lyricTranslationShort: "譯", lyricRomajiShort: "羅", lyricToggleHide: "隱詞", lyricToggleShow: "顯詞",
                lyricImportDialogTitle: "選擇匯入歌詞軌道", lyricTrackOriginal: "原文歌詞", lyricTrackTranslation: "譯文歌詞", lyricTrackRomaji: "羅馬音歌詞",
                tapResetZero: "歸零", mvImportLyrics: "匯入 MV 歌詞",
                settingsTitle: "設定", groupPlayback: "播放", groupLyricsDisplay: "歌詞與顯示",
                groupLocalLibrary: "本地曲庫", groupAppearance: "外觀與語言",
                rememberProgress: "記住播放進度", rememberProgressSubtitle: "下次開啟時從原位置待播，不會自動播放。",
                sleepTimer: "睡眠定時", sleepTimerOff: "未開啟", sleepTimerMinutesSuffix: " 分鐘後停止",
                defaultPlaybackMode: "預設播放模式", portraitDefaultPage: "直向預設頁", lyricFontSize: "一般歌詞字級",
                refreshFlacMetadata: "重新整理 FLAC 標籤與封面", refreshFlacSubtitle: "唯讀已匯入副本，不修改音訊或歌單。",
                themeTitle: "主題", themeEffects: "主題動態效果", themeEffectsSubtitle: "在背景呈現雨霧、櫻花、星塵與墨韻動效。",
                languageTitle: "介面語言", playbackScene: "播放場景",
                storyAllUnlocked: "已全部解鎖", storyReadDirectly: "直接閱讀", storyUnlocked: "已解鎖",
                storyLockedHint: "播放對應專輯解鎖", openReleaseAction: "前往對應作品 →", viewReleaseAction: "檢視作品",
                bookmarksEmptyHint: "還沒有收藏的歌詞句子。在播放頁點擊書籤圖示即可留住觸動你的一句。",
                importVideo: "匯入影片", mvEmptyHint: "尚未匯入本地 MV 影片。支援 MP4 / MOV，匯入後可關聯音訊曲目並沿用同步歌詞。",
                mvLinkedPrefix: "已關聯音訊：", mvUnlinked: "未關聯音訊曲目", mvUnlinkAction: "取消關聯",
                routingAndCredentials: "順位與憑證", connectedBadge: "已連", guestBadge: "訪客",
                routingTitle: "多音源順位與自動容錯切源", currentOrderPrefix: "目前順位：", strictManualOrder: "嚴格按手動順位優先",
                searchPlatformPrefix: "在 ", searchPlatformSuffix: " 搜尋歌曲",
                onlinePlaylistImport: "線上歌單匯入", playlistIdPlaceholderPrefix: "輸入", playlistIdPlaceholderSuffix: "歌單 ID",
                loadAction: "載入", importToLocal: "匯入本地", searchResultsTitle: "搜尋結果", feeLimitedHint: "受限·可切源",
                keychainSectionTitle: "透過 iOS Keychain 加密儲存", accountNicknamePlaceholder: "帳號備註（選填）",
                cookieTokenPlaceholder: "Cookie / Token", customApiUrlPlaceholder: "自建 API 網址（選填）",
                saveEncrypted: "加密儲存", clearCredential: "清除憑證", credentialSheetSuffix: " 憑證",
                qrLoginAction: "掃碼登入", qrLoginTitleSuffix: " 掃碼登入", qrLoading: "正在取得二維碼…",
                qrWaitScanNetease: "請使用網易雲音樂 App 掃碼登入", qrWaitScanQq: "請使用手機 QQ 掃碼登入", qrWaitScanKugou: "請使用酷狗音樂 App 掃碼登入",
                qrScannedConfirm: "已掃碼，請在手機 App 上點擊確認", qrExpiredHint: "二維碼已過期，請點擊重新整理", qrErrorHint: "取得或驗證二維碼失敗，請重試",
                qrRefresh: "重新整理", qrSaveAndOpenApp: "存碼並開啟",
                qrSavedToGallery: "二維碼已儲存到相簿，請在官方 App 掃一掃中選擇相簿辨識",
                qrSavedAppNotFound: "二維碼已儲存到相簿，未偵測到對應官方 App，請手動開啟掃碼",
                qrUseCookieFallback: "改用 Cookie", qrSinglePhoneTip: "單台手機可點「存碼並開啟」，進入官方 App 後選「掃一掃 → 相簿」確認即可。",
                modeSequential: "循序播放", modeRepeatAll: "列表循環", modeRepeatOne: "單曲循環", modeShuffle: "隨機播放",
                portraitAuto: "自動", portraitCover: "封面", portraitLyrics: "歌詞",
                fontCompact: "精簡", fontStandard: "標準", fontLarge: "較大",
                sceneMinimal: "極簡封面", sceneRain: "雨窗咖啡", sceneSakura: "春日櫻花", sceneMoonlight: "月光星塵", sceneSpectrum: "律動頻譜",
                themeRainSubtitle: "淺色 · 奶咖雨霧", themePaperLabel: "稿紙晨霧", themePaperSubtitle: "淺色 · 溫暖信紙",
                themeMoonlightLabel: "月光海", themeMoonlightSubtitle: "深色 · 靜謐夜色",
                themeSakuraLabel: "春日櫻色", themeSakuraSubtitle: "淺色 · 柔粉花瓣",
                categoryCollab: "合作",
                neteaseLabel: "網易雲音樂", neteaseShort: "網易雲", qqLabel: "QQ 音樂", qqShort: "QQ", kugouLabel: "酷狗音樂", kugouShort: "酷狗"
            )
        case .ja:
            return AppStrings(
                tabHome: "ホーム", tabLibrary: "ライブラリ", tabCatalog: "作品", tabPlaylists: "プレイリスト", tabSettings: "設定",
                homeTagline: "好きな音のために、ひとつの場所を",
                homeHeroTitle: "物語は、旋律の中で続く",
                homeHeroSubtitle: "ローカル音源優先。3トラック歌詞、物語年表、ギャラリー、ローカルMV、オンライン3音源対応。",
                importAudio: "音源を追加", favorites: "お気に入り",
                storyTimeline: "物語年表", galleryTitle: "ギャラリー", mvLibrary: "ローカル MV", onlineSources: "オンライン音源",
                bookmarksTitle: "留めた一行", bookmarksPlaceholder: "再生画面でお気に入りの歌詞を保存しましょう",
                featuredReleases: "ヨルシカ作品選集", recentlyAdded: "最近追加した曲", recentlyPlayedTitle: "拾音手記", playCountSuffix: " 回",
                allLabel: "すべて", unitChapters: "章", unitImages: "枚", unitVideos: "本", unitTracks: "曲",
                miniPlayerEmptyTitle: "曲を選んで聴き始める", miniPlayerEmptySubtitle: "ローカル音源 · Yorushika",
                libraryTitle: "ローカルライブラリ", importAction: "追加", searchLibraryPlaceholder: "曲名・アーティスト・アルバムを検索",
                libraryEmptyTitle: "ライブラリは空です", libraryNoMatchTitle: "一致する曲がありません",
                libraryEmptyHint: "右上の「追加」からファイル App の音源を選択してください。", libraryNoMatchHint: "検索語やフィルタを変更してみてください。",
                addToPlaylistTitle: "プレイリストに追加", cancel: "キャンセル",
                catalogTitle: "ヨルシカ作品目録", catalogSubtitle: "リストと本棚表示を切り替えられます。",
                viewList: "リスト", viewBookshelf: "本棚", releaseDetailTitle: "作品詳細",
                matchedLocalPrefix: "ローカル一致 ", matchedLocalSuffix: " 曲",
                importedTapPlay: "取込済 · タップで再生", notImportedLocal: "ローカル未取込",
                playlistsTitle: "プレイリスト", createPlaylist: "新規作成",
                playlistsEmptyTitle: "プレイリストがありません", playlistsEmptyHint: "右上の「新規作成」から気分や季節ごとに曲をまとめましょう。",
                tracksCountSuffix: " 曲", approxMinutesPrefix: " · 約 ", approxMinutesSuffix: " 分",
                playlistNamePlaceholder: "プレイリスト名を入力", createAction: "作成",
                deletePlaylistConfirmTitle: "プレイリストを削除しますか？", confirmDelete: "削除する",
                deletePlaylistWarningPrefix: "「", deletePlaylistWarningSuffix: "」を削除します。この操作は取り消せません（ローカル音源は削除されません）。",
                addFromLocalLibrary: "ライブラリから追加", allTracksInPlaylist: "すべてのローカル曲が追加済みです。",
                playlistEmptyTracksHint: "曲がありません。上の「+」から追加してください。", removeFromPlaylist: "プレイリストから削除",
                playlistSearchPlaceholder: "プレイリスト名・説明・曲名で検索", editPlaylistTitle: "プレイリストを編集", playlistDescPlaceholder: "説明・メモ（任意）",
                saveAction: "保存", manageAction: "管理", doneAction: "完了", selectAllAction: "すべて選択", deselectAllAction: "選択解除",
                batchRemovePrefix: "選択を削除", sortCustom: "カスタム順", sortAddedAsc: "追加が古い順", sortAddedDesc: "追加が新しい順",
                lyricsTitle: "歌詞", nowPlayingTitle: "再生中",
                onlineLyricsCandidatesTitle: "オンライン歌詞候補（タップで適用）", plainTextBadge: "テキスト", syncedLrcBadge: "同期 LRC",
                lyricsTapExpand: "歌詞 · タップで全画面", noLyrics: "歌詞がありません", importLocalLrc: "ローカル LRC を読み込む",
                noTrackSelected: "曲が選択されていません", importAudioPrompt: "ライブラリに音源を追加して再生しましょう", lyricsOffsetLabel: "歌詞オフセット",
                playQueueTitle: "再生キュー", playQueueEmpty: "再生キューは空です", volumeLabel: "アプリ音量",
                lyricTranslationShort: "訳", lyricRomajiShort: "ロ", lyricToggleHide: "隠す", lyricToggleShow: "表示",
                lyricImportDialogTitle: "読み込む歌詞トラックを選択", lyricTrackOriginal: "原文歌詞", lyricTrackTranslation: "翻訳歌詞", lyricTrackRomaji: "ローマ字歌詞",
                tapResetZero: "リセット", mvImportLyrics: "MV 歌詞を読込",
                settingsTitle: "設定", groupPlayback: "再生", groupLyricsDisplay: "歌詞と表示",
                groupLocalLibrary: "ローカルライブラリ", groupAppearance: "外観と言語",
                rememberProgress: "再生位置を記憶", rememberProgressSubtitle: "次回起動時に前回の位置から待機します（自動再生しません）。",
                sleepTimer: "スリープタイマー", sleepTimerOff: "オフ", sleepTimerMinutesSuffix: " 分後に停止",
                defaultPlaybackMode: "再生モード", portraitDefaultPage: "縦画面の初期表示", lyricFontSize: "歌詞の文字サイズ",
                refreshFlacMetadata: "FLAC タグとジャケットを再読込", refreshFlacSubtitle: "取込済みデータのみ参照し、元ファイルは変更しません。",
                themeTitle: "テーマ", themeEffects: "テーマ背景エフェクト", themeEffectsSubtitle: "雨粒・桜吹雪・月光・墨の粒子を表示します。",
                languageTitle: "表示言語", playbackScene: "再生シーン",
                storyAllUnlocked: "すべて解放済", storyReadDirectly: "そのまま読む", storyUnlocked: "解放済",
                storyLockedHint: "対象アルバム再生で解放", openReleaseAction: "作品を見る →", viewReleaseAction: "作品を見る",
                bookmarksEmptyHint: "保存した歌詞はまだありません。再生画面のブックマークアイコンから残せます。",
                importVideo: "動画を追加", mvEmptyHint: "ローカル MV はありません。MP4 / MOV に対応し、楽曲と紐付けて同期歌詞を表示できます。",
                mvLinkedPrefix: "紐付け楽曲：", mvUnlinked: "楽曲未紐付け", mvUnlinkAction: "紐付け解除",
                routingAndCredentials: "優先順位と認証", connectedBadge: "接続済", guestBadge: "ゲスト",
                routingTitle: "音源優先順位と自動フェイルオーバー", currentOrderPrefix: "現在の順位：", strictManualOrder: "手動順位を厳密に優先",
                searchPlatformPrefix: "", searchPlatformSuffix: " で曲を検索",
                onlinePlaylistImport: "オンラインプレイリスト取込", playlistIdPlaceholderPrefix: "", playlistIdPlaceholderSuffix: " プレイリスト ID",
                loadAction: "読込", importToLocal: "ローカルへ取込", searchResultsTitle: "検索結果", feeLimitedHint: "制限あり・切替可",
                keychainSectionTitle: "iOS Keychain で暗号化保存", accountNicknamePlaceholder: "アカウントメモ（任意）",
                cookieTokenPlaceholder: "Cookie / Token", customApiUrlPlaceholder: "カスタム API URL（任意）",
                saveEncrypted: "暗号化して保存", clearCredential: "認証情報を削除", credentialSheetSuffix: " 認証",
                qrLoginAction: "QR ログイン", qrLoginTitleSuffix: " QR ログイン", qrLoading: "QR コードを取得中…",
                qrWaitScanNetease: "Netease Music アプリで QR をスキャンしてください", qrWaitScanQq: "QQ アプリで QR をスキャンしてください", qrWaitScanKugou: "Kugou Music アプリで QR をスキャンしてください",
                qrScannedConfirm: "スキャン済み・アプリ側で承認してください", qrExpiredHint: "QR コードの有効期限切れです。更新してください", qrErrorHint: "QR コードの取得または確認に失敗しました",
                qrRefresh: "更新", qrSaveAndOpenApp: "保存して開く",
                qrSavedToGallery: "QR 画像をアルバムに保存しました。公式アプリの画像スキャンから読み取ってください",
                qrSavedAppNotFound: "QR を保存しました。公式アプリが見つからないため手動で開いてください",
                qrUseCookieFallback: "Cookie 入力", qrSinglePhoneTip: "1台の端末の場合は「保存して開く」を押し、公式アプリの画像スキャンから読み取ってください。",
                modeSequential: "順番再生", modeRepeatAll: "全曲リピート", modeRepeatOne: "1曲リピート", modeShuffle: "シャッフル",
                portraitAuto: "自動", portraitCover: "ジャケット", portraitLyrics: "歌詞",
                fontCompact: "小さめ", fontStandard: "標準", fontLarge: "大きめ",
                sceneMinimal: "ミニマル", sceneRain: "雨窓カフェ", sceneSakura: "春の桜", sceneMoonlight: "月光の星屑", sceneSpectrum: "スペクトラム",
                themeRainSubtitle: "ライト · 雨とカプチーノ", themePaperLabel: "原稿用紙の朝霧", themePaperSubtitle: "ライト · 温かな便箋",
                themeMoonlightLabel: "月光の海", themeMoonlightSubtitle: "ダーク · 静謐な夜",
                themeSakuraLabel: "春日の桜色", themeSakuraSubtitle: "ライト · 淡い花びら",
                categoryCollab: "コラボ",
                neteaseLabel: "網易雲音楽", neteaseShort: "網易雲", qqLabel: "QQ音楽", qqShort: "QQ", kugouLabel: "酷狗音楽", kugouShort: "酷狗"
            )
        case .en:
            return AppStrings(
                tabHome: "Home", tabLibrary: "Library", tabCatalog: "Catalog", tabPlaylists: "Playlists", tabSettings: "Settings",
                homeTagline: "A quiet place for the songs you keep",
                homeHeroTitle: "Let the story live in melody",
                homeHeroSubtitle: "Local-first playback with 3-track lyrics, story timeline, gallery, local MV & multi-source online streaming.",
                importAudio: "Import Audio", favorites: "Favorites",
                storyTimeline: "Story", galleryTitle: "Gallery", mvLibrary: "Local MV", onlineSources: "Online Sources",
                bookmarksTitle: "Saved Line", bookmarksPlaceholder: "Bookmark your favorite lyric lines from Now Playing",
                featuredReleases: "Yorushika Discography", recentlyAdded: "Recently Added", recentlyPlayedTitle: "Listening Log", playCountSuffix: "×",
                allLabel: "All", unitChapters: "chapters", unitImages: "items", unitVideos: "videos", unitTracks: "tracks",
                miniPlayerEmptyTitle: "Pick a song to begin", miniPlayerEmptySubtitle: "Local Music · Yorushika",
                libraryTitle: "Local Library", importAction: "Import", searchLibraryPlaceholder: "Search title, artist, or album",
                libraryEmptyTitle: "Library is empty", libraryNoMatchTitle: "No matching tracks",
                libraryEmptyHint: "Tap Import in the top right to choose local audio from Files.", libraryNoMatchHint: "Try adjusting your search query or filter.",
                addToPlaylistTitle: "Add to Playlist", cancel: "Cancel",
                catalogTitle: "Yorushika Catalog", catalogSubtitle: "Browse releases in list or bookshelf view.",
                viewList: "List", viewBookshelf: "Bookshelf", releaseDetailTitle: "Release Detail",
                matchedLocalPrefix: "Matched ", matchedLocalSuffix: " local",
                importedTapPlay: "Imported · Tap to play", notImportedLocal: "Not imported locally",
                playlistsTitle: "Playlists", createPlaylist: "New Playlist",
                playlistsEmptyTitle: "No playlists yet", playlistsEmptyHint: "Tap New Playlist to organize your collection by mood or season.",
                tracksCountSuffix: " tracks", approxMinutesPrefix: " · ~", approxMinutesSuffix: " min",
                playlistNamePlaceholder: "Playlist name", createAction: "Create",
                deletePlaylistConfirmTitle: "Delete playlist?", confirmDelete: "Delete",
                deletePlaylistWarningPrefix: "Delete \"", deletePlaylistWarningSuffix: "\"? This cannot be undone (local audio files are kept).",
                addFromLocalLibrary: "Add from Library", allTracksInPlaylist: "All local tracks are already in this playlist.",
                playlistEmptyTracksHint: "No tracks yet. Tap \"+\" above to add from your library.", removeFromPlaylist: "Remove from Playlist",
                playlistSearchPlaceholder: "Search playlists, notes, or tracks", editPlaylistTitle: "Edit Playlist", playlistDescPlaceholder: "Description (optional)",
                saveAction: "Save", manageAction: "Manage", doneAction: "Done", selectAllAction: "Select all", deselectAllAction: "Deselect",
                batchRemovePrefix: "Remove", sortCustom: "Custom", sortAddedAsc: "Oldest", sortAddedDesc: "Newest",
                lyricsTitle: "Lyrics", nowPlayingTitle: "Now Playing",
                onlineLyricsCandidatesTitle: "Online Lyric Matches (Tap to Apply)", plainTextBadge: "Plain", syncedLrcBadge: "Synced LRC",
                lyricsTapExpand: "Lyrics · Tap for full screen", noLyrics: "No lyrics", importLocalLrc: "Import local LRC lyrics",
                noTrackSelected: "No track selected", importAudioPrompt: "Import local audio in Library to start listening", lyricsOffsetLabel: "Lyrics offset",
                playQueueTitle: "Play Queue", playQueueEmpty: "Play queue is empty", volumeLabel: "App Volume",
                lyricTranslationShort: "TR", lyricRomajiShort: "RO", lyricToggleHide: "Hide", lyricToggleShow: "Show",
                lyricImportDialogTitle: "Import Lyrics Track", lyricTrackOriginal: "Original Lyrics", lyricTrackTranslation: "Translation Lyrics", lyricTrackRomaji: "Romaji Lyrics",
                tapResetZero: "Reset", mvImportLyrics: "Import MV LRC",
                settingsTitle: "Settings", groupPlayback: "Playback", groupLyricsDisplay: "Lyrics & Display",
                groupLocalLibrary: "Local Library", groupAppearance: "Appearance & Language",
                rememberProgress: "Remember Progress", rememberProgressSubtitle: "Resume at the last position next time without auto-play.",
                sleepTimer: "Sleep Timer", sleepTimerOff: "Off", sleepTimerMinutesSuffix: " min",
                defaultPlaybackMode: "Playback Mode", portraitDefaultPage: "Portrait Default View", lyricFontSize: "Lyrics Font Size",
                refreshFlacMetadata: "Refresh FLAC Tags & Covers", refreshFlacSubtitle: "Reads imported copies only; never modifies audio or playlists.",
                themeTitle: "Theme", themeEffects: "Ambient Theme Effects", themeEffectsSubtitle: "Render rain, sakura petals, moonlight dust, and ink atmosphere.",
                languageTitle: "Language", playbackScene: "Scene",
                storyAllUnlocked: "All Unlocked", storyReadDirectly: "Read All", storyUnlocked: "Unlocked",
                storyLockedHint: "Play album to unlock", openReleaseAction: "Open Release →", viewReleaseAction: "View Release",
                bookmarksEmptyHint: "No saved lyric lines yet. Tap the bookmark icon in Now Playing to save a line.",
                importVideo: "Import Video", mvEmptyHint: "No local MVs yet. Supports MP4 / MOV with linked track synced lyrics.",
                mvLinkedPrefix: "Linked track: ", mvUnlinked: "No linked track", mvUnlinkAction: "Unlink",
                routingAndCredentials: "Priority & Auth", connectedBadge: "Connected", guestBadge: "Guest",
                routingTitle: "Source Priority & Auto-Failover", currentOrderPrefix: "Priority: ", strictManualOrder: "Strictly follow manual order",
                searchPlatformPrefix: "Search on ", searchPlatformSuffix: "",
                onlinePlaylistImport: "Import Online Playlist", playlistIdPlaceholderPrefix: "Enter ", playlistIdPlaceholderSuffix: " Playlist ID",
                loadAction: "Load", importToLocal: "Import", searchResultsTitle: "Results", feeLimitedHint: "VIP · Failover",
                keychainSectionTitle: "Encrypted in iOS Keychain", accountNicknamePlaceholder: "Account label (optional)",
                cookieTokenPlaceholder: "Cookie / Token", customApiUrlPlaceholder: "Custom API URL (optional)",
                saveEncrypted: "Save Encrypted", clearCredential: "Clear Credential", credentialSheetSuffix: " Auth",
                qrLoginAction: "QR Login", qrLoginTitleSuffix: " QR Login", qrLoading: "Loading QR code…",
                qrWaitScanNetease: "Scan with NetEase Cloud Music app", qrWaitScanQq: "Scan with Mobile QQ app", qrWaitScanKugou: "Scan with Kugou Music app",
                qrScannedConfirm: "Scanned! Confirm login in the app", qrExpiredHint: "QR code expired. Tap Refresh.", qrErrorHint: "Failed to load or check QR code. Please retry.",
                qrRefresh: "Refresh", qrSaveAndOpenApp: "Save & Open",
                qrSavedToGallery: "QR saved to Photos. Scan from album in the official app.",
                qrSavedAppNotFound: "QR saved to Photos. Official app not found; please open it manually.",
                qrUseCookieFallback: "Use Cookie", qrSinglePhoneTip: "On one device, tap Save & Open, then scan the saved QR from Photos inside the app.",
                modeSequential: "Sequential", modeRepeatAll: "Repeat All", modeRepeatOne: "Repeat One", modeShuffle: "Shuffle",
                portraitAuto: "Auto", portraitCover: "Cover", portraitLyrics: "Lyrics",
                fontCompact: "Compact", fontStandard: "Standard", fontLarge: "Large",
                sceneMinimal: "Minimal Cover", sceneRain: "Rain Café", sceneSakura: "Spring Sakura", sceneMoonlight: "Moonlight Dust", sceneSpectrum: "Spectrum",
                themeRainSubtitle: "Light · Rainy Latte", themePaperLabel: "Morning Paper", themePaperSubtitle: "Light · Warm Stationery",
                themeMoonlightLabel: "Moonlight Sea", themeMoonlightSubtitle: "Dark · Quiet Night",
                themeSakuraLabel: "Spring Sakura", themeSakuraSubtitle: "Light · Soft Petals",
                categoryCollab: "Collab",
                neteaseLabel: "NetEase Cloud", neteaseShort: "NetEase", qqLabel: "QQ Music", qqShort: "QQ", kugouLabel: "Kugou Music", kugouShort: "Kugou"
            )
        }
    }
}
