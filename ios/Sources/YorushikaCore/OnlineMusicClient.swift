import Foundation
#if canImport(CommonCrypto)
import CommonCrypto
#endif
#if canImport(CryptoKit)
import CryptoKit
#endif

public struct NeteaseAccountProfile: Equatable, Sendable {
    public let userId: Int
    public let nickname: String
    public let vipType: Int

    public init(userId: Int, nickname: String, vipType: Int) {
        self.userId = userId
        self.nickname = nickname
        self.vipType = vipType
    }
}

public protocol OnlineLyricsServicing: Sendable {
    func search(trackTitle: String, artist: String) async -> [OnlineLyricCandidate]
}

public protocol OnlineMusicServicing: Sendable {
    func searchTracks(platform: OnlinePlatform, query: String) async -> [OnlineTrack]
    func fetchPlaylist(platform: OnlinePlatform, playlistId: String) async -> OnlinePlaylistSummary?
    func resolveStreamUrl(track: OnlineTrack) async -> String?
    func fetchTrackLyrics(track: OnlineTrack) async -> OnlineTrackLyrics?
    func verifyNeteaseAccount() async -> NeteaseAccountProfile?
    func fetchNeteaseUserPlaylists(userId: Int) async -> [OnlinePlaylistSummary]
    func createQrLogin(platform: OnlinePlatform) async -> QrLoginSession?
    func pollQrLogin(session: QrLoginSession) async -> QrPollResult
}

public extension OnlineMusicServicing {
    func fetchTrackLyrics(track: OnlineTrack) async -> OnlineTrackLyrics? { nil }
    func verifyNeteaseAccount() async -> NeteaseAccountProfile? { nil }
    func fetchNeteaseUserPlaylists(userId: Int) async -> [OnlinePlaylistSummary] { [] }
    func createQrLogin(platform: OnlinePlatform) async -> QrLoginSession? { nil }
    func pollQrLogin(session: QrLoginSession) async -> QrPollResult { QrPollResult(status: .error) }
}

public final class LrclibOnlineLyricsService: OnlineLyricsServicing, @unchecked Sendable {
    public init() {}

    public func search(trackTitle: String, artist: String) async -> [OnlineLyricCandidate] {
        let q = "\(trackTitle) \(artist)".trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty,
              let encoded = q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "https://lrclib.net/api/search?q=\(encoded)")
        else { return [] }

        var request = URLRequest(url: url, timeoutInterval: 8)
        request.setValue("YorushikaPlayer-iOS/0.1.7", forHTTPHeaderField: "User-Agent")
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let http = response as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              let body = String(data: data, encoding: .utf8)
        else { return [] }
        return Self.parseSearchJson(body)
    }

    public static func parseSearchJson(_ json: String) -> [OnlineLyricCandidate] {
        guard let data = json.data(using: .utf8),
              let arr = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        else { return [] }
        return arr.compactMap { obj in
            let synced = (obj["syncedLyrics"] as? String) ?? ""
            let plain = (obj["plainLyrics"] as? String) ?? ""
            guard !synced.isEmpty || !plain.isEmpty else { return nil }
            return OnlineLyricCandidate(
                id: (obj["id"] as? Int) ?? 0,
                title: (obj["trackName"] as? String) ?? "",
                artist: (obj["artistName"] as? String) ?? "ヨルシカ",
                album: (obj["albumName"] as? String) ?? "",
                durationSeconds: Int((obj["duration"] as? Double) ?? 0),
                syncedLrc: synced,
                plainLyrics: plain
            )
        }
    }
}

public final class MultiPlatformOnlineMusicService: OnlineMusicServicing, @unchecked Sendable {
    private static let eapiKey = "e82ckenh8dichen8"
    private let credentialStore: SecureCredentialStoring

    public init(credentialStore: SecureCredentialStoring) {
        self.credentialStore = credentialStore
    }

    public static func normalizeImageUrl(_ raw: String?) -> String {
        let cleaned = (raw ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "{size}", with: "400")
        guard !cleaned.isEmpty else { return "" }
        if cleaned.hasPrefix("http://") &&
            (cleaned.contains("music.126.net") || cleaned.contains("kugou.com") || cleaned.contains("gtimg.cn")) {
            return "https://" + cleaned.dropFirst("http://".count)
        }
        return cleaned
    }

