import XCTest
@testable import YorushikaCore

final class ReleaseCheckerTests: XCTestCase {
    private let digest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    private func release(_ patch: [String: Any] = [:]) throws -> ReleaseInfo {
        let metadata: [String: Any] = ["target": "ios", "channel": "stable", "version": "0.1.10",
            "name": "Yorushika-0.1.10-iOS-unsigned.ipa", "size": 3, "sha256": digest,
            "publishedAt": "2026-12-25T00:00:00Z", "notes": ""]
        return try ReleaseChecker.parseRelease(JSONSerialization.data(withJSONObject: metadata.merging(patch) { _, new in new }))
    }

    func testOnlyNewerStableIOSPackages() throws {
        let info = try release()
        XCTAssertTrue(ReleaseChecker.isNewer(info.version, than: "0.1.8"))
        XCTAssertFalse(ReleaseChecker.isNewer(info.version, than: "0.1.10"))
        XCTAssertFalse(ReleaseChecker.isNewer("0.1.7", than: "0.1.8"))
        for patch: [String: Any] in [["target": "android"], ["channel": "preview"], ["size": 0],
            ["name": "../bad.ipa"], ["sha256": "bad"], ["version": "0.1.10-beta"], ["publishedAt": "bad"]] {
            XCTAssertThrowsError(try release(patch))
        }
    }

    func testDownloadBoundToCheckedPackageAndDigest() throws {
        let info = try release()
        let url = "https://download.yorushikaa.dpdns.org/releases/\(digest)/\(info.name)"
        func resolve(_ address: String) throws -> String {
            try ReleaseChecker.downloadAddress(JSONSerialization.data(withJSONObject: ["url": address]), for: info)
        }
        XCTAssertEqual(try resolve(url), url)
        XCTAssertThrowsError(try resolve(url + "?other"))
        XCTAssertThrowsError(try resolve(url.replacingOccurrences(of: ".org/", with: ".org.example/")))
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: file) }
        try Data("abc".utf8).write(to: file)
        try ReleaseChecker.verify(file, for: info)
        try Data("abd".utf8).write(to: file)
        XCTAssertThrowsError(try ReleaseChecker.verify(file, for: info))
        XCTAssertThrowsError(try ReleaseChecker.verify(file, for: release(["size": 1])))
    }
}
