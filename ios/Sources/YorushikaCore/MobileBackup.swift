import Foundation

/// Shared with Android. Only library metadata and user preferences are serialized.
public struct MobileBackup: Codable, Sendable {
    public static let maxBytes = 8 * 1024 * 1024
    private struct Track: Codable, Sendable {
        let title, artist, album: String
        let liked: Bool
        let offset: Int
    }
    private struct ListEntry: Codable, Sendable {
        let name: String
        let tracks: [Int]
    }
    private struct Mark: Codable, Sendable {
        let track: Int
        let line: String
        let ms: Int
    }
    private let format: String
    private let tracks: [Track]
    private let lists: [ListEntry]
    private let marks: [Mark]
    private let favorites: [String]
    private let theme: String

    public init(tracks: [MediaTrack], playlists: [Playlist], bookmarks: [LyricBookmark], favorites: Set<String>,
                theme: ThemePreset, lyrics: [String: LyricsData]) {
        format = "yorushika.mobile.v1"
        let ids = Dictionary(tracks.enumerated().map { ($0.element.id, $0.offset) }, uniquingKeysWith: { first, _ in first })
        self.tracks = tracks.map {
            Track(title: $0.title, artist: $0.artist, album: $0.album, liked: $0.liked,
                  offset: Int(((lyrics[$0.id]?.offsetSeconds ?? 0) * 1000).rounded()))
        }
        lists = playlists.map { ListEntry(name: $0.name, tracks: $0.trackIds.compactMap { ids[$0] }) }
        marks = bookmarks.compactMap { mark in
            guard let ref = ids[mark.trackId] else { return nil }
            return Mark(track: ref, line: mark.lineText, ms: Int((mark.timeSeconds * 1000).rounded()))
        }
        self.favorites = favorites.sorted()
        self.theme = theme.rawValue.lowercased()
    }

    public struct Plan: Sendable {
        public let matched, total: Int
        public var likes: Set<String>
        public var offsets: [String: Double]
        public var lists: [Playlist] = []
        public var marks: [LyricBookmark] = []
        public let favorites: Set<String>
        public let theme: ThemePreset?
    }

    public static func preview(_ data: Data, library: [MediaTrack], playlists: [Playlist], bookmarks: [LyricBookmark]) throws -> Plan {
        guard data.count <= maxBytes else { throw CocoaError(.fileReadTooLarge) }
        let file = try JSONDecoder().decode(MobileBackup.self, from: data)
        guard file.format == "yorushika.mobile.v1" else { throw CocoaError(.fileReadCorruptFile) }
        func key(_ title: String, _ artist: String, _ album: String) -> [String] {
            [title, artist, album].map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
        }
        let lookup = Dictionary(grouping: library) { key($0.title, $0.artist, $0.album) }
        var mapped: [Int: MediaTrack] = [:]
        var likes = Set<String>()
        var offsets: [String: Double] = [:]
        let keys = file.tracks.map { key($0.title, $0.artist, $0.album) }
        let counts = Dictionary(keys.map { ($0, 1) }, uniquingKeysWith: +)
        for (idx, t) in file.tracks.enumerated() {
            let identity = keys[idx]
            guard !identity[0].isEmpty, counts[identity] == 1,
                  let hits = lookup[identity], hits.count == 1, let match = hits.first else { continue }
            mapped[idx] = match
            if t.liked && !match.liked { likes.insert(match.id) }
            if t.offset != 0 && (-600000...600000).contains(t.offset) { offsets[match.id] = Double(t.offset) / 1000 }
        }
        var plan = Plan(matched: mapped.count, total: file.tracks.count, likes: likes, offsets: offsets,
                        favorites: Set(file.favorites).intersection(CatalogData.releases.map(\.id)),
                        theme: ThemePreset.allCases.first { $0.rawValue.lowercased() == file.theme })
        var known = Set(playlists.map { [$0.name] + $0.trackIds })
        for list in file.lists {
            var seen = Set<String>()
            let ids = list.tracks.compactMap { mapped[$0]?.id }.filter { seen.insert($0).inserted }
            if !list.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && (!ids.isEmpty || list.tracks.isEmpty) && known.insert([list.name] + ids).inserted {
                plan.lists.append(Playlist(name: list.name, trackIds: ids))
            }
        }
        var saved = Set(bookmarks.map { [$0.trackId, String(Int(($0.timeSeconds * 1000).rounded())), $0.lineText] })
        for mark in file.marks {
            guard let t = mapped[mark.track], (0...86400000).contains(mark.ms),
                  saved.insert([t.id, String(mark.ms), mark.line]).inserted else { continue }
            plan.marks.append(LyricBookmark(trackId: t.id, trackTitle: t.title, artist: t.artist,
                                             lineText: mark.line, timeSeconds: Double(mark.ms) / 1000))
        }
        return plan
    }
}
