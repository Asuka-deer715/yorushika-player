import Foundation

public struct AppStrings: Sendable {
    public let tabHome: String
    public let tabLibrary: String
    public let tabCatalog: String
    public let tabPlaylists: String
    public let tabSettings: String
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
    public let featuredReleases: String
    public let recentlyAdded: String
    public let catalogTitle: String
    public let catalogSubtitle: String
    public let viewList: String
    public let viewBookshelf: String
    public let playlistsTitle: String
    public let createPlaylist: String
    public let settingsTitle: String
    public let groupPlayback: String
    public let groupLyricsDisplay: String
    public let groupLocalLibrary: String
    public let groupAppearance: String
    public let themeEffects: String
    public let themeEffectsSubtitle: String
    public let languageTitle: String
    public let playbackScene: String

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
                bookmarksTitle: "留住的一句", featuredReleases: "夜鹿作品选集", recentlyAdded: "最近添加",
                catalogTitle: "夜鹿作品目录", catalogSubtitle: "支持列表与书架两种视图，本地曲目自动关联。",
                viewList: "列表", viewBookshelf: "书架",
                playlistsTitle: "个人歌单", createPlaylist: "新建歌单",
                settingsTitle: "设置", groupPlayback: "播放", groupLyricsDisplay: "歌词与显示",
                groupLocalLibrary: "本地曲库", groupAppearance: "外观与语言",
                themeEffects: "主题动态效果", themeEffectsSubtitle: "在背景呈现雨雾、樱花、星尘与墨韵动效。",
                languageTitle: "界面语言", playbackScene: "播放场景"
            )
        case .zhTW:
            return AppStrings(
                tabHome: "首頁", tabLibrary: "曲庫", tabCatalog: "作品", tabPlaylists: "歌單", tabSettings: "設定",
                homeTagline: "為喜歡的聲音留一個位置",
                homeHeroTitle: "讓故事，在旋律裡繼續",
                homeHeroSubtitle: "本地音樂優先，支援背景播放、三軌歌詞、物語畫廊、本地 MV 與線上三平台。",
                importAudio: "匯入本地音樂", favorites: "我喜歡",
                storyTimeline: "故事時間線", galleryTitle: "夜鹿畫廊", mvLibrary: "本地 MV", onlineSources: "線上三平台",
                bookmarksTitle: "留住的一句", featuredReleases: "夜鹿作品選集", recentlyAdded: "最近加入",
                catalogTitle: "夜鹿作品目錄", catalogSubtitle: "支援列表與書架檢視，本地曲目自動關聯。",
                viewList: "列表", viewBookshelf: "書架",
                playlistsTitle: "個人歌單", createPlaylist: "新增歌單",
                settingsTitle: "設定", groupPlayback: "播放", groupLyricsDisplay: "歌詞與顯示",
                groupLocalLibrary: "本地曲庫", groupAppearance: "外觀與語言",
                themeEffects: "主題動態效果", themeEffectsSubtitle: "在背景呈現雨霧、櫻花、星塵與墨韻動效。",
                languageTitle: "介面語言", playbackScene: "播放場景"
            )
        case .ja:
            return AppStrings(
                tabHome: "ホーム", tabLibrary: "曲庫", tabCatalog: "作品", tabPlaylists: "プレイリスト", tabSettings: "設定",
                homeTagline: "好きな音のために、ひとつの場所を",
                homeHeroTitle: "物語は、旋律の中で続く",
                homeHeroSubtitle: "ローカル音源優先。3トラック歌詞、物語年表、ギャラリー、ローカルMV、オンライン3音源対応。",
                importAudio: "音源を追加", favorites: "お気に入り",
                storyTimeline: "物語年表", galleryTitle: "ギャラリー", mvLibrary: "ローカル MV", onlineSources: "オンライン音源",
                bookmarksTitle: "留めた一行", featuredReleases: "ヨルシカ作品選集", recentlyAdded: "最近追加した曲",
                catalogTitle: "ヨルシカ作品目録", catalogSubtitle: "リストと本棚表示を切り替えられます。",
                viewList: "リスト", viewBookshelf: "本棚",
                playlistsTitle: "プレイリスト", createPlaylist: "新規作成",
                settingsTitle: "設定", groupPlayback: "再生", groupLyricsDisplay: "歌詞と表示",
                groupLocalLibrary: "ローカル曲庫", groupAppearance: "外観と言語",
                themeEffects: "テーマ背景エフェクト", themeEffectsSubtitle: "雨粒・桜吹雪・月光・墨の粒子を表示します。",
                languageTitle: "表示言語", playbackScene: "再生シーン"
            )
        case .en:
            return AppStrings(
                tabHome: "Home", tabLibrary: "Library", tabCatalog: "Catalog", tabPlaylists: "Playlists", tabSettings: "Settings",
                homeTagline: "A quiet place for the songs you keep",
                homeHeroTitle: "Let the story live in melody",
                homeHeroSubtitle: "Local-first playback with 3-track lyrics, story timeline, gallery, local MV & multi-source online streaming.",
                importAudio: "Import Audio", favorites: "Favorites",
                storyTimeline: "Story", galleryTitle: "Gallery", mvLibrary: "Local MV", onlineSources: "Online Sources",
                bookmarksTitle: "Saved Line", featuredReleases: "Yorushika Discography", recentlyAdded: "Recently Added",
                catalogTitle: "Yorushika Catalog", catalogSubtitle: "Browse releases in list or bookshelf view.",
                viewList: "List", viewBookshelf: "Bookshelf",
                playlistsTitle: "Playlists", createPlaylist: "New Playlist",
                settingsTitle: "Settings", groupPlayback: "Playback", groupLyricsDisplay: "Lyrics & Display",
                groupLocalLibrary: "Local Library", groupAppearance: "Appearance & Language",
                themeEffects: "Ambient Theme Effects", themeEffectsSubtitle: "Render rain, sakura petals, moonlight dust, and ink atmosphere.",
                languageTitle: "Language", playbackScene: "Scene"
            )
        }
    }
}
