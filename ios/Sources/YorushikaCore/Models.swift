import Foundation

/// 在线播放音质档位（自动向下兼容降级，无 VIP 时回退至最高可用音质）。
public enum AudioQuality: String, CaseIterable, Codable, Sendable {
    case standard
    case high
    case lossless

    public var label: String {
        switch self {
        case .standard: return "标准"
        case .high: return "高品质"
        case .lossless: return "无损"
        }
    }
}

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
    case charcoalDark
    case sakuraSpring
    case moonlightDark
    case makeinu
    case manuscript
    case tsuki
    case fire451

    public var id: String { rawValue }

    public var isHiddenUntilUnlocked: Bool { self == .fire451 }

    public var previewHexColors: [UInt32] {
        switch self {
        case .rainCappuccino: return [0xF7F0E5, 0xE5EEED, 0x86563B, 0x3E494B]
        case .paperLight: return [0xF5F5F1, 0xFFFFFF, 0x356D8B, 0x202C35]
        case .charcoalDark: return [0x1C1D20, 0x26282C, 0xC9B18B, 0xEEEAE3]
        case .sakuraSpring: return [0xE9DED8, 0xD8C5C2, 0x873B53, 0x302D34]
        case .moonlightDark: return [0x192630, 0x233540, 0x97C8CF, 0xE5ECEB]
        case .makeinu: return [0xF2ECE2, 0xE8DFD1, 0xA66336, 0x231C17]
        case .manuscript: return [0xDFD7D2, 0xEBE4E0, 0x8E4C5C, 0x24272C]
        case .tsuki: return [0x0E1D42, 0x152857, 0xF3E4A2, 0xF4ECD4]
        case .fire451: return [0x120E0F, 0x1D1618, 0xE64A4F, 0xECE7DF]
        }
    }

    public var label: String {
        switch self {
        case .rainCappuccino: return "Rain with Cappuccino"
        case .paperLight: return "暖白 · Paper"
        case .charcoalDark: return "柔黑 · Charcoal"
        case .sakuraSpring: return "春泥棒 · 春日樱色"
        case .moonlightDark: return "蓝调夜色 · Blue Hour"
        case .makeinu: return "負け犬にアンコールはいらない"
        case .manuscript: return "原稿墨流 · 手书文字流"
        case .tsuki: return "月を歩いている"
        case .fire451: return "451 · 紙が燃える温度"
        }
    }

    public var subtitle: String {
        switch self {
        case .rainCappuccino: return "浅色 · 奶咖雨雾"
        case .paperLight: return "浅色 · 温暖信纸"
        case .charcoalDark: return "深色 · 炭墨微光"
        case .sakuraSpring: return "浅色 · 柔粉花瓣"
        case .moonlightDark: return "深色 · 静谧夜色"
        case .makeinu: return "浅色 · 复古胶片"
        case .manuscript: return "浅色 · 素宣稿纸"
        case .tsuki: return "深色 · 月夜童话"
        case .fire451: return "隐藏 · 灼焰书页"
        }
    }
}

public enum SeekThumbPreset: String, CaseIterable, Codable, Identifiable, Sendable {
    case defaultDot
    case yorushikaMark
    case sakuraPetal
    case crescentMoon
    case vinyl

    public var id: String { rawValue }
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
    case collabN
    case collabS
    case other

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .all: return "全部"
        case .band: return "ヨルシカ"
        case .nbuna: return "n-buna"
        case .suis: return "suis"
        case .collabN: return "合作曲(n)"
        case .collabS: return "合作曲(s)"
        case .other: return "其他"
        }
    }
}

public enum GalleryRoom: String, CaseIterable, Codable, Identifiable, Sendable {
    case favorites
    case fanart
    case officialCovers
    case collaborations
    case exhibitions

    public var id: String { rawValue }
}

public enum BookshelfCategory: String, CaseIterable, Codable, Identifiable, Sendable {
    case all
    case foreign
    case japan
    case poetry

    public var id: String { rawValue }
}

public enum BookshelfViewMode: String, CaseIterable, Codable, Sendable {
    case cards
    case spines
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
    case search
    case profile
    case personalStories
    case interviews
    case advanced
    case together
    case immersive

    public var id: String { rawValue }
}

public enum QrLoginMode: String, Codable, Equatable, Sendable {
    case `default`
    case wechat
}

public enum MemberStatus: String, Codable, Equatable, Sendable {
    case yes
    case no
    case unknown
}

public enum OnlinePlaylistCategory: String, Codable, Equatable, Sendable {
    case liked
    case created
    case collected
}

