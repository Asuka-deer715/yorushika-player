import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// GitHub Release 检查结果：自动生成国内加速下载源（免 VPN 直连下载）。
public struct ReleaseInfo: Sendable {
    public let tagName: String
    public let releasePageUrl: String
    public let downloadUrl: String
    public let chinaMirrorUrl: String
    public let backupMirrorUrl: String
}

public enum ReleaseChecker {
    private static let repo = "Asuka-deer715/yorushika-player"
    private static let githubAPI = "https://api.github.com/repos/\(repo)/releases/latest"
    private static let githubPage = "https://github.com/\(repo)/releases/latest"
    // 已实测可用的国内 GitHub 加速镜像（首选 gh-proxy.com，备用 ghproxy.net）
    private static let chinaMirrorPrimary = "https://gh-proxy.com/"
    private static let chinaMirrorBackup = "https://ghproxy.net/"

    public static func latestTag() async -> String? {
        await latestRelease(assetSuffix: ".ipa")?.tagName
    }

    /// 依次通过 GitHub 官方 API 与国内代理检查最新版本，并匹配对应后缀的安装包下载地址。
    public static func latestRelease(assetSuffix: String = ".ipa") async -> ReleaseInfo? {
        let endpoints = [githubAPI, "\(chinaMirrorPrimary)\(githubAPI)"]
        for endpoint in endpoints {
            guard let url = URL(string: endpoint) else { continue }
            var request = URLRequest(url: url, timeoutInterval: 6)
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            request.setValue("YorushikaPlayer", forHTTPHeaderField: "User-Agent")
            guard let (data, response) = try? await URLSession.shared.data(for: request),
                  let http = response as? HTTPURLResponse,
                  (200...299).contains(http.statusCode),
                  let parsed = parseRelease(data, assetSuffix: assetSuffix)
            else { continue }
            return parsed
        }
        return nil
    }

    private static func parseRelease(_ data: Data, assetSuffix: String) -> ReleaseInfo? {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let tag = (json["tag_name"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
              version(tag) != nil
        else { return nil }
        let htmlUrl = (json["html_url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
        let safePage = (htmlUrl?.isEmpty == false) ? htmlUrl! : githubPage
        var matchedAsset = ""
        if let assets = json["assets"] as? [[String: Any]] {
            let suffix = assetSuffix.lowercased()
            for item in assets {
                let name = (item["name"] as? String ?? "").lowercased()
                let dl = (item["browser_download_url"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                if dl.hasPrefix("https://") && name.hasSuffix(suffix) {
                    matchedAsset = dl
                    break
                }
            }
        }
        let target = matchedAsset.isEmpty ? safePage : matchedAsset
        let primary = target.hasPrefix("https://github.com/") ? "\(chinaMirrorPrimary)\(target)" : target
        let backup = target.hasPrefix("https://github.com/") ? "\(chinaMirrorBackup)\(target)" : target
        return ReleaseInfo(
            tagName: tag,
            releasePageUrl: safePage,
            downloadUrl: target,
            chinaMirrorUrl: primary,
            backupMirrorUrl: backup
        )
    }

    private static func version(_ value: String) -> [Int]? {
        let clean = value.hasPrefix("v") || value.hasPrefix("V") ? String(value.dropFirst()) : value
        let parts = clean.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 3,
              parts.allSatisfy({ !$0.isEmpty && $0.allSatisfy(\.isNumber) }),
              parts.compactMap({ Int($0) }).count == 3
        else { return nil }
        return parts.compactMap { Int($0) }
    }

    public static func isNewer(_ candidate: String, than current: String) -> Bool {
        guard let left = version(candidate), let right = version(current) else { return false }
        return zip(left, right).first { $0.0 != $0.1 }.map { $0.0 > $0.1 } ?? false
    }
}
