import Foundation

public enum PlaybackMode: String, CaseIterable, Codable, Sendable {
    case sequential
    case repeatAll
    case repeatOne
    case shuffle

    public var label: String {
        switch self {
        case .sequential: return "顺序播放"
        case .repeatAll: return "列表循环"
        case .repeatOne: return "单曲循环"
        case .shuffle: return "随机播放"
        }
    }

    public var systemImage: String {
        switch self {
        case .sequential: return "arrow.right"
        case .repeatAll: return "repeat"
        case .repeatOne: return "repeat.1"
        case .shuffle: return "shuffle"
        }
    }

    public func next() -> PlaybackMode {
        let all = Self.allCases
        let idx = all.firstIndex(of: self) ?? 0
        return all[(idx + 1) % all.count]
    }
}

public enum ThemePreset: String, CaseIterable, Codable, Identifiable, Sendable {
    case rainCappuccino
    case paperLight
    case moonlightDark
    case sakuraSpring

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .rainCappuccino: return "Rain with Cappuccino"
        case .paperLight: return "稿纸晨雾"
        case .moonlightDark: return "月光海"
        case .sakuraSpring: return "春日樱色"
        }
    }

    public var subtitle: String {
        switch self {
        case .rainCappuccino: return "浅色 · 奶咖雨雾"
        case .paperLight: return "浅色 · 温暖信纸"
        case .moonlightDark: return "深色 · 静谧夜色"
        case .sakuraSpring: return "浅色 · 柔粉花瓣"
        }
    }
}

public enum PortraitDefaultPage: String, CaseIterable, Codable, Sendable {
    case auto = "自动"
    case cover = "封面"
    case lyrics = "歌词"

    public func next() -> PortraitDefaultPage {
        let all = Self.allCases
        let idx = all.firstIndex(of: self) ?? 0
        return all[(idx + 1) % all.count]
    }
}

public enum LyricFontScale: String, CaseIterable, Codable, Sendable {
    case compact = "紧凑"
    case standard = "标准"
    case large = "较大"

    public func next() -> LyricFontScale {
        let all = Self.allCases
        let idx = all.firstIndex(of: self) ?? 0
        return all[(idx + 1) % all.count]
    }
}

public enum AppTab: String, CaseIterable, Identifiable, Hashable, Sendable {
    case home
    case library
    case catalog
    case playlists
    case settings

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .home: return "首页"
        case .library: return "曲库"
        case .catalog: return "作品"
        case .playlists: return "歌单"
        case .settings: return "设置"
        }
    }

    public var systemImage: String {
        switch self {
        case .home: return "house"
        case .library: return "music.note.list"
        case .catalog: return "opticaldisc"
        case .playlists: return "text.badge.plus"
        case .settings: return "gearshape"
        }
    }
}

public enum ReleaseCategory: String, CaseIterable, Codable, Identifiable, Sendable {
    case all
    case band
    case nbuna
    case suis
    case collab

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .all: return "全部"
        case .band: return "ヨルシカ"
        case .nbuna: return "n-buna"
        case .suis: return "suis"
        case .collab: return "合作"
        }
    }
}

public enum LyricTrackType: String, CaseIterable, Codable, Sendable {
    case original = "原文"
    case translation = "翻译"
    case romaji = "罗马音"
}

public enum SecondaryDestination: String, Identifiable, Hashable, Sendable {
    case story
    case gallery
    case bookmarks
    case mv
    case online

    public var id: String { rawValue }
}

public enum AppLanguage: String, CaseIterable, Codable, Identifiable, Sendable {
    case zhCN
    case zhTW
    case ja
    case en

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .zhCN: return "简体中文"
        case .zhTW: return "繁體中文"
        case .ja: return "日本語"
        case .en: return "English"
        }
    }
}

public enum PlaybackScene: String, CaseIterable, Codable, Identifiable, Sendable {
    case minimal
    case rain
    case sakura
    case moonlight
    case spectrum

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .minimal: return "极简封面"
        case .rain: return "雨窗咖啡"
        case .sakura: return "春日樱花"
        case .moonlight: return "月光星尘"
        case .spectrum: return "律动频谱"
        }
    }

    public func next() -> PlaybackScene {
        let all = Self.allCases
        let idx = all.firstIndex(of: self) ?? 0
        return all[(idx + 1) % all.count]
    }
}

public enum CatalogViewMode: String, CaseIterable, Codable, Sendable {
    case list = "列表"
    case bookshelf = "书架"
}

