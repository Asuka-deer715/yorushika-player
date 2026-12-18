import Foundation
#if canImport(Security)
import Security
#endif

public enum CookieNormalizer {
    /// Normalizes raw cookie input per platform.
    /// For Netease, accepts either a full cookie string (`MUSIC_U=...; os=pc`) or a bare `MUSIC_U` hex token.
    public static func normalize(platform: OnlinePlatform, raw: String) -> String {
        let trimmed = raw
            .replacingOccurrences(of: "\r", with: "")
            .replacingOccurrences(of: "\n", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "" }
        if platform == .netease {
            let withKey: String
            if trimmed.contains("=") {
                withKey = trimmed
            } else {
                withKey = "MUSIC_U=\(trimmed)"
            }
            var parts = [withKey]
            if !withKey.contains("os=") { parts.append("os=pc") }
            if !withKey.contains("appver=") { parts.append("appver=2.9.7") }
            return parts.joined(separator: "; ")
        }
        return trimmed
    }
}

public protocol SecureCredentialStoring: Sendable {
    func saveCredential(platform: OnlinePlatform, cookie: String, nickname: String, customApiBaseUrl: String)
    func loadCookie(platform: OnlinePlatform) -> String
    func clearCredential(platform: OnlinePlatform)
    func loadAccountStates() -> [OnlinePlatform: OnlineAccountState]
}

public final class InMemoryCredentialStore: SecureCredentialStoring, @unchecked Sendable {
    private var cookies: [OnlinePlatform: String] = [:]
    private var states: [OnlinePlatform: OnlineAccountState] = Dictionary(
        uniqueKeysWithValues: OnlinePlatform.allCases.map { ($0, OnlineAccountState(platform: $0)) }
    )

    public init() {}

    public func saveCredential(platform: OnlinePlatform, cookie: String, nickname: String = "", customApiBaseUrl: String = "") {
        let cleanCookie = CookieNormalizer.normalize(platform: platform, raw: cookie)
        let cleanUrl = customApiBaseUrl.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        cookies[platform] = cleanCookie
        states[platform] = OnlineAccountState(
            platform: platform,
            connected: !cleanCookie.isEmpty || !cleanUrl.isEmpty,
            nickname: nickname.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? (cleanCookie.isEmpty ? "" : "已绑定凭据")
                : nickname.trimmingCharacters(in: .whitespacesAndNewlines),
            customApiBaseUrl: cleanUrl,
            hasMemberHint: cleanCookie.contains("MUSIC_U=") || cleanCookie.contains("qm_keyst=") || cleanCookie.contains("token=")
        )
    }

    public func loadCookie(platform: OnlinePlatform) -> String {
        CookieNormalizer.normalize(platform: platform, raw: cookies[platform] ?? "")
    }

    public func clearCredential(platform: OnlinePlatform) {
        cookies.removeValue(forKey: platform)
        states[platform] = OnlineAccountState(platform: platform)
    }

    public func loadAccountStates() -> [OnlinePlatform: OnlineAccountState] {
        states
    }
}

#if canImport(Security)
/// Stores per-platform cookies in the iOS/iPadOS Keychain (`kSecClassGenericPassword`)
/// and non-sensitive display metadata in UserDefaults.
public final class KeychainCredentialStore: SecureCredentialStoring, @unchecked Sendable {
    private let service = "com.yorushika.player.credentials"
    private let defaults = UserDefaults.standard

    public init() {}

    public func saveCredential(platform: OnlinePlatform, cookie: String, nickname: String = "", customApiBaseUrl: String = "") {
        let key = platform.rawValue
        let cleanCookie = CookieNormalizer.normalize(platform: platform, raw: cookie)
        let cleanUrl = customApiBaseUrl.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let cleanNick = nickname.trimmingCharacters(in: .whitespacesAndNewlines)

        writeKeychain(account: "cookie_\(key)", value: cleanCookie)
        defaults.set(cleanNick.isEmpty ? (cleanCookie.isEmpty ? "" : "已绑定凭据") : cleanNick, forKey: "cred_nick_\(key)")
        defaults.set(cleanUrl, forKey: "cred_url_\(key)")
    }

    public func loadCookie(platform: OnlinePlatform) -> String {
        CookieNormalizer.normalize(platform: platform, raw: readKeychain(account: "cookie_\(platform.rawValue)") ?? "")
    }

    public func clearCredential(platform: OnlinePlatform) {
        let key = platform.rawValue
        deleteKeychain(account: "cookie_\(key)")
        defaults.removeObject(forKey: "cred_nick_\(key)")
        defaults.removeObject(forKey: "cred_url_\(key)")
    }

    public func loadAccountStates() -> [OnlinePlatform: OnlineAccountState] {
        Dictionary(uniqueKeysWithValues: OnlinePlatform.allCases.map { platform in
            let key = platform.rawValue
            let cookie = loadCookie(platform: platform)
            let nick = defaults.string(forKey: "cred_nick_\(key)") ?? ""
            let url = defaults.string(forKey: "cred_url_\(key)") ?? ""
            let state = OnlineAccountState(
                platform: platform,
                connected: !cookie.isEmpty || !url.isEmpty,
                nickname: nick,
                customApiBaseUrl: url,
                hasMemberHint: cookie.contains("MUSIC_U=") || cookie.contains("qm_keyst=") || cookie.contains("token=")
            )
            return (platform, state)
        })
    }

    private func writeKeychain(account: String, value: String) {
        deleteKeychain(account: account)
        guard !value.isEmpty, let data = value.data(using: .utf8) else { return }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        SecItemAdd(query as CFDictionary, nil)
    }

    private func readKeychain(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data
        else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private func deleteKeychain(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
    }
}
#endif
