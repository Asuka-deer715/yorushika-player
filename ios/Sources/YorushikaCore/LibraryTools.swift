import Foundation

public enum LibrarySortMode: CaseIterable, Sendable { case `default`, name, plays }
public enum FileStateFilter: CaseIterable, Sendable { case all, ok, missing }
public enum CollectionScope: Sendable { case band, all }
public enum GreetingSlot: Sendable { case lateNight, morning, noon, afternoon, evening }

public struct MissingReleaseGroup: Equatable, Sendable {
    public let releaseId: String
    public let releaseTitle: String
    public var tracks: [String]
}

public struct CollectionProgress: Equatable, Sendable {
    public let collected: Int
    public let total: Int
    public let missingByRelease: [MissingReleaseGroup]
    public var remaining: Int { max(0, total - collected) }
    public var percent: Int { total > 0 ? Int((100 * Double(collected) / Double(total)).rounded()) : 0 }
}

public struct FileInfo: Sendable {
    public let title: String
    public var path: String
    public var codec = ""
    public var sampleRateHz = 0
    public var channelCount = 0
    public var bitDepth = 0
    public var bitrateKbps = 0
    public var durationSeconds: Double = 0
    public var sizeBytes: Int64 = 0

    /// Derived from the audio track itself, independent of the requested quality.
    public var playbackFormatLabel: String? {
        var parts: [String] = []
        switch codec.lowercased() {
        case ".mp3", "mp3": parts.append("MP3")
        case "aac", "aach", "aacp": parts.append("AAC")
        case "lpcm": parts.append("PCM")
        case "flac", "alac", "opus", "vorbis": parts.append(codec.uppercased())
        default: break
        }
        if sampleRateHz > 0 { parts.append("\(sampleRateHz) Hz") }
        if bitrateKbps > 0 { parts.append("≈\(bitrateKbps) kbps") }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    public init(title: String, path: String) {
        self.title = title
        self.path = path
    }
}

private func fold(_ text: String) -> String {
    text.precomposedStringWithCompatibilityMapping.lowercased()
}

private func matches(_ track: MediaTrack, _ q: String) -> Bool {
    q.isEmpty || fold(track.title).contains(q) || fold(track.artist).contains(q) || fold(track.album).contains(q)
}

public enum LibraryTools {
    public static func removeTrackNumber(_ name: String) -> String {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let stripped = clean.replacingOccurrences(
            of: #"^\d{1,2}(?:\s*[.、_-]\s*|\s+)(?=[^\d\s])"#,
            with: "",
            options: .regularExpression
        )
        return stripped.isEmpty ? clean : stripped
    }

    public static func cleanImportedTitle(_ fileName: String) -> String {
        let name = fileName.trimmingCharacters(in: .whitespacesAndNewlines)
        let extPattern = #"\.(?:flac|m4a|mp3|ogg|wav|opus|aac|alac|ape|wma)$"#
        let withoutExt: String
        if let range = name.range(of: extPattern, options: [.regularExpression, .caseInsensitive]) {
            withoutExt = String(name[..<range.lowerBound]).trimmingCharacters(in: .whitespacesAndNewlines)
        } else {
            withoutExt = name
        }
        let stripped = removeTrackNumber(withoutExt)
        return stripped.isEmpty ? withoutExt : stripped
    }

    public static func filterAndSort(
        _ tracks: [MediaTrack], query: String, favoritesOnly: Bool, fileState: FileStateFilter,
        missingIds: Set<String>, sort: LibrarySortMode
    ) -> [MediaTrack] {
        let q = fold(query.trimmingCharacters(in: .whitespacesAndNewlines))
        let filtered = tracks.filter { track in
            (!favoritesOnly || track.liked) &&
            (fileState == .all || missingIds.contains(track.id) == (fileState == .missing)) &&
            matches(track, q)
        }
        switch sort {
        case .default: return filtered
        case .name: return filtered.sorted { fold($0.title).utf16.lexicographicallyPrecedes(fold($1.title).utf16) }
        case .plays: return filtered.sorted { $0.playCount > $1.playCount }
        }
    }

    public static func collectionProgress(
        _ tracks: [MediaTrack], scope: CollectionScope, missingIds: Set<String>,
        manualAssignments: [String: String] = [:], exclusions: Set<String> = []
    ) -> CollectionProgress {
        let usable = tracks.filter { !missingIds.contains($0.id) && !$0.filePath.hasPrefix("online://") }
        // Bound expensive catalog matching to plausible titles, including manual overrides.
        let byTitle = Dictionary(grouping: usable) { CatalogData.normalizeKey(CatalogData.stripTrackDecorations($0.title)) }
        let assigned = Set(usable.compactMap { manualAssignments[$0.id] })
        var slots: [(key: String, release: YorushikaRelease, title: String)] = []
        var seen = Set<String>()
        var collected = Set<String>()
        for release in CatalogData.releases where scope == .all || release.category == .band {
            for slot in release.tracks {
                let key = release.category.rawValue + ":" + CatalogData.normalizeKey(slot)
                if seen.insert(key).inserted { slots.append((key, release, slot)) }
                let manual = assigned.contains(CatalogData.assignmentKey(releaseId: release.id, trackTitle: slot))
                let matched = manual || CatalogData.slotKeys(release.id, slot).contains { title in
                    guard let candidates = byTitle[title] else { return false }
                    return !CatalogData.matchingTracks(tracks: candidates, release: release, trackTitle: slot,
                        manualAssignments: manualAssignments, exclusions: exclusions).isEmpty
                }
                if matched { collected.insert(key) }
            }
        }
        var groups: [MissingReleaseGroup] = []
        for slot in slots where !collected.contains(slot.key) {
            if groups.last?.releaseId != slot.release.id {
                groups.append(MissingReleaseGroup(releaseId: slot.release.id, releaseTitle: slot.release.title, tracks: []))
            }
            groups[groups.count - 1].tracks.append(CatalogData.displayCatalogTitle(slot.title))
        }
        return CollectionProgress(collected: collected.count, total: slots.count, missingByRelease: groups)
    }
}

public struct LocalSearchHit: Identifiable, Sendable {
    public let track: MediaTrack
    public let missing: Bool
    public var id: String { track.id }
}

public enum GlobalSearch {
    public static let pageSize = 20