public enum PlaylistSortMode: String, CaseIterable, Codable, Identifiable, Sendable {
    case custom
    case addedAsc
    case addedDesc

    public var id: String { rawValue }
}

public enum OnlinePlatform: String, CaseIterable, Codable, Identifiable, Hashable, Sendable {
    case netease
    case qq
    case kugou

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .netease: return "网易云音乐"
        case .qq: return "QQ 音乐"
        case .kugou: return "酷狗音乐"
        }
    }

    public var shortLabel: String {
        switch self {
        case .netease: return "网易云"
        case .qq: return "QQ"
        case .kugou: return "酷狗"
        }
    }
}

public struct OnlineAccountState: Codable, Equatable, Sendable {
    public let platform: OnlinePlatform
    public var connected: Bool
    public var nickname: String
    public var customApiBaseUrl: String
    public var hasMemberHint: Bool

    public init(
        platform: OnlinePlatform,
        connected: Bool = false,
        nickname: String = "",
        customApiBaseUrl: String = "",
        hasMemberHint: Bool = false
    ) {
        self.platform = platform
        self.connected = connected
        self.nickname = nickname
        self.customApiBaseUrl = customApiBaseUrl
        self.hasMemberHint = hasMemberHint
    }
}

public struct OnlineTrack: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let platform: OnlinePlatform
    public let remoteId: String
    public let title: String
    public let artist: String
    public let album: String
    public let durationSeconds: Double
    public let streamUrl: String
    public let coverUrl: String
    public let feeLimited: Bool

    public init(
        id: String,
        platform: OnlinePlatform,
        remoteId: String,
        title: String,
        artist: String,
        album: String = "",
        durationSeconds: Double = 240,
        streamUrl: String = "",
        coverUrl: String = "",
        feeLimited: Bool = false
    ) {
        self.id = id
        self.platform = platform
        self.remoteId = remoteId
        self.title = title
        self.artist = artist
        self.album = album
        self.durationSeconds = durationSeconds
        self.streamUrl = streamUrl
        self.coverUrl = coverUrl
        self.feeLimited = feeLimited
    }
}

public struct OnlinePlaylistSummary: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let platform: OnlinePlatform
    public let remoteId: String
    public let name: String
    public let creator: String
    public let coverUrl: String
    public let trackCount: Int
    public let tracks: [OnlineTrack]

    public init(
        id: String,
        platform: OnlinePlatform,
        remoteId: String,
        name: String,
        creator: String = "",
        coverUrl: String = "",
        trackCount: Int = 0,
        tracks: [OnlineTrack] = []
    ) {
        self.id = id
        self.platform = platform
        self.remoteId = remoteId
        self.name = name
        self.creator = creator
        self.coverUrl = coverUrl
        self.trackCount = trackCount
        self.tracks = tracks
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        platform = try c.decode(OnlinePlatform.self, forKey: .platform)
        remoteId = try c.decode(String.self, forKey: .remoteId)
        name = try c.decode(String.self, forKey: .name)
        creator = try c.decodeIfPresent(String.self, forKey: .creator) ?? ""
        coverUrl = try c.decodeIfPresent(String.self, forKey: .coverUrl) ?? ""
        trackCount = try c.decodeIfPresent(Int.self, forKey: .trackCount) ?? 0
        tracks = try c.decodeIfPresent([OnlineTrack].self, forKey: .tracks) ?? []
    }
}

public struct OnlineTrackLyrics: Equatable, Sendable {
    public let lrc: String
    public let translationLrc: String
    public let romajiLrc: String

    public var isEmpty: Bool {
        lrc.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
            translationLrc.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
            romajiLrc.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    public init(lrc: String = "", translationLrc: String = "", romajiLrc: String = "") {
        self.lrc = lrc
        self.translationLrc = translationLrc
        self.romajiLrc = romajiLrc
    }
}

public struct OnlinePlaybackResolution: Equatable, Sendable {
    public let track: OnlineTrack
    public let resolvedPlatform: OnlinePlatform
    public let streamUrl: String
    public let fallbackFrom: OnlinePlatform?

