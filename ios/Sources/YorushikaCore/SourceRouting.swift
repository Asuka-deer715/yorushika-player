import Foundation

public enum SourceRouting {
    public static let defaultOrder: [OnlinePlatform] = [.netease, .qq, .kugou]

    public static func normalizeOrder(_ input: [OnlinePlatform]) -> [OnlinePlatform] {
        var result: [OnlinePlatform] = []
        for platform in input where !result.contains(platform) {
            result.append(platform)
        }
        for platform in defaultOrder where !result.contains(platform) {
            result.append(platform)
        }
        return result
    }

    public static func moveOrder(_ order: [OnlinePlatform], platform: OnlinePlatform, delta: Int) -> [OnlinePlatform] {
        var list = normalizeOrder(order)
        guard let idx = list.firstIndex(of: platform) else { return list }
        let next = idx + delta
        guard next >= 0 && next < list.count else { return list }
        list.swapAt(idx, next)
        return list
    }

    public static func rankPlatforms(
        accounts: [OnlinePlatform: OnlineAccountState],
        preferredOrder: [OnlinePlatform] = defaultOrder,
        respectUserOrder: Bool = true
    ) -> [OnlinePlatform] {
        let normalized = normalizeOrder(preferredOrder)
        return normalized.sorted { a, b in
            let posA = normalized.firstIndex(of: a) ?? normalized.count
            let posB = normalized.firstIndex(of: b) ?? normalized.count
            if respectUserOrder {
                return posA < posB
            }
            func score(_ p: OnlinePlatform) -> Int {
                guard let acc = accounts[p], acc.connected else { return 2 }
                return acc.hasMemberHint ? 0 : 1
            }
            let sA = score(a)
            let sB = score(b)
            return sA != sB ? sA < sB : posA < posB
        }
    }
}
