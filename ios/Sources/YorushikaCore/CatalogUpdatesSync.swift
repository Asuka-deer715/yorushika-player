import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// 作品目录双源联网同步模块（国内免 VPN CDN + 实时 Apple iTunes 官方接口）：
/// 1. 优先通过 jsDelivr 国内 CDN（回退 GitHub raw）拉取 catalog-updates.json（精准简介/致敬翻唱/封面）；
/// 2. 同时直连 Apple iTunes Japan Lookup API（ヨルシカ artistId=1250709916），
///    即使仓库 JSON 尚未手动更新，也能实时发现并同步最新发行单曲/专辑与 600x600 官方封面；
/// 3. 全部结果落盘缓存至本地，离线启动也能直接展示。
public enum CatalogUpdatesSync {
    private static let remoteCatalogURLs: [URL] = [
        URL(string: "https://cdn.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/catalog-updates.json")!,
        URL(string: "https://fastly.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/catalog-updates.json")!,
        URL(string: "https://raw.githubusercontent.com/Yorushika-Player/yorushika-player/main/catalog-updates.json")!,
        URL(string: "https://cdn.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/catalog-updates.json")!,
        URL(string: "https://fastly.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/catalog-updates.json")!,
        URL(string: "https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/catalog-updates.json")!,
    ]
    private static let yorushikaArtistID = "1250709916"
    private static let builtInLatestDate = "2026-03-04"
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