    public struct NextPage: Sendable {
        public let query: String
        public let number: Int
        public let sources: [OnlinePlatform]
    }

    public static func nextPage(query: String, page: Int, order: [OnlinePlatform], lists: [[OnlineTrack]],
                                previous: [OnlineTrack]) -> NextPage? {
        let seen = Set(previous.map(\.id))
        let more = zip(order, lists).compactMap { source, songs -> OnlinePlatform? in
            guard songs.count >= pageSize, songs.contains(where: { !seen.contains($0.id) }) else { return nil }
            return source
        }
        return more.isEmpty ? nil : NextPage(query: query, number: page + 1, sources: more)
    }

    public static let localLimit = 8
    public static let catalogLimit = 5
    public static let onlineLimit = 12
    public static let debounceMs = 320

    public static func history(_ entries: [String]) -> [String] {
        var seen = Set<String>()
        var results = [String]()
        for entry in entries {
            let q = entry.split(whereSeparator: \.isWhitespace).joined(separator: " ")
            guard !q.isEmpty, q.utf16.count <= 200, seen.insert(fold(q)).inserted else { continue }
            results.append(q)
            if results.count == 8 { break }
        }
        return results
    }

    public static func local(_ tracks: [MediaTrack], query: String, missingIds: Set<String>, full: Bool = false) -> [LocalSearchHit] {
        let q = fold(query.trimmingCharacters(in: .whitespacesAndNewlines))
        guard !q.isEmpty else { return [] }
        let key = CatalogData.normalizeKey(query)
        let aliases = CatalogData.titleKeys(query)
        var hits: [LocalSearchHit] = []
        for track in tracks where !track.filePath.hasPrefix("online://") {
            let clean = CatalogData.normalizeKey(CatalogData.stripTrackDecorations(track.title))
            if matches(track, q) || (!key.isEmpty && (CatalogData.normalizeKey(track.title).contains(key)
                || clean.contains(key) || aliases.contains(clean))) {
                hits.append(LocalSearchHit(track: track, missing: missingIds.contains(track.id)))
                if !full && hits.count == localLimit { break }
            }
        }
        return hits
    }

    public static func catalog(_ query: String, full: Bool = false) -> [YorushikaRelease] {
        let key = CatalogData.normalizeKey(query)
        guard !key.isEmpty else { return [] }
        return Array(CatalogData.releases.lazy.filter { release in
            CatalogData.albumKeys(release).contains { $0.contains(key) } ||
                CatalogData.normalizeKey(release.artist).contains(key) ||
                (release.category == .band && ["yorushika", "夜鹿"].contains(key)) ||
                release.tracks.contains { slot in CatalogData.slotKeys(release.id, slot).contains { $0.contains(key) } }
        }.prefix(full ? Int.max : catalogLimit))
    }

    public static func balancedOnline(_ lists: [[OnlineTrack]]) -> [OnlineTrack] {
        let quota = onlineLimit / max(1, lists.count)
        return mergeOnline(lists.map { Array($0.prefix(quota)) } + lists.map { Array($0.dropFirst(quota)) })
    }

    public static func mergeOnline(_ lists: [[OnlineTrack]]) -> [OnlineTrack] {
        var seen = Set<String>()
        var result: [OnlineTrack] = []
        for track in lists.joined() where seen.insert(track.id).inserted {
            result.append(track)
            if result.count == onlineLimit { break }
        }
        return result
    }
}

public enum HomeTools {
    public static let quoteRotateMs = 8_000
    public static let defaultQuoteText = "花ももう終わる"
    public static let defaultQuoteTrack = "春泥棒"
    public static let defaultQuoteTime = "03:15"
    public static let defaultQuoteReleaseId = "creation"

    public static func greetingSlot(_ hour: Int) -> GreetingSlot {
        switch hour {
        case ..<5: return .lateNight
        case ..<11: return .morning
        case ..<14: return .noon
        case ..<18: return .afternoon
        default: return .evening
        }
    }

    public static func formatDate(_ date: Date, language: AppLanguage) -> String {
        let formatter = DateFormatter()
        let locale: String
        switch language {
        case .zhCN: locale = "zh_CN"
        case .zhTW: locale = "zh_TW"
        case .ja: locale = "ja_JP"
        case .en: locale = "en_US"
        }
        formatter.locale = Locale(identifier: locale)
        formatter.dateFormat = language == .en ? "EEEE, MMMM d" : "M月d日 EEEE"
        return formatter.string(from: date)
    }

    public static func nextQuoteIndex(_ current: Int, count: Int) -> Int {
        count <= 1 ? 0 : (current + 1) % count
    }

    public static func formatQuoteTime(_ ms: Int) -> String {
        let total = max(0, ms / 1000)
        return String(format: "%02d:%02d", total / 60, total % 60)
    }
}
