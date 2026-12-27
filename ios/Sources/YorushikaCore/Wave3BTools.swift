import Foundation

/**
 * Wave 3B core pure logic (1:1 parity with Android Wave3BTools.kt & desktop v0.1.8):
 * - 3B-1: FolderScannerTools
 * - 3B-2: HomeCarouselTools
 * - 3B-3: WechatQrParser
 * - 3B-4: OnlineTrackMatcher
 * - 3B-5: OnlineLinkParser
 */
public enum FolderScannerTools {
    public static let supportedExtensions: Set<String> = [
        "flac", "m4a", "mp3", "ogg", "wav", "opus", "aac", "alac", "ape", "wma"
    ]

    public static func isSupportedAudioFile(_ name: String) -> Bool {
        let ext = (name as NSString).pathExtension.lowercased()
        return supportedExtensions.contains(ext)
    }

    public static func naturalCompare(_ a: String, _ b: String) -> ComparisonResult {
        a.precomposedStringWithCompatibilityMapping.compare(
            b.precomposedStringWithCompatibilityMapping,
            options: [.numeric, .caseInsensitive]
        )
    }

    public static func parseArtistAndTitle(fileName: String, defaultArtistPrefix: String) -> (artist: String, title: String) {
        let trimmed = fileName.trimmingCharacters(in: .whitespacesAndNewlines)
        let extPattern = #"\.(?:flac|m4a|mp3|ogg|wav|opus|aac|alac|ape|wma)$"#
        let withoutExt: String
        if let range = trimmed.range(of: extPattern, options: [.regularExpression, .caseInsensitive]) {
            withoutExt = String(trimmed[..<range.lowerBound]).trimmingCharacters(in: .whitespacesAndNewlines)
        } else {
            withoutExt = trimmed
        }
        let noNoise = withoutExt
            .replacingOccurrences(of: #"\s*[\[（(【]\s*(?:\d{5,}|BV[0-9A-Za-z]{10})\s*[\]）)】]\s*$"#, with: "", options: [.regularExpression, .caseInsensitive])
            .replacingOccurrences(of: #"[_\s-]+(?:EG|MV|Official\s*MV|Official\s*Video)\s*$"#, with: "", options: [.regularExpression, .caseInsensitive])
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let cleaned = noNoise.isEmpty ? withoutExt : noNoise
        let base = LibraryTools.removeTrackNumber(cleaned)
        let fallbackArtist = defaultArtistPrefix.trimmingCharacters(in: .whitespacesAndNewlines)
        let defaultArtist = fallbackArtist.isEmpty ? "ヨルシカ" : fallbackArtist

        let patterns = [
            #"^(.+?)(?:\s+[-–—:：]\s*|\s*[-–—:：]\s+)(.+)$"#,
            #"^(ヨルシカ|夜鹿|yorushika|n-buna|nabuna|suis)[-–—:：](.+)$"#
        ]
        for pattern in patterns {
            if let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]),
               let match = regex.firstMatch(in: base, range: NSRange(base.startIndex..., in: base)),
               match.numberOfRanges >= 3,
               let r1 = Range(match.range(at: 1), in: base),
               let r2 = Range(match.range(at: 2), in: base) {
                let a = String(base[r1]).trimmingCharacters(in: .whitespacesAndNewlines)
                let t = LibraryTools.removeTrackNumber(String(base[r2]).trimmingCharacters(in: .whitespacesAndNewlines))
                if !a.isEmpty && !a.allSatisfy(\.isNumber) && !t.isEmpty {
                    return (a, t)
                }
            }
        }
        return (defaultArtist, base.isEmpty ? cleaned : base)
    }
}

public struct HomeCarouselSlide: Identifiable, Equatable, Sendable {
    public let id: String
    public let title: String
    public let subtitle: String
    public let coverAssetName: String?
    public let localImagePath: String
    public let remoteUrl: String
    public let releaseId: String?
    public let isOfficial: Bool

    public init(
        id: String,
        title: String,
        subtitle: String,
        coverAssetName: String? = nil,
        localImagePath: String = "",
        remoteUrl: String = "",
        releaseId: String? = nil,
        isOfficial: Bool = true
    ) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.coverAssetName = coverAssetName
        self.localImagePath = localImagePath
        self.remoteUrl = remoteUrl
        self.releaseId = releaseId
        self.isOfficial = isOfficial
    }
}

public enum HomeCarouselTools {
    public static let maxCustomCovers = 20
    public static let rotateIntervalMs = 7_000

