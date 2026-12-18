package com.yorushika.player.online

import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaybackResolution
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.OnlineTrackLyrics
import com.yorushika.player.data.SecureCredentialStore
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.SecretKeySpec

data class NeteaseAccountProfile(
    val userId: Long,
    val nickname: String,
    val vipType: Int,
)

interface OnlineMusicService {
    fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack>
    fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary?
    fun resolveStreamUrl(track: OnlineTrack): String?
    fun fetchTrackLyrics(track: OnlineTrack): OnlineTrackLyrics? = null
    fun verifyNeteaseAccount(): NeteaseAccountProfile? = null
    fun fetchNeteaseUserPlaylists(userId: Long): List<OnlinePlaylistSummary> = emptyList()
}

/**
 * Pure Kotlin 3-platform client (Netease eapi / QQ musicu / Kugou HTTPS) with optional self-hosted
 * API endpoint, encrypted per-platform Cookie support, full >200-track playlist loading, cover art
 * resolution, and official platform lyrics (with translation + romaji).
 */
class MultiPlatformOnlineMusicService(
    private val credentialStore: SecureCredentialStore,
    private val httpGet: (url: String, headers: Map<String, String>) -> String? = ::defaultHttpGet,
    private val httpPost: (url: String, formBody: String, headers: Map<String, String>) -> String? = ::defaultHttpPost,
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
                    "https://music.163.com/api/cloudsearch/pc?s=$encoded&type=1&limit=20&offset=0"
                }
                val headers = buildMap {
                    put("Referer", "https://music.163.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseNeteaseSearchJson).orEmpty()
            }
            OnlinePlatform.QQ -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/search?key=$encoded&pageSize=20"
                } else {
                    val reqJson = JSONObject().put(
                        "req",
                        JSONObject()
                            .put("module", "music.search.SearchCgiService")
                            .put("method", "DoSearchForQQMusicDesktop")
                            .put(
                                "param",
                                JSONObject()
                                    .put("query", clean)
                                    .put("num_per_page", 20)
                                    .put("page_num", 1)
                                    .put("search_type", 0),
                            ),
                    ).toString()
                    "https://u.y.qq.com/cgi-bin/musicu.fcg?data=${URLEncoder.encode(reqJson, "UTF-8")}"
                }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseQqSearchJson).orEmpty()
            }
            OnlinePlatform.KUGOU -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/search?keywords=$encoded&pagesize=20"
                } else {
                    "https://songsearch.kugou.com/song_search_v2?keyword=$encoded&page=1&pagesize=20&platform=WebFilter"
                }
                val headers = buildMap {
                    put("Referer", "https://www.kugou.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let(::parseKugouSearchJson).orEmpty()
            }
        }
    }

    override fun verifyNeteaseAccount(): NeteaseAccountProfile? {
        val cookie = credentialStore.loadCookie(OnlinePlatform.NETEASE)
        if (cookie.isEmpty()) return null
        val body = eapiPost("/api/nuser/account/get", JSONObject(), cookie) ?: return null
        return runCatching {
            val root = JSONObject(body)
            val account = root.optJSONObject("account") ?: return null
            val uid = account.optLong("id", 0L)
            if (uid <= 0L) return null
            val profile = root.optJSONObject("profile")
            val nick = profile?.optString("nickname").orEmpty().ifEmpty { "网易云用户 #$uid" }
            NeteaseAccountProfile(
                userId = uid,
                nickname = nick,
                vipType = account.optInt("vipType", 0),
            )
        }.getOrNull()
    }

    override fun fetchNeteaseUserPlaylists(userId: Long): List<OnlinePlaylistSummary> {
        if (userId <= 0L) return emptyList()
        val cookie = credentialStore.loadCookie(OnlinePlatform.NETEASE)
        val payload = JSONObject().put("uid", userId).put("limit", 100).put("offset", 0)
        val body = eapiPost("/api/user/playlist", payload, cookie) ?: return emptyList()
        return runCatching {
            val arr = JSONObject(body).optJSONArray("playlist") ?: return emptyList()
            buildList {
                for (i in 0 until arr.length()) {
                    val pl = arr.getJSONObject(i)
                    val id = pl.optLong("id", 0L)
                    if (id <= 0L) continue
                    add(
                        OnlinePlaylistSummary(
                            id = "netease_pl:$id",
                            platform = OnlinePlatform.NETEASE,
                            remoteId = id.toString(),
                            name = pl.optString("name", "网易云歌单 #$id"),
                            creator = pl.optJSONObject("creator")?.optString("nickname").orEmpty(),
                            coverUrl = normalizeImageUrl(pl.optString("coverImgUrl")),
                            trackCount = pl.optInt("trackCount", 0),
                            tracks = emptyList(),
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())
    }

    override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary? {
        val cleanId = playlistId.trim()
        if (cleanId.isEmpty()) return null
        val cookie = credentialStore.loadCookie(platform)
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()

        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val body = if (customBase.isNotEmpty()) {
                    val headers = buildMap {
                        put("Referer", "https://music.163.com/")
                        put("User-Agent", DESKTOP_UA)
                        if (cookie.isNotEmpty()) put("Cookie", cookie)
                    }
                    httpGet("$customBase/playlist/detail?id=$cleanId", headers)
                } else {
                    val payload = JSONObject()
                        .put("id", cleanId.toLongOrNull() ?: cleanId)
                        .put("n", 1000)
                        .put("s", 0)
                    eapiPost("/api/v6/playlist/detail", payload, cookie)
                } ?: return null

                val parsed = parseNeteasePlaylistJson(body, cleanId) ?: return null
                // Netease `playlist.tracks` may be truncated (e.g. 20/50/1000), while `playlist.trackIds`
                // holds ALL song IDs in the playlist. Batch-fetch any missing IDs via `/api/v3/song/detail`.
                val allTrackIds = extractNeteasePlaylistTrackIds(body)
                if (allTrackIds.size <= parsed.tracks.size) {
                    return parsed
                }
                val trackById = parsed.tracks.associateBy { it.remoteId }.toMutableMap()
                val missingIds = allTrackIds.filter { it !in trackById }
                if (missingIds.isNotEmpty()) {
                    for (chunk in missingIds.chunked(200)) {
                        val fetchedChunk = fetchNeteaseSongsByIds(chunk, cookie, customBase)
                        fetchedChunk.forEach { trackById[it.remoteId] = it }
                    }
                }
                val orderedTracks = allTrackIds.mapNotNull { trackById[it] }
                parsed.copy(
                    trackCount = maxOf(parsed.trackCount, orderedTracks.size),
                    tracks = orderedTracks,
                )
            }
            OnlinePlatform.QQ -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/songlist?id=$cleanId"
                } else {
                    "https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&disstid=$cleanId&format=json"
                }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                httpGet(url, headers)?.let { parseQqPlaylistJson(it, cleanId) }
            }
            OnlinePlatform.KUGOU -> {
                val headers = buildMap {
                    put("Referer", "https://www.kugou.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                if (customBase.isNotEmpty()) {
                    return httpGet("$customBase/playlist/track/all?id=$cleanId", headers)
                        ?.let { parseKugouPlaylistJson(it, cleanId) }
                }
                // Paginate Kugou playlist up to 20 pages (2000 tracks) so >50 song playlists load completely.
                val allTracks = mutableListOf<OnlineTrack>()
                var playlistName = "酷狗歌单 #$cleanId"
                var playlistCover = ""
                var expectedTotal = 0
                for (page in 1..20) {
                    val url = "http://mobilecdn.kugou.com/api/v3/special/song?specialid=$cleanId&page=$page&pagesize=100&format=json"
                    val body = httpGet(url, headers) ?: break
                    val pageSummary = parseKugouPlaylistJson(body, cleanId) ?: break
                    if (page == 1) {
                        playlistName = pageSummary.name
                        playlistCover = pageSummary.coverUrl
                        expectedTotal = pageSummary.trackCount
                    }
                    if (pageSummary.tracks.isEmpty()) break
                    allTracks += pageSummary.tracks
                    if (expectedTotal > 0 && allTracks.size >= expectedTotal) break
                    if (pageSummary.tracks.size < 100) break
                }
                if (allTracks.isEmpty()) return null
                OnlinePlaylistSummary(
                    id = "kugou_pl:$cleanId",
                    platform = OnlinePlatform.KUGOU,
                    remoteId = cleanId,
                    name = playlistName,
                    coverUrl = playlistCover.ifBlank { allTracks.firstOrNull { it.coverUrl.isNotBlank() }?.coverUrl.orEmpty() },
                    trackCount = maxOf(expectedTotal, allTracks.size),
                    tracks = allTracks,
                )
            }
        }
    }

    private fun fetchNeteaseSongsByIds(
        ids: List<String>,
        cookie: String,
        customBase: String,
    ): List<OnlineTrack> {
        if (ids.isEmpty()) return emptyList()
        val body = if (customBase.isNotEmpty()) {
            val headers = buildMap {
                put("Referer", "https://music.163.com/")
                put("User-Agent", DESKTOP_UA)
                if (cookie.isNotEmpty()) put("Cookie", cookie)
            }
            httpGet("$customBase/song/detail?ids=${ids.joinToString(",")}", headers)
        } else {
            val cArr = JSONArray()
            ids.forEach { id ->
                cArr.put(JSONObject().put("id", id.toLongOrNull() ?: id))
            }
            val payload = JSONObject().put("c", cArr.toString())
            eapiPost("/api/v3/song/detail", payload, cookie)
        } ?: return emptyList()
        return parseNeteaseSongDetailJson(body)
    }

    override fun fetchTrackLyrics(track: OnlineTrack): OnlineTrackLyrics? {
        val cookie = credentialStore.loadCookie(track.platform)
        val customBase = credentialStore.loadAccountStates()[track.platform]?.customApiBaseUrl.orEmpty()
        return when (track.platform) {
            OnlinePlatform.NETEASE -> {
                val body = if (customBase.isNotEmpty()) {
                    val headers = buildMap {
                        put("Referer", "https://music.163.com/")
                        put("User-Agent", DESKTOP_UA)
                        if (cookie.isNotEmpty()) put("Cookie", cookie)
                    }
                    httpGet("$customBase/lyric?id=${track.remoteId}", headers)
                } else {
                    val payload = JSONObject()
                        .put("id", track.remoteId.toLongOrNull() ?: track.remoteId)
                        .put("os", "pc")
                        .put("lv", -1)
                        .put("kv", -1)
                        .put("tv", -1)
                        .put("rv", -1)
                    eapiPost("/api/song/lyric", payload, cookie)
                } ?: return null
                parseNeteaseLyricsJson(body)?.takeUnless { it.isEmpty }
            }
            OnlinePlatform.QQ -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/lyric?songmid=${track.remoteId}"
                } else {
                    "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${track.remoteId}&format=json&nobase64=1"
                }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                val body = httpGet(url, headers) ?: return null
                parseQqLyricsJson(body)?.takeUnless { it.isEmpty }
            }
            OnlinePlatform.KUGOU -> {
                val headers = buildMap {
                    put("Referer", "https://www.kugou.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                val searchUrl = "https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=&duration=&hash=${track.remoteId}"
                val searchBody = httpGet(searchUrl, headers) ?: return null
                val candidate = runCatching {
                    val arr = JSONObject(searchBody).optJSONArray("candidates") ?: return null
                    if (arr.length() == 0) return null
                    val c = arr.getJSONObject(0)
                    c.optString("id") to c.optString("accesskey")
                }.getOrNull() ?: return null
                if (candidate.first.isBlank() || candidate.second.isBlank()) return null
                val dlUrl = "https://lyrics.kugou.com/download?ver=1&client=pc&id=${candidate.first}&accesskey=${candidate.second}&fmt=lrc&charset=utf8"
                val dlBody = httpGet(dlUrl, headers) ?: return null
                parseKugouLyricsJson(dlBody)?.takeUnless { it.isEmpty }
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
                val body = if (customBase.isNotEmpty()) {
                    val headers = buildMap {
                        put("Referer", "https://music.163.com/")
                        put("User-Agent", DESKTOP_UA)
                        if (cookie.isNotEmpty()) put("Cookie", cookie)
                    }
                    httpGet("$customBase/song/url/v1?id=${track.remoteId}&level=exhigh", headers)
                } else {
                    val eapiHeader = JSONObject()
                        .put("os", "pc")
                        .put("appver", "2.9.7")
                        .put("channel", "netease")
                        .put("requestId", System.currentTimeMillis().toString())
                        .toString()
                    val payload = JSONObject()
                        .put("ids", "[${track.remoteId}]")
                        .put("level", "exhigh")
                        .put("encodeType", "mp3")
                        .put("header", eapiHeader)
                    eapiPost("/api/song/enhance/player/url/v1", payload, cookie)
                } ?: return null

                runCatching {
                    val data = JSONObject(body).optJSONArray("data") ?: return null
                    if (data.length() == 0) return null
                    val item = data.getJSONObject(0)
                    val url = item.optString("url")
                    if (url.startsWith("http://") || url.startsWith("https://")) url else null
                }.getOrNull()
            }
            OnlinePlatform.QQ -> {
                if (customBase.isNotEmpty()) {
                    val body = httpGet("$customBase/song/url?id=${track.remoteId}", mapOf("Cookie" to cookie)) ?: return null
                    return runCatching {
                        JSONObject(body).optString("data").takeIf { it.startsWith("http") }
                    }.getOrNull()
                }
                val vkeyReq = JSONObject().put(
                    "req_0",
                    JSONObject()
                        .put("module", "vkey.GetVkeyServer")
                        .put("method", "CgiGetVkey")
                        .put(
                            "param",
                            JSONObject()
                                .put("guid", "10000")
                                .put("songmid", JSONArray().put(track.remoteId))
                                .put("songtype", JSONArray().put(0))
                                .put("uin", "0")
                                .put("loginflag", 1)
                                .put("platform", "20"),
                        ),
                ).toString()
                val url = "https://u.y.qq.com/cgi-bin/musicu.fcg?data=${URLEncoder.encode(vkeyReq, "UTF-8")}"
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                val body = httpGet(url, headers) ?: return null
                runCatching {
                    val dataObj = JSONObject(body).optJSONObject("req_0")?.optJSONObject("data") ?: return null
                    val sip = dataObj.optJSONArray("sip")?.optString(0)?.takeIf { it.startsWith("http") }
                        ?: "https://ws.stream.qqmusic.qq.com/"
                    val purl = dataObj.optJSONArray("midurlinfo")?.optJSONObject(0)?.optString("purl").orEmpty()
                    if (purl.isNotBlank()) "$sip$purl" else null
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
                    put("User-Agent", DESKTOP_UA)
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

    private fun eapiPost(apiPath: String, payload: JSONObject, cookie: String): String? {
        val encryptedParams = eapiEncrypt(apiPath, payload.toString())
        val endpoint = "https://interface3.music.163.com" + apiPath.replaceFirst("/api/", "/eapi/")
        val headers = buildMap {
            put("Content-Type", "application/x-www-form-urlencoded")
            put("Referer", "https://music.163.com/")
            put("User-Agent", DESKTOP_UA)
            if (cookie.isNotEmpty()) put("Cookie", cookie)
        }
        return httpPost(endpoint, "params=${URLEncoder.encode(encryptedParams, "UTF-8")}", headers)
    }

    companion object {
        private const val DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        private const val EAPI_KEY = "e82ckenh8dichen8"

        fun normalizeImageUrl(raw: String?): String {
            val cleaned = raw.orEmpty().trim().replace("{size}", "400")
            if (cleaned.isEmpty()) return ""
            return if (cleaned.startsWith("http://") &&
                (cleaned.contains("music.126.net") || cleaned.contains("kugou.com") || cleaned.contains("gtimg.cn"))
            ) {
                "https://" + cleaned.removePrefix("http://")
            } else {
                cleaned
            }
        }

        fun qqAlbumCoverUrl(albumMid: String?): String {
            val clean = albumMid.orEmpty().trim()
            return if (clean.isNotEmpty()) "https://y.gtimg.cn/music/photo_new/T002R300x300M000$clean.jpg" else ""
        }

        fun eapiEncrypt(apiPath: String, payloadJson: String): String {
            val message = "nobody${apiPath}use${payloadJson}md5forencrypt"
            val md5Bytes = MessageDigest.getInstance("MD5").digest(message.toByteArray(Charsets.UTF_8))
            val digest = md5Bytes.joinToString("") { "%02x".format(it) }
            val data = "$apiPath-36cd479b6b5-$payloadJson-36cd479b6b5-$digest"
            val cipher = Cipher.getInstance("AES/ECB/PKCS5Padding")
            cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(EAPI_KEY.toByteArray(Charsets.UTF_8), "AES"))
            val encrypted = cipher.doFinal(data.toByteArray(Charsets.UTF_8))
            return encrypted.joinToString("") { "%02X".format(it) }
        }

        fun resolveWithFailover(
            service: OnlineMusicService,
            track: OnlineTrack,
            accounts: Map<OnlinePlatform, OnlineAccountState>,
            preferredOrder: List<OnlinePlatform>,
            respectUserOrder: Boolean,
            excludePlatforms: Set<OnlinePlatform> = emptySet(),
        ): OnlinePlaybackResolution? {
            if (track.platform !in excludePlatforms) {
                val directUrl = runCatching { service.resolveStreamUrl(track) }.getOrNull()
                if (!directUrl.isNullOrBlank()) {
                    return OnlinePlaybackResolution(
                        track = track,
                        resolvedPlatform = track.platform,
                        streamUrl = directUrl,
                        fallbackFrom = null,
                    )
                }
            }

            val ranked = SourceRouting.rankPlatforms(accounts, preferredOrder, respectUserOrder)
                .filterNot { it == track.platform || it in excludePlatforms }
            val query = "${track.title} ${track.artist}".trim()
            for (fallbackPlatform in ranked) {
                val candidates = runCatching { service.searchTracks(fallbackPlatform, query) }.getOrDefault(emptyList())
                for (candidate in candidates.take(3)) {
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

        private fun parseNeteaseSongObject(obj: JSONObject): OnlineTrack? {
            val id = obj.optLong("id").toString()
            val name = obj.optString("name").trim()
            if (id == "0" || name.isEmpty()) return null
            val artistsArr = obj.optJSONArray("ar") ?: obj.optJSONArray("artists")
            val artist = if (artistsArr != null && artistsArr.length() > 0) {
                (0 until artistsArr.length()).joinToString(" / ") { artistsArr.getJSONObject(it).optString("name") }
            } else {
                "ヨルシカ"
            }
            val albumObj = obj.optJSONObject("al") ?: obj.optJSONObject("album")
            val album = albumObj?.optString("name").orEmpty()
            val cover = normalizeImageUrl(albumObj?.optString("picUrl"))
            val duration = obj.optLong("dt", obj.optLong("duration", 240_000L))
            val fee = obj.optInt("fee", 0)
            return OnlineTrack(
                id = "netease:$id",
                platform = OnlinePlatform.NETEASE,
                remoteId = id,
                title = name,
                artist = artist.ifBlank { "ヨルシカ" },
                album = album,
                durationMs = duration,
                coverUrl = cover,
                feeLimited = fee == 1,
            )
        }

        fun parseNeteaseSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val songs = root.optJSONObject("result")?.optJSONArray("songs") ?: return emptyList()
            buildList {
                for (i in 0 until songs.length()) {
                    parseNeteaseSongObject(songs.getJSONObject(i))?.let(::add)
                }
            }
        }.getOrDefault(emptyList())

        fun parseNeteaseSongDetailJson(json: String): List<OnlineTrack> = runCatching {
            val songs = JSONObject(json).optJSONArray("songs") ?: return emptyList()
            buildList {
                for (i in 0 until songs.length()) {
                    parseNeteaseSongObject(songs.getJSONObject(i))?.let(::add)
                }
            }
        }.getOrDefault(emptyList())

        fun extractNeteasePlaylistTrackIds(json: String): List<String> = runCatching {
            val pl = JSONObject(json).optJSONObject("playlist") ?: return emptyList()
            val idsArr = pl.optJSONArray("trackIds") ?: return emptyList()
            buildList {
                for (i in 0 until idsArr.length()) {
                    val id = idsArr.optJSONObject(i)?.optLong("id", 0L) ?: 0L
                    if (id > 0L) add(id.toString())
                }
            }
        }.getOrDefault(emptyList())

        fun parseQqSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val list = root.optJSONObject("req")
                ?.optJSONObject("data")
                ?.optJSONObject("body")
                ?.optJSONObject("song")
                ?.optJSONArray("list")
                ?: root.optJSONObject("data")?.optJSONObject("song")?.optJSONArray("list")
                ?: return emptyList()
            buildList {
                for (i in 0 until list.length()) {
                    val obj = list.getJSONObject(i)
                    val mid = obj.optString("mid").ifEmpty { obj.optString("songmid") }
                    val name = obj.optString("name").ifEmpty { obj.optString("songname") }.trim()
                    if (mid.isEmpty() || name.isEmpty()) continue
                    val singers = obj.optJSONArray("singer")
                    val artist = if (singers != null && singers.length() > 0) {
                        (0 until singers.length()).joinToString(" / ") { singers.getJSONObject(it).optString("name") }
                    } else {
                        "ヨルシカ"
                    }
                    val albumObj = obj.optJSONObject("album")
                    val album = albumObj?.optString("name")?.ifEmpty { obj.optString("albumname") }
                        ?: obj.optString("albumname")
                    val albumMid = albumObj?.optString("mid").orEmpty().ifEmpty { obj.optString("albummid") }
                    val duration = obj.optLong("interval", 240L) * 1000L
                    val payPlay = obj.optJSONObject("pay")?.optInt("pay_play", obj.optJSONObject("pay")?.optInt("payplay", 0) ?: 0) ?: 0
                    add(
                        OnlineTrack(
                            id = "qq:$mid",
                            platform = OnlinePlatform.QQ,
                            remoteId = mid,
                            title = name,
                            artist = artist,
                            album = album,
                            durationMs = duration,
                            coverUrl = qqAlbumCoverUrl(albumMid),
                            feeLimited = payPlay == 1,
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())

        fun parseKugouSearchJson(json: String): List<OnlineTrack> = runCatching {
            val root = JSONObject(json)
            val dataObj = root.optJSONObject("data") ?: return emptyList()
            val list = dataObj.optJSONArray("lists") ?: dataObj.optJSONArray("info") ?: return emptyList()
            buildList {
                for (i in 0 until list.length()) {
                    val obj = list.getJSONObject(i)
                    val hash = obj.optString("FileHash").ifEmpty { obj.optString("hash") }.trim()
                    val rawName = obj.optString("SongName").ifEmpty { obj.optString("songname") }
                        .replace("<em>", "").replace("</em>", "").trim()
                    if (hash.isEmpty() || rawName.isEmpty()) continue
                    val artist = obj.optString("SingerName").ifEmpty { obj.optString("singername") }
                        .replace("<em>", "").replace("</em>", "").ifEmpty { "ヨルシカ" }
                    val album = obj.optString("AlbumName").ifEmpty { obj.optString("album_name") }
                    val rawCover = obj.optString("Image")
                        .ifEmpty { obj.optJSONObject("trans_param")?.optString("union_cover").orEmpty() }
                    val duration = obj.optLong("Duration", obj.optLong("duration", 240L)) * 1000L
                    val privilege = obj.optInt("Privilege", obj.optInt("privilege", 0))
                    add(
                        OnlineTrack(
                            id = "kugou:$hash",
                            platform = OnlinePlatform.KUGOU,
                            remoteId = hash,
                            title = rawName,
                            artist = artist,
                            album = album,
                            durationMs = duration,
                            coverUrl = normalizeImageUrl(rawCover),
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
            val coverUrl = normalizeImageUrl(pl.optString("coverImgUrl"))
            val tracksArr = pl.optJSONArray("tracks")
            val tracks = buildList {
                if (tracksArr != null) {
                    for (i in 0 until tracksArr.length()) {
                        parseNeteaseSongObject(tracksArr.getJSONObject(i))?.let(::add)
                    }
                }
            }
            OnlinePlaylistSummary(
                id = "netease_pl:$id",
                platform = OnlinePlatform.NETEASE,
                remoteId = id,
                name = name,
                creator = creator,
                coverUrl = coverUrl.ifBlank { tracks.firstOrNull { it.coverUrl.isNotBlank() }?.coverUrl.orEmpty() },
                trackCount = maxOf(pl.optInt("trackCount", tracks.size), tracks.size),
                tracks = tracks,
            )
        }.getOrNull()

        fun parseQqPlaylistJson(json: String, fallbackId: String): OnlinePlaylistSummary? = runCatching {
            val cdlist = JSONObject(json).optJSONArray("cdlist") ?: return null
            if (cdlist.length() == 0) return null
            val pl = cdlist.getJSONObject(0)
            val name = pl.optString("dissname").ifEmpty { "QQ 歌单 #$fallbackId" }
            val creator = pl.optString("nickname")
            val coverUrl = normalizeImageUrl(pl.optString("logo"))
            val songlist = pl.optJSONArray("songlist")
            val tracks = buildList {
                if (songlist != null) {
                    for (i in 0 until songlist.length()) {
                        val obj = songlist.getJSONObject(i)
                        val mid = obj.optString("songmid")
                        val title = obj.optString("songname").trim()
                        if (mid.isEmpty() || title.isEmpty()) continue
                        val singers = obj.optJSONArray("singer")
                        val artist = if (singers != null && singers.length() > 0) {
                            (0 until singers.length()).joinToString(" / ") { singers.getJSONObject(it).optString("name") }
                        } else {
                            "ヨルシカ"
                        }
                        val albumMid = obj.optString("albummid")
                        add(
                            OnlineTrack(
                                id = "qq:$mid",
                                platform = OnlinePlatform.QQ,
                                remoteId = mid,
                                title = title,
                                artist = artist,
                                album = obj.optString("albumname"),
                                durationMs = obj.optLong("interval", 240L) * 1000L,
                                coverUrl = qqAlbumCoverUrl(albumMid),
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
                coverUrl = coverUrl.ifBlank { tracks.firstOrNull { it.coverUrl.isNotBlank() }?.coverUrl.orEmpty() },
                trackCount = maxOf(pl.optInt("songnum", tracks.size), tracks.size),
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
                    val rawCover = obj.optJSONObject("trans_param")?.optString("union_cover").orEmpty()
                        .ifEmpty { obj.optString("imgurl") }
                    add(
                        OnlineTrack(
                            id = "kugou:$hash",
                            platform = OnlinePlatform.KUGOU,
                            remoteId = hash,
                            title = title,
                            artist = artist,
                            durationMs = obj.optLong("duration", 240L) * 1000L,
                            coverUrl = normalizeImageUrl(rawCover),
                        ),
                    )
                }
            }
            val total = data.optInt("total", tracks.size)
            val cover = normalizeImageUrl(data.optString("imgurl"))
                .ifBlank { tracks.firstOrNull { it.coverUrl.isNotBlank() }?.coverUrl.orEmpty() }
            OnlinePlaylistSummary(
                id = "kugou_pl:$fallbackId",
                platform = OnlinePlatform.KUGOU,
                remoteId = fallbackId,
                name = data.optString("specialname").ifBlank { "酷狗歌单 #$fallbackId" },
                coverUrl = cover,
                trackCount = maxOf(total, tracks.size),
                tracks = tracks,
            )
        }.getOrNull()

        fun parseNeteaseLyricsJson(json: String): OnlineTrackLyrics? = runCatching {
            val root = JSONObject(json)
            val lrc = root.optJSONObject("lrc")?.optString("lyric").orEmpty().removePrefix("\uFEFF")
            val tlyric = root.optJSONObject("tlyric")?.optString("lyric").orEmpty().removePrefix("\uFEFF")
            val romalrc = root.optJSONObject("romalrc")?.optString("lyric").orEmpty().removePrefix("\uFEFF")
            OnlineTrackLyrics(lrc = lrc, translationLrc = tlyric, romajiLrc = romalrc)
        }.getOrNull()

        fun parseQqLyricsJson(json: String): OnlineTrackLyrics? = runCatching {
            val root = JSONObject(json)
            val lrc = unescapeHtmlEntities(root.optString("lyric").orEmpty()).removePrefix("\uFEFF")
            val trans = unescapeHtmlEntities(root.optString("trans").orEmpty()).removePrefix("\uFEFF")
            OnlineTrackLyrics(lrc = lrc, translationLrc = trans)
        }.getOrNull()

        fun parseKugouLyricsJson(json: String): OnlineTrackLyrics? = runCatching {
            val encoded = JSONObject(json).optString("content").orEmpty()
            if (encoded.isBlank()) return null
            val decoded = String(Base64.getDecoder().decode(encoded), Charsets.UTF_8).removePrefix("\uFEFF")
            OnlineTrackLyrics(lrc = decoded)
        }.getOrNull()

        private fun unescapeHtmlEntities(input: String): String = input
            .replace("&apos;", "'")
            .replace("&#39;", "'")
            .replace("&quot;", "\"")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&#10;", "\n")
            .replace("&#13;", "\r")

        private fun defaultHttpGet(url: String, headers: Map<String, String>): String? {
            var result: String? = null
            val worker = Thread {
                result = runCatching {
                    val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 9000
                        readTimeout = 10_000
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
            runCatching { worker.join(12_000L) }
            return result
        }

        private fun defaultHttpPost(url: String, formBody: String, headers: Map<String, String>): String? {
            var result: String? = null
            val worker = Thread {
                result = runCatching {
                    val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        doOutput = true
                        connectTimeout = 9000
                        readTimeout = 10_000
                        headers.forEach { (k, v) -> setRequestProperty(k, v) }
                    }
                    try {
                        conn.outputStream.use { it.write(formBody.toByteArray(Charsets.UTF_8)) }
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
            runCatching { worker.join(12_000L) }
            return result
        }
    }
}