    private static func categoryKey(_ cat: ReleaseCategory) -> String {
        switch cat {
        case .band, .all: return "band"
        case .nbuna: return "nbuna"
        case .suis: return "suis"
        case .collabN: return "collab-n"
        case .collabS: return "collab-s"
        case .other: return "other"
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

    @discardableResult
    public static func loadCached() -> Int {
        guard let url = cacheURL,
              let data = try? Data(contentsOf: url),
              let (releases, descriptions) = parsePayload(data)
        else { return 0 }
        return CatalogData.applyRemoteReleases(releases, descriptions: descriptions)
    }

    /// 执行双源联网同步：jsDelivr 国内 CDN 目录 JSON + Apple iTunes 官方实时新歌探测。
    @discardableResult
    public static func syncRemote() async -> Int {
        var knownMap: [String: YorushikaRelease] = [:]
        var knownDescriptions: [String: String] = [:]
        var coverUrls: [String: String] = [:]

        // 1. 基线读取本地缓存
        if let url = cacheURL,
           let data = try? Data(contentsOf: url),
           let (cached, descs) = parsePayload(data) {
            for rel in cached {
                knownMap[rel.id] = rel
                if rel.coverUrl.hasPrefix("https://") { coverUrls[rel.id] = rel.coverUrl }
            }
            for (k, v) in descs { knownDescriptions[k] = v }
        }

        // 2. 通过国内 CDN 镜像拉取仓库维护的 catalog-updates.json
        var remoteData: Data?
        for url in remoteCatalogURLs {
            if let data = await fetchData(url), parsePayload(data) != nil {
                remoteData = data
                break
            }
        }
        if let data = remoteData, let payload = parsePayload(data) {
            var parsed = payload.0
            for (k, v) in payload.1 { knownDescriptions[k] = v }
            for i in parsed.indices {
                var rel = parsed[i]
                if !rel.coverUrl.hasPrefix("https://"),
                   let artUrl = await fetchItunesArtworkUrl(artist: rel.artist, title: rel.title) {
                    rel = YorushikaRelease(
                        id: rel.id, title: rel.title, romaji: rel.romaji, year: rel.year,
                        releaseDate: rel.releaseDate, kind: rel.kind, category: rel.category,
                        description: rel.description, coverAssetName: "", coverUrl: artUrl,
                        artist: rel.artist, credit: rel.credit, sourceUrl: rel.sourceUrl, tracks: rel.tracks
                    )
                    parsed[i] = rel
                }
                knownMap[rel.id] = rel
                if rel.coverUrl.hasPrefix("https://") { coverUrls[rel.id] = rel.coverUrl }
            }
        }

        // 3. 实时直连 Apple iTunes Japan Lookup API，发现比《二人称》更新的新发行
        let existingList = Array(knownMap.values)
        let liveNew = await fetchLiveItunesReleases(existing: existingList)
        for rel in liveNew {
            knownMap[rel.id] = rel
            if rel.coverUrl.hasPrefix("https://") { coverUrls[rel.id] = rel.coverUrl }
        }

        let finalList = Array(knownMap.values)
        guard !finalList.isEmpty || !knownDescriptions.isEmpty else { return 0 }

        // 4. 写回合并缓存并更新内存目录
        if let url = cacheURL {
            let serializedReleases: [[String: Any]] = finalList.map { rel in
                [
                    "id": rel.id,
                    "name": rel.title,
                    "date": rel.releaseDate,
                    "category": categoryKey(rel.category),
                    "artist": rel.artist,
                    "kind": rel.kind,
                    "description": rel.description,
                    "credit": rel.credit,
                    "source": rel.sourceUrl,
                    "coverUrl": rel.coverUrl,
                    "tracks": rel.tracks,
                ]
            }
            let payload: [String: Any] = [
                "version": 1,
                "releases": serializedReleases,
                "descriptions": knownDescriptions,
                "coverUrls": coverUrls,
            ]
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            if let encoded = try? JSONSerialization.data(withJSONObject: payload) {
                try? encoded.write(to: url, options: .atomic)
            }
        }
        return CatalogData.applyRemoteReleases(finalList, descriptions: knownDescriptions)
    }

    private static func fetchLiveItunesReleases(existing: [YorushikaRelease]) async -> [YorushikaRelease] {
        guard let url = URL(string: "https://itunes.apple.com/lookup?id=\(yorushikaArtistID)&entity=album&country=jp&limit=30"),
              let data = await fetchData(url),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let results = root["results"] as? [[String: Any]]
        else { return [] }

        let allKnown = CatalogData.releases + existing
        let existingIds = Set(allKnown.map(\.id))
        let existingKeys = Set(allKnown.map { "\($0.releaseDate)|\($0.title.lowercased())" })
        var added: [YorushikaRelease] = []

        for obj in results {
            guard (obj["wrapperType"] as? String) == "collection",
                  let colId = obj["collectionId"] as? Int, colId > 0
            else { continue }
            let releaseId = "itunes-\(colId)"
            let dateRaw = (obj["releaseDate"] as? String) ?? ""
            let date = String(dateRaw.prefix(10))
            guard date.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil,
                  date > builtInLatestDate
            else { continue }

            let origName = ((obj["collectionName"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let cleanName = origName.replacingOccurrences(
                of: #"\s*-\s*(Single|EP)$"#,
                with: "",
                options: [.regularExpression, .caseInsensitive]
            ).trimmingCharacters(in: .whitespacesAndNewlines)
            guard !cleanName.isEmpty,
                  !existingIds.contains(releaseId),
                  !existingKeys.contains("\(date)|\(cleanName.lowercased())")
            else { continue }

            let art100 = (obj["artworkUrl100"] as? String) ?? ""
            let coverUrl = art100.hasPrefix("https://")
                ? art100.replacingOccurrences(of: #"\d+x\d+bb"#, with: "600x600bb", options: .regularExpression)
                : ""
            let trackCount = (obj["trackCount"] as? Int) ?? 1
            let viewUrl = (obj["collectionViewUrl"] as? String) ?? ""
            let sourceUrl = viewUrl.hasPrefix("https://") ? viewUrl : "https://yorushika.com/discography/"
            let tracks = await fetchItunesAlbumTracks(collectionId: colId)
            added.append(
                YorushikaRelease(
                    id: releaseId,
                    title: cleanName,
                    romaji: "",
                    year: String(date.prefix(4)),
                    releaseDate: date,
                    kind: trackCount <= 1 ? "Digital Single" : "Album",
                    category: .band,
                    description: "实时同步自 Apple Music 官方发行库（\(date)）",
                    coverAssetName: "",
                    coverUrl: coverUrl,
                    artist: "ヨルシカ",
                    credit: "Apple Music 实时同步",
                    sourceUrl: sourceUrl,
                    tracks: tracks.isEmpty ? [cleanName] : tracks
                )
            )
        }
        return added
    }

    private static func fetchItunesAlbumTracks(collectionId: Int) async -> [String] {
        guard let url = URL(string: "https://itunes.apple.com/lookup?id=\(collectionId)&entity=song&country=jp"),
              let data = await fetchData(url),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let results = root["results"] as? [[String: Any]]
        else { return [] }
        return results.compactMap { obj in
            guard (obj["wrapperType"] as? String) == "track",
                  let name = (obj["trackName"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !name.isEmpty
            else { return nil }
            return name
        }
    }

    private static func fetchItunesArtworkUrl(artist: String, title: String) async -> String? {
        let term = [artist, title].filter { !$0.isEmpty }.joined(separator: " ")
        guard !term.isEmpty,
              let encoded = term.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
              let url = URL(string: "https://itunes.apple.com/search?term=\(encoded)&country=jp&entity=song&limit=1"),
              let data = await fetchData(url),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let results = root["results"] as? [[String: Any]],
              let first = results.first,
              let art100 = first["artworkUrl100"] as? String,
              art100.hasPrefix("https://")
        else { return nil }
        return art100.replacingOccurrences(of: #"\d+x\d+bb"#, with: "600x600bb", options: .regularExpression)
    }

    private static func fetchData(_ url: URL) async -> Data? {
        var req = URLRequest(url: url, timeoutInterval: 6)
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("yorushika-player-ios", forHTTPHeaderField: "User-Agent")
        guard let (data, resp) = try? await URLSession.shared.data(for: req),
              let http = resp as? HTTPURLResponse,
              (200...299).contains(http.statusCode),
              data.count <= maxBytes
        else { return nil }
        return data
    }
}
