import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(CryptoKit)
import CryptoKit
#endif

/**
 * Wave 3B-5 (E15): Formal local audio stream cache matching desktop `audio-file-cache.cjs` & Android `AudioFileCache.kt`.
 * - Keyed strictly by `sha256("\(platform.rawValue):\(remoteId)")`, NEVER by song title.
 * - NEVER stores cookies, tokens, or signed temporary stream URLs.
 * - Enforces 256 MiB total cap (LRU eviction by mtime) and 64 MiB per-file cap.
 */
public final class AudioFileCache: @unchecked Sendable {
    public static let defaultMaxTotalBytes: Int64 = 256 * 1024 * 1024
    public static let defaultMaxFileBytes: Int64 = 64 * 1024 * 1024

    public let directory: URL
    public let maxTotalBytes: Int64
    public let maxFileBytes: Int64
    private let lock = NSLock()
    private var inflight = Set<String>()

    public init(
        directory: URL,
        maxTotalBytes: Int64 = AudioFileCache.defaultMaxTotalBytes,
        maxFileBytes: Int64 = AudioFileCache.defaultMaxFileBytes
    ) {
        self.directory = directory
        self.maxTotalBytes = maxTotalBytes
        self.maxFileBytes = maxFileBytes
    }

    public static func cacheKey(platform: OnlinePlatform, remoteId: String) -> String {
        let raw = "\(platform.rawValue):\(remoteId.trimmingCharacters(in: .whitespacesAndNewlines))"
        #if canImport(CryptoKit)
        let digest = SHA256.hash(data: Data(raw.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
        #else
        var hash: UInt64 = 14695981039346656037
        for byte in raw.utf8 {
            hash ^= UInt64(byte)
            hash &*= 1099511628211
        }
        return String(format: "%016llx", hash)
        #endif
    }

    private func binURL(_ key: String) -> URL { directory.appendingPathComponent("\(key).bin") }
    private func metaURL(_ key: String) -> URL { directory.appendingPathComponent("\(key).bin.json") }

    private struct CacheMeta: Codable {
        let size: Int64
        let type: String
    }

    public func getCachedFile(platform: OnlinePlatform, remoteId: String) -> URL? {
        let cleanId = remoteId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanId.isEmpty else { return nil }
        let key = Self.cacheKey(platform: platform, remoteId: cleanId)
        let file = binURL(key)
        let meta = metaURL(key)
        guard FileManager.default.fileExists(atPath: file.path),
              let metaData = try? Data(contentsOf: meta),
              let parsed = try? JSONDecoder().decode(CacheMeta.self, from: metaData),
              parsed.size > 0,
              let attrs = try? FileManager.default.attributesOfItem(atPath: file.path),
              let actualSize = attrs[.size] as? Int64,
              actualSize == parsed.size else {
            return nil
        }
        try? FileManager.default.setAttributes([.modificationDate: Date()], ofItemAtPath: file.path)
        return file
    }

    @discardableResult
    public func storeComplete(
        platform: OnlinePlatform,
        remoteId: String,
        data: Data,
        contentType: String = "audio/mpeg",
        cacheControl: String = ""
    ) -> URL? {
        let cleanId = remoteId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanId.isEmpty else { return nil }
        if cacheControl.localizedCaseInsensitiveContains("no-store") { return nil }
        let size = Int64(data.count)
        guard size > 0 && size <= maxFileBytes else { return nil }
        let key = Self.cacheKey(platform: platform, remoteId: cleanId)

        lock.lock()
        guard inflight.insert(key).inserted else {
            lock.unlock()
            return nil
        }
        lock.unlock()
        defer {
            lock.lock()
            inflight.remove(key)
            lock.unlock()
        }

        let target = binURL(key)
        let temp = directory.appendingPathComponent("\(key).bin.part")
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try data.write(to: temp, options: [.atomic])
            if FileManager.default.fileExists(atPath: target.path) {
                try FileManager.default.removeItem(at: target)
            }
            try FileManager.default.moveItem(at: temp, to: target)
            let meta = CacheMeta(size: size, type: contentType.isEmpty ? "audio/mpeg" : contentType)
            let encoded = try JSONEncoder().encode(meta)
            try encoded.write(to: metaURL(key), options: [.atomic])
            trimLru()
            return target
        } catch {
            try? FileManager.default.removeItem(at: temp)
            return nil
        }
    }

    private func tryClaimInflight(_ key: String, maxConcurrent: Int) -> Bool {
        lock.withLock {
            guard inflight.count < maxConcurrent else { return false }
            return inflight.insert(key).inserted
        }
    }

    private func releaseInflight(_ key: String) {
        lock.withLock {
            _ = inflight.remove(key)
        }
    }

    public func cacheStreamInBackground(platform: OnlinePlatform, remoteId: String, streamUrl: String) async {
        guard !remoteId.isEmpty, let url = URL(string: streamUrl),
              (url.scheme == "http" || url.scheme == "https"),
              getCachedFile(platform: platform, remoteId: remoteId) == nil else { return }
        let key = Self.cacheKey(platform: platform, remoteId: remoteId)
        guard tryClaimInflight(key, maxConcurrent: 2) else { return }
        defer { releaseInflight(key) }

        var req = URLRequest(url: url, timeoutInterval: 25)
        req.setValue("Mozilla/5.0", forHTTPHeaderField: "User-Agent")
        guard let (data, response) = try? await URLSession.shared.data(for: req),
              let http = response as? HTTPURLResponse,
              http.statusCode == 200 else { return }
        let cc = http.value(forHTTPHeaderField: "Cache-Control") ?? ""
        if cc.localizedCaseInsensitiveContains("no-store") { return }
        let expectedLen = http.expectedContentLength
        if expectedLen > 0 && (Int64(data.count) != expectedLen || expectedLen > maxFileBytes) { return }
        let size = Int64(data.count)
        guard size > 0 && size <= maxFileBytes else { return }
        let target = binURL(key)
        let temp = directory.appendingPathComponent("\(key).bin.part")
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try data.write(to: temp, options: [.atomic])
            if FileManager.default.fileExists(atPath: target.path) {
                try FileManager.default.removeItem(at: target)
            }
            try FileManager.default.moveItem(at: temp, to: target)
            let mime = (http.mimeType ?? "audio/mpeg")
            let encoded = try JSONEncoder().encode(CacheMeta(size: size, type: mime))
            try encoded.write(to: metaURL(key), options: [.atomic])
            trimLru()
        } catch {
            try? FileManager.default.removeItem(at: temp)
        }
    }

    public func trimLru() {
        guard let entries = try? FileManager.default.contentsOfDirectory(
            at: directory,
            includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey],
            options: [.skipsHiddenFiles]
        ) else { return }
        let bins = entries.filter { $0.pathExtension == "bin" }
        let sorted = bins.sorted { a, b in
            let ma = (try? a.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            let mb = (try? b.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            return ma > mb
        }
        var total: Int64 = 0
        for file in sorted {
            let sz = Int64((try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
            total += sz
            if total > maxTotalBytes {
                try? FileManager.default.removeItem(at: file)
                try? FileManager.default.removeItem(at: URL(fileURLWithPath: file.path + ".json"))
            }
        }
    }

    public func totalBytes() -> Int64 {
        guard let entries = try? FileManager.default.contentsOfDirectory(
            at: directory,
            includingPropertiesForKeys: [.fileSizeKey],
            options: [.skipsHiddenFiles]
        ) else { return 0 }
        return entries
            .filter { $0.pathExtension == "bin" }
            .reduce(0) { acc, url in
                acc + Int64((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
            }
    }

    public func clearAll() {
        guard let entries = try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil) else { return }
        for file in entries {
            try? FileManager.default.removeItem(at: file)
        }
    }
}