    public init(
        track: OnlineTrack,
        resolvedPlatform: OnlinePlatform,
        streamUrl: String,
        fallbackFrom: OnlinePlatform? = nil
    ) {
        self.track = track
        self.resolvedPlatform = resolvedPlatform
        self.streamUrl = streamUrl
        self.fallbackFrom = fallbackFrom
    }
}

public enum QrLoginStatus: String, Equatable, Sendable {
    case loading
    case waitingScan
    case scannedConfirm
    case confirmed
    case expired
    case error
}

public struct QrLoginSession: Identifiable, Equatable, Sendable {
    public let id: String
    public let platform: OnlinePlatform
    public let sessionKey: String
    public let qrUrl: String
    public let qrImageBase64: String
    public let extraToken: String
    public var status: QrLoginStatus
    public var message: String
    public var nickname: String

    public init(
        id: String = UUID().uuidString,
        platform: OnlinePlatform,
        sessionKey: String = "",
        qrUrl: String = "",
        qrImageBase64: String = "",
        extraToken: String = "",
        status: QrLoginStatus = .loading,
        message: String = "",
        nickname: String = ""
    ) {
        self.id = id
        self.platform = platform
        self.sessionKey = sessionKey
        self.qrUrl = qrUrl
        self.qrImageBase64 = qrImageBase64
        self.extraToken = extraToken
        self.status = status
        self.message = message
        self.nickname = nickname
    }
}

public struct QrPollResult: Equatable, Sendable {
    public let status: QrLoginStatus
    public let cookie: String
    public let nickname: String
    public let message: String

    public init(
        status: QrLoginStatus,
        cookie: String = "",
        nickname: String = "",
        message: String = ""
    ) {
        self.status = status
        self.cookie = cookie
        self.nickname = nickname
        self.message = message
    }
}

public struct MediaTrack: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public var title: String
    public var artist: String
    public var album: String
    public var filePath: String
    public var bookmarkData: Data?
    public var durationSeconds: Double
    public var liked: Bool
    public var releaseId: String?
    public var coverUrl: String
    public var addedAt: Date
    public var playCount: Int
    public var lastPlayedAt: Date?

    public init(
        id: String = UUID().uuidString,
        title: String,
        artist: String = "ヨルシカ",
        album: String = "",
        filePath: String,
        bookmarkData: Data? = nil,
        durationSeconds: Double = 240,
        liked: Bool = false,
        releaseId: String? = nil,
        coverUrl: String = "",
        addedAt: Date = Date(),
        playCount: Int = 0,
        lastPlayedAt: Date? = nil
    ) {
        self.id = id
        self.title = title
        self.artist = artist
        self.album = album
        self.filePath = filePath
        self.bookmarkData = bookmarkData
        self.durationSeconds = durationSeconds
        self.liked = liked
        self.releaseId = releaseId
        self.coverUrl = coverUrl
        self.addedAt = addedAt
        self.playCount = playCount
        self.lastPlayedAt = lastPlayedAt
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decode(String.self, forKey: .title)
        artist = try c.decodeIfPresent(String.self, forKey: .artist) ?? "ヨルシカ"
        album = try c.decodeIfPresent(String.self, forKey: .album) ?? ""
        filePath = try c.decode(String.self, forKey: .filePath)
        bookmarkData = try c.decodeIfPresent(Data.self, forKey: .bookmarkData)
        durationSeconds = try c.decodeIfPresent(Double.self, forKey: .durationSeconds) ?? 240
        liked = try c.decodeIfPresent(Bool.self, forKey: .liked) ?? false
        releaseId = try c.decodeIfPresent(String.self, forKey: .releaseId)
        coverUrl = try c.decodeIfPresent(String.self, forKey: .coverUrl) ?? ""
        addedAt = try c.decodeIfPresent(Date.self, forKey: .addedAt) ?? Date()
        playCount = try c.decodeIfPresent(Int.self, forKey: .playCount) ?? 0
        lastPlayedAt = try c.decodeIfPresent(Date.self, forKey: .lastPlayedAt)
    }
}

public struct Playlist: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public var name: String
    public var description: String
    public var trackIds: [String]
    public var coverUrl: String
    public var createdAt: Date

    public init(
        id: String = UUID().uuidString,
        name: String,
        description: String = "",
        trackIds: [String] = [],
        coverUrl: String = "",
        createdAt: Date = Date()
    ) {
        self.id = id
        self.name = name
        self.description = description
        self.trackIds = trackIds
        self.coverUrl = coverUrl
        self.createdAt = createdAt
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        description = try c.decodeIfPresent(String.self, forKey: .description) ?? ""
        trackIds = try c.decodeIfPresent([String].self, forKey: .trackIds) ?? []
        coverUrl = try c.decodeIfPresent(String.self, forKey: .coverUrl) ?? ""
        createdAt = try c.decodeIfPresent(Date.self, forKey: .createdAt) ?? Date()
    }
}

