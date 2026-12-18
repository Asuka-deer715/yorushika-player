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
    func verifyNeteaseAccount() async -> NeteaseAccountProfile?
    func fetchNeteaseUserPlaylists(userId: Int) async -> [OnlinePlaylistSummary]
}

public extension OnlineMusicServicing {
    func verifyNeteaseAccount() async -> NeteaseAccountProfile? { nil }
    func fetchNeteaseUserPlaylists(userId: Int) async -> [OnlinePlaylistSummary] { [] }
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
        let payload = "{\"uid\":\(userId),\"limit\":30,\"offset\":0}"
        guard let body = await eapiPost(apiPath: "/api/user/playlist", payloadJson: payload, cookie: cookie),
              let data = body.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let list = root["playlist"] as? [[String: Any]]
        else { return [] }
        return list.compactMap { pl in
            guard let idNum = pl["id"] as? Int, idNum > 0 else { return nil }
            let name = (pl["name"] as? String) ?? "网易云歌单 #\(idNum)"
            let creator = (pl["creator"] as? [String: Any])?["nickname"] as? String ?? ""
            let trackCount = (pl["trackCount"] as? Int) ?? 0
            return OnlinePlaylistSummary(
                id: "netease_pl:\(idNum)",
                platform: .netease,
                remoteId: String(idNum),
                name: name,
                creator: creator,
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
            if customBase.isEmpty {
                let payload = "{\"id\":\"\(cleanId)\",\"n\":100,\"s\":8}"
                if let eapiBody = await eapiPost(apiPath: "/api/v6/playlist/detail", payloadJson: payload, cookie: cookie),
                   let parsed = Self.parseNeteasePlaylistJson(eapiBody, fallbackId: cleanId) {
                    return parsed
                }
            }
            let urlStr = customBase.isEmpty
                ? "https://music.163.com/api/v6/playlist/detail?id=\(cleanId)&n=100"
                : "\(customBase)/playlist/detail?id=\(cleanId)"
            guard let body = await fetchText(urlStr, referer: "https://music.163.com/", cookie: cookie) else { return nil }
            return Self.parseNeteasePlaylistJson(body, fallbackId: cleanId)

        case .qq:
            let urlStr = customBase.isEmpty
                ? "https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&disstid=\(cleanId)&format=json"
                : "\(customBase)/songlist?id=\(cleanId)"
            guard let body = await fetchText(urlStr, referer: "https://y.qq.com/", cookie: cookie) else { return nil }
            return Self.parseQqPlaylistJson(body, fallbackId: cleanId)

        case .kugou:
            let urlStr = customBase.isEmpty
                ? "https://mobilecdn.kugou.com/api/v3/special/song?specialid=\(cleanId)&page=1&pagesize=50&format=json"
                : "\(customBase)/playlist/track/all?id=\(cleanId)"
            guard let body = await fetchText(urlStr, referer: "https://www.kugou.com/", cookie: cookie) else { return nil }
            return Self.parseKugouPlaylistJson(body, fallbackId: cleanId)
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
            let vkeyJson = "{\"req_0\":{\"module\":\"vkey.GetVkeyServer\",\"method\":\"CgiGetVkey\",\"param\":{\"guid\":\"10000\",\"songmid\":[\"\(track.remoteId)\"],\"songtype\":[0],\"uin\":\"0\",\"loginflag\":1,\"platform\":\"20\"}}}"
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
        // Always try the track's own platform first (even if feeLimited, because VIP cookies can unlock it).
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

    public static func parseNeteaseSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let result = root["result"] as? [String: Any],
              let songs = result["songs"] as? [[String: Any]]
        else { return [] }
        return songs.compactMap { obj in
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
                coverUrl: (al?["picUrl"] as? String) ?? "",
                feeLimited: fee == 1
            )
        }
    }

    public static func parseQqSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return [] }

        // Support both modern `u.y.qq.com/cgi-bin/musicu.fcg` (`req.data.body.song.list`)
        // and legacy `c.y.qq.com` (`data.song.list`).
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
            let albumName = ((obj["album"] as? [String: Any])?["name"] as? String) ?? (obj["albumname"] as? String) ?? ""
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
                feeLimited: payPlay == 1
            )
        }
    }

    public static func parseKugouSearchJson(_ json: String) -> [OnlineTrack] {
        guard let data = json.data(using: .utf8),
              let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let d = root["data"] as? [String: Any]
        else { return [] }

        // Support both `songsearch.kugou.com/song_search_v2` (`data.lists`)
        // and legacy `mobilecdn.kugou.com` (`data.info`).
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
        let rawTracks = (pl["tracks"] as? [[String: Any]]) ?? []
        let tracks: [OnlineTrack] = rawTracks.compactMap { obj in
            guard let tid = obj["id"] as? Int, tid > 0,
                  let title = obj["name"] as? String, !title.isEmpty
            else { return nil }
            let ar = (obj["ar"] as? [[String: Any]]) ?? []
            let artist = ar.compactMap { $0["name"] as? String }.joined(separator: " / ")
            let al = obj["al"] as? [String: Any]
            return OnlineTrack(
                id: "netease:\(tid)",
                platform: .netease,
                remoteId: String(tid),
                title: title,
                artist: artist.isEmpty ? "ヨルシカ" : artist,
                album: (al?["name"] as? String) ?? "",
                durationSeconds: ((obj["dt"] as? Double) ?? 240_000) / 1000.0,
                coverUrl: (al?["picUrl"] as? String) ?? "",
                feeLimited: ((obj["fee"] as? Int) ?? 0) == 1
            )
        }
        return OnlinePlaylistSummary(
            id: "netease_pl:\(id)",
            platform: .netease,
            remoteId: id,
            name: name,
            creator: creator,
            trackCount: (pl["trackCount"] as? Int) ?? tracks.count,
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
        let songlist = (pl["songlist"] as? [[String: Any]]) ?? []
        let tracks: [OnlineTrack] = songlist.compactMap { obj in
            guard let mid = obj["songmid"] as? String, !mid.isEmpty,
                  let title = obj["songname"] as? String, !title.isEmpty
            else { return nil }
            let singers = (obj["singer"] as? [[String: Any]]) ?? []
            let artist = (singers.first?["name"] as? String) ?? "ヨルシカ"
            return OnlineTrack(
                id: "qq:\(mid)",
                platform: .qq,
                remoteId: mid,
                title: title,
                artist: artist,
                album: (obj["albumname"] as? String) ?? "",
                durationSeconds: Double((obj["interval"] as? Int) ?? 240)
            )
        }
        return OnlinePlaylistSummary(
            id: "qq_pl:\(fallbackId)",
            platform: .qq,
            remoteId: fallbackId,
            name: name,
            creator: creator,
            trackCount: (pl["songnum"] as? Int) ?? tracks.count,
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
            return OnlineTrack(
                id: "kugou:\(hash)",
                platform: .kugou,
                remoteId: hash,
                title: title,
                artist: artist,
                durationSeconds: Double((obj["duration"] as? Int) ?? 240)
            )
        }
        return OnlinePlaylistSummary(
            id: "kugou_pl:\(fallbackId)",
            platform: .kugou,
            remoteId: fallbackId,
            name: "酷狗歌单 #\(fallbackId)",
            trackCount: tracks.count,
            tracks: tracks
        )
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
