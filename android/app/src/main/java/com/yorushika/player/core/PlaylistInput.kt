package com.yorushika.player.core

import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import java.util.Base64

/** Only identifiers cross into the authenticated services. External pages are public metadata only. */
data class PlaylistInput(val platform: OnlinePlatform?, val id: String, val provider: String = "", val page: String = "") {
    companion object {
        private val numeric = Regex("[0-9]{1,20}")
        private val token = Regex("[A-Za-z0-9_-]{1,80}")

        fun parse(text: String, selected: OnlinePlatform): PlaylistInput? {
            val raw = text.trim()
            if (raw.length > 4096) return null
            if (numeric.matches(raw) || (selected == OnlinePlatform.KUGOU && token.matches(raw))) return PlaylistInput(selected, raw)
            val url = Regex("""https?://[^\s]+""").find(raw)?.value ?: return null
            val uri = runCatching { URI(url) }.getOrNull() ?: return null
            if (uri.userInfo != null || uri.port != -1) return null
            val route = uri.rawFragment?.takeIf { it.startsWith("/") } ?: uri.rawPath + "?" + uri.rawQuery.orEmpty()
            val path = route.substringBefore('?')
            val query = route.substringAfter('?', "").split('&').associate { it.substringBefore('=') to it.substringAfter('=', "") }
            fun native(p: OnlinePlatform, value: String?) = value?.takeIf {
                numeric.matches(it) || (p == OnlinePlatform.KUGOU && token.matches(it))
            }?.let { PlaylistInput(p, it) }
            val end = path.trimEnd('/').substringAfterLast('/').removeSuffix(".html")
            return when (uri.host?.lowercase()) {
                "music.163.com", "y.music.163.com" -> if (path.contains("/playlist")) native(OnlinePlatform.NETEASE, query["id"] ?: end) else null
                "y.qq.com", "i.y.qq.com" -> native(OnlinePlatform.QQ, query["disstid"] ?: query["tid"]
                    ?: if (path.contains("/playlist") || path.contains("/taoge")) query["id"] ?: end else null)
                "www.kugou.com", "kugou.com", "m.kugou.com" -> native(OnlinePlatform.KUGOU, query["global_collection_id"] ?:
                    if (Regex("/(single|collection|special|playlist)(/|$)").containsMatchIn(path)) query["id"] ?: end else null)
                "music.youtube.com", "www.youtube.com", "youtube.com", "m.youtube.com", "youtu.be" ->
                    query["list"]?.takeIf { token.matches(it) }?.let {
                        PlaylistInput(null, it, "YouTube", "https://www.youtube.com/playlist?list=$it&hl=en")
                    }
                "open.spotify.com" -> if (path.contains("/playlist/") && token.matches(end))
                    PlaylistInput(null, end, "Spotify", "https://open.spotify.com/embed/playlist/$end") else null
                "music.apple.com" -> if (path.contains("/playlist/") && Regex("""pl\.[A-Za-z0-9_-]{1,100}""").matches(end))
                    PlaylistInput(null, end, "Apple Music", "https://music.apple.com$path") else null
                else -> null
            }
        }
    }

