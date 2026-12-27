import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(CryptoKit)
import CryptoKit
#else
import COpenSSL
#endif

public struct ReleaseInfo: Decodable, Sendable {
    let target: String
    let channel: String
    public let version: String
    public let name: String
    public let size: Int64
    public let sha256: String
    public let publishedAt: String
    public let notes: String
}

private final class UpdateTransfer: NSObject, URLSessionDownloadDelegate {
    let limit: Int64
    init(limit: Int64) { self.limit = limit }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64,
                    totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        if totalBytesWritten > limit || totalBytesExpectedToWrite > limit { downloadTask.cancel() }
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {}
}

public enum ReleaseChecker {
    public enum Failure: Error { case noPackage }
    private static let api = "https://api.yorushikaa.dpdns.org/v1"
    private static let query = "target=ios&channel=stable"
    private static let metadataLimit: Int64 = 128 * 1024
    private struct Download: Decodable { let url: String }

    private static func request(_ address: String, limit: Int64) async throws -> URL {
        guard let url = URL(string: address) else { throw URLError(.badURL) }
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = limit == metadataLimit ? 30 : 900
        let session = URLSession(configuration: config)
        defer { session.finishTasksAndInvalidate() }
        let (file, response) = try await session.download(for: URLRequest(url: url), delegate: UpdateTransfer(limit: limit))
        if (response as? HTTPURLResponse)?.statusCode == 404, url.path == "/v1/check" {
            try? FileManager.default.removeItem(at: file)
            throw Failure.noPackage
        }
        guard let http = response as? HTTPURLResponse, http.url == url, http.statusCode == 200,
              let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= limit else {
            try? FileManager.default.removeItem(at: file)
            throw URLError(.badServerResponse)
        }
        return file
    }

    private static func metadata(_ path: String) async throws -> Data {
        let file = try await request(api + path, limit: metadataLimit)
        defer { try? FileManager.default.removeItem(at: file) }
        return try Data(contentsOf: file)
    }

    public static func latestRelease() async throws -> ReleaseInfo {
        try parseRelease(await metadata("/check?\(query)"))
    }

    static func parseRelease(_ data: Data) throws -> ReleaseInfo {
        let info = try JSONDecoder().decode(ReleaseInfo.self, from: data)
        guard info.target == "ios", info.channel == "stable", version(info.version) != nil,
              !info.version.hasPrefix("v"), !info.version.hasPrefix("V"),
              ["yorushika-\(info.version)-ios.ipa", "yorushika-\(info.version)-ios-unsigned.ipa"].contains(info.name.lowercased()),
              (1...400 * 1024 * 1024).contains(info.size), info.sha256.utf8.count == 64,
              info.sha256.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }),
              ISO8601DateFormatter().date(from: info.publishedAt) != nil
        else { throw URLError(.cannotParseResponse) }
        return info
    }

    static func downloadAddress(_ data: Data, for info: ReleaseInfo) throws -> String {
        let address = try JSONDecoder().decode(Download.self, from: data).url
        guard address == "https://download.yorushikaa.dpdns.org/releases/\(info.sha256)/\(info.name)" else {
            throw URLError(.badURL)
        }
        return address
    }

    public static func download(_ info: ReleaseInfo) async throws -> URL {
        let data = try await metadata("/download?\(query)&version=\(info.version)&sha256=\(info.sha256)")
        let address = try downloadAddress(data, for: info)
        let file = try await request(address, limit: info.size)
        let manager = FileManager.default
        defer { try? manager.removeItem(at: file) }
        try verify(file, for: info)
        try Task.checkCancellation()
        let directory = manager.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try manager.createDirectory(at: directory, withIntermediateDirectories: true)
        let destination = directory.appendingPathComponent(info.name)
        try manager.moveItem(at: file, to: destination)
        return destination
    }

    static func verify(_ file: URL, for info: ReleaseInfo) throws {
        let reader = try FileHandle(forReadingFrom: file)
        defer { try? reader.close() }
        var count: Int64 = 0
        #if canImport(CryptoKit)
        var hash = SHA256()
        #else
        guard let hash = EVP_MD_CTX_new() else { throw URLError(.cannotDecodeContentData) }
        defer { EVP_MD_CTX_free(hash) }
        guard EVP_DigestInit_ex(hash, EVP_sha256(), nil) == 1 else { throw URLError(.cannotDecodeContentData) }
        #endif
        while let chunk = try reader.read(upToCount: 256 * 1024), !chunk.isEmpty {
            try Task.checkCancellation()
            count += Int64(chunk.count)
            guard count <= info.size else { throw URLError(.dataLengthExceedsMaximum) }
            #if canImport(CryptoKit)
            hash.update(data: chunk)
            #else
            guard chunk.withUnsafeBytes({ EVP_DigestUpdate(hash, $0.baseAddress, $0.count) }) == 1 else {
                throw URLError(.cannotDecodeContentData)
            }
            #endif
        }
        #if canImport(CryptoKit)
        let digest = hash.finalize()
        #else
        var digest = [UInt8](repeating: 0, count: 32)
        guard EVP_DigestFinal_ex(hash, &digest, nil) == 1 else { throw URLError(.cannotDecodeContentData) }
        #endif
        guard count == info.size, digest.map({ String(format: "%02x", $0) }).joined() == info.sha256 else {
            throw URLError(.cannotDecodeContentData)
        }
    }

    private static func version(_ value: String) -> [Int]? {
        let clean = value.hasPrefix("v") || value.hasPrefix("V") ? String(value.dropFirst()) : value
        let parts = clean.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 3, parts.allSatisfy({ !$0.isEmpty && $0.utf8.allSatisfy { (48...57).contains($0) } }),
              parts.compactMap({ Int($0) }).count == 3 else { return nil }
        return parts.compactMap { Int($0) }
    }

    public static func isNewer(_ candidate: String, than current: String) -> Bool {
        guard let left = version(candidate), let right = version(current) else { return false }
        return zip(left, right).first { $0.0 != $0.1 }.map { $0.0 > $0.1 } ?? false
    }
}