public enum OnlineLinkPlatform: String, Codable, Equatable, Sendable {
    case netease
    case qq
    case bilibili
}

public struct SavedOnlineLink: Identifiable, Codable, Equatable, Sendable {
    public let key: String
    public let platform: OnlineLinkPlatform
    public let remoteId: String
    public let url: String
    public var title: String
    public let part: Int
    public let addedAt: Date

    public var id: String { key }

    public init(
        key: String,
        platform: OnlineLinkPlatform,
        remoteId: String,
        url: String,
        title: String,
        part: Int = 1,
        addedAt: Date = Date()
    ) {
        self.key = key
        self.platform = platform
        self.remoteId = remoteId
        self.url = url
        self.title = title
        self.part = part
        self.addedAt = addedAt
    }
}

public struct CustomHomeCover: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public let imagePath: String
    public var title: String

    public init(id: String = UUID().uuidString, imagePath: String, title: String = "") {
        self.id = id
        self.imagePath = imagePath
        self.title = title
    }
}

public struct FolderImportReport: Equatable, Sendable {
    public let scanning: Bool
    public let importedCount: Int
    public let duplicateCount: Int
    public let failedCount: Int
    public let failedFolders: [String]

    public init(
        scanning: Bool = false,
        importedCount: Int = 0,
        duplicateCount: Int = 0,
        failedCount: Int = 0,
        failedFolders: [String] = []
    ) {
        self.scanning = scanning
        self.importedCount = importedCount
        self.duplicateCount = duplicateCount
        self.failedCount = failedCount
        self.failedFolders = failedFolders
    }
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
    case timeline = "时间线"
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
    public var memberStatus: MemberStatus
    public var statusError: String
    public var statusCheckedAt: Date?