    public static let officialFeaturedReleaseIds: [String] = [
        "second-person", "magic-lantern", "creation", "plagiarism", "elma", "dakara-boku-wa", "makeinu", "natsukusa"
    ]

    public static func buildSlides(
        hiddenIds: Set<String>,
        customCovers: [CustomHomeCover],
        officialLabel: String,
        customLabel: (Int) -> String
    ) -> [HomeCarouselSlide] {
        let official = officialFeaturedReleaseIds.compactMap { id -> HomeCarouselSlide? in
            guard !hiddenIds.contains(id), let rel = CatalogData.release(for: id) else { return nil }
            return HomeCarouselSlide(
                id: "official:\(id)",
                title: rel.title,
                subtitle: "\(rel.releaseDate) · \(officialLabel)",
                coverAssetName: rel.coverAssetName,
                remoteUrl: rel.coverUrl,
                releaseId: rel.id,
                isOfficial: true
            )
        }
        let custom = customCovers.enumerated().map { idx, item in
            HomeCarouselSlide(
                id: item.id,
                title: item.title.isEmpty ? customLabel(idx + 1) : item.title,
                subtitle: "",
                localImagePath: item.imagePath,
                isOfficial: false
            )
        }
        return official + custom
    }

    public static func moveCustomCover(_ list: [CustomHomeCover], id: String, delta: Int) -> [CustomHomeCover] {
        guard let from = list.firstIndex(where: { $0.id == id }) else { return list }
        let to = min(max(0, from + delta), list.count - 1)
        guard from != to else { return list }
        var copy = list
        let moved = copy.remove(at: from)
        copy.insert(moved, at: to)
        return copy
    }
}

public struct WechatQrPayload: Equatable, Sendable {
    public let uuid: String
    public let imageBase64: String
}

public struct WechatPollPayload: Equatable, Sendable {
    public let statusCode: Int
    public let code: String
}

public enum WechatQrParser {
    private static func firstGroup(_ pattern: String, in text: String) -> String? {
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
              match.numberOfRanges >= 2,
              let r = Range(match.range(at: 1), in: text) else { return nil }
        return String(text[r])
    }

    private static func matchesFull(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }

