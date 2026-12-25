import Foundation

public struct OnlineVideo: Identifiable, Sendable {
    public let platform: OnlinePlatform
    public let remoteId: String
    public let title: String
    public let artist: String
    public let cover: String
    public let durationSeconds: Int
    public let unavailableReason: String?
    public var id: String { platform.rawValue + ":" + remoteId }

    public init(
        platform: OnlinePlatform,
        remoteId: String,
        title: String,
        artist: String,
        cover: String = "",
        durationSeconds: Int = 0,
        unavailableReason: String? = nil
    ) {
        self.platform = platform
        self.remoteId = remoteId
        self.title = title
        self.artist = artist
        self.cover = cover
        self.durationSeconds = durationSeconds
        self.unavailableReason = unavailableReason
    }
}

public struct VideoResolveResult: Sendable {
    public let url: String?
    public let errorMessage: String?

    public init(url: String? = nil, errorMessage: String? = nil) {
        self.url = url
        self.errorMessage = errorMessage
    }
}

public enum VideoWire {
    private static let neteaseDomains = ["music.126.net", "music.163.com", "vod.126.net"]
    private static let qqDomains = [
        "music.tc.qq.com",
        "mv.music.tc.qq.com",
        "video.qq.com",
        "qqmusic.qq.com",
        "stream.qqmusic.qq.com",
        "qmv-xyy.tencentmusic.com",
        "apd-vlive.tc.qq.com",
        "qmv.gtimg.cn",
    ]
    private static let kugouDomains = ["kugou.com"]
    private static let kugouQualityKeys = ["rq", "sq", "hd", "sd", "le"]
    private static let neteaseBrsKeys = ["1080", "720", "480", "240"]

    public static func validId(_ p: OnlinePlatform, _ id: String) -> Bool {
        let pattern = p == .netease ? "^[1-9][0-9]*$" : p == .qq ? "^[A-Za-z0-9]{1,32}$" : "^[a-fA-F0-9]{32}$"
        return id.range(of: pattern, options: .regularExpression) != nil
    }

    private static func string(_ value: Any?) -> String {
        if let s = value as? String { return s }
        if let n = value as? NSNumber { return n.stringValue }
        return ""
    }

    private static func allHttpUrls(_ value: Any?) -> [String] {
        guard let arr = value as? [Any] else { return [] }
        return arr.map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { $0.hasPrefix("http://") || $0.hasPrefix("https://") }
    }

    private static func isCompleteMediaUrl(_ raw: String) -> Bool {
        guard let comps = URLComponents(string: raw),
              ["http", "https"].contains(comps.scheme ?? ""),
              let host = comps.host, !host.isEmpty
        else { return false }
        return comps.path.count > 1
    }

    private static func firstHttpUrl(_ value: Any?) -> String? {
        allHttpUrls(value).first(where: isCompleteMediaUrl)
    }

    private static func normalizeMediaUrl(_ raw: String) -> String {
        if raw.hasPrefix("//") { return "https:" + raw }
        if raw.hasPrefix("http://") { return "https://" + raw.dropFirst(7) }
        return raw
    }

