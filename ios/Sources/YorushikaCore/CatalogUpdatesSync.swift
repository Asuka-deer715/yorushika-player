import Foundation

/// 远程作品目录静默同步模块（对齐 PC 端 catalog-updates.cjs 与 Android CatalogUpdatesSync.kt）：
/// - 从 GitHub 仓库读取 catalog-updates.json 并落盘缓存；
/// - 夜鹿发新歌/翻唱（如 unravel）时无需重新打包即可自动刷新作品目录；
/// - 离线或超时时无缝使用本地缓存与内置目录。
public enum CatalogUpdatesSync {
    public static let remoteCatalogURL = URL(
        string: "https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/catalog-updates.json"
    )!
    private static let cacheFileName = "catalog-updates.json"
    private static let maxBytes = 1024 * 1024

    private static var cacheURL: URL? {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)
            .first?
            .appendingPathComponent("YorushikaPlayer", isDirectory: true)
            .appendingPathComponent(cacheFileName)
    }

    private struct RawPayload: Decodable {
        let releases: [RawRelease]?
        let descriptions: [String: String]?
        let coverUrls: [String: String]?
    }

    private struct RawRelease: Decodable {
        let id: String?
        let name: String?
        let title: String?
        let romaji: String?
        let date: String?
        let category: String?
        let kind: String?
        let album: String?
        let artist: String?
        let credit: String?
        let description: String?
        let coverUrl: String?
        let source: String?
        let tracks: [String]?
    }

    private static func parseCategory(_ raw: String) -> ReleaseCategory? {
        switch raw.lowercased() {
        case "band": return .band
        case "nbuna": return .nbuna
        case "suis": return .suis
        case "collab-n": return .collabN
        case "collab-s": return .collabS
        case "other": return .other
        default: return nil
        }
    }

    private static func parsePayload(_ data: Data) -> ([YorushikaRelease], [String: String])? {
        guard data.count <= maxBytes,
              let raw = try? JSONDecoder().decode(RawPayload.self, from: data),
              let rawReleases = raw.releases
        else { return nil }

        var releases: [YorushikaRelease] = []
        for item in rawReleases.prefix(200) {
            let id = (item.id ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let title = (item.name ?? item.title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let date = (item.date ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !id.isEmpty, id.count <= 80,
                  !title.isEmpty,
                  date.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil,
                  let category = parseCategory((item.category ?? "").trimmingCharacters(in: .whitespacesAndNewlines)),
                  let rawTracks = item.tracks
            else { continue }

            let tracks = rawTracks.prefix(200)
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
            guard !tracks.isEmpty else { continue }

            let defaultArtist: String = {
                switch category {
                case .band, .other, .all: return "ヨルシカ"
                case .nbuna, .collabN: return "n-buna"
                case .suis, .collabS: return "suis"
                }
            }()
            let artist = (item.artist ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let source = (item.source ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let directCover = (item.coverUrl ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let mapCover = (raw.coverUrls?[id] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let coverUrl = directCover.hasPrefix("https://") ? directCover : mapCover
            let album = (item.album ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let kind = (item.kind ?? "").trimmingCharacters(in: .whitespacesAndNewlines)

            releases.append(
                YorushikaRelease(
                    id: id,
                    title: String(title.prefix(200)),
                    romaji: (item.romaji ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
                    year: String(date.prefix(4)),
                    releaseDate: date,
                    kind: !kind.isEmpty ? kind : (!album.isEmpty ? album : (tracks.count == 1 ? "Digital Single" : "Album")),
                    category: category,
                    description: (item.description ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
                    coverAssetName: "",
                    coverUrl: coverUrl.hasPrefix("https://") ? coverUrl : "",
                    artist: String((artist.isEmpty ? defaultArtist : artist).prefix(120)),
                    credit: String((item.credit ?? "").trimmingCharacters(in: .whitespacesAndNewlines).prefix(200)),
                    sourceUrl: source.hasPrefix("https://") ? source : "https://yorushika.com/discography/",
                    tracks: tracks
                )
            )
        }

        var descriptions: [String: String] = [:]
        if let rawDesc = raw.descriptions {
            for (k, v) in rawDesc {
                let trimmed = v.trimmingCharacters(in: .whitespacesAndNewlines)
                if !k.isEmpty && !trimmed.isEmpty {
                    descriptions[String(k.prefix(80))] = String(trimmed.prefix(1000))
                }
            }
        }
        return (releases, descriptions)
    }

    /// 启动时先读取本地缓存并合并进内存目录，保证离线状态下也能看到上次更新的作品。
    @discardableResult
    public static func loadCached() -> Int {
        guard let url = cacheURL,
              let data = try? Data(contentsOf: url),
              let (releases, descriptions) = parsePayload(data)
        else { return 0 }
        return CatalogData.applyRemoteReleases(releases, descriptions: descriptions)
    }

    /// 从 GitHub 拉取最新 catalog-updates.json，成功时写入缓存并合并进 CatalogData。
    @discardableResult
    public static func syncRemote() async -> Int {
        var req = URLRequest(url: remoteCatalogURL)
        req.timeoutInterval = 8
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("yorushika-player-ios", forHTTPHeaderField: "User-Agent")
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              var (releases, descriptions) = parsePayload(data)
        else { return 0 }

        // 若新同步作品缺少封面 URL，自动通过 iTunes Search API 补齐高清封面
        var extraCovers: [String: String] = [:]
        for i in releases.indices where !releases[i].coverUrl.hasPrefix("https://") {
            let rel = releases[i]
            if let artUrl = await fetchItunesArtworkUrl(artist: rel.artist, title: rel.title) {
                extraCovers[rel.id] = artUrl
                releases[i] = YorushikaRelease(
                    id: rel.id,
                    title: rel.title,
                    romaji: rel.romaji,
                    year: rel.year,
                    releaseDate: rel.releaseDate,
                    kind: rel.kind,
                    category: rel.category,
                    description: rel.description,
                    coverAssetName: rel.coverAssetName,
                    coverUrl: artUrl,
                    artist: rel.artist,
                    credit: rel.credit,
                    sourceUrl: rel.sourceUrl,
                    tracks: rel.tracks
                )
            }
        }
        if let url = cacheURL {
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            if !extraCovers.isEmpty,
               var jsonObj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                var coverMap = (jsonObj["coverUrls"] as? [String: String]) ?? [:]
                for (k, v) in extraCovers { coverMap[k] = v }
                jsonObj["coverUrls"] = coverMap
                if let patched = try? JSONSerialization.data(withJSONObject: jsonObj) {
                    try? patched.write(to: url, options: .atomic)
                }
            } else {
                try? data.write(to: url, options: .atomic)
            }
        }
        return CatalogData.applyRemoteReleases(releases, descriptions: descriptions)
    }

    /// 通过 iTunes Search API 按歌手+歌名兜底检索 600x600 官方专辑封面 URL。
    private static func fetchItunesArtworkUrl(artist: String, title: String) async -> String? {
        let term = [artist, title].filter { !$0.isEmpty }.joined(separator: " ")
        guard !term.isEmpty,
              let encoded = term.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "https://itunes.apple.com/search?term=\(encoded)&country=jp&entity=song&limit=1")
        else { return nil }
        var req = URLRequest(url: url)
        req.timeoutInterval = 5
        req.setValue("yorushika-player-ios", forHTTPHeaderField: "User-Agent")
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let results = root["results"] as? [[String: Any]],
              let first = results.first,
              let art100 = first["artworkUrl100"] as? String,
              art100.hasPrefix("https://")
        else { return nil }
        return art100.replacingOccurrences(of: #"\d+x\d+bb"#, with: "600x600bb", options: .regularExpression)
    }
}