public struct LyricLine: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let timeSeconds: Double?
    public let text: String

    public init(id: String = UUID().uuidString, timeSeconds: Double?, text: String) {
        self.id = id
        self.timeSeconds = timeSeconds
        self.text = text
    }
}

public struct LyricsData: Codable, Equatable, Sendable {
    public let trackId: String
    public var offsetSeconds: Double
    public var rawLrc: String
    public var lines: [LyricLine]
    public var rawTranslation: String
    public var translationLines: [LyricLine]
    public var rawRomaji: String
    public var romajiLines: [LyricLine]

    public init(
        trackId: String,
        offsetSeconds: Double = 0,
        rawLrc: String = "",
        lines: [LyricLine] = [],
        rawTranslation: String = "",
        translationLines: [LyricLine] = [],
        rawRomaji: String = "",
        romajiLines: [LyricLine] = []
    ) {
        self.trackId = trackId
        self.offsetSeconds = offsetSeconds
        self.rawLrc = rawLrc
        self.lines = lines
        self.rawTranslation = rawTranslation
        self.translationLines = translationLines
        self.rawRomaji = rawRomaji
        self.romajiLines = romajiLines
    }
}

public struct LyricBookmark: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let trackId: String
    public let trackTitle: String
    public let artist: String
    public let lineText: String
    public let timeSeconds: Double
    public let createdAt: Date

    public init(
        id: String = UUID().uuidString,
        trackId: String,
        trackTitle: String,
        artist: String,
        lineText: String,
        timeSeconds: Double,
        createdAt: Date = Date()
    ) {
        self.id = id
        self.trackId = trackId
        self.trackTitle = trackTitle
        self.artist = artist
        self.lineText = lineText
        self.timeSeconds = timeSeconds
        self.createdAt = createdAt
    }
}

public struct StoryChapter: Identifiable, Hashable, Sendable {
    public let id: String
    public let era: String
    public let title: String
    public let subtitle: String
    public let summary: String
    public let letterExcerpt: String
    public let releaseId: String
    public let keyTracks: [String]

    public init(
        id: String,
        era: String,
        title: String,
        subtitle: String,
        summary: String,
        letterExcerpt: String,
        releaseId: String,
        keyTracks: [String]
    ) {
        self.id = id
        self.era = era
        self.title = title
        self.subtitle = subtitle
        self.summary = summary
        self.letterExcerpt = letterExcerpt
        self.releaseId = releaseId
        self.keyTracks = keyTracks
    }
}

public struct GalleryItem: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let title: String
    public let subtitle: String
    public let category: String
    public let coverAssetName: String?
    public let localImagePath: String?
    public let releaseId: String?
    public var favorite: Bool

    public init(
        id: String = UUID().uuidString,
        title: String,
        subtitle: String,
        category: String,
        coverAssetName: String? = nil,
        localImagePath: String? = nil,
        releaseId: String? = nil,
        favorite: Bool = false
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.category = category
        self.coverAssetName = coverAssetName
        self.localImagePath = localImagePath
        self.releaseId = releaseId
        self.favorite = favorite
    }
}

public struct MvItem: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let title: String
    public let filePath: String
    public var bookmarkData: Data?
    public var linkedTrackId: String?
    public let addedAt: Date
    public var lyricsOffsetSeconds: Double

    public init(
        id: String = UUID().uuidString,
        title: String,
        filePath: String,
        bookmarkData: Data? = nil,
        linkedTrackId: String? = nil,
        addedAt: Date = Date(),
        lyricsOffsetSeconds: Double = 0
    ) {
        self.id = id
        self.title = title
        self.filePath = filePath
        self.bookmarkData = bookmarkData
        self.linkedTrackId = linkedTrackId
        self.addedAt = addedAt
        self.lyricsOffsetSeconds = lyricsOffsetSeconds
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decode(String.self, forKey: .title)
        filePath = try c.decode(String.self, forKey: .filePath)
        bookmarkData = try c.decodeIfPresent(Data.self, forKey: .bookmarkData)
        linkedTrackId = try c.decodeIfPresent(String.self, forKey: .linkedTrackId)
        addedAt = try c.decodeIfPresent(Date.self, forKey: .addedAt) ?? Date()
        lyricsOffsetSeconds = try c.decodeIfPresent(Double.self, forKey: .lyricsOffsetSeconds) ?? 0
    }
}

