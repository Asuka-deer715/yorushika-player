import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public struct PlaylistInput: Sendable {
    public let platform: OnlinePlatform?
    public let id: String
    public let provider: String
    public let page: URL?

    private init(_ platform: OnlinePlatform?, _ id: String, _ provider: String = "", _ page: String? = nil) {
        self.platform = platform
        self.id = id
        self.provider = provider
        self.page = page.flatMap(URL.init(string:))
    }

    public static func parse(_ text: String, selected: OnlinePlatform) -> PlaylistInput? {
        let raw = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard raw.utf16.count <= 4096 else { return nil }
        func valid(_ s: String) -> Bool { s.range(of: #"^[A-Za-z0-9_-]{1,80}$"#, options: .regularExpression) != nil }
        func native(_ p: OnlinePlatform, _ id: String?) -> PlaylistInput? {
            guard let id, (p == .kugou && valid(id)) || id.range(of: #"^[0-9]{1,20}$"#, options: .regularExpression) != nil else { return nil }
            return PlaylistInput(p, id)
        }
        if let input = native(selected, raw) { return input }
        guard let match = raw.range(of: #"https?://[^\s]+"#, options: .regularExpression),
              let url = URLComponents(string: String(raw[match])), url.user == nil, url.port == nil else { return nil }
        let route = url.fragment.flatMap { $0.hasPrefix("/") ? URLComponents(string: $0) : nil } ?? url
        let path = route.path
        let end = String(path.split(separator: "/").last ?? "").replacingOccurrences(of: #"\.html$"#, with: "", options: .regularExpression)
        func query(_ key: String) -> String? { route.queryItems?.first { $0.name == key }?.value }
        switch url.host?.lowercased() {
        case "music.163.com", "y.music.163.com":
            return path.contains("/playlist") ? native(.netease, query("id") ?? end) : nil
        case "y.qq.com", "i.y.qq.com":
            let code = (path.contains("/playlist") || path.contains("/taoge")) ? query("id") ?? end : nil
            return native(.qq, query("disstid") ?? query("tid") ?? code)
        case "www.kugou.com", "kugou.com", "m.kugou.com":
            let collection = path.range(of: #"/(single|collection|special|playlist)(/|$)"#, options: .regularExpression) != nil
            return native(.kugou, query("global_collection_id") ?? (collection ? query("id") ?? end : nil))
        case "music.youtube.com", "www.youtube.com", "youtube.com", "m.youtube.com", "youtu.be":
            guard let id = query("list"), valid(id) else { return nil }
            return PlaylistInput(nil, id, "YouTube", "https://www.youtube.com/playlist?list=\(id)&hl=en")
        case "open.spotify.com":
            guard path.contains("/playlist/"), valid(end) else { return nil }
            return PlaylistInput(nil, end, "Spotify", "https://open.spotify.com/embed/playlist/\(end)")
        case "music.apple.com":
            guard path.contains("/playlist/"), end.range(of: #"^pl\.[A-Za-z0-9_-]{1,100}$"#, options: .regularExpression) != nil else { return nil }
            return PlaylistInput(nil, end, "Apple Music", "https://music.apple.com" + route.percentEncodedPath)
        default: return nil
        }
    }

    public func fetchPublic(selected: OnlinePlatform) async -> OnlinePlaylistSummary? {
        guard let page else { return nil }
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.timeoutIntervalForResource = 18
        let session = URLSession(configuration: config, delegate: PublicPageRedirects(), delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        var request = URLRequest(url: page)
        request.setValue("Mozilla/5.0", forHTTPHeaderField: "User-Agent")
        guard let (data, response) = try? await session.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200, data.count <= 6_000_000,
              let html = String(data: data, encoding: .utf8) else { return nil }
        return preview(html, selected: selected)
    }

    public func preview(_ html: String, selected: OnlinePlatform) -> OnlinePlaylistSummary? {
        typealias Row = [String: Any]
        let marker = provider == "Spotify" ? "__NEXT_DATA__" : provider == "YouTube" ? "ytInitialData" : "serialized-server-data"
        guard let start = html.range(of: marker)?.upperBound,
              let end = html[start...].range(of: "</script>")?.lowerBound,
              let a = html[start..<end].firstIndex(of: "{"), let b = html[start..<end].lastIndex(of: "}"), a < b,
              let root = try? JSONSerialization.jsonObject(with: Data(html[a...b].utf8)) as? Row else { return nil }
        var songs: [OnlineTrack] = []
        var seen = Set<String>()
        var name = ""
        func add(_ title: String?, _ artist: String?, _ key: String? = nil) {
            let title = String((title ?? "").trimmingCharacters(in: .whitespacesAndNewlines).prefix(300))
            let credit = String((artist ?? "").trimmingCharacters(in: .whitespacesAndNewlines).prefix(200))
            guard !title.isEmpty, songs.count < 2000 else { return }
            // A position in a public embed is not a track identity.
            let identifier = key ?? Data("\(title.utf16.count):\(title)\(credit)".utf8).base64EncodedString()
                .replacingOccurrences(of: "+", with: "-")
                .replacingOccurrences(of: "/", with: "_")
                .replacingOccurrences(of: "=", with: "")
            guard seen.insert(identifier).inserted else { return }
            let ref = "\(provider):\(id):\(identifier)"
            songs.append(OnlineTrack(id: "external:" + ref, platform: selected, remoteId: ref,
                title: title, artist: credit, durationSeconds: 0))
        }
        func child(_ row: Row, _ keys: String...) -> Row {
            keys.reduce(row) { result, key in
                (result[key] as? Row) ?? (result[key] as? [Row])?.first ?? [:]
            }
        }
        switch provider {
        case "Spotify":
            let entity = child(root, "props", "pageProps", "state", "data", "entity")
            name = entity["name"] as? String ?? entity["title"] as? String ?? ""
            for song in entity["trackList"] as? [Row] ?? [] {
                add(song["title"] as? String ?? song["name"] as? String, song["subtitle"] as? String)
            }
        case "Apple Music":
            for item in root["data"] as? [Row] ?? [root] {
                let sections = child(item, "data")["sections"] as? [Row] ?? []
                let header = sections.first { ($0["itemKind"] as? String) == "containerDetailHeaderLockup" ||
                    ($0["id"] as? String)?.contains("playlist-detail-header") == true }
                let kind = child(item, "intent")["$kind"] as? String ?? ""
                guard header != nil || kind.contains("PlaylistDetail") else { continue }
                name = child(header ?? [:], "items")["title"] as? String ?? ""
                for section in sections where section["itemKind"] as? String == "trackLockup" {
                    for song in section["items"] as? [Row] ?? [] {
                        let artists = (song["subtitleLinks"] as? [Row])?.compactMap { $0["title"] as? String }.joined(separator: " / ")
                        let artist = song["artistName"] as? String ?? artists ?? song["subtitle"] as? String
                        add(song["title"] as? String, artist)
                    }
                }
            }
        case "YouTube":
            name = child(root, "metadata", "playlistMetadataRenderer")["title"] as? String ?? ""
            func visit(_ node: Any, depth: Int) {
                guard depth < 60, songs.count < 2000 else { return }
                if let array = node as? [Any] { for value in array { visit(value, depth: depth + 1) }; return }
                guard let row = node as? Row else { return }
                let video = child(row, "playlistVideoRenderer")
                let lock = child(row, "lockupViewModel")
                if video.isEmpty && lock.isEmpty { for value in row.values { visit(value, depth: depth + 1) }; return }
                guard let vid = video["videoId"] as? String ?? lock["contentId"] as? String,
                      vid.range(of: #"^[A-Za-z0-9_-]{11}$"#, options: .regularExpression) != nil else { return }
                let meta = child(lock, "metadata", "lockupMetadataViewModel")
                let title = child(video, "title", "runs")["text"] as? String ?? child(video, "title")["simpleText"] as? String
                let credit = child(video, "shortBylineText", "runs")["text"] as? String ?? child(video, "longBylineText", "runs")["text"] as? String
                let label = child(meta, "metadata", "contentMetadataViewModel", "metadataRows", "metadataParts", "text")
                let artist = credit ?? label["content"] as? String ?? ""
                add(title ?? child(meta, "title")["content"] as? String, artist.replacingOccurrences(of: " - Topic", with: ""), vid)
            }
            visit(root, depth: 0)
        default: return nil
        }
        guard !songs.isEmpty else { return nil }
        return OnlinePlaylistSummary(id: "external:\(provider):\(id)", platform: selected, remoteId: id,
            name: name.isEmpty ? "\(provider) · \(id)" : String(name.prefix(200)), creator: provider, trackCount: songs.count, tracks: songs)
    }
}

private final class PublicPageRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(request.url?.scheme == "https" && request.url?.host == task.originalRequest?.url?.host ? request : nil)
    }
}