    public static func parse(platform: OnlinePlatform, raw: String?) -> [OnlineVideo] {
        guard let root = TogetherWire.parse(raw) else { return [] }
        let req = (root["req"] as? [String: Any])?["data"] as? [String: Any]
        let d = (req?["body"] as? [String: Any]) ?? TogetherWire.data(root)
        let rows: [[String: Any]]
        switch platform {
        case .netease:
            rows = (root["result"] as? [String: Any])?["mvs"] as? [[String: Any]] ?? []
        case .qq:
            rows = ((d["mv"] as? [String: Any])?["list"] ?? d["list"]) as? [[String: Any]] ?? []
        case .kugou:
            rows = (d["lists"] ?? d["info"]) as? [[String: Any]] ?? []
        }
        return rows.prefix(20).compactMap { row in
            let id: String
            switch platform {
            case .netease: id = string(row["id"])
            case .qq:
                let vid = string(row["vid"])
                id = vid.isEmpty ? string(row["v_id"]) : vid
            case .kugou:
                let mvHash = string(row["MvHash"])
                id = mvHash.isEmpty ? string(row["hash"]) : mvHash
            }
            let title = [row["name"], row["title"], row["MvName"], row["mv_name"], row["filename"]]
                .map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }
                .first { !$0.isEmpty } ?? ""
            guard validId(platform, id), !title.isEmpty else { return nil }
            // QQ 排除非官方上传者条目，但保留官方 MV 的地区/版权受限说明
            if platform == .qq, !["", "0"].contains(string(row["uploader_uin"])) { return nil }
            let unavailable: String? = {
                guard platform == .qq else { return nil }
                let msg = string(row["msg"]).trimmingCharacters(in: .whitespacesAndNewlines)
                if !msg.isEmpty { return msg }
                if (row["notplay"] as? Int ?? 0) != 0 { return "当前平台标记为暂不可播放" }
                return nil
            }()
            let names = (row["singer_list"] as? [[String: Any]])?.compactMap { $0["name"] as? String }.joined(separator: " / ")
            let artist = [row["artistName"], row["SingerName"], row["singername"], names]
                .map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }
                .first { !$0.isEmpty } ?? ""
            let rawCover = [row["cover"], row["mv_pic_url"], row["Pic"], row["imgurl"]]
                .map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }
                .first { !$0.isEmpty } ?? ""
            let cover = normalizeMediaUrl(rawCover.replacingOccurrences(of: "{size}", with: "400"))
            let rawDur = (row["duration"] as? Int) ?? Int(string(row["duration"])) ?? 0
            let durationSec = max(0, platform == .netease ? rawDur / 1000 : rawDur)
            return OnlineVideo(
                platform: platform,
                remoteId: id,
                title: title,
                artist: artist,
                cover: cover,
                durationSeconds: durationSec,
                unavailableReason: unavailable
            )
        }
    }

    public static func kugouPermitted(_ raw: String?, id: String) -> Bool {
        guard let root = TogetherWire.parse(raw), root["status"] as? Int == 1, let rows = root["data"] as? [[String: Any]] else { return false }
        return rows.contains { row in
            string(row["hash"]).lowercased() == id.lowercased() &&
                row["status"] as? Int == 1 &&
                row["fail_process"] as? Int == 0 &&
                row["pay_type"] as? Int == 0 &&
                row["privilege"] as? Int == 0
        }
    }

    public static func stream(_ p: OnlinePlatform, _ raw: String?, id: String) -> String? {
        guard let root = TogetherWire.parse(raw) else { return nil }
        let d = TogetherWire.data(root)
        var result = ""
        switch p {
        case .netease:
            guard root["code"] as? Int == 200 else { return nil }
            let direct = string(d["url"]).trimmingCharacters(in: .whitespacesAndNewlines)
            if !direct.isEmpty {
                result = direct
            } else if let brs = d["brs"] as? [String: Any] {
                result = neteaseBrsKeys.compactMap { q in
                    let candidate = string(brs[q]).trimmingCharacters(in: .whitespacesAndNewlines)
                    return candidate.isEmpty ? nil : candidate
                }.first ?? ""
            }
        case .qq:
            if let direct = (root["req"] ?? root["mvUrl"]) as? [String: Any] {
                guard direct["code"] as? Int == 0,
                      let rows = ((direct["data"] as? [String: Any])?[id] as? [String: Any])?["mp4"] as? [[String: Any]]
                else { return nil }
                let sorted = rows.sorted { ($0["filetype"] as? Int ?? 0) > ($1["filetype"] as? Int ?? 0) }
                for file in sorted {
                    // 优先取带完整文件路径的 https 链接，避免 QQ url 字段返回裸域名 http://mv6.music.tc.qq.com/ 触发 403
                    var candidates: [String] = []
                    candidates.append(contentsOf: allHttpUrls(file["freeflow_url"]))
                    candidates.append(contentsOf: allHttpUrls(file["url"]))
                    candidates.append(contentsOf: allHttpUrls(file["comm_url"]))
                    let valid = string(file["validUrl"]).trimmingCharacters(in: .whitespacesAndNewlines)
                    if !valid.isEmpty { candidates.append(valid) }
                    let filtered = candidates.filter(isCompleteMediaUrl)
                    if let best = filtered.first(where: { $0.hasPrefix("https://") }) ?? filtered.first {
                        result = best
                        break
                    }
                }
            } else {
                guard root["code"] as? Int == 200, let files = (root["files"] ?? d["files"]) as? [[String: Any]] else { return nil }
                result = files.sorted { ($0["quality"] as? Int ?? 0) > ($1["quality"] as? Int ?? 0) }
                    .compactMap { firstHttpUrl($0["urls"]) }.first ?? ""
            }
        case .kugou:
            if let privileges = root["privileges"] as? [String: Int] {
                guard root["status"] as? Int == 1, privileges[id.lowercased()] == 0 else { return nil }
                result = string(((d[id.lowercased()] ?? d[id.uppercased()]) as? [String: Any])?["downurl"])
            } else if root["status"] as? Int == 1, let mvData = root["mvdata"] as? [String: Any] {
                for tier in kugouQualityKeys {
                    guard let obj = mvData[tier] as? [String: Any] else { continue }
                    let primary = string(obj["downurl"]).trimmingCharacters(in: .whitespacesAndNewlines)
                    if !primary.isEmpty { result = primary; break }
                    if let backup = firstHttpUrl(obj["backupdownurl"]) { result = backup; break }
                }
            }
        }
        if p == .netease && result.hasPrefix("http://") {
            result = "https://" + result.dropFirst(7)
        }
        guard let url = URLComponents(string: result),
              ["https", "http"].contains(url.scheme ?? ""),
              let host = url.host?.lowercased(),
              url.user == nil, url.password == nil, url.port == nil
        else { return nil }
        let domains = p == .netease ? neteaseDomains : p == .qq ? qqDomains : kugouDomains
        guard domains.contains(where: { host == $0 || host.hasSuffix("." + $0) }),
              url.path.range(of: "preview|trial|\\.m3u8", options: [.regularExpression, .caseInsensitive]) == nil
        else { return nil }
        return result
    }

    public static func extractErrorReason(_ p: OnlinePlatform, _ raw: String?, id: String) -> String? {
        guard let root = TogetherWire.parse(raw) else { return nil }
        switch p {
        case .netease:
            let data = root["data"] as? [String: Any]
            let code = (data?["code"] as? Int) ?? (root["code"] as? Int) ?? 0
            let msg = [data?["msg"], root["msg"]].map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }.first { !$0.isEmpty } ?? ""
            if code == -125 { return msg.isEmpty ? "网易云：版权方要求，当前资源暂时无法使用" : msg }
            if !msg.isEmpty { return "网易云：\(msg)" }
            if code != 200 && code != 0 { return "网易云返回错误码 \(code)" }
            return nil
        case .qq:
            guard let node = (root["req"] ?? root["mvUrl"]) as? [String: Any],
                  let mp4s = ((node["data"] as? [String: Any])?[id] as? [String: Any])?["mp4"] as? [[String: Any]]
            else { return nil }
            let codes = mp4s.compactMap { $0["code"] as? Int }
            if codes.contains(2000) { return "QQ 音乐：该 MV 在当前国家/地区受版权限制，暂不支持播放" }
            if codes.contains(1000) { return "QQ 音乐：该 MV 需要账号授权或暂无免费播放权限" }
            return nil
        case .kugou:
            let tip = [root["play_limit_tips"], root["error"]].map { string($0).trimmingCharacters(in: .whitespacesAndNewlines) }.first { !$0.isEmpty } ?? ""
            if !tip.isEmpty { return "酷狗音乐：\(tip)" }
            if let priv = root["privilege"] as? Int, priv > 0 {
                return "酷狗音乐：该 MV 受版权或会员权限限制（privilege=\(priv)），未返回免费直链"
            }
            return nil
        }
    }
}