public struct OnlineLyricCandidate: Identifiable, Equatable, Sendable {
    public let id: Int
    public let title: String
    public let artist: String
    public let album: String
    public let durationSeconds: Int
    public let syncedLrc: String
    public let plainLyrics: String
    public let translationLrc: String
    public let romajiLrc: String

    public init(
        id: Int,
        title: String,
        artist: String,
        album: String,
        durationSeconds: Int,
        syncedLrc: String,
        plainLyrics: String,
        translationLrc: String = "",
        romajiLrc: String = ""
    ) {
        self.id = id
        self.title = title
        self.artist = artist
        self.album = album
        self.durationSeconds = durationSeconds
        self.syncedLrc = syncedLrc
        self.plainLyrics = plainLyrics
        self.translationLrc = translationLrc
        self.romajiLrc = romajiLrc
    }
}

public struct YorushikaRelease: Identifiable, Hashable, Sendable {
    public let id: String
    public let title: String
    public let romaji: String
    public let year: String
    public let kind: String
    public let category: ReleaseCategory
    public let description: String
    public let coverAssetName: String
    public let tracks: [String]

    public init(
        id: String,
        title: String,
        romaji: String,
        year: String,
        kind: String,
        category: ReleaseCategory = .band,
        description: String,
        coverAssetName: String,
        tracks: [String]
    ) {
        self.id = id
        self.title = title
        self.romaji = romaji
        self.year = year
        self.kind = kind
        self.category = category
        self.description = description
        self.coverAssetName = coverAssetName
        self.tracks = tracks
    }
}

public struct PersistedAppState: Codable, Equatable, Sendable {
    public var tracks: [MediaTrack]
    public var playlists: [Playlist]
    public var lyricsByTrackId: [String: LyricsData]
    public var lyricsByTitleCache: [String: LyricsData]
    public var bookmarks: [LyricBookmark]
    public var unlockedChapterIds: [String]
    public var galleryItems: [GalleryItem]
    public var mvItems: [MvItem]
    public var themePreset: ThemePreset
    public var appLanguage: AppLanguage
    public var themeEffectsEnabled: Bool
    public var playbackScene: PlaybackScene
    public var catalogViewMode: CatalogViewMode
    public var sourcePriority: [OnlinePlatform]
    public var respectUserSourceOrder: Bool
    public var playbackMode: PlaybackMode
    public var rememberProgress: Bool
    public var portraitDefaultPage: PortraitDefaultPage
    public var lyricFontScale: LyricFontScale
    public var showLyrics: Bool
    public var showTranslation: Bool
    public var showRomaji: Bool
    public var volume: Float
    public var muted: Bool
    public var lastPositiveVolume: Float
    public var lastTrackId: String?
    public var lastPositionSeconds: Double
    public var lastQueueIds: [String]

