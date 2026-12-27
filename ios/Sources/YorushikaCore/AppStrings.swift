import Foundation

public struct AppStrings: Sendable {
    public let studio: StudioStrings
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
    public let viewTimeline: String
    public let releaseDetailTitle: String
    public let matchedLocalPrefix: String
    public let matchedLocalSuffix: String
    public let importedTapPlay: String
    public let notImportedLocal: String
    public let favoriteReleasesOnly: String
    public let playAlbum: String
    public let addAlbumToPlaylist: String
    public let listenOnline: String
    public let officialMvBadge: String
    public let chooseLocalVersion: String
    public let excludeMatchAction: String
    public let restoreAutoMatchAction: String
    public let assignToCatalogAction: String
    public let bindCustomMvAction: String
    public let unbindCustomMvAction: String
    public let otherPoolEmptyHint: String
    public let otherPoolSubtitle: String
    public let localVersionsSuffix: String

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
    public let seekThumbTitle: String
    public let seekColorTitle: String
    public let seekPlayedColorLabel: String
    public let seekRemainingColorLabel: String
    public let followThemeColor: String

    // Story / Bookshelf / Gallery / Bookmarks / MV
    public let storyAllUnlocked: String
    public let storyReadDirectly: String
    public let storyUnlocked: String
    public let storyLockedHint: String
    public let openReleaseAction: String
    public let viewReleaseAction: String
    public let storyTabTimeline: String
    public let storyTabBookshelf: String
    public let storyResetProgress: String
    public let storyResetConfirmTitle: String
    public let storyResetConfirmBody: String
    public let storyTheme451UnlockedBadge: String
    public let storyTheme451LockedHint: String
    public let storyUnlockedByPrefix: String
    public let bookshelfSubtitle: String
    public let bookshelfViewCards: String
    public let bookshelfViewSpines: String
    public let bookshelfSearchHint: String
    public let bookshelfListenSong: String
    public let bookshelfOpenRelease: String
    public let bookshelfSynopsisTitle: String
    public let galleryAddImage: String
    public let galleryRenameTitle: String
    public let galleryDeleteAction: String
    public let galleryPlayTrackHere: String
    public let galleryEmptyRoomHint: String
    public let galleryOfficialSource: String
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
    public let themeCharcoalLabel: String
    public let themeCharcoalSubtitle: String
    public let themeSakuraLabel: String
    public let themeSakuraSubtitle: String
    public let themeMoonlightLabel: String
    public let themeMoonlightSubtitle: String
    public let themeMakeinuLabel: String
    public let themeMakeinuSubtitle: String
    public let themeManuscriptLabel: String
    public let themeManuscriptSubtitle: String
    public let themeTsukiLabel: String
    public let themeTsukiSubtitle: String
    public let themeFire451Label: String
    public let themeFire451Subtitle: String

    public let categoryCollabN: String
    public let categoryCollabS: String
    public let categoryOther: String

    public let roomFavorites: String
    public let roomFanart: String
    public let roomOfficialCovers: String
    public let roomCollaborations: String
    public let roomExhibitions: String

    public let bookshelfCatAll: String
    public let bookshelfCatForeign: String
    public let bookshelfCatJapan: String
    public let bookshelfCatPoetry: String

    public let thumbDefaultDot: String
    public let thumbYorushikaMark: String
    public let thumbSakuraPetal: String
    public let thumbCrescentMoon: String
    public let thumbVinyl: String

