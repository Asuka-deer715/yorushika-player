package com.yorushika.player.online

import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaybackResolution
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.data.SecureCredentialStore
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

interface OnlineMusicService {
    fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack>
    fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary?
    fun resolveStreamUrl(track: OnlineTrack): String?
}

/**
 * Pure Kotlin 3-platform client (Netease / QQ Music / Kugou) with optional self-hosted API endpoint
 * and encrypted per-platform Cookie support.
 */
class MultiPlatformOnlineMusicService(
    private val credentialStore: SecureCredentialStore,
    private val httpGet: (url: String, headers: Map<String, String>) -> String? = ::defaultHttpGet,
) : OnlineMusicService {

    override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> {
        val clean = query.trim()
        if (clean.isEmpty()) return emptyList()
        val encoded = URLEncoder.encode(clean, "UTF-8")
        val cookie = credentialStore.loadCookie(platform)
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()

        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/cloudsearch?keywords=$encoded&limit=20"
                } else {
                    "https://music.163.com/api/search/get/web?s=$encoded&type=1&limit=20"
                }
                val headers = buildMap {
                    put("Referer", "https://music.163.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseNeteaseSearchJson).orEmpty()
            }
            OnlinePlatform.QQ -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/search?key=$encoded&pageSize=20"
                } else {
                    "https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=$encoded&n=20&format=json"
                }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseQqSearchJson).orEmpty()
            }
            OnlinePlatform.KUGOU -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/search?keywords=$encoded&pagesize=20"
                } else {
                    "https://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=$encoded&page=1&pagesize=20"
                }
                val headers = buildMap {
                    put("Referer", "https://www.kugou.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseKugouSearchJson).orEmpty()
            }
        }
    }

    override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary? {
        val cleanId = playlistId.trim()
        if (cleanId.isEmpty()) return null
        val cookie = credentialStore.loadCookie(platform)
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()

        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/playlist/detail?id=$cleanId"
                } else {
                    "https://music.163.com/api/v6/playlist/detail?id=$cleanId&n=50"
                }
                val headers = buildMap {
                    put("Referer", "https://music.163.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let { parseNeteasePlaylistJson(it, cleanId) }
            }
            OnlinePlatform.QQ -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/songlist?id=$cleanId"
                } else {
                    "https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&disstid=$cleanId&format=json"
                }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let { parseQqPlaylistJson(it, cleanId) }
            }
            OnlinePlatform.KUGOU -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/playlist/track/all?id=$cleanId"
                } else {
                    "https://mobilecdn.kugou.com/api/v3/special/song?specialid=$cleanId&page=1&pagesize=50&format=json"
                }
                val headers = buildMap {
                    put("Referer", "https://www.kugou.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let { parseKugouPlaylistJson(it, cleanId) }
            }
        }
    }

    override fun resolveStreamUrl(track: OnlineTrack): String? {
        if (track.streamUrl.startsWith("http://") || track.streamUrl.startsWith("https://")) {
            return track.streamUrl
        }
        val cookie = credentialStore.loadCookie(track.platform)
        val customBase = credentialStore.loadAccountStates()[track.platform]?.customApiBaseUrl.orEmpty()
        return when (track.platform) {
            OnlinePlatform.NETEASE -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/song/url/v1?id=${track.remoteId}&level=exhigh"
                } else {
                    "https://music.163.com/api/song/enhance/player/url?ids=[${track.remoteId}]&br=320000"
                }
                val headers = buildMap {
                    put("Referer", "https://music.163.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                val body = httpGet(url, headers) ?: return null
                runCatching {
                    val data = JSONObject(body).optJSONArray("data") ?: return null
                    if (data.length() == 0) return null
                    data.getJSONObject(0).optString("url").takeIf { it.startsWith("http") }
                }.getOrNull()
            }
            OnlinePlatform.QQ -> {
                if (customBase.isEmpty()) return null
                val body = httpGet("$customBase/song/url?id=${track.remoteId}", mapOf("Cookie" to cookie)) ?: return null
                runCatching {
                    JSONObject(body).optString("data").takeIf { it.startsWith("http") }
                }.getOrNull()
            }
            OnlinePlatform.KUGOU -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/song/url?hash=${track.remoteId}"
                } else {
                    "https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=${track.remoteId}"
                }
                val headers = buildMap {
                    put("Referer", "https://m.kugou.com/")
                    put("User-Agent", USER_AGENT)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                val body = httpGet(url, headers) ?: return null
                runCatching {
                    val obj = JSONObject(body)
                    obj.optString("url").takeIf { it.startsWith("http") }
                        ?: obj.optJSONArray("url")?.optString(0)?.takeIf { it.startsWith("http") }
                }.getOrNull()
            }
        }
    }

    companion object {
        private const val USER_AGENT = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"

        fun resolveWithFailover(
            service: OnlineMusicService,
            track: OnlineTrack,
            accounts: Map<OnlinePlatform, OnlineAccountState>,
            preferredOrder: List<OnlinePlatform>,
            respectUserOrder: Boolean,
            excludePlatforms: Set<OnlinePlatform> = emptySet(),
        ): OnlinePlaybackResolution? {
            // 1. Try original track's platform first unless explicitly excluded (manual switch)
            if (track.platform !in excludePlatforms && !track.feeLimited) {
                val directUrl = service.resolveStreamUrl(track)
                if (!directUrl.isNullOrBlank()) {
                    return OnlinePlaybackResolution(
                        track = track,
                        resolvedPlatform = track.platform,
                        streamUrl = directUrl,
                        fallbackFrom = null,
                    )
                }
            }

            // 2. Walk remaining ranked platforms for automatic failover
            val ranked = SourceRouting.rankPlatforms(accounts, preferredOrder, respectUserOrder)
                .filterNot { it == track.platform || it in excludePlatforms }
            val query = "${track.title} ${track.artist}".trim()
            for (fallbackPlatform in ranked) {
                val candidates = runCatching { service.searchTracks(fallbackPlatform, query) }.getOrDefault(emptyList())
                for (candidate in candidates.take(3)) {
                    if (candidate.feeLimited) continue
                    val url = runCatching { service.resolveStreamUrl(candidate) }.getOrNull()
                    if (!url.isNullOrBlank()) {
                        return OnlinePlaybackResolution(
                            track = candidate,
                            resolvedPlatform = fallbackPlatform,
                            streamUrl = url,
                            fallbackFrom = track.platform,
                        )
                    }
                }
            }
            return null
        }

        fun parseNeteaseSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val songs = root.optJSONObject("result")?.optJSONArray("songs") ?: return emptyList()
            buildList {
                for (i in 0 until songs.length()) {
                    val obj = songs.getJSONObject(i)
                    val id = obj.optLong("id").toString()
                    val name = obj.optString("name").trim()
                    if (id == "0" || name.isEmpty()) continue
                    val artistsArr = obj.optJSONArray("ar") ?: obj.optJSONArray("artists")
                    val artist = if (artistsArr != null && artistsArr.length() > 0) {
                        (0 until artistsArr.length()).joinToString(" / ") { artistsArr.getJSONObject(it).optString("name") }
                    } else {
                        "ヨルシカ"
                    }
                    val albumObj = obj.optJSONObject("al") ?: obj.optJSONObject("album")
                    val album = albumObj?.optString("name").orEmpty()
                    val cover = albumObj?.optString("picUrl").orEmpty()
                    val duration = obj.optLong("dt", obj.optLong("duration", 240_000L))
                    val fee = obj.optInt("fee", 0)
                    add(
                        OnlineTrack(
                            id = "netease:$id",
                            platform = OnlinePlatform.NETEASE,
                            remoteId = id,
                            title = name,
                            artist = artist,
                            album = album,
                            durationMs = duration,
                            coverUrl = cover,
                            feeLimited = fee == 1,
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())

        fun parseQqSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val list = root.optJSONObject("data")?.optJSONObject("song")?.optJSONArray("list") ?: return emptyList()
            buildList {
                for (i in 0 until list.length()) {
                    val obj = list.getJSONObject(i)
                    val mid = obj.optString("songmid").ifEmpty { obj.optString("mid") }
                    val name = obj.optString("songname").ifEmpty { obj.optString("name") }.trim()
                    if (mid.isEmpty() || name.isEmpty()) continue
                    val singers = obj.optJSONArray("singer")
                    val artist = if (singers != null && singers.length() > 0) {
                        (0 until singers.length()).joinToString(" / ") { singers.getJSONObject(it).optString("name") }
                    } else {
                        "ヨルシカ"
                    }
                    val album = obj.optString("albumname")
                    val duration = obj.optLong("interval", 240L) * 1000L
                    val payPlay = obj.optJSONObject("pay")?.optInt("payplay", 0) ?: 0
                    add(
                        OnlineTrack(
                            id = "qq:$mid",
                            platform = OnlinePlatform.QQ,
                            remoteId = mid,
                            title = name,
                            artist = artist,
                            album = album,
                            durationMs = duration,
                            feeLimited = payPlay == 1,
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())

        fun parseKugouSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val list = root.optJSONObject("data")?.optJSONArray("info") ?: return emptyList()
            buildList {
                for (i in 0 until list.length()) {
                    val obj = list.getJSONObject(i)
                    val hash = obj.optString("hash").trim()
                    val name = obj.optString("songname").trim()
                    if (hash.isEmpty() || name.isEmpty()) continue
                    val artist = obj.optString("singername").ifEmpty { "ヨルシカ" }
                    val album = obj.optString("album_name")
                    val duration = obj.optLong("duration", 240L) * 1000L
                    val privilege = obj.optInt("privilege", 0)
                    add(
                        OnlineTrack(
                            id = "kugou:$hash",
                            platform = OnlinePlatform.KUGOU,
                            remoteId = hash,
                            title = name,
                            artist = artist,
                            album = album,
                            durationMs = duration,
                            feeLimited = privilege >= 10,
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())

        fun parseNeteasePlaylistJson(json: String, fallbackId: String): OnlinePlaylistSummary? = runCatching {
            val pl = JSONObject(json).optJSONObject("playlist") ?: return null
            val id = pl.optLong("id").toString().takeIf { it != "0" } ?: fallbackId
            val name = pl.optString("name").ifEmpty { "网易云歌单 #$id" }
            val creator = pl.optJSONObject("creator")?.optString("nickname").orEmpty()
            val tracksArr = pl.optJSONArray("tracks")
            val tracks = buildList {
                if (tracksArr != null) {
                    for (i in 0 until tracksArr.length()) {
                        val obj = tracksArr.getJSONObject(i)
                        val tid = obj.optLong("id").toString()
                        val title = obj.optString("name").trim()
                        if (tid == "0" || title.isEmpty()) continue
                        val ar = obj.optJSONArray("ar")
                        val artist = if (ar != null && ar.length() > 0) ar.getJSONObject(0).optString("name") else "ヨルシカ"
                        val album = obj.optJSONObject("al")?.optString("name").orEmpty()
                        add(
                            OnlineTrack(
                                id = "netease:$tid",
                                platform = OnlinePlatform.NETEASE,
                                remoteId = tid,
                                title = title,
                                artist = artist,
                                album = album,
                                durationMs = obj.optLong("dt", 240_000L),
                                feeLimited = obj.optInt("fee", 0) == 1,
                            ),
                        )
                    }
                }
            }
            OnlinePlaylistSummary(
                id = "netease_pl:$id",
                platform = OnlinePlatform.NETEASE,
                remoteId = id,
                name = name,
                creator = creator,
                trackCount = pl.optInt("trackCount", tracks.size),
                tracks = tracks,
            )
        }.getOrNull()

        fun parseQqPlaylistJson(json: String, fallbackId: String): OnlinePlaylistSummary? = runCatching {
            val cdlist = JSONObject(json).optJSONArray("cdlist") ?: return null
            if (cdlist.length() == 0) return null
            val pl = cdlist.getJSONObject(0)
            val name = pl.optString("dissname").ifEmpty { "QQ 歌单 #$fallbackId" }
            val creator = pl.optString("nickname")
            val songlist = pl.optJSONArray("songlist")
            val tracks = buildList {
                if (songlist != null) {
                    for (i in 0 until songlist.length()) {
                        val obj = songlist.getJSONObject(i)
                        val mid = obj.optString("songmid")
                        val title = obj.optString("songname").trim()
                        if (mid.isEmpty() || title.isEmpty()) continue
                        val singers = obj.optJSONArray("singer")
                        val artist = if (singers != null && singers.length() > 0) singers.getJSONObject(0).optString("name") else "ヨルシカ"
                        add(
                            OnlineTrack(
                                id = "qq:$mid",
                                platform = OnlinePlatform.QQ,
                                remoteId = mid,
                                title = title,
                                artist = artist,
                                album = obj.optString("albumname"),
                                durationMs = obj.optLong("interval", 240L) * 1000L,
                            ),
                        )
                    }
                }
            }
            OnlinePlaylistSummary(
                id = "qq_pl:$fallbackId",
                platform = OnlinePlatform.QQ,
                remoteId = fallbackId,
                name = name,
                creator = creator,
                trackCount = pl.optInt("songnum", tracks.size),
                tracks = tracks,
            )
        }.getOrNull()

        fun parseKugouPlaylistJson(json: String, fallbackId: String): OnlinePlaylistSummary? = runCatching {
            val data = JSONObject(json).optJSONObject("data") ?: return null
            val list = data.optJSONArray("info") ?: return null
            val tracks = buildList {
                for (i in 0 until list.length()) {
                    val obj = list.getJSONObject(i)
                    val hash = obj.optString("hash")
                    val filename = obj.optString("filename")
                    if (hash.isEmpty() || filename.isEmpty()) continue
                    val parts = filename.split(" - ", limit = 2)
                    val artist = if (parts.size == 2) parts[0].trim() else "ヨルシカ"
                    val title = if (parts.size == 2) parts[1].trim() else filename.trim()
                    add(
                        OnlineTrack(
                            id = "kugou:$hash",
                            platform = OnlinePlatform.KUGOU,
                            remoteId = hash,
                            title = title,
                            artist = artist,
                            durationMs = obj.optLong("duration", 240L) * 1000L,
                        ),
                    )
                }
            }
            OnlinePlaylistSummary(
                id = "kugou_pl:$fallbackId",
                platform = OnlinePlatform.KUGOU,
                remoteId = fallbackId,
                name = "酷狗歌单 #$fallbackId",
                trackCount = tracks.size,
                tracks = tracks,
            )
        }.getOrNull()

        private fun defaultHttpGet(url: String, headers: Map<String, String>): String? {
            var result: String? = null
            val worker = Thread {
                result = runCatching {
                    val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 8000
                        readTimeout = 8000
                        headers.forEach { (k, v) -> setRequestProperty(k, v) }
                    }
                    try {
                        if (conn.responseCode in 200..299) {
                            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                        } else {
                            null
                        }
                    } finally {
                        conn.disconnect()
                    }
                }.getOrNull()
            }
            worker.start()
            runCatching { worker.join(9000L) }
            return result
        }
    }
}