    public static func qqAlbumCoverUrl(_ albumMid: String?) -> String {
        let clean = (albumMid ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return clean.isEmpty ? "" : "https://y.gtimg.cn/music/photo_new/T002R300x300M000\(clean).jpg"
    }

    /// Netease `eapi` AES-128-ECB + MD5 parameter encryption (matches Netease PC client protocol).
    public static func eapiEncrypt(apiPath: String, payloadJson: String) -> String? {
        #if canImport(CommonCrypto) && canImport(CryptoKit)
        let digestInput = "nobody\(apiPath)use\(payloadJson)md5forencrypt"
        let md5Hex = Insecure.MD5.hash(data: Data(digestInput.utf8))
            .map { String(format: "%02x", $0) }
            .joined()
        let plainText = "\(apiPath)-36cd479b6b5-\(payloadJson)-36cd479b6b5-\(md5Hex)"
        guard let plainData = plainText.data(using: .utf8),
              let keyData = eapiKey.data(using: .utf8)
        else { return nil }

        let outCapacity = plainData.count + kCCBlockSizeAES128
        var outBytes = [UInt8](repeating: 0, count: outCapacity)
        var outLength = 0

        let status = plainData.withUnsafeBytes { plainPtr in
            keyData.withUnsafeBytes { keyPtr in
                CCCrypt(
                    CCOperation(kCCEncrypt),
                    CCAlgorithm(kCCAlgorithmAES),
                    CCOptions(kCCOptionPKCS7Padding | kCCOptionECBMode),
                    keyPtr.baseAddress,
                    keyData.count,
                    nil,
                    plainPtr.baseAddress,
                    plainData.count,
                    &outBytes,
                    outCapacity,
                    &outLength
                )
            }
        }
        guard status == kCCSuccess else { return nil }
        return outBytes.prefix(outLength).map { String(format: "%02X", $0) }.joined()
        #else
        return nil
        #endif
    }

    public func searchTracks(platform: OnlinePlatform, query: String) async -> [OnlineTrack] {
        let clean = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty,
              let encoded = clean.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed)
        else { return [] }
        let cookie = credentialStore.loadCookie(platform: platform)
        let customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl ?? ""

        switch platform {
        case .netease:
            let urlStr = customBase.isEmpty
                ? "https://music.163.com/api/cloudsearch/pc?s=\(encoded)&type=1&limit=20&offset=0"
                : "\(customBase)/cloudsearch?keywords=\(encoded)&limit=20"
            guard let body = await fetchText(urlStr, referer: "https://music.163.com/", cookie: cookie) else { return [] }
            return Self.parseNeteaseSearchJson(body)

        case .qq:
            if !customBase.isEmpty {
                guard let body = await fetchText("\(customBase)/search?key=\(encoded)&pageSize=20", referer: "https://y.qq.com/", cookie: cookie) else { return [] }
                return Self.parseQqSearchJson(body)
            }
            let escapedQuery = clean.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "\\\"")
            let reqJson = "{\"req\":{\"module\":\"music.search.SearchCgiService\",\"method\":\"DoSearchForQQMusicDesktop\",\"param\":{\"query\":\"\(escapedQuery)\",\"page_num\":1,\"num_per_page\":20,\"search_type\":0}}}"
            guard let encodedReq = reqJson.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
                  let body = await fetchText("https://u.y.qq.com/cgi-bin/musicu.fcg?data=\(encodedReq)", referer: "https://y.qq.com/", cookie: cookie)
            else { return [] }
            return Self.parseQqSearchJson(body)

        case .kugou:
            let urlStr = customBase.isEmpty
                ? "https://songsearch.kugou.com/song_search_v2?keyword=\(encoded)&page=1&pagesize=20&platform=WebFilter"
                : "\(customBase)/search?keywords=\(encoded)&pagesize=20"
            guard let body = await fetchText(urlStr, referer: "https://www.kugou.com/", cookie: cookie) else { return [] }
            return Self.parseKugouSearchJson(body)
        }
    }

    public func verifyNeteaseAccount() async -> NeteaseAccountProfile? {
        let cookie = credentialStore.loadCookie(platform: .netease)
        guard !cookie.isEmpty else { return nil }
        guard let body = await eapiPost(apiPath: "/api/nuser/account/get", payloadJson: "{}", cookie: cookie),
              let data = body.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let profile = root["profile"] as? [String: Any],
              let userId = profile["userId"] as? Int, userId > 0
        else { return nil }
        let nickname = (profile["nickname"] as? String) ?? ""
        let vipType = (profile["vipType"] as? Int) ?? ((root["account"] as? [String: Any])?["vipType"] as? Int) ?? 0
        return NeteaseAccountProfile(userId: userId, nickname: nickname, vipType: vipType)
    }

    public func fetchNeteaseUserPlaylists(userId: Int) async -> [OnlinePlaylistSummary] {
        guard userId > 0 else { return [] }
        let cookie = credentialStore.loadCookie(platform: .netease)
        let payload = "{\"uid\":\(userId),\"limit\":100,\"offset\":0}"
        guard let body = await eapiPost(apiPath: "/api/user/playlist", payloadJson: payload, cookie: cookie),
              let data = body.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let list = root["playlist"] as? [[String: Any]]
        else { return [] }
        return list.compactMap { pl in
            guard let idNum = pl["id"] as? Int, idNum > 0 else { return nil }
            let name = (pl["name"] as? String) ?? "网易云歌单 #\(idNum)"
            let creator = (pl["creator"] as? [String: Any])?["nickname"] as? String ?? ""
            let coverUrl = Self.normalizeImageUrl(pl["coverImgUrl"] as? String)
            let trackCount = (pl["trackCount"] as? Int) ?? 0
            return OnlinePlaylistSummary(
                id: "netease_pl:\(idNum)",
                platform: .netease,
                remoteId: String(idNum),
                name: name,
                creator: creator,
                coverUrl: coverUrl,
                trackCount: trackCount,
                tracks: []
            )
        }
    }

    public func fetchPlaylist(platform: OnlinePlatform, playlistId: String) async -> OnlinePlaylistSummary? {
        let cleanId = playlistId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanId.isEmpty else { return nil }
        let cookie = credentialStore.loadCookie(platform: platform)
        let customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl ?? ""

        switch platform {
        case .netease:
            var rawBody: String?
            if customBase.isEmpty {
                let payload = "{\"id\":\(cleanId),\"n\":1000,\"s\":0}"
                rawBody = await eapiPost(apiPath: "/api/v6/playlist/detail", payloadJson: payload, cookie: cookie)
            }
            if rawBody == nil {
                let urlStr = customBase.isEmpty
                    ? "https://music.163.com/api/v6/playlist/detail?id=\(cleanId)&n=1000"
                    : "\(customBase)/playlist/detail?id=\(cleanId)"
                rawBody = await fetchText(urlStr, referer: "https://music.163.com/", cookie: cookie)
            }
            guard let body = rawBody, let parsed = Self.parseNeteasePlaylistJson(body, fallbackId: cleanId) else {
                return nil
            }
            let allTrackIds = Self.extractNeteasePlaylistTrackIds(body)
            if allTrackIds.count <= parsed.tracks.count {
                return parsed
            }
            var trackById: [String: OnlineTrack] = Dictionary(uniqueKeysWithValues: parsed.tracks.map { ($0.remoteId, $0) })
            let missingIds = allTrackIds.filter { trackById[$0] == nil }
            var idx = 0
            while idx < missingIds.count {
                let end = min(idx + 200, missingIds.count)
                let chunk = Array(missingIds[idx..<end])
                let fetched = await fetchNeteaseSongsByIds(chunk, cookie: cookie, customBase: customBase)
                for song in fetched {
                    trackById[song.remoteId] = song
                }
                idx = end
            }
            let ordered = allTrackIds.compactMap { trackById[$0] }
            return OnlinePlaylistSummary(
                id: parsed.id,
                platform: parsed.platform,
                remoteId: parsed.remoteId,
                name: parsed.name,
                creator: parsed.creator,
                coverUrl: parsed.coverUrl.isEmpty ? (ordered.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : parsed.coverUrl,
                trackCount: max(parsed.trackCount, ordered.count),
                tracks: ordered
            )

        case .qq:
            let urlStr = customBase.isEmpty
                ? "https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&disstid=\(cleanId)&format=json"
                : "\(customBase)/songlist?id=\(cleanId)"
            guard let body = await fetchText(urlStr, referer: "https://y.qq.com/", cookie: cookie) else { return nil }
            return Self.parseQqPlaylistJson(body, fallbackId: cleanId)

        case .kugou:
            if !customBase.isEmpty {
                guard let body = await fetchText("\(customBase)/playlist/track/all?id=\(cleanId)", referer: "https://www.kugou.com/", cookie: cookie) else { return nil }
                return Self.parseKugouPlaylistJson(body, fallbackId: cleanId)
            }
            var allTracks: [OnlineTrack] = []
            var name = "酷狗歌单 #\(cleanId)"
            var cover = ""
            var total = 0
            for page in 1...20 {
                let urlStr = "http://mobilecdn.kugou.com/api/v3/special/song?specialid=\(cleanId)&page=\(page)&pagesize=100&format=json"
                guard let body = await fetchText(urlStr, referer: "https://www.kugou.com/", cookie: cookie),
                      let pageSummary = Self.parseKugouPlaylistJson(body, fallbackId: cleanId)
                else { break }
                if page == 1 {
                    name = pageSummary.name
                    cover = pageSummary.coverUrl
                    total = pageSummary.trackCount
                }
                if pageSummary.tracks.isEmpty { break }
                allTracks.append(contentsOf: pageSummary.tracks)
                if total > 0 && allTracks.count >= total { break }
                if pageSummary.tracks.count < 100 { break }
            }
            guard !allTracks.isEmpty else { return nil }
            return OnlinePlaylistSummary(
                id: "kugou_pl:\(cleanId)",
                platform: .kugou,
                remoteId: cleanId,
                name: name,
                coverUrl: cover.isEmpty ? (allTracks.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : cover,
                trackCount: max(total, allTracks.count),
                tracks: allTracks
            )
        }
    }

    private func fetchNeteaseSongsByIds(_ ids: [String], cookie: String, customBase: String) async -> [OnlineTrack] {
        guard !ids.isEmpty else { return [] }
        if !customBase.isEmpty {
            let joined = ids.joined(separator: ",")
            guard let body = await fetchText("\(customBase)/song/detail?ids=\(joined)", referer: "https://music.163.com/", cookie: cookie) else { return [] }
            return Self.parseNeteaseSongDetailJson(body)
        }
        let cArray = "[" + ids.map { "{\"id\":\($0)}" }.joined(separator: ",") + "]"
        let escaped = cArray.replacingOccurrences(of: "\"", with: "\\\"")
        let payload = "{\"c\":\"\(escaped)\"}"
        guard let body = await eapiPost(apiPath: "/api/v3/song/detail", payloadJson: payload, cookie: cookie) else { return [] }
        return Self.parseNeteaseSongDetailJson(body)
    }

    public func fetchTrackLyrics(track: OnlineTrack) async -> OnlineTrackLyrics? {
        let cookie = credentialStore.loadCookie(platform: track.platform)
        let customBase = credentialStore.loadAccountStates()[track.platform]?.customApiBaseUrl ?? ""
        switch track.platform {
        case .netease:
            let body: String?
            if !customBase.isEmpty {
                body = await fetchText("\(customBase)/lyric?id=\(track.remoteId)", referer: "https://music.163.com/", cookie: cookie)
            } else {
                let payload = "{\"id\":\(track.remoteId),\"os\":\"pc\",\"lv\":-1,\"kv\":-1,\"tv\":-1,\"rv\":-1}"
                body = await eapiPost(apiPath: "/api/song/lyric", payloadJson: payload, cookie: cookie)
            }
            guard let body, let parsed = Self.parseNeteaseLyricsJson(body), !parsed.isEmpty else { return nil }
            return parsed

        case .qq:
            let urlStr = customBase.isEmpty
                ? "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=\(track.remoteId)&format=json&nobase64=1"
                : "\(customBase)/lyric?songmid=\(track.remoteId)"
            guard let body = await fetchText(urlStr, referer: "https://y.qq.com/", cookie: cookie),
                  let parsed = Self.parseQqLyricsJson(body), !parsed.isEmpty
            else { return nil }
            return parsed

        case .kugou:
            let searchUrl = "https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=&duration=&hash=\(track.remoteId)"
            guard let searchBody = await fetchText(searchUrl, referer: "https://www.kugou.com/", cookie: cookie),
                  let data = searchBody.data(using: .utf8),
                  let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let cands = root["candidates"] as? [[String: Any]],
                  let first = cands.first,
                  let cid = first["id"] as? String,
                  let accesskey = first["accesskey"] as? String,
                  !cid.isEmpty, !accesskey.isEmpty
            else { return nil }
            let dlUrl = "https://lyrics.kugou.com/download?ver=1&client=pc&id=\(cid)&accesskey=\(accesskey)&fmt=lrc&charset=utf8"
            guard let dlBody = await fetchText(dlUrl, referer: "https://www.kugou.com/", cookie: cookie),
                  let parsed = Self.parseKugouLyricsJson(dlBody), !parsed.isEmpty
            else { return nil }
            return parsed
        }
    }

    public func resolveStreamUrl(track: OnlineTrack) async -> String? {
        if track.streamUrl.hasPrefix("http://") || track.streamUrl.hasPrefix("https://") {
            return track.streamUrl
        }
        let cookie = credentialStore.loadCookie(platform: track.platform)
        let customBase = credentialStore.loadAccountStates()[track.platform]?.customApiBaseUrl ?? ""

        switch track.platform {
        case .netease:
            if !customBase.isEmpty {
                if let body = await fetchText("\(customBase)/song/url/v1?id=\(track.remoteId)&level=exhigh", referer: "https://music.163.com/", cookie: cookie),
                   let url = Self.extractNeteaseUrl(from: body) {
                    return url
                }
            }
            for level in ["exhigh", "standard"] {
                let payload = "{\"ids\":\"[\(track.remoteId)]\",\"level\":\"\(level)\",\"encodeType\":\"mp3\"}"
                if let body = await eapiPost(apiPath: "/api/song/enhance/player/url/v1", payloadJson: payload, cookie: cookie),
                   let url = Self.extractNeteaseUrl(from: body) {
                    return url
                }
            }
            let legacyUrl = "https://music.163.com/api/song/enhance/player/url?ids=[\(track.remoteId)]&br=320000"
            if let body = await fetchText(legacyUrl, referer: "https://music.163.com/", cookie: cookie),
               let url = Self.extractNeteaseUrl(from: body) {
                return url
            }
            return nil

        case .qq:
            if !customBase.isEmpty,
               let body = await fetchText("\(customBase)/song/url?id=\(track.remoteId)", referer: "https://y.qq.com/", cookie: cookie),
               let data = body.data(using: .utf8),
               let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let url = root["data"] as? String,
               url.hasPrefix("http") {
                return url
            }
            let rawUin = Self.extractCookieValue(cookie, name: "uin").isEmpty
                ? Self.extractCookieValue(cookie, name: "p_uin")
                : Self.extractCookieValue(cookie, name: "uin")
            let cleanUin = rawUin.hasPrefix("o") ? String(rawUin.dropFirst()) : (rawUin.isEmpty ? "0" : rawUin)
            let vkeyJson = "{\"req_0\":{\"module\":\"vkey.GetVkeyServer\",\"method\":\"CgiGetVkey\",\"param\":{\"guid\":\"10000\",\"songmid\":[\"\(track.remoteId)\"],\"songtype\":[0],\"uin\":\"\(cleanUin)\",\"loginflag\":1,\"platform\":\"20\"}}}"
            guard let encoded = vkeyJson.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
                  let body = await fetchText("https://u.y.qq.com/cgi-bin/musicu.fcg?data=\(encoded)", referer: "https://y.qq.com/", cookie: cookie),
                  let data = body.data(using: .utf8),
                  let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let req0 = root["req_0"] as? [String: Any],
                  let d = req0["data"] as? [String: Any],
                  let midInfo = (d["midurlinfo"] as? [[String: Any]])?.first,
                  let purl = midInfo["purl"] as? String,
                  !purl.isEmpty
            else { return nil }
            let sip = (d["sip"] as? [String])?.first ?? "https://ws.stream.qqmusic.qq.com/"
            return purl.hasPrefix("http") ? purl : "\(sip)\(purl)"

        case .kugou:
            let urlStr = customBase.isEmpty
                ? "https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=\(track.remoteId)"
                : "\(customBase)/song/url?hash=\(track.remoteId)"
            guard let body = await fetchText(urlStr, referer: "https://m.kugou.com/", cookie: cookie),
                  let data = body.data(using: .utf8),
                  let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            else { return nil }
            if let direct = root["url"] as? String, direct.hasPrefix("http") { return direct }
            if let arr = root["url"] as? [String], let first = arr.first, first.hasPrefix("http") { return first }
            return nil
        }
    }

    public static func resolveWithFailover(
        service: OnlineMusicServicing,
        track: OnlineTrack,
        accounts: [OnlinePlatform: OnlineAccountState],
        preferredOrder: [OnlinePlatform],
        respectUserOrder: Bool,
        excludePlatforms: Set<OnlinePlatform> = []
    ) async -> OnlinePlaybackResolution? {
        if !excludePlatforms.contains(track.platform) {
            if let direct = await service.resolveStreamUrl(track: track), !direct.isEmpty {
                return OnlinePlaybackResolution(track: track, resolvedPlatform: track.platform, streamUrl: direct, fallbackFrom: nil)
            }
        }
        let ranked = SourceRouting.rankPlatforms(accounts: accounts, preferredOrder: preferredOrder, respectUserOrder: respectUserOrder)
            .filter { $0 != track.platform && !excludePlatforms.contains($0) }
        let query = "\(track.title) \(track.artist)".trimmingCharacters(in: .whitespaces)
        for fallback in ranked {
            let candidates = await service.searchTracks(platform: fallback, query: query)
            for candidate in candidates.prefix(3) {
                if let url = await service.resolveStreamUrl(track: candidate), !url.isEmpty {
                    return OnlinePlaybackResolution(track: candidate, resolvedPlatform: fallback, streamUrl: url, fallbackFrom: track.platform)
                }
            }
        }
        return nil
    }

    private static func extractNeteaseUrl(from json: String) -> String? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let arr = root["data"] as? [[String: Any]],
              let url = arr.first?["url"] as? String,
              url.hasPrefix("http")
        else { return nil }
        return url
    }

    private static func parseNeteaseSongObject(_ obj: [String: Any]) -> OnlineTrack? {
        guard let idNum = obj["id"] as? Int, idNum > 0,
              let name = (obj["name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
              !name.isEmpty
        else { return nil }
        let ar = (obj["ar"] as? [[String: Any]]) ?? (obj["artists"] as? [[String: Any]]) ?? []
        let artist = ar.compactMap { $0["name"] as? String }.joined(separator: " / ")
        let al = (obj["al"] as? [String: Any]) ?? (obj["album"] as? [String: Any])
        let durationMs = (obj["dt"] as? Double) ?? (obj["duration"] as? Double) ?? 240_000
        let fee = (obj["fee"] as? Int) ?? 0
        return OnlineTrack(
            id: "netease:\(idNum)",
            platform: .netease,
            remoteId: String(idNum),
            title: name,
            artist: artist.isEmpty ? "ヨルシカ" : artist,
            album: (al?["name"] as? String) ?? "",
            durationSeconds: durationMs / 1000.0,
            coverUrl: normalizeImageUrl(al?["picUrl"] as? String),
            feeLimited: fee == 1
        )
    }

    public static func parseNeteaseSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let result = root["result"] as? [String: Any],
              let songs = result["songs"] as? [[String: Any]]
        else { return [] }
        return songs.compactMap(parseNeteaseSongObject)
    }

    public static func parseNeteaseSongDetailJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let songs = root["songs"] as? [[String: Any]]
        else { return [] }
        return songs.compactMap(parseNeteaseSongObject)
    }

    public static func extractNeteasePlaylistTrackIds(_ json: String) -> [String] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let pl = root["playlist"] as? [String: Any],
              let ids = pl["trackIds"] as? [[String: Any]]
        else { return [] }
        return ids.compactMap { obj in
            guard let id = obj["id"] as? Int, id > 0 else { return nil }
            return String(id)
        }
    }

    public static func parseQqSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return [] }
        let modernList = (((root["req"] as? [String: Any])?["data"] as? [String: Any])?["body"] as? [String: Any])?["song"] as? [String: Any]
        let legacyList = (root["data"] as? [String: Any])?["song"] as? [String: Any]
        guard let list = (modernList?["list"] as? [[String: Any]]) ?? (legacyList?["list"] as? [[String: Any]]) else {
            return []
        }
        return list.compactMap { obj in
            let mid = (obj["mid"] as? String) ?? (obj["songmid"] as? String) ?? ""
            let name = ((obj["name"] as? String) ?? (obj["songname"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !mid.isEmpty, !name.isEmpty else { return nil }
            let singers = (obj["singer"] as? [[String: Any]]) ?? []
            let artist = singers.compactMap { $0["name"] as? String }.joined(separator: " / ")
            let albumObj = obj["album"] as? [String: Any]
            let albumName = (albumObj?["name"] as? String) ?? (obj["albumname"] as? String) ?? ""
            let albumMid = (albumObj?["mid"] as? String) ?? (obj["albummid"] as? String) ?? ""
            let pay = obj["pay"] as? [String: Any]
            let payPlay = (pay?["pay_play"] as? Int) ?? (pay?["payplay"] as? Int) ?? 0
            return OnlineTrack(
                id: "qq:\(mid)",
                platform: .qq,
                remoteId: mid,
                title: name,
                artist: artist.isEmpty ? "ヨルシカ" : artist,
                album: albumName,
                durationSeconds: Double((obj["interval"] as? Int) ?? 240),
                coverUrl: qqAlbumCoverUrl(albumMid),
                feeLimited: payPlay == 1
            )
        }
    }

    public static func parseKugouSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let d = root["data"] as? [String: Any]
        else { return [] }
        let items = (d["lists"] as? [[String: Any]]) ?? (d["info"] as? [[String: Any]]) ?? []
        return items.compactMap { obj in
            let hash = ((obj["FileHash"] as? String) ?? (obj["hash"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let rawName = ((obj["SongName"] as? String) ?? (obj["songname"] as? String) ?? "")
                .replacingOccurrences(of: "<em>", with: "")
                .replacingOccurrences(of: "</em>", with: "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            guard !hash.isEmpty, !rawName.isEmpty else { return nil }
            let artist = ((obj["SingerName"] as? String) ?? (obj["singername"] as? String) ?? "ヨルシカ")
                .replacingOccurrences(of: "<em>", with: "")
                .replacingOccurrences(of: "</em>", with: "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            let album = ((obj["AlbumName"] as? String) ?? (obj["album_name"] as? String) ?? "")
                .replacingOccurrences(of: "<em>", with: "")
                .replacingOccurrences(of: "</em>", with: "")
            let rawCover = (obj["Image"] as? String)
                ?? ((obj["trans_param"] as? [String: Any])?["union_cover"] as? String)
            let duration = (obj["Duration"] as? Int) ?? (obj["duration"] as? Int) ?? 240
            let privilege = (obj["Privilege"] as? Int) ?? (obj["privilege"] as? Int) ?? 0
            return OnlineTrack(
                id: "kugou:\(hash)",
                platform: .kugou,
                remoteId: hash,
                title: rawName,
                artist: artist.isEmpty ? "ヨルシカ" : artist,
                album: album,
                durationSeconds: Double(duration),
                coverUrl: normalizeImageUrl(rawCover),
                feeLimited: privilege >= 10
            )
        }
    }

    public static func parseNeteasePlaylistJson(_ json: String, fallbackId: String) -> OnlinePlaylistSummary? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let pl = root["playlist"] as? [String: Any]
        else { return nil }
        let id = (pl["id"] as? Int).map(String.init) ?? fallbackId
        let name = (pl["name"] as? String) ?? "网易云歌单 #\(id)"
        let creator = (pl["creator"] as? [String: Any])?["nickname"] as? String ?? ""
        let coverUrl = normalizeImageUrl(pl["coverImgUrl"] as? String)
        let rawTracks = (pl["tracks"] as? [[String: Any]]) ?? []
        let tracks = rawTracks.compactMap(parseNeteaseSongObject)
        return OnlinePlaylistSummary(
            id: "netease_pl:\(id)",
            platform: .netease,
            remoteId: id,
            name: name,
            creator: creator,
            coverUrl: coverUrl.isEmpty ? (tracks.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : coverUrl,
            trackCount: max((pl["trackCount"] as? Int) ?? tracks.count, tracks.count),
            tracks: tracks
        )
    }

    public static func parseQqPlaylistJson(_ json: String, fallbackId: String) -> OnlinePlaylistSummary? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let cdlist = root["cdlist"] as? [[String: Any]],
              let pl = cdlist.first
        else { return nil }
        let name = (pl["dissname"] as? String) ?? "QQ 歌单 #\(fallbackId)"
        let creator = (pl["nickname"] as? String) ?? ""
        let coverUrl = normalizeImageUrl(pl["logo"] as? String)
        let songlist = (pl["songlist"] as? [[String: Any]]) ?? []
        let tracks: [OnlineTrack] = songlist.compactMap { obj in
            guard let mid = obj["songmid"] as? String, !mid.isEmpty,
                  let title = obj["songname"] as? String, !title.isEmpty
            else { return nil }
            let singers = (obj["singer"] as? [[String: Any]]) ?? []
            let artist = singers.compactMap { $0["name"] as? String }.joined(separator: " / ")
            let albumMid = obj["albummid"] as? String
            return OnlineTrack(
                id: "qq:\(mid)",
                platform: .qq,
                remoteId: mid,
                title: title,
                artist: artist.isEmpty ? "ヨルシカ" : artist,
                album: (obj["albumname"] as? String) ?? "",
                durationSeconds: Double((obj["interval"] as? Int) ?? 240),
                coverUrl: qqAlbumCoverUrl(albumMid)
            )
        }
        return OnlinePlaylistSummary(
            id: "qq_pl:\(fallbackId)",
            platform: .qq,
            remoteId: fallbackId,
            name: name,
            creator: creator,
            coverUrl: coverUrl.isEmpty ? (tracks.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : coverUrl,
            trackCount: max((pl["songnum"] as? Int) ?? tracks.count, tracks.count),
            tracks: tracks
        )
    }

    public static func parseKugouPlaylistJson(_ json: String, fallbackId: String) -> OnlinePlaylistSummary? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let d = root["data"] as? [String: Any],
              let list = d["info"] as? [[String: Any]]
        else { return nil }
        let tracks: [OnlineTrack] = list.compactMap { obj in
            guard let hash = obj["hash"] as? String, !hash.isEmpty,
                  let filename = obj["filename"] as? String, !filename.isEmpty
            else { return nil }
            let parts = filename.components(separatedBy: " - ")
            let artist = parts.count >= 2 ? parts[0].trimmingCharacters(in: .whitespaces) : "ヨルシカ"
            let title = parts.count >= 2 ? parts[1].trimmingCharacters(in: .whitespaces) : filename.trimmingCharacters(in: .whitespaces)
            let rawCover = ((obj["trans_param"] as? [String: Any])?["union_cover"] as? String) ?? (obj["imgurl"] as? String)
            return OnlineTrack(
                id: "kugou:\(hash)",
                platform: .kugou,
                remoteId: hash,
                title: title,
                artist: artist,
                durationSeconds: Double((obj["duration"] as? Int) ?? 240),
                coverUrl: normalizeImageUrl(rawCover)
            )
        }
        let cover = normalizeImageUrl(d["imgurl"] as? String)
        let total = (d["total"] as? Int) ?? tracks.count
        return OnlinePlaylistSummary(
            id: "kugou_pl:\(fallbackId)",
            platform: .kugou,
            remoteId: fallbackId,
            name: (d["specialname"] as? String)?.isEmpty == false ? (d["specialname"] as! String) : "酷狗歌单 #\(fallbackId)",
            coverUrl: cover.isEmpty ? (tracks.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : cover,
            trackCount: max(total, tracks.count),
            tracks: tracks
        )
    }

    public static func parseNeteaseLyricsJson(_ json: String) -> OnlineTrackLyrics? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return nil }
        let lrc = stripBom(((root["lrc"] as? [String: Any])?["lyric"] as? String) ?? "")
        let tlyric = stripBom(((root["tlyric"] as? [String: Any])?["lyric"] as? String) ?? "")
        let romalrc = stripBom(((root["romalrc"] as? [String: Any])?["lyric"] as? String) ?? "")
        return OnlineTrackLyrics(lrc: lrc, translationLrc: tlyric, romajiLrc: romalrc)
    }

    public static func parseQqLyricsJson(_ json: String) -> OnlineTrackLyrics? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return nil }
        let lrc = stripBom(unescapeHtml((root["lyric"] as? String) ?? ""))
        let trans = stripBom(unescapeHtml((root["trans"] as? String) ?? ""))
        return OnlineTrackLyrics(lrc: lrc, translationLrc: trans)
    }

    public static func parseKugouLyricsJson(_ json: String) -> OnlineTrackLyrics? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let b64 = root["content"] as? String,
              let decoded = Data(base64Encoded: b64),
              let text = String(data: decoded, encoding: .utf8)
        else { return nil }
        return OnlineTrackLyrics(lrc: stripBom(text))
    }

    private static func stripBom(_ text: String) -> String {
        text.hasPrefix("\u{FEFF}") ? String(text.dropFirst()) : text
    }

    private static func unescapeHtml(_ text: String) -> String {
        text.replacingOccurrences(of: "&apos;", with: "'")
            .replacingOccurrences(of: "&#39;", with: "'")
            .replacingOccurrences(of: "&quot;", with: "\"")
            .replacingOccurrences(of: "&amp;", with: "&")
            .replacingOccurrences(of: "&lt;", with: "<")
            .replacingOccurrences(of: "&gt;", with: ">")
            .replacingOccurrences(of: "&#10;", with: "\n")
            .replacingOccurrences(of: "&#13;", with: "\r")
    }

    public func createQrLogin(platform: OnlinePlatform) async -> QrLoginSession? {
        switch platform {
        case .netease:
            guard let (body, _) = await eapiPostWithHeaders(apiPath: "/api/login/qrcode/unikey", payloadJson: "{\"type\":1}", cookie: ""),
                  let data = body.data(using: .utf8),
                  let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let unikey = root["unikey"] as? String, !unikey.isEmpty
            else { return nil }
            return QrLoginSession(
                platform: .netease,
                sessionKey: unikey,
                qrUrl: "https://music.163.com/login?codekey=\(unikey)",
                status: .waitingScan
            )

        case .qq:
            let rand = Double.random(in: 0..<1)
            let urlStr = "https://ssl.ptlogin2.qq.com/ptqrshow?appid=716027609&e=2&l=M&s=3&d=72&v=4&t=\(rand)&daid=383&pt_3rd_aid=100497308"
            guard let (rawData, response) = await rawRequest(
                method: "GET",
                urlString: urlStr,
                headers: ["Referer": "https://xui.ptlogin2.qq.com/", "User-Agent": Self.desktopUA],
                followRedirects: false
            ), !rawData.isEmpty else { return nil }
            let cookies = Self.extractSetCookies(from: response)
            let qrsig = cookies["qrsig"] ?? ""
            guard !qrsig.isEmpty else { return nil }
            return QrLoginSession(
                platform: .qq,
                sessionKey: qrsig,
                qrImageBase64: rawData.base64EncodedString(),
                status: .waitingScan
            )

        case .kugou:
            let mid = Self.md5Hex("yorushika-ios-kg-\(UUID().uuidString)")
            let uuid = Self.md5Hex("yorushika-ios-uuid-\(UUID().uuidString)")
            var params: [String: String] = [
                "appid": "1001",
                "clientver": "1000",
                "mid": mid,
                "plat": "4",
                "qrcode_txt": "https://h5.kugou.com/apps/loginQRCode/html/index.html?appid=1001&",
                "srcappid": "2919",
                "type": "1",
                "uuid": uuid,
                "clienttime": String(Int(Date().timeIntervalSince1970 * 1000))
            ]
            params["signature"] = Self.kugouWebSign(params)
            let query = Self.encodeQuery(params)
            guard let body = await fetchText("https://login-user.kugou.com/v2/qrcode?\(query)", referer: "https://www.kugou.com/", cookie: "") else {
                return nil
            }
            return Self.parseKugouQrCreateJson(body, mid: mid, uuid: uuid)
        }
    }

    public func pollQrLogin(session: QrLoginSession) async -> QrPollResult {
        switch session.platform {
        case .netease:
            let payload = "{\"key\":\"\(session.sessionKey)\",\"type\":1}"
            guard let (body, cookies) = await eapiPostWithHeaders(apiPath: "/api/login/qrcode/client/login", payloadJson: payload, cookie: "") else {
                return QrPollResult(status: .error)
            }
            return Self.parseNeteaseQrPollResponse(body, cookies: cookies)

        case .qq:
            let token = Self.qqPtqrToken(session.sessionKey)
            let ts = Int(Date().timeIntervalSince1970 * 1000)
            let pollUrl = "https://ssl.ptlogin2.qq.com/ptqrlogin?" +
                "u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump" +
                "&ptqrtoken=\(token)&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052" +
                "&action=0-0-\(ts)&js_ver=20102616&js_type=1&login_sig=&pt_uistyle=40" +
                "&aid=716027609&daid=383&pt_3rd_aid=100497308&has_onekey=1"
            guard let body = await fetchText(pollUrl, referer: "https://xui.ptlogin2.qq.com/", cookie: "qrsig=\(session.sessionKey)") else {
                return QrPollResult(status: .error)
            }
            let parsed = Self.parseQqPtuiCb(body)
            if parsed.status == .confirmed && parsed.cookie.hasPrefix("http") {
                return await exchangeQqCheckSigForSession(checkSigUrl: parsed.cookie, fallbackNick: parsed.nickname)
            }
            return parsed

        case .kugou:
            let parts = session.extraToken.split(separator: "|").map(String.init)
            let mid = parts.first ?? Self.md5Hex("yorushika-ios-default")
            let uuid = parts.count > 1 ? parts[1] : Self.md5Hex("yorushika-ios-uuid")
            var params: [String: String] = [
                "appid": "1001",
                "clientver": "1000",
                "mid": mid,
                "plat": "4",
                "qrcode": session.sessionKey,
                "srcappid": "2919",
                "uuid": uuid,
                "clienttime": String(Int(Date().timeIntervalSince1970 * 1000))
            ]
            params["signature"] = Self.kugouWebSign(params)
            let query = Self.encodeQuery(params)
            guard let body = await fetchText("https://login-user.kugou.com/v2/get_userinfo_qrcode?\(query)", referer: "https://www.kugou.com/", cookie: "") else {
                return QrPollResult(status: .error)
            }
            return Self.parseKugouQrPollJson(body)
        }
    }

    private func exchangeQqCheckSigForSession(checkSigUrl: String, fallbackNick: String) async -> QrPollResult {
        guard let (_, sigResp) = await rawRequest(
            method: "GET",
            urlString: checkSigUrl,
            headers: ["Referer": "https://xui.ptlogin2.qq.com/", "User-Agent": Self.desktopUA],
            followRedirects: false
        ) else { return QrPollResult(status: .error) }

        let cookieMap = Self.extractSetCookies(from: sigResp)
        let pSkey = cookieMap["p_skey"] ?? ""
        let uinRaw = (cookieMap["uin"] ?? cookieMap["p_uin"] ?? "")
        let cookieHeader = cookieMap.map { "\($0.key)=\($0.value)" }.joined(separator: "; ")

        if !pSkey.isEmpty {
            let gtk = Self.qqGtk(pSkey)
            let redirectEnc = "https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https%3A%2F%2Fy.qq.com%2F"
                .addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
            let form = "response_type=code&client_id=100497308&redirect_uri=\(redirectEnc)" +
                "&scope=get_user_info&state=state&switch=&from_ptlogin=1&src=1&update_auth=1&openapi=1010_1030" +
                "&g_tk=\(gtk)&auth_time=\(Int(Date().timeIntervalSince1970 * 1000))&ui=\(UUID().uuidString)"
            if let (_, authResp) = await rawRequest(
                method: "POST",
                urlString: "https://graph.qq.com/oauth2.0/authorize",
                body: form.data(using: .utf8),
                headers: [
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Referer": "https://graph.qq.com/",
                    "Cookie": cookieHeader,
                    "User-Agent": Self.desktopUA
                ],
                followRedirects: false
            ), let loc = authResp.value(forHTTPHeaderField: "Location"),
               let comps = URLComponents(string: loc),
               let code = comps.queryItems?.first(where: { $0.name == "code" })?.value, !code.isEmpty {
                let loginJson = "{\"comm\":{\"g_tk\":\(gtk),\"platform\":\"yqq\",\"format\":\"json\"},\"req\":{\"module\":\"QQConnectLogin.LoginServer\",\"method\":\"QQLogin\",\"param\":{\"code\":\"\(code)\"}}}"
                if let (loginData, _) = await rawRequest(
                    method: "POST",
                    urlString: "https://u.y.qq.com/cgi-bin/musicu.fcg",
                    body: loginJson.data(using: .utf8),
                    headers: [
                        "Content-Type": "application/json",
                        "Referer": "https://y.qq.com/",
                        "Cookie": cookieHeader,
                        "User-Agent": Self.desktopUA
                    ],
                    followRedirects: true
                ), let root = try? JSONSerialization.jsonObject(with: loginData) as? [String: Any],
                   let dataObj = (root["req"] as? [String: Any])?["data"] as? [String: Any],
                   let musickey = dataObj["musickey"] as? String, !musickey.isEmpty {
                    let musicid = (dataObj["musicid"] as? Int) ?? 0
                    let finalUin = musicid > 0 ? String(musicid) : (uinRaw.hasPrefix("o") ? String(uinRaw.dropFirst()) : uinRaw)
                    let nick = ((dataObj["nick"] as? String)?.isEmpty == false) ? (dataObj["nick"] as! String) : fallbackNick
                    return QrPollResult(
                        status: .confirmed,
                        cookie: "uin=\(finalUin); qm_keyst=\(musickey); p_skey=\(pSkey)",
                        nickname: nick
                    )
                }
            }
        }
        return cookieHeader.isEmpty
            ? QrPollResult(status: .error)
            : QrPollResult(status: .confirmed, cookie: cookieHeader, nickname: fallbackNick)
    }

    private static let desktopUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    private static let kugouWebSalt = "NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt"

    public static func md5Hex(_ input: String) -> String {
        #if canImport(CryptoKit)
        return Insecure.MD5.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
        #else
        return String(input.hashValue, radix: 16)
        #endif
    }

    public static func kugouWebSign(_ params: [String: String]) -> String {
        let sorted = params.sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }.joined()
        return md5Hex(kugouWebSalt + sorted + kugouWebSalt).uppercased()
    }

    public static func qqPtqrToken(_ qrsig: String) -> Int {
        var e: Int64 = 0
        for scalar in qrsig.unicodeScalars {
            e = (e &+ (e << 5) &+ Int64(scalar.value)) & 0x7fffffff
        }
        return Int(e & 2147483647)
    }

    public static func qqGtk(_ pSkey: String) -> Int {
        var hash: Int64 = 5381
        for scalar in pSkey.unicodeScalars {
            hash = (hash &+ (hash << 5) &+ Int64(scalar.value)) & 0x7fffffff
        }
        return Int(hash & 0x7fffffff)
    }

    public static func extractCookieValue(_ cookieHeader: String, name: String) -> String {
        for part in cookieHeader.split(separator: ";") {
            let kv = part.trimmingCharacters(in: .whitespaces).split(separator: "=", maxSplits: 1).map(String.init)
            if kv.count == 2 && kv[0].trimmingCharacters(in: .whitespaces) == name {
                return kv[1].trimmingCharacters(in: .whitespaces)
            }
        }
        return ""
    }

    public static func parseNeteaseQrPollResponse(_ bodyText: String, cookies: [String: String]) -> QrPollResult {
        guard let data = bodyText.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return QrPollResult(status: .error) }
        let code = (root["code"] as? Int) ?? 800
        let nick = (root["nickname"] as? String) ?? ""
        let msg = (root["message"] as? String) ?? ""
        switch code {
        case 800: return QrPollResult(status: .expired, message: msg)
        case 801: return QrPollResult(status: .waitingScan, message: msg)
        case 802: return QrPollResult(status: .scannedConfirm, nickname: nick, message: msg)
        case 803:
            let joined = cookies.map { "\($0.key)=\($0.value)" }.joined(separator: "; ")
            let finalCookie = joined.isEmpty ? ((root["cookie"] as? String) ?? "") : joined
            return QrPollResult(status: .confirmed, cookie: finalCookie, nickname: nick, message: msg)
        default:
            return QrPollResult(status: .error, message: msg)
        }
    }

    public static func parseQqPtuiCb(_ bodyText: String) -> QrPollResult {
        guard let start = bodyText.range(of: "ptuiCB("),
              let end = bodyText.range(of: ")", options: .backwards),
              start.upperBound < end.lowerBound
        else { return QrPollResult(status: .error) }
        let inner = String(bodyText[start.upperBound..<end.lowerBound])
        let regex = try? NSRegularExpression(pattern: "'([^']*)'")
        let ns = inner as NSString
        let matches = regex?.matches(in: inner, range: NSRange(location: 0, length: ns.length)) ?? []
        let args = matches.map { ns.substring(with: $0.range(at: 1)) }
        let code = args.indices.contains(0) ? args[0] : ""
        let sigUrl = args.indices.contains(2) ? args[2] : ""
        let msg = args.indices.contains(4) ? args[4] : ""
        let nick = args.indices.contains(5) ? args[5] : ""
        switch code {
        case "66": return QrPollResult(status: .waitingScan, message: msg)
        case "67": return QrPollResult(status: .scannedConfirm, nickname: nick, message: msg)
        case "65": return QrPollResult(status: .expired, message: msg)
        case "0": return QrPollResult(status: .confirmed, cookie: sigUrl, nickname: nick, message: msg)
        default: return QrPollResult(status: .error, message: msg)
        }
    }

    public static func parseKugouQrCreateJson(_ json: String, mid: String, uuid: String) -> QrLoginSession? {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let d = root["data"] as? [String: Any],
              let qrcode = (d["qrcode"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
              !qrcode.isEmpty
        else { return nil }
        let rawImg = (d["qrcode_img"] as? String) ?? ""
        let cleanImg: String
        if let range = rawImg.range(of: "base64,") {
            cleanImg = String(rawImg[range.upperBound...]).trimmingCharacters(in: .whitespacesAndNewlines)
        } else {
            cleanImg = rawImg.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return QrLoginSession(
            platform: .kugou,
            sessionKey: qrcode,
            qrUrl: "https://h5.kugou.com/apps/loginQRCode/html/index.html?qrcode=\(qrcode)",
            qrImageBase64: cleanImg,
            extraToken: "\(mid)|\(uuid)",
            status: .waitingScan
        )
    }

    public static func parseKugouQrPollJson(_ json: String) -> QrPollResult {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let d = root["data"] as? [String: Any],
              let status = d["status"] as? Int
        else { return QrPollResult(status: .error) }
        let nick = (d["nickname"] as? String) ?? ""
        switch status {
        case 0: return QrPollResult(status: .expired)
        case 1: return QrPollResult(status: .waitingScan)
        case 2: return QrPollResult(status: .scannedConfirm, nickname: nick)
        case 4:
            let token = ((d["token"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let uid = (d["userid"] as? Int).map(String.init) ?? ((d["userid"] as? String) ?? "")
            guard !token.isEmpty else { return QrPollResult(status: .error) }
            return QrPollResult(status: .confirmed, cookie: "token=\(token); userid=\(uid)", nickname: nick)
        default:
            return QrPollResult(status: .error)
        }
    }

    private static func encodeQuery(_ params: [String: String]) -> String {
        var allowed = CharacterSet.urlQueryAllowed
        allowed.remove(charactersIn: "&=?+")
        return params.map { k, v in
            "\(k)=\(v.addingPercentEncoding(withAllowedCharacters: allowed) ?? v)"
        }.joined(separator: "&")
    }

    private static func extractSetCookies(from response: HTTPURLResponse) -> [String: String] {
        guard let url = response.url else { return [:] }
        var map: [String: String] = [:]
        var headerFields: [String: String] = [:]
        for (k, v) in response.allHeaderFields {
            if let ks = k as? String, let vs = v as? String {
                headerFields[ks] = vs
            }
        }
        let parsed = HTTPCookie.cookies(withResponseHeaderFields: headerFields, for: url)
        for c in parsed where !c.value.isEmpty {
            map[c.name] = c.value
        }
        return map
    }

    private final class NoRedirectDelegate: NSObject, URLSessionTaskDelegate, Sendable {
        func urlSession(
            _ session: URLSession,
            task: URLSessionTask,
            willPerformHTTPRedirection response: HTTPURLResponse,
            newRequest request: URLRequest,
            completionHandler: @escaping (URLRequest?) -> Void
        ) {
            completionHandler(nil)
        }
    }

    private func rawRequest(
        method: String,
        urlString: String,
        body: Data? = nil,
        headers: [String: String] = [:],
        followRedirects: Bool = true
    ) async -> (Data, HTTPURLResponse)? {
        guard let url = URL(string: urlString) else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.httpMethod = method
        request.httpBody = body
        for (k, v) in headers {
            request.setValue(v, forHTTPHeaderField: k)
        }
        let session: URLSession
        if followRedirects {
            session = URLSession.shared
        } else {
            let config = URLSessionConfiguration.ephemeral
            config.httpCookieStorage = nil
            session = URLSession(configuration: config, delegate: NoRedirectDelegate(), delegateQueue: nil)
        }
        defer {
            if !followRedirects { session.finishTasksAndInvalidate() }
        }
        guard let (data, response) = try? await session.data(for: request),
              let http = response as? HTTPURLResponse
        else { return nil }
        return (data, http)
    }

    private func eapiPostWithHeaders(apiPath: String, payloadJson: String, cookie: String) async -> (String, [String: String])? {
        guard let encrypted = Self.eapiEncrypt(apiPath: apiPath, payloadJson: payloadJson) else { return nil }
        let eapiPath = apiPath.replacingOccurrences(of: "/api/", with: "/eapi/")
        var headers = [
            "Content-Type": "application/x-www-form-urlencoded",
            "Referer": "https://music.163.com/",
            "User-Agent": Self.desktopUA
        ]
        if !cookie.isEmpty { headers["Cookie"] = cookie }
        guard let (data, http) = await rawRequest(
            method: "POST",
            urlString: "https://interface3.music.163.com\(eapiPath)",
            body: "params=\(encrypted)".data(using: .utf8),
            headers: headers,
            followRedirects: true
        ), (200...299).contains(http.statusCode),
           let text = String(data: data, encoding: .utf8)
        else { return nil }
        return (text, Self.extractSetCookies(from: http))
    }

    private func eapiPost(apiPath: String, payloadJson: String, cookie: String) async -> String? {
        guard let encrypted = Self.eapiEncrypt(apiPath: apiPath, payloadJson: payloadJson) else { return nil }
        let eapiPath = apiPath.replacingOccurrences(of: "/api/", with: "/eapi/")
        guard let url = URL(string: "https://interface3.music.163.com\(eapiPath)") else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.setValue("https://music.163.com/", forHTTPHeaderField: "Referer")
        request.setValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36", forHTTPHeaderField: "User-Agent")
        if !cookie.isEmpty {
            request.setValue(cookie, forHTTPHeaderField: "Cookie")
        }
        request.httpBody = "params=\(encrypted)".data(using: .utf8)
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let http = response as? HTTPURLResponse,
              (200...299).contains(http.statusCode)
        else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func fetchText(_ urlString: String, referer: String, cookie: String) async -> String? {
        guard let url = URL(string: urlString) else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.setValue(referer, forHTTPHeaderField: "Referer")
        request.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15", forHTTPHeaderField: "User-Agent")
        if !cookie.isEmpty {
            request.setValue(cookie, forHTTPHeaderField: "Cookie")
        }
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let http = response as? HTTPURLResponse,
              (200...299).contains(http.statusCode)
        else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