    public init(
        tracks: [MediaTrack] = [],
        playlists: [Playlist] = [],
        lyricsByTrackId: [String: LyricsData] = [:],
        lyricsByTitleCache: [String: LyricsData] = [:],
        bookmarks: [LyricBookmark] = [],
        unlockedChapterIds: [String] = [],
        galleryItems: [GalleryItem] = StoryData.defaultOfficialGallery,
        mvItems: [MvItem] = [],
        themePreset: ThemePreset = .rainCappuccino,
        appLanguage: AppLanguage = .zhCN,
        themeEffectsEnabled: Bool = true,
        playbackScene: PlaybackScene = .rain,
        catalogViewMode: CatalogViewMode = .list,
        sourcePriority: [OnlinePlatform] = [.netease, .qq, .kugou],
        respectUserSourceOrder: Bool = true,
        playbackMode: PlaybackMode = .repeatAll,
        rememberProgress: Bool = true,
        portraitDefaultPage: PortraitDefaultPage = .auto,
        lyricFontScale: LyricFontScale = .standard,
        showLyrics: Bool = true,
        showTranslation: Bool = true,
        showRomaji: Bool = true,
        volume: Float = 0.75,
        muted: Bool = false,
        lastPositiveVolume: Float = 0.75,
        lastTrackId: String? = nil,
        lastPositionSeconds: Double = 0,
        lastQueueIds: [String] = []
    ) {
        self.tracks = tracks
        self.playlists = playlists
        self.lyricsByTrackId = lyricsByTrackId
        self.lyricsByTitleCache = lyricsByTitleCache
        self.bookmarks = bookmarks
        self.unlockedChapterIds = unlockedChapterIds
        self.galleryItems = galleryItems
        self.mvItems = mvItems
        self.themePreset = themePreset
        self.appLanguage = appLanguage
        self.themeEffectsEnabled = themeEffectsEnabled
        self.playbackScene = playbackScene
        self.catalogViewMode = catalogViewMode
        self.sourcePriority = sourcePriority
        self.respectUserSourceOrder = respectUserSourceOrder
        self.playbackMode = playbackMode
        self.rememberProgress = rememberProgress
        self.portraitDefaultPage = portraitDefaultPage
        self.lyricFontScale = lyricFontScale
        self.showLyrics = showLyrics
        self.showTranslation = showTranslation
        self.showRomaji = showRomaji
        self.volume = volume
        self.muted = muted
        self.lastPositiveVolume = lastPositiveVolume
        self.lastTrackId = lastTrackId
        self.lastPositionSeconds = lastPositionSeconds
        self.lastQueueIds = lastQueueIds
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        tracks = try c.decodeIfPresent([MediaTrack].self, forKey: .tracks) ?? []
        playlists = try c.decodeIfPresent([Playlist].self, forKey: .playlists) ?? []
        lyricsByTrackId = try c.decodeIfPresent([String: LyricsData].self, forKey: .lyricsByTrackId) ?? [:]
        lyricsByTitleCache = try c.decodeIfPresent([String: LyricsData].self, forKey: .lyricsByTitleCache) ?? [:]
        bookmarks = try c.decodeIfPresent([LyricBookmark].self, forKey: .bookmarks) ?? []
        unlockedChapterIds = try c.decodeIfPresent([String].self, forKey: .unlockedChapterIds) ?? []
        galleryItems = try c.decodeIfPresent([GalleryItem].self, forKey: .galleryItems) ?? StoryData.defaultOfficialGallery
        mvItems = try c.decodeIfPresent([MvItem].self, forKey: .mvItems) ?? []
        themePreset = try c.decodeIfPresent(ThemePreset.self, forKey: .themePreset) ?? .rainCappuccino
        appLanguage = try c.decodeIfPresent(AppLanguage.self, forKey: .appLanguage) ?? .zhCN
        themeEffectsEnabled = try c.decodeIfPresent(Bool.self, forKey: .themeEffectsEnabled) ?? true
        playbackScene = try c.decodeIfPresent(PlaybackScene.self, forKey: .playbackScene) ?? .rain
        catalogViewMode = try c.decodeIfPresent(CatalogViewMode.self, forKey: .catalogViewMode) ?? .list
        sourcePriority = try c.decodeIfPresent([OnlinePlatform].self, forKey: .sourcePriority) ?? [.netease, .qq, .kugou]
        respectUserSourceOrder = try c.decodeIfPresent(Bool.self, forKey: .respectUserSourceOrder) ?? true
        playbackMode = try c.decodeIfPresent(PlaybackMode.self, forKey: .playbackMode) ?? .repeatAll
        rememberProgress = try c.decodeIfPresent(Bool.self, forKey: .rememberProgress) ?? true
        portraitDefaultPage = try c.decodeIfPresent(PortraitDefaultPage.self, forKey: .portraitDefaultPage) ?? .auto
        lyricFontScale = try c.decodeIfPresent(LyricFontScale.self, forKey: .lyricFontScale) ?? .standard
        showLyrics = try c.decodeIfPresent(Bool.self, forKey: .showLyrics) ?? true
        showTranslation = try c.decodeIfPresent(Bool.self, forKey: .showTranslation) ?? true
        showRomaji = try c.decodeIfPresent(Bool.self, forKey: .showRomaji) ?? true
        volume = try c.decodeIfPresent(Float.self, forKey: .volume) ?? 0.75
        muted = try c.decodeIfPresent(Bool.self, forKey: .muted) ?? false
        lastPositiveVolume = try c.decodeIfPresent(Float.self, forKey: .lastPositiveVolume) ?? 0.75
        lastTrackId = try c.decodeIfPresent(String.self, forKey: .lastTrackId)
        lastPositionSeconds = try c.decodeIfPresent(Double.self, forKey: .lastPositionSeconds) ?? 0
        lastQueueIds = try c.decodeIfPresent([String].self, forKey: .lastQueueIds) ?? []
    }
}