    // Wave 3A
    public let relinkAction: String
    public let relinkFailed: String
    public let libraryOrganize: String
    public let untitledTrack: String
    public let libraryRemoved: @Sendable (Int) -> String
    public let libraryAdded: @Sendable (Int) -> String
    public let libraryImported: @Sendable (Int) -> String
    public let alreadyAdded: String
    public let libraryChecked: String
    public let searchOffline: String
    public let streamUnavailable: String
    public let sourceSwitched: String
    public let searchBack: String
    public let greetingLateNight: String
    public let greetingMorning: String
    public let greetingNoon: String
    public let greetingAfternoon: String
    public let greetingEvening: String
    public let homeSearchLabel: String
    public let quoteNext: String
    public let quotePlayFromHere: String
    public let quoteBrowseWorks: String
    public let nowPlayingBadge: String
    public let sortDefault: String
    public let sortName: String
    public let sortPlays: String
    public let fileFilterAll: String
    public let fileFilterOk: String
    public let fileFilterMissing: String
    public let recheckFiles: String
    public let missingFilesBanner: @Sendable (Int) -> String
    public let batchSelectedCount: @Sendable (Int) -> String
    public let batchRemoveAction: String
    public let batchAddToPlaylistAction: String
    public let renameTrackTitle: String
    public let renameTrackHint: String
    public let removeConfirmTitle: String
    public let removeConfirmBody: @Sendable (Int) -> String
    public let fileInfoAction: String
    public let fileInfoTitle: String
    public let infoCodec: String
    public let infoSampleRate: String
    public let infoBitDepth: String
    public let infoChannels: String
    public let infoBitrate: String
    public let infoDuration: String
    public let infoSize: String
    public let infoPath: String
    public let infoUnavailable: String
    public let collectionTitle: String
    public let collectionScopeBand: String
    public let collectionScopeAll: String
    public let collectionProgressLine: @Sendable (Int, Int, Int) -> String
    public let collectionComplete: @Sendable (Int) -> String
    public let collectionShowMissing: String
    public let collectionHideMissing: String
    public let searchTitle: String
    public let searchPlaceholder: String
    public let searchLocalSection: String
    public let searchCatalogSection: String
    public let searchOnlineSection: String
    public let preferredMv: String
    public let playbackFormat: String
    public let qualityPreference: String
    public let qualityNames: [AudioQuality: String]
    public let portableBackup: String
    public let exportBackup: String
    public let importBackup: String
    public let reportIssue: String
    public let backupHint: String
    public let invalidBackup: String
    public let applyAppearance: String
    public let backupMatches: String
    public let recentSearches: String
    public let clearSearches: String
    public let showFullResults: String
    public let trackNotes: String
    public let shiftFollowing: String
    public let exportLrc: String
    public let adjustedLyrics: String
    public let byAlbum: String
    public let loadMoreSongs: String
    public let searchEmptyHint: String
    public let searchNoResult: String
    public let searchSearching: String
    public let searchMissingFile: String
    // Wave 3B
    public let importFolderAction: String
    public let defaultPrefixTitle: String
    public let defaultPrefixHint: String
    public let folderScanning: String
    public let folderScanSummary: @Sendable (Int, Int, Int) -> String
    public let autoEnrichRunning: String
    public let autoEnrichDone: @Sendable (Int, Int) -> String
    public let profileTitle: String
    public let changeAvatarAction: String
    public let resetAvatarAction: String
    public let editNicknameTitle: String
    public let homeCarouselTitle: String
    public let homeCarouselSubtitle: String
    public let homeCarouselManage: String
    public let homeCarouselNext: String
    public let homeCarouselAddPhoto: String
    public let homeCarouselReset: String
    public let homeCarouselEmpty: String
    public let customCoverLabel: @Sendable (Int) -> String
    public let officialCoverTag: String
    public let qrModeNative: String
    public let qrModeWechat: String
    public let qrWaitScanWechat: String
    public let checkAllStatusAction: String
    public let vipBadgeYes: String
    public let vipBadgeNo: String
    public let vipBadgeUnknown: String
    public let accountExpiredHint: String
    public let accountPlaylistsTitle: String
    public let refreshPlaylistsAction: String
    public let playlistCatLiked: String
    public let playlistCatCreated: String
    public let playlistCatCollected: String
    public let statusCheckedDone: String
    public let audioCacheTitle: String
    public let audioCacheSubtitle: String
    public let clearCacheAction: String
    public let cacheClearedMsg: String
    public let onlineLinksTitle: String
    public let onlineLinkPlaceholder: String
    public let onlineLinkTitleHint: String
    public let saveOnlineLinkAction: String
    public let onlineLinkSavedMsg: String
    public let openExternalLinkAction: String
    public let applyLyricsToCurrentAction: String
    public let applyCoverOnlyAction: String
    public let applyLyricsOnlyAction: String
    public let lyricsSearchKeywordHint: String
    public let bookmarkRecoveringMsg: String
    public let trialSkippedMsg: String
    public let onlineLinksEmptyHint: String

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
        case .charcoalDark: return themeCharcoalLabel
        case .sakuraSpring: return themeSakuraLabel
        case .moonlightDark: return themeMoonlightLabel
        case .makeinu: return themeMakeinuLabel
        case .manuscript: return themeManuscriptLabel
        case .tsuki: return themeTsukiLabel
        case .fire451: return themeFire451Label
        }
    }

    public func subtitle(for preset: ThemePreset) -> String {
        switch preset {
        case .rainCappuccino: return themeRainSubtitle
        case .paperLight: return themePaperSubtitle
        case .charcoalDark: return themeCharcoalSubtitle
        case .sakuraSpring: return themeSakuraSubtitle
        case .moonlightDark: return themeMoonlightSubtitle
        case .makeinu: return themeMakeinuSubtitle
        case .manuscript: return themeManuscriptSubtitle
        case .tsuki: return themeTsukiSubtitle
        case .fire451: return themeFire451Subtitle
        }
    }

    public func label(for category: ReleaseCategory) -> String {
        switch category {
        case .all: return allLabel
        case .band: return "ヨルシカ"
        case .nbuna: return "n-buna"
        case .suis: return "suis"
        case .collabN: return categoryCollabN
        case .collabS: return categoryCollabS
        case .other: return categoryOther
        }
    }

    public func label(for room: GalleryRoom) -> String {
        switch room {
        case .favorites: return roomFavorites
        case .fanart: return roomFanart
        case .officialCovers: return roomOfficialCovers
        case .collaborations: return roomCollaborations
        case .exhibitions: return roomExhibitions
        }
    }

    public func label(for category: BookshelfCategory) -> String {
        switch category {
        case .all: return bookshelfCatAll
        case .foreign: return bookshelfCatForeign
        case .japan: return bookshelfCatJapan
        case .poetry: return bookshelfCatPoetry
        }
    }

    public func label(for thumb: SeekThumbPreset) -> String {
        switch thumb {
        case .defaultDot: return thumbDefaultDot
        case .yorushikaMark: return thumbYorushikaMark
        case .sakuraPetal: return thumbSakuraPetal
        case .crescentMoon: return thumbCrescentMoon
        case .vinyl: return thumbVinyl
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
                studio: StudioStrings(.zhCN),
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
                catalogTitle: "夜鹿作品目录", catalogSubtitle: "完整 74 部发行作品，支持列表、书架与时间线视图。",
                viewList: "列表", viewBookshelf: "书架", viewTimeline: "时间线", releaseDetailTitle: "作品详情",
                matchedLocalPrefix: "本机已匹配 ", matchedLocalSuffix: " 首",
                importedTapPlay: "已导入 · 点击播放", notImportedLocal: "未导入本地音频",
                favoriteReleasesOnly: "收藏作品", playAlbum: "播放全专", addAlbumToPlaylist: "整张加入歌单",
                listenOnline: "在线收听", officialMvBadge: "官方 MV", chooseLocalVersion: "选择本地版本",
                excludeMatchAction: "排除误配", restoreAutoMatchAction: "恢复自动匹配",
                assignToCatalogAction: "手动归类到作品", bindCustomMvAction: "绑定本地 MV", unbindCustomMvAction: "解除 MV 绑定",
                otherPoolEmptyHint: "全部本地曲目均已自动归入对应作品。",
                otherPoolSubtitle: "以下本地曲目尚未匹配到官方发行，可点击手动归类。",
                localVersionsSuffix: " 个本地版本",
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
                seekThumbTitle: "进度滑块图案", seekColorTitle: "进度条双色",
                seekPlayedColorLabel: "已播放", seekRemainingColorLabel: "未播放", followThemeColor: "跟随主题",
                storyAllUnlocked: "已展示全部", storyReadDirectly: "跳过解锁", storyUnlocked: "已解锁",
                storyLockedHint: "实听对应曲目解锁", openReleaseAction: "前往对应作品 →", viewReleaseAction: "查看作品",
                storyTabTimeline: "故事时间线", storyTabBookshelf: "n-buna 的书架",
                storyResetProgress: "重置进度", storyResetConfirmTitle: "重置探索进度？",
                storyResetConfirmBody: "将清空十篇故事的听歌解锁记录（已点亮的隐藏主题 451 会永久保留）。",
                storyTheme451UnlockedBadge: "451 隐藏主题已永久点亮",
                storyTheme451LockedHint: "实听集齐全部 10 篇故事即可永久解锁隐藏主题「451」",
                storyUnlockedByPrefix: "拾得于：",
                bookshelfSubtitle: "每一首歌的背后，都藏着一册被反复翻旧的书页与诗行。",
                bookshelfViewCards: "借书卡", bookshelfViewSpines: "书脊架", bookshelfSearchHint: "搜歌名、原著书名或作家…",
                bookshelfListenSong: "听这首歌", bookshelfOpenRelease: "查看所属作品", bookshelfSynopsisTitle: "原著概要",
                galleryAddImage: "添加图片", galleryRenameTitle: "重命名图片", galleryDeleteAction: "移除图片",
                galleryPlayTrackHere: "在此听歌", galleryEmptyRoomHint: "此展室暂无藏品。", galleryOfficialSource: "官方展签",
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
                themeRainSubtitle: "浅色 · 奶咖雨雾", themePaperLabel: "暖白 · Paper", themePaperSubtitle: "浅色 · 温暖信纸",
                themeCharcoalLabel: "柔黑 · Charcoal", themeCharcoalSubtitle: "深色 · 炭墨微光",
                themeSakuraLabel: "春泥棒 · 春日樱色", themeSakuraSubtitle: "浅色 · 柔粉花瓣",
                themeMoonlightLabel: "蓝调夜色 · Blue Hour", themeMoonlightSubtitle: "深色 · 静谧夜色",
                themeMakeinuLabel: "負け犬にアンコールはいらない", themeMakeinuSubtitle: "浅色 · 复古胶片",
                themeManuscriptLabel: "原稿墨流 · 手书文字流", themeManuscriptSubtitle: "浅色 · 素宣稿纸",
                themeTsukiLabel: "月を歩いている", themeTsukiSubtitle: "深色 · 月夜童话",
                themeFire451Label: "451 · 紙が燃える温度", themeFire451Subtitle: "隐藏 · 灼焰书页",
                categoryCollabN: "合作曲(n)", categoryCollabS: "合作曲(s)", categoryOther: "其他",
                roomFavorites: "我的收藏", roomFanart: "同人图", roomOfficialCovers: "官方作品封面",
                roomCollaborations: "官方联动", roomExhibitions: "画集与展览",
                bookshelfCatAll: "全部藏书", bookshelfCatForeign: "外国文学", bookshelfCatJapan: "日本文学", bookshelfCatPoetry: "诗歌与古典",
                thumbDefaultDot: "默认圆点", thumbYorushikaMark: "夜鹿徽标", thumbSakuraPetal: "春樱花瓣", thumbCrescentMoon: "新月", thumbVinyl: "黑胶",
                relinkAction: "重新关联",
                relinkFailed: "无法读取所选文件",
                libraryOrganize: "整理",
                untitledTrack: "未命名曲目",
                libraryRemoved: { "已移出 \($0) 首" },
                libraryAdded: { "已加入歌单 \($0) 首" },
                libraryImported: { "已导入 \($0) 首本地音频" },
                alreadyAdded: "所选曲目已在歌单中",
                libraryChecked: "文件检查完成",
                searchOffline: "未找到在线结果，请检查网络或更换关键词",
                streamUnavailable: "暂时无法播放，请检查账号和网络",
                sourceSwitched: "已自动切源",
                searchBack: "返回",
                greetingLateNight: "夜深了",
                greetingMorning: "早上好",
                greetingNoon: "中午好",
                greetingAfternoon: "下午好",
                greetingEvening: "晚上好",
                homeSearchLabel: "全局搜索",
                quoteNext: "换一句",
                quotePlayFromHere: "从此句起播 →",
                quoteBrowseWorks: "翻阅作品 →",
                nowPlayingBadge: "播放中",
                sortDefault: "默认",
                sortName: "名称",
                sortPlays: "常听",
                fileFilterAll: "全部",
                fileFilterOk: "可用",
                fileFilterMissing: "缺失",
                recheckFiles: "重新检查文件",
                missingFilesBanner: { "发现 \($0) 个原文件已失联，可重新选择文件关联。" },
                batchSelectedCount: { "已选 \($0) 首" },
                batchRemoveAction: "移出曲库",
                batchAddToPlaylistAction: "加入歌单",
                renameTrackTitle: "重命名",
                renameTrackHint: "显示名称（不改动原文件）",
                removeConfirmTitle: "确认移出曲库？",
                removeConfirmBody: { "将从曲库移出 \($0) 首，不会删除原音频文件。" },
                fileInfoAction: "文件信息",
                fileInfoTitle: "文件与输出信息",
                infoCodec: "编码",
                infoSampleRate: "采样率",
                infoBitDepth: "位深",
                infoChannels: "声道",
                infoBitrate: "码率",
                infoDuration: "时长",
                infoSize: "大小",
                infoPath: "来源",
                infoUnavailable: "无法读取",
                collectionTitle: "曲目收集进度",
                collectionScopeBand: "夜鹿本篇",
                collectionScopeAll: "全企划",
                collectionProgressLine: { "已收集 \($0) / \($1) 首 · 还剩 \($2) 首未收集" },
                collectionComplete: { "已全部收集 \($0) 首" },
                collectionShowMissing: "展开未收集清单",
                collectionHideMissing: "收起未收集清单",
                searchTitle: "全局搜索",
                searchPlaceholder: "搜曲名、歌手、专辑或作品",
                searchLocalSection: "本地曲库",
                searchCatalogSection: "夜鹿作品",
                searchOnlineSection: "在线音乐",
                preferredMv: "优先播放此视频",
                playbackFormat: "当前音频",
                qualityPreference: "音质偏好",
                qualityNames: [.standard: "标准", .high: "高音质", .lossless: "无损"],
                portableBackup: "资料备份与迁移",
                exportBackup: "导出资料",
                importBackup: "合并备份",
                reportIssue: "报告问题",
                backupHint: "先导入相同曲目，再合并歌单、喜欢、书签和歌词偏移。已有资料优先，不含音频和账号。",
                invalidBackup: "无法读取备份",
                applyAppearance: "应用备份主题",
                backupMatches: "匹配曲目",
                recentSearches: "最近搜索",
                clearSearches: "清空记录",
                showFullResults: "查看全部结果",
                trackNotes: "作品图录",
                shiftFollowing: "从本句起调整",
                exportLrc: "导出校准歌词",
                adjustedLyrics: "已调整歌词时间",
                byAlbum: "按歌手和专辑分组",
                loadMoreSongs: "加载更多歌曲",
                searchEmptyHint: "输入关键词，同时搜索本地曲库、夜鹿作品与在线三平台。",
                searchNoResult: "没有找到相关结果",
                searchSearching: "正在搜索在线平台…",
                searchMissingFile: "原文件缺失",
                importFolderAction: "扫描文件夹",
                defaultPrefixTitle: "默认歌手前缀",
                defaultPrefixHint: "无歌手标注的导入文件将使用此歌手名",
                folderScanning: "正在递归扫描文件夹…",
                folderScanSummary: { "已导入 \($0) 首 · 重复跳过 \($1) 首 · 失败 \($2) 项" },
                autoEnrichRunning: "正在后台补全封面与歌词…",
                autoEnrichDone: { "后台补全完成：封面 \($0) · 歌词 \($1)" },
                profileTitle: "我的",
                changeAvatarAction: "更换头像",
                resetAvatarAction: "恢复默认",
                editNicknameTitle: "编辑昵称",
                homeCarouselTitle: "首页封面轮播",
                homeCarouselSubtitle: "在首页轮换展示官方作品封面与自定义图片",
                homeCarouselManage: "自定义封面",
                homeCarouselNext: "换一张",
                homeCarouselAddPhoto: "添加封面图",
                homeCarouselReset: "恢复默认封面",
                homeCarouselEmpty: "请在「我的」中启用或添加首页封面",
                customCoverLabel: { "自定义封面 \($0)" },
                officialCoverTag: "官方作品",
                qrModeNative: "原生扫码",
                qrModeWechat: "微信扫码",
                qrWaitScanWechat: "请使用微信扫一扫登录",
                checkAllStatusAction: "一键检测状态",
                vipBadgeYes: "会员有效",
                vipBadgeNo: "普通账号",
                vipBadgeUnknown: "会员未知",
                accountExpiredHint: "会话可能已失效，请重新扫码登录",
                accountPlaylistsTitle: "账号歌单",
                refreshPlaylistsAction: "刷新歌单",
                playlistCatLiked: "我喜欢",
                playlistCatCreated: "自建",
                playlistCatCollected: "收藏",
                statusCheckedDone: "已完成三平台连接与会员检测",
                audioCacheTitle: "在线音频缓存",
                audioCacheSubtitle: "缓存上限 256 MB（单曲 64 MB），仅缓存完整合法音频",
                clearCacheAction: "清理缓存",
                cacheClearedMsg: "已清理在线音频缓存",
                onlineLinksTitle: "在线链接收藏",
                onlineLinkPlaceholder: "粘贴网易云单曲 / QQ songmid / B站 BV 链接",
                onlineLinkTitleHint: "自定义标题（可选）",
                saveOnlineLinkAction: "收藏链接",
                onlineLinkSavedMsg: "已收进在线链接库",
                openExternalLinkAction: "外部打开",
                applyLyricsToCurrentAction: "套用歌词",
                applyCoverOnlyAction: "仅套封面",
                applyLyricsOnlyAction: "仅套歌词",
                lyricsSearchKeywordHint: "自定义搜词关键词",
                bookmarkRecoveringMsg: "原文件不可用，正在跨源恢复书签曲目…",
                trialSkippedMsg: "已跳过试听片段，自动切换完整音源",
                onlineLinksEmptyHint: "尚未收藏在线链接。可粘贴单曲链接或在全局搜索中一键收藏。",
                neteaseLabel: "网易云音乐", neteaseShort: "网易云", qqLabel: "QQ 音乐", qqShort: "QQ", kugouLabel: "酷狗音乐", kugouShort: "酷狗"
            )
        case .zhTW:
            return AppStrings(
                studio: StudioStrings(.zhTW),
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
                catalogTitle: "夜鹿作品目錄", catalogSubtitle: "完整 74 部發行作品，支援列表、書架與時間線檢視。",
                viewList: "列表", viewBookshelf: "書架", viewTimeline: "時間線", releaseDetailTitle: "作品詳情",
                matchedLocalPrefix: "本機已符合 ", matchedLocalSuffix: " 首",
                importedTapPlay: "已匯入 · 點擊播放", notImportedLocal: "未匯入本地音訊",
                favoriteReleasesOnly: "收藏作品", playAlbum: "播放全專", addAlbumToPlaylist: "整張加入歌單",
                listenOnline: "線上收聽", officialMvBadge: "官方 MV", chooseLocalVersion: "選擇本地版本",
                excludeMatchAction: "排除誤配", restoreAutoMatchAction: "恢復自動匹配",
                assignToCatalogAction: "手動歸類到作品", bindCustomMvAction: "綁定本地 MV", unbindCustomMvAction: "解除 MV 綁定",
                otherPoolEmptyHint: "全部本地曲目均已自動歸入對應作品。",
                otherPoolSubtitle: "以下本地曲目尚未匹配到官方發行，可點擊手動歸類。",
                localVersionsSuffix: " 個本地版本",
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
                seekThumbTitle: "進度滑塊圖案", seekColorTitle: "進度條雙色",
                seekPlayedColorLabel: "已播放", seekRemainingColorLabel: "未播放", followThemeColor: "跟隨主題",
                storyAllUnlocked: "已顯示全部", storyReadDirectly: "跳過解鎖", storyUnlocked: "已解鎖",
                storyLockedHint: "實聽對應曲目解鎖", openReleaseAction: "前往對應作品 →", viewReleaseAction: "檢視作品",
                storyTabTimeline: "故事時間線", storyTabBookshelf: "n-buna 的書架",
                storyResetProgress: "重設進度", storyResetConfirmTitle: "重設探索進度？",
                storyResetConfirmBody: "將清空十篇故事的聽歌解鎖紀錄（已點亮的隱藏主題 451 會永久保留）。",
                storyTheme451UnlockedBadge: "451 隱藏主題已永久點亮",
                storyTheme451LockedHint: "實聽集齊全部 10 篇故事即可永久解鎖隱藏主題「451」",
                storyUnlockedByPrefix: "拾得於：",
                bookshelfSubtitle: "每一首歌的背後，都藏著一冊被反覆翻舊的書頁與詩行。",
                bookshelfViewCards: "借書卡", bookshelfViewSpines: "書脊架", bookshelfSearchHint: "搜尋歌名、原著書名或作家…",
                bookshelfListenSong: "聽這首歌", bookshelfOpenRelease: "檢視所屬作品", bookshelfSynopsisTitle: "原著概要",
                galleryAddImage: "新增圖片", galleryRenameTitle: "重新命名圖片", galleryDeleteAction: "移除圖片",
                galleryPlayTrackHere: "在此聽歌", galleryEmptyRoomHint: "此展室暫無藏品。", galleryOfficialSource: "官方展籤",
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
                themeRainSubtitle: "淺色 · 奶咖雨霧", themePaperLabel: "暖白 · Paper", themePaperSubtitle: "淺色 · 溫暖信紙",
                themeCharcoalLabel: "柔黑 · Charcoal", themeCharcoalSubtitle: "深色 · 炭墨微光",
                themeSakuraLabel: "春泥棒 · 春日櫻色", themeSakuraSubtitle: "淺色 · 柔粉花瓣",
                themeMoonlightLabel: "藍調夜色 · Blue Hour", themeMoonlightSubtitle: "深色 · 靜謐夜色",
                themeMakeinuLabel: "負け犬にアンコールはいらない", themeMakeinuSubtitle: "淺色 · 復古膠片",
                themeManuscriptLabel: "原稿墨流 · 手書文字流", themeManuscriptSubtitle: "淺色 · 素宣稿紙",
                themeTsukiLabel: "月を歩いている", themeTsukiSubtitle: "深色 · 月夜童話",
                themeFire451Label: "451 · 紙が燃える温度", themeFire451Subtitle: "隱藏 · 灼焰書頁",
                categoryCollabN: "合作曲(n)", categoryCollabS: "合作曲(s)", categoryOther: "其他",
                roomFavorites: "我的收藏", roomFanart: "同人圖", roomOfficialCovers: "官方作品封面",
                roomCollaborations: "官方聯動", roomExhibitions: "畫集與展覽",
                bookshelfCatAll: "全部藏書", bookshelfCatForeign: "外國文學", bookshelfCatJapan: "日本文學", bookshelfCatPoetry: "詩歌與古典",
                thumbDefaultDot: "預設圓點", thumbYorushikaMark: "夜鹿徽標", thumbSakuraPetal: "春櫻花瓣", thumbCrescentMoon: "新月", thumbVinyl: "黑膠",
                relinkAction: "重新關聯",
                relinkFailed: "無法讀取所選檔案",
                libraryOrganize: "整理",
                untitledTrack: "未命名曲目",
                libraryRemoved: { "已移出 \($0) 首" },
                libraryAdded: { "已加入歌單 \($0) 首" },
                libraryImported: { "已匯入 \($0) 首本機音訊" },
                alreadyAdded: "所選曲目已在歌單中",
                libraryChecked: "檔案檢查完成",
                searchOffline: "未找到線上結果，請檢查網路或更換關鍵字",
                streamUnavailable: "暫時無法播放，請檢查帳號和網路",
                sourceSwitched: "已自動切換音源",
                searchBack: "返回",
                greetingLateNight: "夜深了",
                greetingMorning: "早安",
                greetingNoon: "午安",
                greetingAfternoon: "午安",
                greetingEvening: "晚安",
                homeSearchLabel: "全域搜尋",
                quoteNext: "換一句",
                quotePlayFromHere: "從此句起播 →",
                quoteBrowseWorks: "翻閱作品 →",
                nowPlayingBadge: "播放中",
                sortDefault: "預設",
                sortName: "名稱",
                sortPlays: "常聽",
                fileFilterAll: "全部",
                fileFilterOk: "可用",
                fileFilterMissing: "缺失",
                recheckFiles: "重新檢查檔案",
                missingFilesBanner: { "發現 \($0) 個原檔案已失聯，可重新選擇檔案關聯。" },
                batchSelectedCount: { "已選 \($0) 首" },
                batchRemoveAction: "移出曲庫",
                batchAddToPlaylistAction: "加入歌單",
                renameTrackTitle: "重新命名",
                renameTrackHint: "顯示名稱（不更動原檔案）",
                removeConfirmTitle: "確認移出曲庫？",
                removeConfirmBody: { "將從曲庫移出 \($0) 首，不會刪除原音訊檔案。" },
                fileInfoAction: "檔案資訊",
                fileInfoTitle: "檔案與輸出資訊",
                infoCodec: "編碼",
                infoSampleRate: "取樣率",
                infoBitDepth: "位元深度",
                infoChannels: "聲道",
                infoBitrate: "位元率",
                infoDuration: "時長",
                infoSize: "大小",
                infoPath: "來源",
                infoUnavailable: "無法讀取",
                collectionTitle: "曲目收集進度",
                collectionScopeBand: "夜鹿本篇",
                collectionScopeAll: "全企劃",
                collectionProgressLine: { "已收集 \($0) / \($1) 首 · 還剩 \($2) 首未收集" },
                collectionComplete: { "已全部收集 \($0) 首" },
                collectionShowMissing: "展開未收集清單",
                collectionHideMissing: "收起未收集清單",
                searchTitle: "全域搜尋",
                searchPlaceholder: "搜曲名、歌手、專輯或作品",
                searchLocalSection: "本地曲庫",
                searchCatalogSection: "夜鹿作品",
                searchOnlineSection: "線上音樂",
                preferredMv: "優先播放此影片",
                playbackFormat: "目前音訊",
                qualityPreference: "音質偏好",
                qualityNames: [.standard: "標準", .high: "高音質", .lossless: "無損"],
                portableBackup: "資料備份與遷移",
                exportBackup: "匯出資料",
                importBackup: "合併備份",
                reportIssue: "回報問題",
                backupHint: "先匯入相同曲目，再合併歌單、喜歡、書籤和歌詞偏移。已有資料優先，不含音訊和帳號。",
                invalidBackup: "無法讀取備份",
                applyAppearance: "套用備份主題",
                backupMatches: "符合的曲目",
                recentSearches: "最近搜尋",
                clearSearches: "清除紀錄",
                showFullResults: "查看全部結果",
                trackNotes: "作品圖錄",
                shiftFollowing: "從本句起調整",
                exportLrc: "匯出校準歌詞",
                adjustedLyrics: "已調整歌詞時間",
                byAlbum: "按歌手與專輯分組",
                loadMoreSongs: "載入更多歌曲",
                searchEmptyHint: "輸入關鍵字，同時搜尋本地曲庫、夜鹿作品與線上三平台。",
                searchNoResult: "沒有找到相關結果",
                searchSearching: "正在搜尋線上平台…",
                searchMissingFile: "原檔案缺失",
                importFolderAction: "掃描資料夾",
                defaultPrefixTitle: "預設歌手前綴",
                defaultPrefixHint: "無歌手標註的匯入檔案將使用此歌手名",
                folderScanning: "正在遞迴掃描資料夾…",
                folderScanSummary: { "已匯入 \($0) 首 · 重複略過 \($1) 首 · 失敗 \($2) 項" },
                autoEnrichRunning: "正在背景補全封面與歌詞…",
                autoEnrichDone: { "背景補全完成：封面 \($0) · 歌詞 \($1)" },
                profileTitle: "我的",
                changeAvatarAction: "更換頭像",
                resetAvatarAction: "恢復預設",
                editNicknameTitle: "編輯暱稱",
                homeCarouselTitle: "首頁封面輪播",
                homeCarouselSubtitle: "在首頁輪換顯示官方作品封面與自訂圖片",
                homeCarouselManage: "自訂封面",
                homeCarouselNext: "換一張",
                homeCarouselAddPhoto: "新增封面圖",
                homeCarouselReset: "恢復預設封面",
                homeCarouselEmpty: "請在「我的」中啟用或新增首頁封面",
                customCoverLabel: { "自訂封面 \($0)" },
                officialCoverTag: "官方作品",
                qrModeNative: "原生掃碼",
                qrModeWechat: "微信掃碼",
                qrWaitScanWechat: "請使用微信掃一掃登入",
                checkAllStatusAction: "一鍵檢測狀態",
                vipBadgeYes: "會員有效",
                vipBadgeNo: "一般帳號",
                vipBadgeUnknown: "會員未知",
                accountExpiredHint: "工作階段可能已失效，請重新掃碼登入",
                accountPlaylistsTitle: "帳號歌單",
                refreshPlaylistsAction: "重新整理歌單",
                playlistCatLiked: "我喜歡",
                playlistCatCreated: "自建",
                playlistCatCollected: "收藏",
                statusCheckedDone: "已完成三平台連線與會員檢測",
                audioCacheTitle: "線上音訊快取",
                audioCacheSubtitle: "快取上限 256 MB（單曲 64 MB），僅快取完整合法音訊",
                clearCacheAction: "清理快取",
                cacheClearedMsg: "已清理線上音訊快取",
                onlineLinksTitle: "線上連結收藏",
                onlineLinkPlaceholder: "貼上網易雲單曲 / QQ songmid / B站 BV 連結",
                onlineLinkTitleHint: "自訂標題（可選）",
                saveOnlineLinkAction: "收藏連結",
                onlineLinkSavedMsg: "已收進線上連結庫",
                openExternalLinkAction: "外部開啟",
                applyLyricsToCurrentAction: "套用歌詞",
                applyCoverOnlyAction: "僅套封面",
                applyLyricsOnlyAction: "僅套歌詞",
                lyricsSearchKeywordHint: "自訂搜詞關鍵字",
                bookmarkRecoveringMsg: "原檔案不可用，正在跨源恢復書籤曲目…",
                trialSkippedMsg: "已略過試聽片段，自動切換完整音源",
                onlineLinksEmptyHint: "尚未收藏線上連結。可貼上單曲連結或在全域搜尋中一鍵收藏。",
                neteaseLabel: "網易雲音樂", neteaseShort: "網易雲", qqLabel: "QQ 音樂", qqShort: "QQ", kugouLabel: "酷狗音樂", kugouShort: "酷狗"
            )
        case .ja:
            return AppStrings(
                studio: StudioStrings(.ja),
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
                catalogTitle: "ヨルシカ作品目録", catalogSubtitle: "全74作品をリスト・本棚・年表の3表示で閲覧できます。",
                viewList: "リスト", viewBookshelf: "本棚", viewTimeline: "年表", releaseDetailTitle: "作品詳細",
                matchedLocalPrefix: "ローカル一致 ", matchedLocalSuffix: " 曲",
                importedTapPlay: "取込済 · タップで再生", notImportedLocal: "ローカル未取込",
                favoriteReleasesOnly: "お気に入り作品", playAlbum: "アルバム再生", addAlbumToPlaylist: "作品をリストへ",
                listenOnline: "オンライン試聴", officialMvBadge: "公式 MV", chooseLocalVersion: "ローカル版を選択",
                excludeMatchAction: "誤一致を除外", restoreAutoMatchAction: "自動一致を復元",
                assignToCatalogAction: "作品に手動割当", bindCustomMvAction: "ローカル MV を紐づけ", unbindCustomMvAction: "MV 紐づけ解除",
                otherPoolEmptyHint: "すべてのローカル曲が作品目録に一致しています。",
                otherPoolSubtitle: "未一致のローカル曲です。タップして作品へ手動割当できます。",
                localVersionsSuffix: " 件のローカル版",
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
                seekThumbTitle: "シークつまみ形状", seekColorTitle: "シークバー配色",
                seekPlayedColorLabel: "再生済み", seekRemainingColorLabel: "未再生", followThemeColor: "テーマ連動",
                storyAllUnlocked: "全章表示中", storyReadDirectly: "ロック解除", storyUnlocked: "解放済",
                storyLockedHint: "対象曲を聴いて解放", openReleaseAction: "作品を見る →", viewReleaseAction: "作品を見る",
                storyTabTimeline: "物語年表", storyTabBookshelf: "n-buna の本棚",
                storyResetProgress: "進捗リセット", storyResetConfirmTitle: "探索進捗をリセットしますか？",
                storyResetConfirmBody: "全10章の解放記録を初期化します（解放済みの隠しテーマ「451」は保持されます）。",
                storyTheme451UnlockedBadge: "隠しテーマ「451」解放済み",
                storyTheme451LockedHint: "全10章を聴いて集めると隠しテーマ「451」が永久解放されます",
                storyUnlockedByPrefix: "解放曲：",
                bookshelfSubtitle: "楽曲の奥にある文学作品と詩行の出典索引です。",
                bookshelfViewCards: "貸出カード", bookshelfViewSpines: "背表紙棚", bookshelfSearchHint: "曲名・書名・著者で検索…",
                bookshelfListenSong: "この曲を聴く", bookshelfOpenRelease: "収録作品を見る", bookshelfSynopsisTitle: "原著あらすじ",
                galleryAddImage: "画像を追加", galleryRenameTitle: "画像名を変更", galleryDeleteAction: "画像を削除",
                galleryPlayTrackHere: "このまま再生", galleryEmptyRoomHint: "この展示室にはまだ作品がありません。", galleryOfficialSource: "公式キャプション",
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
                themeRainSubtitle: "ライト · 雨とカプチーノ", themePaperLabel: "暖白 · Paper", themePaperSubtitle: "ライト · 温かな便箋",
                themeCharcoalLabel: "柔黒 · Charcoal", themeCharcoalSubtitle: "ダーク · 炭墨の微光",
                themeSakuraLabel: "春泥棒 · 春日の桜色", themeSakuraSubtitle: "ライト · 淡い花びら",
                themeMoonlightLabel: "ブルーアワー · Blue Hour", themeMoonlightSubtitle: "ダーク · 静謐な夜",
                themeMakeinuLabel: "負け犬にアンコールはいらない", themeMakeinuSubtitle: "ライト · レトロフィルム",
                themeManuscriptLabel: "原稿墨流 · 手書き文字流", themeManuscriptSubtitle: "ライト · 素宣原稿紙",
                themeTsukiLabel: "月を歩いている", themeTsukiSubtitle: "ダーク · 月夜の童話",
                themeFire451Label: "451 · 紙が燃える温度", themeFire451Subtitle: "隠し · 灼熱の書頁",
                categoryCollabN: "コラボ(n)", categoryCollabS: "コラボ(s)", categoryOther: "その他",
                roomFavorites: "お気に入り", roomFanart: "ファンアート", roomOfficialCovers: "公式ジャケット",
                roomCollaborations: "公式コラボ", roomExhibitions: "画集・展示",
                bookshelfCatAll: "すべて", bookshelfCatForeign: "海外文学", bookshelfCatJapan: "日本文学", bookshelfCatPoetry: "詩歌・古典",
                thumbDefaultDot: "標準ドット", thumbYorushikaMark: "ヨルシカ紋章", thumbSakuraPetal: "桜の花びら", thumbCrescentMoon: "三日月", thumbVinyl: "レコード",
                relinkAction: "ファイルを再指定",
                relinkFailed: "選択したファイルを読み込めません",
                libraryOrganize: "整理",
                untitledTrack: "無題の曲",
                libraryRemoved: { "\($0) 曲を削除しました" },
                libraryAdded: { "\($0) 曲を追加しました" },
                libraryImported: { "\($0) 曲を読み込みました" },
                alreadyAdded: "選択した曲は追加済みです",
                libraryChecked: "ファイルの確認が完了しました",
                searchOffline: "オンラインの結果がありません。接続や検索語を確認してください",
                streamUnavailable: "再生できません。アカウントと接続を確認してください",
                sourceSwitched: "音源を切り替えました",
                searchBack: "戻る",
                greetingLateNight: "夜更けですね",
                greetingMorning: "おはようございます",
                greetingNoon: "こんにちは",
                greetingAfternoon: "こんにちは",
                greetingEvening: "こんばんは",
                homeSearchLabel: "全体検索",
                quoteNext: "次の一行",
                quotePlayFromHere: "この行から再生 →",
                quoteBrowseWorks: "作品を見る →",
                nowPlayingBadge: "再生中",
                sortDefault: "標準",
                sortName: "名前",
                sortPlays: "よく聴く",
                fileFilterAll: "すべて",
                fileFilterOk: "利用可",
                fileFilterMissing: "欠損",
                recheckFiles: "ファイルを再確認",
                missingFilesBanner: { "\($0) 件の元ファイルが見つかりません。" },
                batchSelectedCount: { "\($0) 曲を選択" },
                batchRemoveAction: "ライブラリから削除",
                batchAddToPlaylistAction: "プレイリストに追加",
                renameTrackTitle: "名前を変更",
                renameTrackHint: "表示名（元ファイルは変更しません）",
                removeConfirmTitle: "ライブラリから削除しますか？",
                removeConfirmBody: { "\($0) 曲をライブラリから削除します。元の音源ファイルは削除されません。" },
                fileInfoAction: "ファイル情報",
                fileInfoTitle: "ファイルと出力情報",
                infoCodec: "形式",
                infoSampleRate: "サンプルレート",
                infoBitDepth: "ビット深度",
                infoChannels: "チャンネル",
                infoBitrate: "ビットレート",
                infoDuration: "長さ",
                infoSize: "サイズ",
                infoPath: "ソース",
                infoUnavailable: "取得できません",
                collectionTitle: "楽曲コレクション進捗",
                collectionScopeBand: "ヨルシカ本編",
                collectionScopeAll: "全プロジェクト",
                collectionProgressLine: { "収集済み \($0) / \($1) 曲 · 未収集 \($2) 曲" },
                collectionComplete: { "コンプリート済み（\($0) 曲）" },
                collectionShowMissing: "未収集リストを開く",
                collectionHideMissing: "未収集リストを閉じる",
                searchTitle: "全体検索",
                searchPlaceholder: "曲名・アーティスト・アルバム・作品",
                searchLocalSection: "ローカル",
                searchCatalogSection: "ヨルシカ作品",
                searchOnlineSection: "オンライン",
                preferredMv: "この動画を優先",
                playbackFormat: "再生中の音声",
                qualityPreference: "優先する音質",
                qualityNames: [.standard: "標準", .high: "高音質", .lossless: "ロスレス"],
                portableBackup: "バックアップと移行",
                exportBackup: "書き出す",
                importBackup: "読み込んで統合",
                reportIssue: "問題を報告",
                backupHint: "先に曲を取り込んでください。プレイリスト、お気に入り、しおりと歌詞のずれを統合します。音源とアカウントは含みません。",
                invalidBackup: "読み込みに失敗しました",
                applyAppearance: "テーマを適用",
                backupMatches: "一致した曲",
                recentSearches: "最近の検索",
                clearSearches: "履歴を消去",
                showFullResults: "すべての結果",
                trackNotes: "作品図録",
                shiftFollowing: "この行以降を調整",
                exportLrc: "調整した歌詞を書き出す",
                adjustedLyrics: "歌詞のタイミングを調整しました",
                byAlbum: "アーティスト・アルバム別",
                loadMoreSongs: "さらに曲を読み込む",
                searchEmptyHint: "キーワードでローカル・作品・オンライン3音源を横断検索します。",
                searchNoResult: "該当する結果がありません",
                searchSearching: "オンライン検索中…",
                searchMissingFile: "元ファイルなし",
                importFolderAction: "フォルダをスキャン",
                defaultPrefixTitle: "既定アーティスト名",
                defaultPrefixHint: "アーティスト未記載の曲に適用されます",
                folderScanning: "フォルダをスキャン中…",
                folderScanSummary: { "\($0) 曲追加 · 重複 \($1) 件 · 失敗 \($2) 件" },
                autoEnrichRunning: "カバーと歌詞を自動補完中…",
                autoEnrichDone: { "自動補完完了：ジャケット \($0) · 歌詞 \($1)" },
                profileTitle: "マイページ",
                changeAvatarAction: "アバターを変更",
                resetAvatarAction: "デフォルトに戻す",
                editNicknameTitle: "ニックネームを編集",
                homeCarouselTitle: "ホーム表紙スライド",
                homeCarouselSubtitle: "公式ジャケットや画像をホームで順番に表示します",
                homeCarouselManage: "表紙を管理",
                homeCarouselNext: "次へ",
                homeCarouselAddPhoto: "画像を追加",
                homeCarouselReset: "初期設定に戻す",
                homeCarouselEmpty: "マイページで表紙を有効にするか追加してください",
                customCoverLabel: { "カスタム表紙 \($0)" },
                officialCoverTag: "公式ジャケット",
                qrModeNative: "公式QR",
                qrModeWechat: "WeChat QR",
                qrWaitScanWechat: "WeChat でQRをスキャンしてください",
                checkAllStatusAction: "接続状態を一括確認",
                vipBadgeYes: "VIP有効",
                vipBadgeNo: "通常会員",
                vipBadgeUnknown: "状態不明",
                accountExpiredHint: "セッション期限切れの可能性があります。再ログインしてください",
                accountPlaylistsTitle: "アカウントのプレイリスト",
                refreshPlaylistsAction: "更新",
                playlistCatLiked: "お気に入り",
                playlistCatCreated: "作成",
                playlistCatCollected: "保存",
                statusCheckedDone: "3プラットフォームの状態確認が完了しました",
                audioCacheTitle: "オンライン音声キャッシュ",
                audioCacheSubtitle: "上限 256 MB（1曲 64 MB）。完全な音源のみ保存します",
                clearCacheAction: "キャッシュを削除",
                cacheClearedMsg: "音声キャッシュを削除しました",
                onlineLinksTitle: "オンラインリンク集",
                onlineLinkPlaceholder: "NetEase / QQ songmid / Bilibili BV URL",
                onlineLinkTitleHint: "タイトル（任意）",
                saveOnlineLinkAction: "リンクを保存",
                onlineLinkSavedMsg: "リンクを保存しました",
                openExternalLinkAction: "外部で開く",
                applyLyricsToCurrentAction: "歌詞を適用",
                applyCoverOnlyAction: "ジャケットのみ",
                applyLyricsOnlyAction: "歌詞のみ",
                lyricsSearchKeywordHint: "歌詞検索キーワード",
                bookmarkRecoveringMsg: "元ファイル不在のため他音源から復元中…",
                trialSkippedMsg: "試聴版をスキップし完全版へ切替えました",
                onlineLinksEmptyHint: "保存済みリンクはありません。URL入力または検索結果から保存できます。",
                neteaseLabel: "網易雲音楽", neteaseShort: "網易雲", qqLabel: "QQ音楽", qqShort: "QQ", kugouLabel: "酷狗音楽", kugouShort: "酷狗"
            )
        case .en:
            return AppStrings(
                studio: StudioStrings(.en),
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
                catalogTitle: "Yorushika Catalog", catalogSubtitle: "All 74 official releases across list, bookshelf, and timeline views.",
                viewList: "List", viewBookshelf: "Bookshelf", viewTimeline: "Timeline", releaseDetailTitle: "Release Detail",
                matchedLocalPrefix: "Matched ", matchedLocalSuffix: " local",
                importedTapPlay: "Imported · Tap to play", notImportedLocal: "Not imported locally",
                favoriteReleasesOnly: "Favorites", playAlbum: "Play Album", addAlbumToPlaylist: "Add Release to Playlist",
                listenOnline: "Listen Online", officialMvBadge: "Official MV", chooseLocalVersion: "Choose Local Version",
                excludeMatchAction: "Exclude Mismatch", restoreAutoMatchAction: "Restore Auto Match",
                assignToCatalogAction: "Assign to Release", bindCustomMvAction: "Link Local MV", unbindCustomMvAction: "Unlink MV",
                otherPoolEmptyHint: "All local tracks are matched to official releases.",
                otherPoolSubtitle: "Unmatched local audio files. Tap a track to assign it to a release.",
                localVersionsSuffix: " local versions",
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
                seekThumbTitle: "Progress Thumb Style", seekColorTitle: "Progress Bar Colors",
                seekPlayedColorLabel: "Played", seekRemainingColorLabel: "Remaining", followThemeColor: "Follow Theme",
                storyAllUnlocked: "All Shown", storyReadDirectly: "Unlock All", storyUnlocked: "Unlocked",
                storyLockedHint: "Listen to unlock", openReleaseAction: "Open Release →", viewReleaseAction: "View Release",
                storyTabTimeline: "Timeline", storyTabBookshelf: "n-buna's Shelf",
                storyResetProgress: "Reset Progress", storyResetConfirmTitle: "Reset story progress?",
                storyResetConfirmBody: "Clears listening unlock stamps for all 10 chapters (Theme 451 remains permanently unlocked once earned).",
                storyTheme451UnlockedBadge: "Hidden Theme 451 Unlocked",
                storyTheme451LockedHint: "Unlock all 10 chapters by listening to permanently reveal hidden Theme 451.",
                storyUnlockedByPrefix: "Unlocked via: ",
                bookshelfSubtitle: "Literary works and poetry behind Yorushika songs.",
                bookshelfViewCards: "Library Cards", bookshelfViewSpines: "Book Spines", bookshelfSearchHint: "Search songs, books, or authors…",
                bookshelfListenSong: "Listen to Song", bookshelfOpenRelease: "View Release", bookshelfSynopsisTitle: "Synopsis",
                galleryAddImage: "Add Photo", galleryRenameTitle: "Rename Image", galleryDeleteAction: "Remove Image",
                galleryPlayTrackHere: "Play Here", galleryEmptyRoomHint: "No artworks in this room yet.", galleryOfficialSource: "Official Placard",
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
                themeRainSubtitle: "Light · Rainy Latte", themePaperLabel: "Warm Paper", themePaperSubtitle: "Light · Warm Stationery",
                themeCharcoalLabel: "Soft Charcoal", themeCharcoalSubtitle: "Dark · Charcoal Glow",
                themeSakuraLabel: "Spring Sakura", themeSakuraSubtitle: "Light · Soft Petals",
                themeMoonlightLabel: "Blue Hour", themeMoonlightSubtitle: "Dark · Quiet Night",
                themeMakeinuLabel: "Makeinu Film", themeMakeinuSubtitle: "Light · Vintage Film",
                themeManuscriptLabel: "Manuscript Ink", themeManuscriptSubtitle: "Light · Ink & Paper",
                themeTsukiLabel: "Walking the Moon", themeTsukiSubtitle: "Dark · Moonlit Fable",
                themeFire451Label: "451 · Burning Paper", themeFire451Subtitle: "Hidden · Ember Pages",
                categoryCollabN: "Collab (n)", categoryCollabS: "Collab (s)", categoryOther: "Other",
                roomFavorites: "Favorites", roomFanart: "Fanart", roomOfficialCovers: "Official Covers",
                roomCollaborations: "Collaborations", roomExhibitions: "Artbooks & Exhibits",
                bookshelfCatAll: "All Books", bookshelfCatForeign: "World Lit", bookshelfCatJapan: "Japanese Lit", bookshelfCatPoetry: "Poetry & Classics",
                thumbDefaultDot: "Default Dot", thumbYorushikaMark: "Yorushika Mark", thumbSakuraPetal: "Sakura Petal", thumbCrescentMoon: "Crescent Moon", thumbVinyl: "Vinyl",
                relinkAction: "Relink file",
                relinkFailed: "Cannot read the selected file",
                libraryOrganize: "Organize",
                untitledTrack: "Untitled track",
                libraryRemoved: { "Removed \($0) tracks" },
                libraryAdded: { "Added \($0) tracks to playlist" },
                libraryImported: { "Imported \($0) local tracks" },
                alreadyAdded: "Selected tracks already in playlist",
                libraryChecked: "File check complete",
                searchOffline: "No online results. Check your connection or try another search.",
                streamUnavailable: "Cannot play this track. Check your account and connection.",
                sourceSwitched: "Switched source",
                searchBack: "Back",
                greetingLateNight: "Late night",
                greetingMorning: "Good morning",
                greetingNoon: "Good afternoon",
                greetingAfternoon: "Good afternoon",
                greetingEvening: "Good evening",
                homeSearchLabel: "Search",
                quoteNext: "Next line",
                quotePlayFromHere: "Play from here →",
                quoteBrowseWorks: "Browse releases →",
                nowPlayingBadge: "Playing",
                sortDefault: "Default",
                sortName: "Name",
                sortPlays: "Most played",
                fileFilterAll: "All",
                fileFilterOk: "Available",
                fileFilterMissing: "Missing",
                recheckFiles: "Re-check files",
                missingFilesBanner: { "\($0) source files are missing." },
                batchSelectedCount: { "\($0) selected" },
                batchRemoveAction: "Remove from library",
                batchAddToPlaylistAction: "Add to playlist",
                renameTrackTitle: "Rename",
                renameTrackHint: "Display name (source file unchanged)",
                removeConfirmTitle: "Remove from library?",
                removeConfirmBody: { "Removes \($0) track(s) from the library. Source audio files are kept." },
                fileInfoAction: "File info",
                fileInfoTitle: "File & output info",
                infoCodec: "Format",
                infoSampleRate: "Sample rate",
                infoBitDepth: "Bit depth",
                infoChannels: "Channels",
                infoBitrate: "Bitrate",
                infoDuration: "Duration",
                infoSize: "Size",
                infoPath: "Source",
                infoUnavailable: "Unavailable",
                collectionTitle: "Track collection",
                collectionScopeBand: "Yorushika",
                collectionScopeAll: "All projects",
                collectionProgressLine: { "Collected \($0) / \($1) · \($2) missing" },
                collectionComplete: { "Collection complete (\($0) tracks)" },
                collectionShowMissing: "Show missing tracks",
                collectionHideMissing: "Hide missing tracks",
                searchTitle: "Search",
                searchPlaceholder: "Songs, artists, albums or releases",
                searchLocalSection: "Local library",
                searchCatalogSection: "Releases",
                searchOnlineSection: "Online",
                preferredMv: "Prefer this video",
                playbackFormat: "Playing now",
                qualityPreference: "Preferred quality",
                qualityNames: [.standard: "Standard", .high: "High", .lossless: "Lossless"],
                portableBackup: "Backup and migration",
                exportBackup: "Export backup",
                importBackup: "Merge backup",
                reportIssue: "Report an issue",
                backupHint: "Import matching tracks first. Merge playlists, likes, bookmarks and lyric offsets. Existing data takes priority. Audio and accounts are excluded.",
                invalidBackup: "Could not read backup",
                applyAppearance: "Apply theme from backup",
                backupMatches: "Matched tracks",
                recentSearches: "Recent searches",
                clearSearches: "Clear history",
                showFullResults: "Show all results",
                trackNotes: "Song atlas",
                shiftFollowing: "Shift from this line",
                exportLrc: "Export adjusted LRC",
                adjustedLyrics: "Lyric timing adjusted",
                byAlbum: "Group by artist and album",
                loadMoreSongs: "Load more songs",
                searchEmptyHint: "Search your library, releases and the three online sources at once.",
                searchNoResult: "No results",
                searchSearching: "Searching online…",
                searchMissingFile: "File missing",
                importFolderAction: "Scan Folder",
                defaultPrefixTitle: "Default Artist",
                defaultPrefixHint: "Applied to imported files without artist tags",
                folderScanning: "Scanning folder…",
                folderScanSummary: { "Imported \($0) · Skipped \($1) dup · \($2) failed" },
                autoEnrichRunning: "Fetching covers & lyrics in background…",
                autoEnrichDone: { "Auto-enriched: \($0) covers · \($1) lyrics" },
                profileTitle: "Profile",
                changeAvatarAction: "Change Avatar",
                resetAvatarAction: "Reset Default",
                editNicknameTitle: "Edit Nickname",
                homeCarouselTitle: "Home Cover Carousel",
                homeCarouselSubtitle: "Rotate official album covers and custom photos on Home",
                homeCarouselManage: "Customize Covers",
                homeCarouselNext: "Next",
                homeCarouselAddPhoto: "Add Photo",
                homeCarouselReset: "Reset Defaults",
                homeCarouselEmpty: "Enable or add covers in Profile",
                customCoverLabel: { "Custom Cover \($0)" },
                officialCoverTag: "Official",
                qrModeNative: "Native QR",
                qrModeWechat: "WeChat QR",
                qrWaitScanWechat: "Scan with WeChat to sign in",
                checkAllStatusAction: "Check All Status",
                vipBadgeYes: "VIP",
                vipBadgeNo: "Standard",
                vipBadgeUnknown: "Status ?",
                accountExpiredHint: "Session may have expired; please sign in again",
                accountPlaylistsTitle: "Account Playlists",
                refreshPlaylistsAction: "Refresh",
                playlistCatLiked: "Liked",
                playlistCatCreated: "Created",
                playlistCatCollected: "Collected",
                statusCheckedDone: "Checked all 3 platform connections",
                audioCacheTitle: "Audio Stream Cache",
                audioCacheSubtitle: "Up to 256 MB total (64 MB/track), full files only",
                clearCacheAction: "Clear Cache",
                cacheClearedMsg: "Audio cache cleared",
                onlineLinksTitle: "Saved Online Links",
                onlineLinkPlaceholder: "Paste NetEase / QQ songmid / Bilibili BV URL",
                onlineLinkTitleHint: "Custom title (optional)",
                saveOnlineLinkAction: "Save Link",
                onlineLinkSavedMsg: "Saved to Online Links",
                openExternalLinkAction: "Open External",
                applyLyricsToCurrentAction: "Apply Lyrics",
                applyCoverOnlyAction: "Cover Only",
                applyLyricsOnlyAction: "Lyrics Only",
                lyricsSearchKeywordHint: "Custom lyrics search query",
                bookmarkRecoveringMsg: "Source missing; recovering bookmark across sources…",
                trialSkippedMsg: "Skipped trial clip; switched to full source",
                onlineLinksEmptyHint: "No saved links yet. Paste a link above or save from Global Search.",
                neteaseLabel: "NetEase Cloud", neteaseShort: "NetEase", qqLabel: "QQ Music", qqShort: "QQ", kugouLabel: "Kugou Music", kugouShort: "Kugou"
            )
        }
    }
}

