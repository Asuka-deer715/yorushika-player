package com.yorushika.player.online

/**
 * Deduplicate remote commands by sender and ordering information. Heartbeat
 * samples carry positions but must not create seek commands.
 */
class RoomOperationGate {
    private val seen = LinkedHashSet<String>()
    private val latest = LinkedHashMap<String, Long>()

    fun reset() {
        seen.clear()
        latest.clear()
    }

    fun accept(playback: RoomPlayback, ownUserId: String): Boolean {
        val type = playback.command.uppercase()
        if (type !in setOf("PLAY", "PAUSE", "GOTO", "SEEK")) return false
        if (playback.operationId.isBlank() || playback.operationId.length > 200) return false
        val actor = playback.actorId.ifBlank { "server" }
        val key = "$actor:${playback.operationId}"
        if (!seen.add(key)) return false
        if (seen.size > 500) seen.remove(seen.first())

        val order = playback.timestamp ?: playback.sequence
        if (type == "SEEK" && order == null) return false
        val orderKey = "$actor:${if (playback.timestamp != null) "time" else "seq"}"
        if (order != null) {
            if (order <= (latest[orderKey] ?: -1)) return false
            latest[orderKey] = order
            if (latest.size > 200) latest.remove(latest.keys.first())
        }
        return actor != ownUserId
    }
}