    fun fetchPublic(selected: OnlinePlatform): OnlinePlaylistSummary? {
        val connection = URL(page).openConnection() as HttpURLConnection
        return try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 8_000
            connection.readTimeout = 12_000
            connection.setRequestProperty("User-Agent", "Mozilla/5.0")
            if (connection.responseCode != 200) return null
            val html = connection.inputStream.bufferedReader().use { reader ->
                val buffer = CharArray(8192)
                val output = StringBuilder()
                while (true) {
                    val count = reader.read(buffer)
                    if (count < 0) break
                    if (output.length + count > 6_000_000) return null
                    output.append(buffer, 0, count)
                }
                output.toString()
            }
            preview(html, selected)
        } finally { connection.disconnect() }
    }

    fun preview(html: String, selected: OnlinePlatform): OnlinePlaylistSummary? = runCatching {
        val key = when (provider) { "Spotify" -> "__NEXT_DATA__"; "YouTube" -> "ytInitialData"; else -> "serialized-server-data" }
        val start = html.indexOf(key)
        if (start < 0) return null
        val raw = html.substring(start).substringBefore("</script>").substringAfter('{', "")
        if (raw.isEmpty()) return null
        val root = JSONObject("{" + raw.substringBeforeLast('}') + "}")
        var name = ""
        val tracks = mutableListOf<OnlineTrack>()
        val seen = mutableSetOf<String>()
        fun add(title: String, artist: String, identifier: String? = null) {
            val name = title.trim().take(300)
            val credit = artist.trim().take(200)
            if (name.isEmpty() || tracks.size >= 2000) return
            // Public embeds may omit the provider's track ID. Never reuse another song's
            // likes or bookmarks just because it occupied the same position on a previous import.
            val stable = identifier ?: Base64.getUrlEncoder().withoutPadding().encodeToString(
                ("${name.length}:$name$credit").toByteArray()
            )
            if (!seen.add(stable)) return
            val ref = "$provider:$id:$stable"
            tracks += OnlineTrack("external:$ref", selected, ref, name, credit, durationMs = 0)
        }
        fun JSONObject.rows(field: String): List<JSONObject> {
            val array = optJSONArray(field) ?: return emptyList()
            return (0 until array.length()).mapNotNull(array::optJSONObject)
        }
        when (provider) {
            "Spotify" -> {
                val entity = root.getJSONObject("props").getJSONObject("pageProps").getJSONObject("state").getJSONObject("data").getJSONObject("entity")
                name = entity.optString("name").ifBlank { entity.optString("title") }
                entity.rows("trackList").forEach { add(it.optString("title").ifBlank { it.optString("name") }, it.optString("subtitle")) }
            }
            "Apple Music" -> {
                val entries = root.rows("data").ifEmpty { listOf(root) }
                for (item in entries) {
                    val sections = item.optJSONObject("data")?.rows("sections") ?: continue
                    val header = sections.firstOrNull { it.optString("itemKind") == "containerDetailHeaderLockup" || it.optString("id").contains("playlist-detail-header") }
                    if (header == null && item.optJSONObject("intent")?.toString()?.contains("PlaylistDetail") != true) continue
                    name = header?.rows("items")?.firstOrNull()?.optString("title").orEmpty()
                    sections.filter { it.optString("itemKind") == "trackLockup" }.flatMap { it.rows("items") }.forEach { song ->
                        add(song.optString("title"), song.optString("artistName").ifBlank {
                            song.rows("subtitleLinks").joinToString(" / ") { it.optString("title") }.ifBlank { song.optString("subtitle") }
                        })
                    }
                }
            }
            "YouTube" -> {
                name = root.optJSONObject("metadata")?.optJSONObject("playlistMetadataRenderer")?.optString("title").orEmpty()
                fun visit(node: Any?, depth: Int) {
                    if (depth > 60 || tracks.size >= 2000) return
                    when (node) {
                        is JSONArray -> for (i in 0 until node.length()) visit(node.opt(i), depth + 1)
                        is JSONObject -> {
                            val video = node.optJSONObject("playlistVideoRenderer")
                            val lockup = node.optJSONObject("lockupViewModel")
                            if (video == null && lockup == null) {
                                node.keys().forEach { visit(node.opt(it), depth + 1) }
                                return
                            }
                            val vid = video?.optString("videoId") ?: lockup?.optString("contentId").orEmpty()
                            if (!Regex("[A-Za-z0-9_-]{11}").matches(vid)) return
                            val meta = lockup?.optJSONObject("metadata")?.optJSONObject("lockupMetadataViewModel")
                            val title = video?.optJSONObject("title")
                            val artist = (video?.optJSONObject("shortBylineText") ?: video?.optJSONObject("longBylineText"))
                                ?.rows("runs")?.firstOrNull()?.optString("text") ?: meta?.optJSONObject("metadata")
                                ?.optJSONObject("contentMetadataViewModel")?.rows("metadataRows")?.firstOrNull()
                                ?.rows("metadataParts")?.firstOrNull()?.optJSONObject("text")?.optString("content").orEmpty()
                            add(title?.rows("runs")?.firstOrNull()?.optString("text") ?: title?.optString("simpleText")
                                ?: meta?.optJSONObject("title")?.optString("content").orEmpty(), artist.removeSuffix(" - Topic"), vid)
                        }
                    }
                }
                visit(root, 0)
            }
        }
        if (tracks.isEmpty()) return null
        OnlinePlaylistSummary("external:$provider:$id", selected, id, name.take(200).ifBlank { "$provider · $id" },
            creator = provider, tracks = tracks, trackCount = tracks.size)
    }.getOrNull()
}