    public static func parsePoll(_ rawBody: String) -> WechatPollPayload {
        let trimmed = rawBody.trimmingCharacters(in: .whitespacesAndNewlines)
        let status: Int
        let codeRaw: String
        if trimmed.hasPrefix("{") {
            status = firstGroup(#""(?:wx_errcode|errcode)"\s*:\s*"?(\d+)"?"#, in: trimmed).flatMap(Int.init) ?? -1
            codeRaw = firstGroup(#""wx_code"\s*:\s*"([^"]*)""#, in: trimmed) ?? ""
        } else {
            status = firstGroup(#"(?:window\.)?wx_errcode\s*=\s*(\d+)"#, in: trimmed).flatMap(Int.init) ?? -1
            codeRaw = firstGroup(#"(?:window\.)?wx_code\s*=\s*['"]([A-Za-z0-9_-]{1,512})['"]"#, in: trimmed) ?? ""
        }
        let validCode = matchesFull(#"^[A-Za-z0-9_-]{1,512}$"#, codeRaw) ? codeRaw : ""
        return WechatPollPayload(statusCode: status, code: validCode)
    }

    public static func parseQrJson(_ rawJson: String) -> WechatQrPayload? {
        guard let uuid = firstGroup(#""uuid"\s*:\s*"([^"]+)""#, in: rawJson),
              let b64 = firstGroup(#""qrcodebase64"\s*:\s*"([^"]+)""#, in: rawJson) else { return nil }
        guard matchesFull(#"^[A-Za-z0-9_=-]{1,200}$"#, uuid),
              b64.count <= 500_000,
              matchesFull(#"^[A-Za-z0-9+/]+={0,2}$"#, b64),
              (b64.hasPrefix("/9j/") || b64.hasPrefix("iVBORw0KGgo")) else { return nil }
        return WechatQrPayload(uuid: uuid, imageBase64: b64)
    }

    public static func toQrLoginStatus(_ poll: WechatPollPayload) -> QrLoginStatus {
        switch poll.statusCode {
        case 408: return .waitingScan
        case 404: return .scannedConfirm
        case 402, 403: return .expired
        case 405: return poll.code.isEmpty ? .error : .confirmed
        default: return .error
        }
    }
}

public enum OnlineTrackMatcher {
    private static let unravel = "unravel (n-buna from ヨルシカ Remix Exhibition edit)"
    private static let ash = "ASH feat. Vaundy (n-buna from ヨルシカ Remix)"
    private static let pops = "ポップス"
    private static let qqAlbum = "だから僕は音楽を辞めた"
    private static let qqTitleMap: [String: String] = [
        "8/31": "8I31",
        "7/13": "7I13",
        "5/6": "5I6",
        "4/10": "4I10",
        "詩書きとコーヒー": "诗书きとコーヒー"
    ]
    private static let editionPatterns: [String] = [
        #"\blive\b|ライブ|现场|現場"#,
        #"\bremix\b|混音"#,
        #"\bacoustic\b|アコースティック|不插电"#,
        #"\b(?:instrumental|inst|karaoke)\b|伴奏|纯音乐|純音樂|純音楽|カラオケ|オフ[・\s-]*ボーカル|off[\s-]*vocal"#,
        #"\bcover\b|翻唱|カバー|翻彈|翻弹"#,
        #"\b(?:remaster(?:ed)?|re[ -]?record(?:ed|ing)?|edit)\b|重录|重錄|再録|再录"#
    ]

    private static func key(_ value: String) -> String {
        value.precomposedStringWithCompatibilityMapping
            .lowercased()
            .replacingOccurrences(of: #"[\s\p{P}\p{S}]+"#, with: "", options: .regularExpression)
    }

    private static func hasRegex(_ pattern: String, in text: String) -> Bool {
        text.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil
    }

    public static func canonicalArtist(_ value: String) -> String {
        let n = key(value)
        if n == "ナブナ" { return "nbuna" }
        if n == "tsubakifactory" { return "つばきファクトリー" }
        if n == "creephyp" { return "クリープハイプ" }
        if ["yorushika", "夜鹿", "ヨルシカ"].contains(n) { return "ヨルシカ" }
        if ["suis", "suisfromヨルシカ", "suisfromyorushika"].contains(n) { return "suis" }
        if ["初音未来", "初音未來", "初音ミク", "hatsunemiku"].contains(n) { return "初音ミク" }
        if n == key("TK from 凛として時雨") || n == key("TK from 凛冽时雨") { return key("TK from 凛として時雨") }
        return n
    }

    public static func splitArtists(_ value: String) -> [String] {
        value
            .components(separatedBy: CharacterSet(charactersIn: "/／、&,，×"))
            .map(canonicalArtist)
            .filter { !$0.isEmpty }
    }

    private static let shortEdit = #"\btv[\s.-]*(?:ver(?:sion)?\b|size\b|edit\b)|\bshort[\s.-]*(?:ver(?:sion)?\b|edit\b)|电视版|動畫版"#
    private static let narration = try! NSRegularExpression(pattern: #"^(.+?)\s*\((?:narr(?:ation)?\.?|旁白|ナレーション)(?:\s*:\s*|\s+)([^()]+)\)$"#, options: .caseInsensitive)
    private static let bilingual = try! NSRegularExpression(pattern: #"^([^()]*[^\x00-\x7F][^()]*)\s*\(([A-Za-z][A-Za-z0-9 .'-]*)\)$"#)

    private static func pair(_ pattern: NSRegularExpression, _ value: String) -> (String, String)? {
        let raw = value.precomposedStringWithCompatibilityMapping.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let m = pattern.firstMatch(in: raw, range: NSRange(raw.startIndex..., in: raw)),
              let a = Range(m.range(at: 1), in: raw), let b = Range(m.range(at: 2), in: raw) else { return nil }
        return (String(raw[a]).trimmingCharacters(in: .whitespaces), String(raw[b]).trimmingCharacters(in: .whitespaces))
    }

    private static func sameCredit(_ a: String, _ b: String) -> Bool {
        if canonicalArtist(a) == canonicalArtist(b) { return true }
        let left = pair(bilingual, a)?.0, right = pair(bilingual, b)?.0
        return (left == nil) != (right == nil) && canonicalArtist(left ?? a) == canonicalArtist(right ?? b)
    }

    private static func narratedMatch(_ track: OnlineTrack, _ wanted: (String, String), _ artist: String, _ album: String) -> Bool {
        let (song, person) = wanted
        let separators = CharacterSet(charactersIn: "/／、&,，×")
        let leads = artist.components(separatedBy: separators).filter { !key($0).isEmpty && !sameCredit($0, person) }
        let credits = track.artist.components(separatedBy: separators).filter { !key($0).isEmpty }
        guard !leads.isEmpty, leads.allSatisfy({ lead in credits.contains { sameCredit(lead, $0) } }),
              credits.allSatisfy({ name in sameCredit(name, person) || leads.contains { sameCredit($0, name) } }) else { return false }
        func names(_ album: String) -> Set<String> {
            let extra = pair(bilingual, album).map { [$0.0, $0.1] } ?? []
            return Set(([album] + extra).map(key).filter { !$0.isEmpty })
        }
        let sameAlbum = !names(album).isDisjoint(with: names(track.album))
        if !sameAlbum && !album.isEmpty && !track.album.isEmpty { return false }
        if let actual = pair(narration, track.title) {
            return key(actual.0) == key(song) && sameCredit(actual.1, person)
        }
        return sameAlbum && key(track.title) == key(song) && credits.contains { sameCredit($0, person) }
    }

    public static func editionTitleMatches(actual: String, album: String, wanted: String) -> Bool {
        let ka = key(actual)
        let kw = key(wanted)
        if ka == kw { return true }
        if CatalogData.sameSongTitle(actual, wanted) { return true }
        if key(album) == key(qqAlbum) && qqTitleMap.contains(where: { kw == key($0.key) && ka == key($0.value) }) { return true }
        if kw == key(pops) && ka == key("ポップス (Prod. n-buna from ヨルシカ)") { return true }
        if kw == key(ash) && ka == key("ASH (n-buna from ヨルシカ Remix)") { return true }
        return kw == key(unravel) && ka == "unravel" && key(album) == key(unravel)
    }

    public static func isUnwantedEdition(actualTitle: String, actualAlbum: String, wantedTitle: String, albumHint: String = "") -> Bool {
        let actualCombined = "\(actualTitle) \(actualAlbum)".precomposedStringWithCompatibilityMapping
        let wantedCombined = "\(wantedTitle) \(albumHint)".precomposedStringWithCompatibilityMapping
        if hasRegex(shortEdit, in: actualCombined) != hasRegex(shortEdit, in: wantedCombined) { return true }
        if hasRegex(#"(?:\bpiano\b|ピアノ|钢琴|鋼琴)"#, in: actualCombined) &&
            !hasRegex(#"(?:\bpiano\b|ピアノ|钢琴|鋼琴)"#, in: wantedCombined) { return true }
        if hasRegex(#"(?:game\s*(?:ver(?:sion)?\.?|edit)|ゲーム版|游戏版|遊戲版)"#, in: actualTitle) &&
            !hasRegex(#"(?:game\s*(?:ver(?:sion)?\.?|edit)|ゲーム版|游戏版|遊戲版)"#, in: wantedTitle) { return true }
        for pat in editionPatterns {
            if hasRegex(pat, in: actualCombined) != hasRegex(pat, in: pat == editionPatterns[3] ? wantedCombined : wantedTitle) { return true }
        }
        return false
    }

    public static func isDurationCompatible(actualSeconds: Double, expectedSeconds: Double) -> Bool {
        guard expectedSeconds > 45, actualSeconds > 0 else { return true }
        if actualSeconds <= 45 && expectedSeconds >= 90 { return false }
        return abs(actualSeconds - expectedSeconds) <= 55
    }

    public static func isTrialStream(
        returnedSeconds: Double,
        expectedSeconds: Double,
        hasFreeTrialInfo: Bool = false,
        isExplicitTryFlag: Bool = false
    ) -> Bool {
        if hasFreeTrialInfo || isExplicitTryFlag { return true }
        if returnedSeconds > 0 && returnedSeconds <= 45 && expectedSeconds >= 90 { return true }
        return false
    }

    public static func buildSearchQueries(title: String, artist: String, platform: OnlinePlatform) -> [String] {
        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanArtist = artist.trimmingCharacters(in: .whitespacesAndNewlines)
        var seen = Set<String>()
        var out: [String] = []
        func append(_ q: String) {
            let t = q.trimmingCharacters(in: .whitespacesAndNewlines)
            if !t.isEmpty && seen.insert(t).inserted { out.append(t) }
        }
        if (platform == .qq || (platform == .kugou && cleanTitle.contains("/"))) && canonicalArtist(cleanArtist) == "ヨルシカ", let qqTitle = qqTitleMap[cleanTitle] {
            append("\(qqTitle) \(cleanArtist)")
        }
        if key(cleanTitle) == key(unravel) {
            append("unravel n-buna")
        } else if key(cleanTitle) == key(ash) {
            append("ASH Nulbarich")
        } else {
            append(cleanArtist.isEmpty ? cleanTitle : "\(cleanTitle) \(cleanArtist)")
        }
        if let (short, _) = pair(narration, cleanTitle) { append(short) }
        if let canonical = CatalogData.releases.flatMap(\.tracks).first(where: { CatalogData.sameSongTitle($0, cleanTitle) }),
           key(canonical) != key(cleanTitle) {
            append(cleanArtist.isEmpty ? canonical : "\(canonical) \(cleanArtist)")
        }
        if !cleanArtist.isEmpty {
            append(cleanTitle)
        }
        return out
    }

    public static func recoveryTrackCandidates(
        _ tracks: [OnlineTrack],
        title: String,
        artist: String,
        albumHint: String = "",
        expectedSeconds: Double = 0
    ) -> [OnlineTrack] {
        let wantedArtists = splitArtists(artist)
        guard !wantedArtists.isEmpty else { return [] }
        let narrated = pair(narration, title)
        let editions = CatalogData.releases.filter { $0.tracks.contains { CatalogData.sameSongTitle($0, title) } }
        let requested = editions.filter { CatalogData.albumKeys($0).contains(CatalogData.normalizeKey(albumHint)) }
        let scoped = editions.contains { release in
            VerifiedEnglishTitles.recordings[release.id]?.keys.contains { CatalogData.sameSongTitle($0, title) } == true
        }
        let formalAlbums = Set(editions.filter { $0.tracks.count > 1 }.map { key($0.title) })
        var seen = Set<String>()
        let filtered = tracks.filter { track in
            guard seen.insert(track.id).inserted else { return false }
            guard isDurationCompatible(actualSeconds: track.durationSeconds, expectedSeconds: expectedSeconds) else { return false }
            if requested.count == 1, let release = requested.first, scoped || release.id.hasPrefix("band-advance-") {
                guard !track.album.isEmpty, CatalogData.matchReleaseId(trackTitle: track.title, album: track.album, artist: track.artist) == release.id else { return false }
                let aliases = VerifiedEnglishTitles.recordings[release.id]?.first { CatalogData.sameSongTitle($0.key, title) }?.value ?? []
                if aliases.contains(where: { key($0) == key(track.title) }) {
                    return wantedArtists.allSatisfy { splitArtists(track.artist).contains($0) }
                }
            }
            guard !isUnwantedEdition(actualTitle: track.title, actualAlbum: track.album, wantedTitle: title, albumHint: albumHint) else { return false }
            if let narrated { return narratedMatch(track, narrated, artist, albumHint) }
            let actualArtists = splitArtists(track.artist)
            if editionTitleMatches(actual: track.title, album: track.album, wanted: title) &&
                wantedArtists.allSatisfy({ actualArtists.contains($0) }) {
                return true
            }
            if let regex = try? NSRegularExpression(pattern: #"^(.+?)\s*[(\[（]?(?:feat\.?|ft\.?)\s+([^)）\]]+)[)\]）]?$"#, options: .caseInsensitive),
               let m = regex.firstMatch(in: title, range: NSRange(title.startIndex..., in: title)),
               m.numberOfRanges >= 3,
               let r1 = Range(m.range(at: 1), in: title),
               let r2 = Range(m.range(at: 2), in: title) {
                let baseTitle = String(title[r1]).trimmingCharacters(in: .whitespacesAndNewlines)
                let featArtists = splitArtists(String(title[r2]))
                return editionTitleMatches(actual: track.title, album: track.album, wanted: baseTitle) &&
                    wantedArtists.allSatisfy({ actualArtists.contains($0) }) &&
                    featArtists.allSatisfy({ actualArtists.contains($0) })
            }
            return false
        }
        let wantedAlbumKey = key(albumHint)
        func rank(_ track: OnlineTrack) -> Int {
            let ak = key(track.album)
            if !wantedAlbumKey.isEmpty && ak == wantedAlbumKey { return 0 }
            if formalAlbums.contains(ak) { return 1 }
            return hasRegex(#"精选|精選|best|greatest|compilation"#, in: track.album) ? 3 : 2
        }
        return filtered.sorted { rank($0) < rank($1) }
    }
}

public enum OnlineLinkParseResult: Equatable, Sendable {
    case success(SavedOnlineLink)
    case failure(String)
}

public enum OnlineLinkParser {
    private static func matchesFull(_ pattern: String, _ text: String) -> Bool {
        text.range(of: pattern, options: .regularExpression) != nil
    }

    public static func parse(_ input: String, customTitle: String = "") -> OnlineLinkParseResult {
        let value = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return .failure("请输入完整歌曲链接或 B 站 BV 号") }
        let titleOverride = customTitle.trimmingCharacters(in: .whitespacesAndNewlines)

        if matchesFull(#"^BV[0-9A-Za-z]{10}$"#, value) {
            return .success(SavedOnlineLink(
                key: "bilibili:\(value):1",
                platform: .bilibili,
                remoteId: value,
                url: "https://www.bilibili.com/video/\(value)",
                title: titleOverride.isEmpty ? value : titleOverride,
                part: 1
            ))
        }

        guard let components = URLComponents(string: value),
              let scheme = components.scheme?.lowercased(),
              (scheme == "http" || scheme == "https"),
              components.user == nil,
              components.password == nil,
              components.port == nil,
              let host = components.host?.lowercased() else {
            return .failure("请粘贴完整歌曲链接、B 站视频链接或 BV 号")
        }

        switch host {
        case "music.163.com", "www.music.163.com":
            let path: String
            let queryItems: [URLQueryItem]
            if let frag = components.fragment, frag.hasPrefix("/"),
               let fragComps = URLComponents(string: "https://music.163.com" + frag) {
                path = fragComps.path
                queryItems = fragComps.queryItems ?? []
            } else {
                path = components.path
                queryItems = components.queryItems ?? []
            }
            let id = queryItems.first(where: { $0.name == "id" })?.value ?? ""
            guard (path == "/song" || path == "/song/"), matchesFull(#"^\d{1,20}$"#, id) else {
                return .failure("请使用网易云单曲链接（暂不支持歌单）")
            }
            return .success(SavedOnlineLink(
                key: "netease:\(id):1",
                platform: .netease,
                remoteId: id,
                url: "https://music.163.com/#/song?id=\(id)",
                title: titleOverride.isEmpty ? "NetEase #\(id)" : titleOverride,
                part: 1
            ))

        case "y.qq.com", "www.y.qq.com":
            var mid = ""
            if let regex = try? NSRegularExpression(pattern: #"/songDetail/([a-zA-Z0-9]+)(?:\.html)?$"#),
               let match = regex.firstMatch(in: components.path, range: NSRange(components.path.startIndex..., in: components.path)),
               match.numberOfRanges >= 2,
               let r = Range(match.range(at: 1), in: components.path) {
                mid = String(components.path[r])
            } else {
                mid = components.queryItems?.first(where: { $0.name == "songmid" })?.value ?? ""
            }
            guard matchesFull(#"^[a-zA-Z0-9]{10,20}$"#, mid) else {
                return .failure("请使用 QQ 音乐包含 songmid 的完整单曲链接")
            }
            return .success(SavedOnlineLink(
                key: "qq:\(mid):1",
                platform: .qq,
                remoteId: mid,
                url: "https://y.qq.com/n/ryqq/songDetail/\(mid)",
                title: titleOverride.isEmpty ? "QQ #\(mid)" : titleOverride,
                part: 1
            ))

        case "www.bilibili.com", "bilibili.com", "m.bilibili.com":
            guard let regex = try? NSRegularExpression(pattern: #"^/video/(BV[0-9A-Za-z]{10})/?$"#),
                  let match = regex.firstMatch(in: components.path, range: NSRange(components.path.startIndex..., in: components.path)),
                  match.numberOfRanges >= 2,
                  let r = Range(match.range(at: 1), in: components.path) else {
                return .failure("请使用包含 BV 号的完整视频链接")
            }
            let bv = String(components.path[r])
            let partRaw = components.queryItems?.first(where: { $0.name == "p" })?.value ?? "1"
            guard let part = Int(partRaw), (1...10000).contains(part) else {
                return .failure("无效的视频分 P")
            }
            let defaultTitle = part > 1 ? "\(bv) · P\(part)" : bv
            return .success(SavedOnlineLink(
                key: "bilibili:\(bv):\(part)",
                platform: .bilibili,
                remoteId: bv,
                url: part > 1 ? "https://www.bilibili.com/video/\(bv)?p=\(part)" : "https://www.bilibili.com/video/\(bv)",
                title: titleOverride.isEmpty ? defaultTitle : titleOverride,
                part: part
            ))

        default:
            return .failure("支持网易云、QQ 音乐单曲和 B 站视频完整链接；短链接请先展开")
        }
    }
}