    public init(
        platform: OnlinePlatform,
        connected: Bool = false,
        nickname: String = "",
        customApiBaseUrl: String = "",
        hasMemberHint: Bool = false,
        memberStatus: MemberStatus = .unknown,
        statusError: String = "",
        statusCheckedAt: Date? = nil
    ) {
        self.platform = platform
        self.connected = connected
        self.nickname = nickname
        self.customApiBaseUrl = customApiBaseUrl
        self.hasMemberHint = hasMemberHint
        self.memberStatus = memberStatus
        self.statusError = statusError
        self.statusCheckedAt = statusCheckedAt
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
    public let category: OnlinePlaylistCategory

    public init(
        id: String,
        platform: OnlinePlatform,
        remoteId: String,
        name: String,
        creator: String = "",
        coverUrl: String = "",
        trackCount: Int = 0,
        tracks: [OnlineTrack] = [],
        category: OnlinePlaylistCategory = .created
    ) {
        self.id = id
        self.platform = platform
        self.remoteId = remoteId
        self.name = name
        self.creator = creator
        self.coverUrl = coverUrl
        self.trackCount = trackCount
        self.tracks = tracks
        self.category = category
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
        category = try c.decodeIfPresent(OnlinePlaylistCategory.self, forKey: .category) ?? .created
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
    public var mode: QrLoginMode

    public init(
        id: String = UUID().uuidString,
        platform: OnlinePlatform,
        sessionKey: String = "",
        qrUrl: String = "",
        qrImageBase64: String = "",
        extraToken: String = "",
        status: QrLoginStatus = .loading,
        message: String = "",
        nickname: String = "",
        mode: QrLoginMode = .default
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
        self.mode = mode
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

    public let words: [LyricWord]?

    public init(id: String = UUID().uuidString, timeSeconds: Double?, text: String, words: [LyricWord]? = nil) {
        self.words = words?.isEmpty == true ? nil : words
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

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        trackId = try c.decode(String.self, forKey: .trackId)
        offsetSeconds = try c.decodeIfPresent(Double.self, forKey: .offsetSeconds) ?? 0
        rawLrc = try c.decodeIfPresent(String.self, forKey: .rawLrc) ?? ""
        rawTranslation = try c.decodeIfPresent(String.self, forKey: .rawTranslation) ?? ""
        rawRomaji = try c.decodeIfPresent(String.self, forKey: .rawRomaji) ?? ""
        func restore(_ key: CodingKeys, _ raw: String) throws -> [LyricLine] {
            guard let stored = try c.decodeIfPresent([LyricLine].self, forKey: key) else { return LyricsParser.parse(raw) }
            return LyricsParser.upgradeWordTimings(stored, raw: raw)
        }
        lines = try restore(.lines, rawLrc)
        translationLines = try restore(.translationLines, rawTranslation)
        romajiLines = try restore(.romajiLines, rawRomaji)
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

public struct StorySourceLink: Hashable, Codable, Sendable {
    public let label: String
    public let url: String

    public init(label: String, url: String) {
        self.label = label
        self.url = url
    }
}

public struct StoryChapter: Identifiable, Hashable, Sendable {
    public let id: String
    public let era: String
    public let title: String
    public let subtitle: String
    public let summary: String
    public let additionalNote: String
    public let cautionNote: String
    public let letterExcerpt: String
    public let releaseId: String
    public let keyTracks: [String]
    public let sourceLinks: [StorySourceLink]

    public init(
        id: String,
        era: String,
        title: String,
        subtitle: String,
        summary: String,
        additionalNote: String = "",
        cautionNote: String = "",
        letterExcerpt: String,
        releaseId: String,
        keyTracks: [String],
        sourceLinks: [StorySourceLink] = []
    ) {
        self.id = id
        self.era = era
        self.title = title
        self.subtitle = subtitle
        self.summary = summary
        self.additionalNote = additionalNote
        self.cautionNote = cautionNote
        self.letterExcerpt = letterExcerpt
        self.releaseId = releaseId
        self.keyTracks = keyTracks
        self.sourceLinks = sourceLinks
    }
}

public struct StoryUnlockRecord: Codable, Equatable, Sendable {
    public let chapterId: String
    public let unlockedAt: String
    public let triggerSongTitle: String

    public init(chapterId: String, unlockedAt: String, triggerSongTitle: String) {
        self.chapterId = chapterId
        self.unlockedAt = unlockedAt
        self.triggerSongTitle = triggerSongTitle
    }
}

public struct BookshelfEntry: Identifiable, Hashable, Sendable {
    public let id: String
    public let no: String
    public let category: BookshelfCategory
    public let bookTitle: String
    public let originalTitle: String
    public let author: String
    public let songTitle: String
    public let albumTitle: String
    public let releaseId: String
    public let spineColorHex: String
    public let lyricExcerpt: String
    public let synopsis: String
    public let coverUrl: String

    public init(
        id: String,
        no: String,
        category: BookshelfCategory,
        bookTitle: String,
        originalTitle: String,
        author: String,
        songTitle: String,
        albumTitle: String,
        releaseId: String,
        spineColorHex: String,
        lyricExcerpt: String,
        synopsis: String,
        coverUrl: String = ""
    ) {
        self.id = id
        self.no = no
        self.category = category
        self.bookTitle = bookTitle
        self.originalTitle = originalTitle
        self.author = author
        self.songTitle = songTitle
        self.albumTitle = albumTitle
        self.releaseId = releaseId
        self.spineColorHex = spineColorHex
        self.lyricExcerpt = lyricExcerpt
        self.synopsis = synopsis
        self.coverUrl = coverUrl
    }
}

public struct GalleryItem: Identifiable, Codable, Equatable, Sendable {
    public let id: String
    public var title: String
    public let subtitle: String
    public let category: String
    public let room: GalleryRoom
    public let coverAssetName: String?
    public let localImagePath: String?
    public let remoteUrl: String
    public let releaseId: String?
    public let linkedTrackTitle: String
    public let credit: String
    public let sourceUrl: String
    public var favorite: Bool

    public init(
        id: String = UUID().uuidString,
        title: String,
        subtitle: String,
        category: String,
        room: GalleryRoom = .officialCovers,
        coverAssetName: String? = nil,
        localImagePath: String? = nil,
        remoteUrl: String = "",
        releaseId: String? = nil,
        linkedTrackTitle: String = "",
        credit: String = "",
        sourceUrl: String = "",
        favorite: Bool = false
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.category = category
        self.room = room
        self.coverAssetName = coverAssetName
        self.localImagePath = localImagePath
        self.remoteUrl = remoteUrl
        self.releaseId = releaseId
        self.linkedTrackTitle = linkedTrackTitle
        self.credit = credit
        self.sourceUrl = sourceUrl
        self.favorite = favorite
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decode(String.self, forKey: .title)
        subtitle = try c.decodeIfPresent(String.self, forKey: .subtitle) ?? ""
        category = try c.decodeIfPresent(String.self, forKey: .category) ?? ""
        localImagePath = try c.decodeIfPresent(String.self, forKey: .localImagePath)
        room = try c.decodeIfPresent(GalleryRoom.self, forKey: .room) ?? ((localImagePath != nil) ? .fanart : .officialCovers)
        coverAssetName = try c.decodeIfPresent(String.self, forKey: .coverAssetName)
        remoteUrl = try c.decodeIfPresent(String.self, forKey: .remoteUrl) ?? ""
        releaseId = try c.decodeIfPresent(String.self, forKey: .releaseId)
        linkedTrackTitle = try c.decodeIfPresent(String.self, forKey: .linkedTrackTitle) ?? ""
        credit = try c.decodeIfPresent(String.self, forKey: .credit) ?? ""
        sourceUrl = try c.decodeIfPresent(String.self, forKey: .sourceUrl) ?? ""
        favorite = try c.decodeIfPresent(Bool.self, forKey: .favorite) ?? false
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
    public let coverUrl: String

    public init(
        id: Int,
        title: String,
        artist: String,
        album: String,
        durationSeconds: Int,
        syncedLrc: String,
        plainLyrics: String,
        translationLrc: String = "",
        romajiLrc: String = "",
        coverUrl: String = ""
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
        self.coverUrl = coverUrl
    }
}

public struct YorushikaRelease: Identifiable, Hashable, Sendable {
    public let id: String
    public let title: String
    public let romaji: String
    public let year: String
    public let releaseDate: String
    public let kind: String
    public let category: ReleaseCategory
    public let description: String
    public let coverAssetName: String
    public let coverUrl: String
    public let artist: String
    public let credit: String
    public let sourceUrl: String
    public let tracks: [String]

    public init(
        id: String,
        title: String,
        romaji: String,
        year: String,
        releaseDate: String? = nil,
        kind: String,
        category: ReleaseCategory = .band,
        description: String,
        coverAssetName: String,
        coverUrl: String = "",
        artist: String = "ヨルシカ",
        credit: String = "",
        sourceUrl: String = "",
        tracks: [String]
    ) {
        self.id = id
        self.title = title
        self.romaji = romaji
        self.year = year
        self.releaseDate = releaseDate ?? year
        self.kind = kind
        self.category = category
        self.description = description
        self.coverAssetName = coverAssetName
        self.coverUrl = coverUrl
        self.artist = artist
        self.credit = credit
        self.sourceUrl = sourceUrl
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
    public var storyUnlockRecords: [String: StoryUnlockRecord]
    public var theme451Unlocked: Bool
    public var galleryItems: [GalleryItem]
    public var favoriteReleaseIds: [String]
    public var manualCatalogAssignments: [String: String]
    public var catalogExclusions: [String]
    public var catalogTrackMvLinks: [String: String]
    public var mvItems: [MvItem]
    public var themePreset: ThemePreset
    public var seekThumbPreset: SeekThumbPreset
    public var seekPlayedColorHex: String
    public var seekRemainingColorHex: String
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
    public var defaultArtistPrefix: String
    public var homeCoverCarouselEnabled: Bool
    public var hiddenHomeCoverIds: [String]
    public var customHomeCovers: [CustomHomeCover]
    public var userAvatarPath: String
    public var userDisplayName: String
    public var savedOnlineLinks: [SavedOnlineLink]
    public var creative: CreativeState

    public init(
        tracks: [MediaTrack] = [],
        playlists: [Playlist] = [],
        lyricsByTrackId: [String: LyricsData] = [:],
        lyricsByTitleCache: [String: LyricsData] = [:],
        bookmarks: [LyricBookmark] = [],
        unlockedChapterIds: [String] = [],
        storyUnlockRecords: [String: StoryUnlockRecord] = [:],
        theme451Unlocked: Bool = false,
        galleryItems: [GalleryItem] = StoryData.defaultOfficialGallery,
        favoriteReleaseIds: [String] = [],
        manualCatalogAssignments: [String: String] = [:],
        catalogExclusions: [String] = [],
        catalogTrackMvLinks: [String: String] = [:],
        mvItems: [MvItem] = [],
        themePreset: ThemePreset = .rainCappuccino,
        seekThumbPreset: SeekThumbPreset = .defaultDot,
        seekPlayedColorHex: String = "",
        seekRemainingColorHex: String = "",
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
        lastQueueIds: [String] = [],
        defaultArtistPrefix: String = "ヨルシカ",
        homeCoverCarouselEnabled: Bool = true,
        hiddenHomeCoverIds: [String] = [],
        customHomeCovers: [CustomHomeCover] = [],
        userAvatarPath: String = "",
        userDisplayName: String = "Yorushika",
        savedOnlineLinks: [SavedOnlineLink] = [],
        creative: CreativeState = CreativeState()
    ) {
        self.tracks = tracks
        self.playlists = playlists
        self.lyricsByTrackId = lyricsByTrackId
        self.lyricsByTitleCache = lyricsByTitleCache
        self.bookmarks = bookmarks
        self.unlockedChapterIds = unlockedChapterIds
        self.storyUnlockRecords = storyUnlockRecords
        self.theme451Unlocked = theme451Unlocked
        self.galleryItems = galleryItems
        self.favoriteReleaseIds = favoriteReleaseIds
        self.manualCatalogAssignments = manualCatalogAssignments
        self.catalogExclusions = catalogExclusions
        self.catalogTrackMvLinks = catalogTrackMvLinks
        self.mvItems = mvItems
        self.themePreset = themePreset
        self.seekThumbPreset = seekThumbPreset
        self.seekPlayedColorHex = seekPlayedColorHex
        self.seekRemainingColorHex = seekRemainingColorHex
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
        self.defaultArtistPrefix = defaultArtistPrefix
        self.homeCoverCarouselEnabled = homeCoverCarouselEnabled
        self.hiddenHomeCoverIds = hiddenHomeCoverIds
        self.customHomeCovers = customHomeCovers
        self.userAvatarPath = userAvatarPath
        self.userDisplayName = userDisplayName
        self.savedOnlineLinks = savedOnlineLinks
        self.creative = creative
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        tracks = try c.decodeIfPresent([MediaTrack].self, forKey: .tracks) ?? []
        playlists = try c.decodeIfPresent([Playlist].self, forKey: .playlists) ?? []
        lyricsByTrackId = try c.decodeIfPresent([String: LyricsData].self, forKey: .lyricsByTrackId) ?? [:]
        lyricsByTitleCache = try c.decodeIfPresent([String: LyricsData].self, forKey: .lyricsByTitleCache) ?? [:]
        bookmarks = try c.decodeIfPresent([LyricBookmark].self, forKey: .bookmarks) ?? []
        unlockedChapterIds = try c.decodeIfPresent([String].self, forKey: .unlockedChapterIds) ?? []
        storyUnlockRecords = try c.decodeIfPresent([String: StoryUnlockRecord].self, forKey: .storyUnlockRecords) ?? [:]
        theme451Unlocked = try c.decodeIfPresent(Bool.self, forKey: .theme451Unlocked) ?? false
        galleryItems = try c.decodeIfPresent([GalleryItem].self, forKey: .galleryItems) ?? StoryData.defaultOfficialGallery
        favoriteReleaseIds = try c.decodeIfPresent([String].self, forKey: .favoriteReleaseIds) ?? []
        manualCatalogAssignments = try c.decodeIfPresent([String: String].self, forKey: .manualCatalogAssignments) ?? [:]
        catalogExclusions = try c.decodeIfPresent([String].self, forKey: .catalogExclusions) ?? []
        catalogTrackMvLinks = try c.decodeIfPresent([String: String].self, forKey: .catalogTrackMvLinks) ?? [:]
        mvItems = try c.decodeIfPresent([MvItem].self, forKey: .mvItems) ?? []
        themePreset = try c.decodeIfPresent(ThemePreset.self, forKey: .themePreset) ?? .rainCappuccino
        seekThumbPreset = try c.decodeIfPresent(SeekThumbPreset.self, forKey: .seekThumbPreset) ?? .defaultDot
        seekPlayedColorHex = try c.decodeIfPresent(String.self, forKey: .seekPlayedColorHex) ?? ""
        seekRemainingColorHex = try c.decodeIfPresent(String.self, forKey: .seekRemainingColorHex) ?? ""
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
        defaultArtistPrefix = try c.decodeIfPresent(String.self, forKey: .defaultArtistPrefix) ?? "ヨルシカ"
        homeCoverCarouselEnabled = try c.decodeIfPresent(Bool.self, forKey: .homeCoverCarouselEnabled) ?? true
        hiddenHomeCoverIds = try c.decodeIfPresent([String].self, forKey: .hiddenHomeCoverIds) ?? []
        customHomeCovers = try c.decodeIfPresent([CustomHomeCover].self, forKey: .customHomeCovers) ?? []
        userAvatarPath = try c.decodeIfPresent(String.self, forKey: .userAvatarPath) ?? ""
        userDisplayName = try c.decodeIfPresent(String.self, forKey: .userDisplayName) ?? "Yorushika"
        savedOnlineLinks = try c.decodeIfPresent([SavedOnlineLink].self, forKey: .savedOnlineLinks) ?? []
        creative = try c.decodeIfPresent(CreativeState.self, forKey: .creative) ?? CreativeState()
    }
}
