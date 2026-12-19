import Foundation

/// Consumes identified remote commands once and rejects out-of-order seeks.
public struct RoomOperationGate: Sendable {
    private var seen: Set<String> = []
    private var keys: [String] = []
    private var latest: [String: Int64] = [:]
    private var actors: [String] = []

    public init() {}
    public mutating func reset() { self = RoomOperationGate() }

    public mutating func accept(_ playback: RoomPlayback, ownUserId: String) -> Bool {
        let type = playback.command.uppercased()
        guard ["PLAY", "PAUSE", "GOTO", "SEEK"].contains(type),
              !playback.operationId.isEmpty, playback.operationId.count <= 200 else { return false }
        let actor = playback.actorId.isEmpty ? "server" : playback.actorId
        let key = actor + ":" + playback.operationId
        guard seen.insert(key).inserted else { return false }
        keys.append(key)
        if keys.count > 500 { seen.remove(keys.removeFirst()) }

        let order = playback.timestamp ?? playback.sequence
        if type == "SEEK" && order == nil { return false }
        if let order {
            let orderKey = actor + (playback.timestamp == nil ? ":seq" : ":time")
            if let old = latest[orderKey], order <= old { return false }
            if latest[orderKey] == nil { actors.append(orderKey) }
            latest[orderKey] = order
            if actors.count > 200 { latest.removeValue(forKey: actors.removeFirst()) }
        }
        return actor != ownUserId
    }
}