public struct StudioStrings: Sendable {
    public let studio: String
    public let layout: String
    public let compact: String
    public let classic: String
    public let immersive: String
    public let depth: String
    public let space: String
    public let aspect: String
    public let wholeSong: String
    public let snippet: String
    public let ruby:String
    public let bilingual:String
    public let lyricsEdit: String
    public let trackInfo: String
    public let cover: String
    public let coverColor: String
    public let font: String
    public let serif: String
    public let sans: String
    public let mono: String
    public let hand: String
    public let style: String
    public let natural: String
    public let light: String
    public let dark: String
    public let colorful: String
    public let blur: String
    public let focus: String
    public let progress: String
    public let date: String
    public let qr: String
    public let export: String
    public let share: String
    public let exportFailed: String
    public let exportDone: String
    public let story: String
    public let newStory: String
    public let storyTitle: String
    public let storyBody: String
    public let storyEmpty: String
    public let storyDelete: String
    public let illustration: String
    public let clip: String
    public let clipStart: String
    public let addClip: String
    public let stopClip: String
    public let play: String
    public let pause: String
    public let interviews: String
    public let interviewNote:String
    public let source: String
    public let advanced: String
    public let customPalette: String
    public let background: String
    public let surface: String
    public let text: String
    public let muted: String
    public let accent: String
    public let outline: String
    public let contrast: String
    public let lyricsSize: String
    public let original: String
    public let translation: String
    public let romaji: String
    public let highlight: String
    public let vertical: String
    public let titleLanguage: String
    public let follow: String
    public let japanese: String
    public let chinese: String
    public let english: String
    public let books: String
    public let spines: String
    public let list: String
    public let checkUpdate: String
    public let about: String
    public let latest: String
    public let checkingUpdate: String
    public let upToDate: String
    public let noPackage: String
    public let downloadUpdate: String
    public let downloadingUpdate: String
    public let downloadFailed: String
    public let shareUpdate: String
    public let ipaNotice: String
    public let updateFailed: String
    public let repo: String
    public let feedback: String
    public let credentialNote: String
    public let guide: String
    public let guideText: String
    public let officialMv: String
    public let live: String
    public let unclassified: String
    public let category: String
    public let rename: String
    public let onlineMv: String
    public let bilibili: String
    public let videoLink: String
    public let videoLogin:String
    public let danmaku:String
    public let videoPart: String
    public let reload: String
    public let retry: String
    public let allPlatforms: String
    public let searchingMv: String
    public let openVideo: String
    public let invalidLink: String
    public let fullscreen: String
    public let coverOnly: String
    public let together: String
    public let room: String
    public let roomQueue: String
    public let roomQueueFull: String
    public let roomTrackUnavailable: String
    public let lyricTools: String
    public let playerTools: String
    public let switchSource: String
    public let switchScene: String
    public let linkedMv: String
    public let searchLyrics: String
    public let bookmarkLine: String
    public let createRoom: String
    public let joinRoom: String
    public let attachRoom: String
    public let leaveRoom: String
    public let invite: String
    public let members: String
    public let syncPlaylist: String
    public let connecting: String
    public let reconnecting: String
    public let togetherError: String
    public let togetherReady: String
    public let scene: String
    public let window: String
    public let film: String
    public let ink: String
    public let moon: String
    public let fire: String
    public let reduceMotion: String
    public let next: String
    public init(_ language: AppLanguage) {
        let index = AppLanguage.allCases.firstIndex(of: language) ?? 0
        studio = ["歌词分享卡工坊", "歌詞分享卡工坊", "歌詞カード工房", "Lyric card studio"][index]
        layout = ["模板", "範本", "テンプレート", "Template"][index]
        compact = ["紧凑", "緊湊", "コンパクト", "Compact"][index]
        classic = ["经典", "經典", "クラシック", "Classic"][index]
        immersive = ["沉浸", "沉浸", "没入", "Immersive"][index]
        depth = ["景深", "景深", "奥行き", "Depth"][index]
        space = ["留白", "留白", "余白", "Whitespace"][index]
        aspect = ["画幅", "畫幅", "縦横比", "Aspect ratio"][index]
        wholeSong = ["整首", "整首", "全曲", "Whole song"][index]
        snippet = ["片段（最多5句）", "片段（最多5句）", "抜粋（最大5行）", "Excerpt (up to 5 lines)"][index]
        ruby = ["日文振假名","日文振假名","ルビ","Furigana"][index]
        bilingual = ["双语歌词","雙語歌詞","対訳","Bilingual lyrics"][index]
        lyricsEdit = ["编辑歌词", "編輯歌詞", "歌詞を編集", "Edit lyrics"][index]
        trackInfo = ["词曲信息", "詞曲資訊", "曲情報", "Track details"][index]
        cover = ["更换封面", "更換封面", "カバーを変更", "Change cover"][index]
        coverColor = ["封面取色", "封面取色", "カバーから配色", "Cover colors"][index]
        font = ["字体", "字體", "書体", "Typeface"][index]
        serif = ["衬线", "襯線", "明朝", "Serif"][index]
        sans = ["无衬线", "無襯線", "ゴシック", "Sans serif"][index]
        mono = ["等宽", "等寬", "等幅", "Monospace"][index]
        hand = ["手写", "手寫", "手書き", "Handwritten"][index]
        style = ["配色风格", "配色風格", "配色", "Color style"][index]
        natural = ["自然", "自然", "ナチュラル", "Natural"][index]
        light = ["暖白", "暖白", "明色", "Light"][index]
        dark = ["深色", "深色", "暗色", "Dark"][index]
        colorful = ["鲜艳", "鮮豔", "鮮やか", "Vivid"][index]
        blur = ["背景虚化", "背景模糊", "背景ぼかし", "Background blur"][index]
        focus = ["点击重点句", "點選重點句", "強調行を選択", "Select emphasis"][index]
        progress = ["播放进度", "播放進度", "再生位置", "Playback progress"][index]
        date = ["显示日期", "顯示日期", "日付を表示", "Show date"][index]
        qr = ["网易云二维码", "網易雲二維碼", "NetEase QR", "NetEase QR"][index]
        export = ["导出 PNG", "匯出 PNG", "PNGを書き出す", "Export PNG"][index]
        share = ["系统分享", "系統分享", "共有", "Share"][index]
        exportFailed = ["无法导出图片", "無法匯出圖片", "画像の書き出しに失敗", "Unable to export image"][index]
        exportDone = ["图片已保存", "圖片已儲存", "画像を保存しました", "Image saved"][index]
        story = ["个人故事", "個人故事", "私の物語", "Personal stories"][index]
        newStory = ["新建故事", "新增故事", "物語を作成", "New story"][index]
        storyTitle = ["标题", "標題", "題名", "Title"][index]
        storyBody = ["正文", "內文", "本文", "Story text"][index]
        storyEmpty = ["还没有个人故事", "還沒有個人故事", "物語はまだありません", "No personal stories yet"][index]
        storyDelete = ["确认删除此故事？", "確認刪除此故事？", "この物語を削除しますか？", "Delete this story?"][index]
        illustration = ["插图", "插圖", "挿絵", "Illustration"][index]
        clip = ["音乐片段（30秒）", "音樂片段（30秒）", "音楽クリップ（30秒）", "Music excerpt (30 seconds)"][index]
        clipStart = ["片段起点（秒）", "片段起點（秒）", "開始位置（秒）", "Excerpt start (seconds)"][index]
        addClip = ["添加音乐片段", "新增音樂片段", "音楽クリップを追加", "Add music excerpt"][index]
        stopClip = ["停止片段", "停止片段", "クリップを停止", "Stop excerpt"][index]
        play = ["播放", "播放", "再生", "Play"][index]
        pause = ["暂停", "暫停", "一時停止", "Pause"][index]
        interviewNote = ["以下问答为粉丝根据公开资料整理，并非逐字实录。","以下問答為粉絲根據公開資料整理，並非逐字實錄。","以下は公開資料をもとにしたファンによる要約です。逐語録ではありません。","Fan summaries based on public sources. These are not verbatim interview transcripts."][index]
        interviews = ["访谈阅读", "訪談閱讀", "インタビュー", "Interviews"][index]
        source = ["来源", "來源", "出典", "Source"][index]
        advanced = ["进阶外观与设置", "進階外觀與設定", "詳細設定と外観", "Advanced appearance"][index]
        customPalette = ["六色自定义", "六色自訂", "6色カスタマイズ", "Custom palette"][index]
        background = ["背景", "背景", "背景", "Background"][index]
        surface = ["卡片", "卡片", "カード", "Surface"][index]
        text = ["主文字", "主文字", "本文", "Text"][index]
        muted = ["次要文字", "次要文字", "補助文字", "Secondary text"][index]
        accent = ["强调色", "強調色", "アクセント", "Accent"][index]
        outline = ["边框", "邊框", "境界線", "Outline"][index]
        contrast = ["文字与背景对比度过低", "文字與背景對比度過低", "コントラスト不足", "Low text contrast"][index]
        lyricsSize = ["歌词字号", "歌詞字級", "歌詞の文字サイズ", "Lyric font sizes"][index]
        original = ["原文", "原文", "原文", "Original"][index]
        translation = ["翻译", "翻譯", "翻訳", "Translation"][index]
        romaji = ["罗马音", "羅馬音", "ローマ字", "Romanization"][index]
        highlight = ["高亮色", "高亮色", "強調色", "Highlight color"][index]
        vertical = ["竖排歌词", "直排歌詞", "縦書き歌詞", "Vertical lyrics"][index]
        titleLanguage = ["歌曲标题语言", "歌曲標題語言", "曲名の言語", "Song title language"][index]
        follow = ["跟随界面", "跟隨介面", "画面に合わせる", "Follow interface"][index]
        japanese = ["日语", "日語", "日本語", "Japanese"][index]
        chinese = ["中文", "中文", "中国語", "Chinese"][index]
        english = ["英语", "英語", "英語", "English"][index]
        books = ["书册", "書冊", "ブック", "Books"][index]
        spines = ["书脊", "書脊", "背表紙", "Spines"][index]
        list = ["列表", "清單", "リスト", "List"][index]
        checkUpdate = ["检查更新", "檢查更新", "更新を確認", "Check for updates"][index]
        about = ["关于与反馈", "關於與意見回饋", "情報とフィードバック", "About & feedback"][index]
        latest = ["当前最新版本", "目前最新版本", "最新バージョン", "Latest release"][index]
        checkingUpdate = ["正在检查…", "正在檢查…", "確認中…", "Checking…"][index]
        upToDate = ["未发现更新", "未發現更新", "更新はありません", "No update available"][index]
        noPackage = ["暂无适用的安装包", "暫無適用的安裝包", "対応するパッケージがありません", "No compatible package yet"][index]
        downloadUpdate = ["下载更新", "下載更新", "更新をダウンロード", "Download update"][index]
        downloadingUpdate = ["正在下载并校验…", "正在下載並驗證…", "ダウンロードと検証中…", "Downloading and verifying…"][index]
        downloadFailed = ["下载或校验失败，请重新检查", "下載或驗證失敗，請重新檢查", "ダウンロードまたは検証に失敗しました。再確認してください", "Download or verification failed. Check again."][index]
        shareUpdate = ["保存或分享已校验的 IPA", "儲存或分享已驗證的 IPA", "検証済み IPA を保存・共有", "Save or share verified IPA"][index]
        ipaNotice = ["安装需要有效签名和匹配的设备授权。", "安裝需要有效簽章和相符的裝置授權。", "インストールには有効な署名とデバイスの許可が必要です。", "Installation requires valid signing and device authorization."][index]
        updateFailed = ["无法检查更新", "無法檢查更新", "更新を確認できません", "Unable to check for updates"][index]
        repo = ["项目仓库", "專案儲存庫", "リポジトリ", "Repository"][index]
        feedback = ["问题反馈", "問題回報", "フィードバック", "Report an issue"][index]
        credentialNote = ["账号凭据由设备安全存储管理。不要分享 Cookie。", "帳號憑證由裝置安全儲存管理。請勿分享 Cookie。", "認証情報は端末で管理されます。Cookieを共有しないでください。", "Credentials are managed on-device. Keep cookies private."][index]
        guide = ["使用引导", "使用引導", "使い方", "Guide"][index]
        guideText = ["导入音乐后，在作品目录浏览专辑。播放页可收藏歌词并制作分享卡，也可在曲库整理文件。", "匯入音樂後，在作品目錄瀏覽專輯。播放頁可收藏歌詞並製作分享卡，也可在曲庫整理檔案。", "音楽を読み込んで作品一覧を閲覧。再生画面で歌詞を保存・共有カードを作成でき、ライブラリで整理できます。", "Import music and browse releases. Save lyrics or make a share card from the player, and organize files in the library."][index]
        officialMv = ["官方 MV", "官方 MV", "公式 MV", "Official MV"][index]
        live = ["现场", "現場", "ライブ", "Live"][index]
        unclassified = ["待分类", "待分類", "未分類", "Unclassified"][index]
        category = ["分类", "分類", "分類", "Category"][index]
        rename = ["重命名", "重新命名", "名前を変更", "Rename"][index]
        onlineMv = ["在线 MV", "線上 MV", "オンライン MV", "Online MV"][index]
        bilibili = ["B 站", "B 站", "Bilibili", "Bilibili"][index]
        videoLink = ["视频链接或 BV 号", "影片連結或 BV 號", "動画URLまたはBV番号", "Video URL or BV ID"][index]
        videoLogin = ["登录 B 站","登入 B 站","Bilibili ログイン","Sign in to Bilibili"][index]
        danmaku = ["弹幕","彈幕","弾幕","Danmaku"][index]
        videoPart = ["分 P", "分 P", "パート", "Part"][index]
        reload = ["重载", "重新載入", "再読み込み", "Reload"][index]
        retry = ["重试", "重試", "再試行", "Retry"][index]
        allPlatforms = ["全平台", "全平台", "全プラットフォーム", "All"][index]
        searchingMv = ["正在检索/解析 MV…", "正在搜尋/解析 MV…", "MV を検索/取得中…", "Searching/resolving MV…"][index]
        openVideo = ["观看", "觀看", "視聴", "Watch"][index]
        invalidLink = ["链接无效", "連結無效", "リンクが無効", "Invalid link"][index]
        fullscreen = ["全屏", "全螢幕", "全画面", "Fullscreen"][index]
        coverOnly = ["仅显示封面", "僅顯示封面", "カバー表示", "Cover only"][index]
        together = ["网易云一起听", "網易雲一起聽", "NetEase 一緒に聴く", "NetEase Listen Together"][index]
        room = ["房间", "房間", "ルーム", "Room"][index]
        roomQueue = ["房间歌单", "房間歌單", "ルームの曲リスト", "Room playlist"][index]
        roomQueueFull = ["歌单已满（最多 80 首）", "歌單已滿（最多 80 首）", "上限80曲に達しました", "Playlist is full (80 tracks)"][index]
        roomTrackUnavailable = ["曲目信息暂不可用", "曲目資訊暫不可用", "曲情報を取得できません", "Track details unavailable"][index]
        lyricTools = ["歌词工具", "歌詞工具", "歌詞ツール", "Lyric tools"][index]
        playerTools = ["播放工具", "播放工具", "再生ツール", "Playback tools"][index]
        switchSource = ["切换音源", "切換音源", "音源を切り替える", "Switch source"][index]
        switchScene = ["切换播放场景", "切換播放場景", "再生シーンを切り替える", "Switch playback scene"][index]
        linkedMv = ["播放关联 MV", "播放關聯 MV", "関連 MV を再生", "Play linked MV"][index]
        searchLyrics = ["搜索在线歌词", "搜尋線上歌詞", "オンライン歌詞検索", "Search lyrics online"][index]
        bookmarkLine = ["收藏此句", "收藏此句", "この行を保存", "Bookmark this line"][index]
        createRoom = ["创建房间", "建立房間", "ルームを作成", "Create room"][index]
        joinRoom = ["加入房间", "加入房間", "ルームに参加", "Join room"][index]
        attachRoom = ["同步已有房间", "同步既有房間", "既存ルームに接続", "Attach existing room"][index]
        leaveRoom = ["退出房间", "離開房間", "ルームを退出", "Leave room"][index]
        invite = ["邀请链接", "邀請連結", "招待リンク", "Invitation"][index]
        members = ["房间成员", "房間成員", "参加者", "Members"][index]
        syncPlaylist = ["同步播放队列", "同步播放佇列", "キューを同期", "Sync queue"][index]
        connecting = ["连接中", "連線中", "接続中", "Connecting"][index]
        reconnecting = ["重新连接中", "重新連線中", "再接続中", "Reconnecting"][index]
        togetherError = ["房间操作失败，请检查网易云登录和网络。", "房間操作失敗，請檢查網易雲登入和網路。", "操作に失敗しました。NetEaseのログインと通信を確認してください。", "Room operation failed. Check NetEase login and network."][index]
        togetherReady = ["已连接房间", "已連線房間", "ルームに接続済み", "Connected"][index]
        scene = ["沉浸场景", "沉浸場景", "没入シーン", "Immersive scenes"][index]
        window = ["蓝调夜色车窗", "藍調夜色車窗", "夜の車窓", "Night train window"][index]
        film = ["負け犬胶片", "負け犬膠片", "フィルム上映", "Film room"][index]
        ink = ["原稿墨流", "原稿墨流", "原稿のインク", "Ink manuscript"][index]
        moon = ["月步绘本", "月步繪本", "月夜の絵本", "Moonlit picture book"][index]
        fire = ["451 燃烧", "451 燃燒", "451 炎", "451 Fire"][index]
        reduceMotion = ["减少动态效果", "減少動態效果", "視覚効果を減らす", "Reduce motion"][index]
        next = ["下一张", "下一張", "次へ", "Next picture"][index]
    }
}
