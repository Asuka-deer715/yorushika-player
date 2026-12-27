package com.yorushika.player.online

import com.yorushika.player.core.AudioQuality
import com.yorushika.player.core.GlobalSearch
import com.yorushika.player.core.MemberStatus
import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaybackResolution
import com.yorushika.player.core.OnlinePlaylistCategory
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.OnlineTrackLyrics
import com.yorushika.player.core.OnlineTrackMatcher
import com.yorushika.player.core.QrLoginMode
import com.yorushika.player.core.QrLoginSession
import com.yorushika.player.core.QrLoginStatus
import com.yorushika.player.core.QrPollResult
import com.yorushika.player.core.WechatQrParser
import com.yorushika.player.data.SecureCredentialStore
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.Base64
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.spec.SecretKeySpec

data class NeteaseAccountProfile(
    val userId: Long,
    val nickname: String,
    val vipType: Int,
)

data class AccountVerificationResult(
    val platform: OnlinePlatform,
    val loggedIn: Boolean,
    val nickname: String = "",
    val userId: String = "",
    val memberStatus: MemberStatus = MemberStatus.UNKNOWN,
    val statusError: String = "",
)

data class HttpRawResponse(
    val statusCode: Int,
    val bodyBytes: ByteArray,
    val headers: Map<String, List<String>>,
) {
    val bodyText: String
        get() = String(bodyBytes, Charsets.UTF_8)

    fun setCookies(): List<String> = headers.entries
        .filter { it.key.equals("Set-Cookie", ignoreCase = true) }
        .flatMap { it.value }

    fun locationHeader(): String? = headers.entries
        .firstOrNull { it.key.equals("Location", ignoreCase = true) }
        ?.value?.firstOrNull()
}

interface OnlineMusicService {
    fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack>
    fun searchTracks(platform: OnlinePlatform, query: String, page: Int): List<OnlineTrack> =
        if (page == 1) searchTracks(platform, query) else emptyList()
    fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary?
    fun resolveStreamUrl(track: OnlineTrack): String?
    fun resolveStreamUrl(track: OnlineTrack, quality: AudioQuality): String? = resolveStreamUrl(track)
    fun fetchTrackLyrics(track: OnlineTrack): OnlineTrackLyrics? = null
    fun fetchSingleTrack(platform: OnlinePlatform, remoteId: String): OnlineTrack? = null
    fun fetchNeteaseTracks(ids: List<String>): List<OnlineTrack> = ids.mapNotNull { fetchSingleTrack(OnlinePlatform.NETEASE, it) }
    fun searchVideos(platform:OnlinePlatform,query:String):List<OnlineVideo> = emptyList()
    fun resolveVideo(video:OnlineVideo):String? = null
    fun resolveVideoDetailed(video:OnlineVideo):VideoResolveResult = VideoResolveResult(resolveVideo(video))
    fun togetherRequest(action:String, data:JSONObject): JSONObject? = null
    fun verifyNeteaseAccount(): NeteaseAccountProfile? = null
    fun verifyAccountStatus(platform: OnlinePlatform): AccountVerificationResult? = null
    fun fetchNeteaseUserPlaylists(userId: Long): List<OnlinePlaylistSummary> = emptyList()
    fun fetchUserPlaylists(platform: OnlinePlatform): List<OnlinePlaylistSummary> = emptyList()
    fun createQrLogin(platform: OnlinePlatform): QrLoginSession? = null
    fun createQrLogin(platform: OnlinePlatform, mode: QrLoginMode): QrLoginSession? = createQrLogin(platform)
    fun pollQrLogin(session: QrLoginSession): QrPollResult = QrPollResult(QrLoginStatus.ERROR)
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

    override fun searchTracks(platform: OnlinePlatform, query: String) = searchTracks(platform, query, 1)

    override fun searchTracks(platform: OnlinePlatform, query: String, page: Int): List<OnlineTrack> {
        if (page < 1) return emptyList()
        val limit = GlobalSearch.PAGE_SIZE
        val offset = (page - 1L) * limit
        val clean = query.trim()
        if (clean.isEmpty()) return emptyList()
        val encoded = URLEncoder.encode(clean, "UTF-8")
        val cookie = credentialStore.loadCookie(platform)
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()

        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/cloudsearch?keywords=$encoded&limit=$limit&offset=$offset"
                } else {
                    "https://music.163.com/api/cloudsearch/pc?s=$encoded&type=1&limit=$limit&offset=$offset"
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
                    "$customBase/search?key=$encoded&pageSize=$limit&pageNo=$page"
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
                                    .put("num_per_page", limit)
                                    .put("page_num", page)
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
                    "$customBase/search?keywords=$encoded&pagesize=$limit&page=$page"
                } else {
                    "https://songsearch.kugou.com/song_search_v2?keyword=$encoded&page=$page&pagesize=$limit&platform=WebFilter"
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
        return parseNeteaseUserPlaylistsJson(body, userId)
    }

    override fun verifyAccountStatus(platform: OnlinePlatform): AccountVerificationResult {
        val cookie = credentialStore.loadCookie(platform)
        if (cookie.isBlank()) {
            return AccountVerificationResult(platform = platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
        }
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()
        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val body = if (customBase.isNotEmpty()) {
                    httpGet("$customBase/login/status", mapOf("Cookie" to cookie, "User-Agent" to DESKTOP_UA))
                } else {
                    eapiPost("/api/nuser/account/get", JSONObject(), cookie)
                } ?: return AccountVerificationResult(
                    platform = platform,
                    loggedIn = false,
                    memberStatus = MemberStatus.UNKNOWN,
                    statusError = "账号状态暂无法确认",
                )
                runCatching {
                    val root = JSONObject(body)
                    val container = root.optJSONObject("data") ?: root
                    val account = container.optJSONObject("account")
                    val profile = container.optJSONObject("profile")
                    val uid = account?.optLong("id", 0L)?.takeIf { it > 0L }
                        ?: profile?.optLong("userId", 0L) ?: 0L
                    if (uid <= 0L) {
                        AccountVerificationResult(platform = platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                    } else {
                        val nick = profile?.optString("nickname").orEmpty().ifBlank { "网易云用户 #$uid" }
                        val vipType = profile?.optInt("vipType", account?.optInt("vipType", 0) ?: 0)
                            ?: account?.optInt("vipType", 0) ?: 0
                        AccountVerificationResult(
                            platform = platform,
                            loggedIn = true,
                            nickname = nick,
                            userId = uid.toString(),
                            memberStatus = if (vipType > 0) MemberStatus.YES else MemberStatus.NO,
                        )
                    }
                }.getOrElse {
                    AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                }
            }

            OnlinePlatform.QQ -> {
                if (customBase.isNotEmpty()) {
                    val headers = mapOf("Cookie" to cookie, "X-QQ-Session" to cookie, "User-Agent" to DESKTOP_UA)
                    val statusBody = httpGet("$customBase/login/status", headers)
                        ?: return AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                    val vipBody = httpGet("$customBase/user/vip", headers)
                    val member = vipBody?.let(::parseQqMemberStatus) ?: MemberStatus.UNKNOWN
                    return runCatching {
                        val root = JSONObject(statusBody)
                        val profile = root.optJSONObject("data")?.optJSONObject("profile")
                        if (profile != null) {
                            val nick = profile.optString("nick").ifBlank { profile.optString("nickname", "QQ 音乐用户") }
                            val uin = profile.optString("uin").ifBlank { extractCookieValue(cookie, "uin").removePrefix("o") }
                            AccountVerificationResult(platform, loggedIn = true, nickname = nick, userId = uin, memberStatus = member)
                        } else {
                            AccountVerificationResult(platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                        }
                    }.getOrElse {
                        AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                    }
                }
                val uin = extractCookieValue(cookie, "uin")
                    .ifBlank { extractCookieValue(cookie, "p_uin") }
                    .removePrefix("o")
                val hasKey = extractCookieValue(cookie, "qm_keyst").isNotBlank() ||
                    extractCookieValue(cookie, "p_skey").isNotBlank()
                if (uin.isBlank() || !hasKey) {
                    return AccountVerificationResult(platform = platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                }
                val url = "https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?cid=205360838&userid=$uin&reqfrom=1&reqtype=0&format=json"
                val body = httpGet(url, mapOf("Referer" to "https://y.qq.com/", "Cookie" to cookie, "User-Agent" to DESKTOP_UA))
                    ?: return AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                runCatching {
                    val data = JSONObject(body).optJSONObject("data")
                    val creator = data?.optJSONObject("creator")
                    if (creator != null) {
                        val nick = creator.optString("nick").ifBlank { "QQ 音乐用户" }
                        val member = parseQqMemberStatus(body)
                        AccountVerificationResult(platform, loggedIn = true, nickname = nick, userId = uin, memberStatus = member)
                    } else {
                        AccountVerificationResult(platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                    }
                }.getOrElse {
                    AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                }
            }

            OnlinePlatform.KUGOU -> {
                val headers = mapOf("Cookie" to cookie, "Referer" to "https://www.kugou.com/", "User-Agent" to DESKTOP_UA)
                if (customBase.isNotEmpty()) {
                    val detailBody = httpGet("$customBase/user/detail", headers)
                        ?: return AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                    val vipBody = httpGet("$customBase/user/vip/detail", headers)
                    val member = vipBody?.let(::parseKugouMemberStatus) ?: MemberStatus.UNKNOWN
                    return runCatching {
                        val d = JSONObject(detailBody).optJSONObject("data")
                        if (d != null) {
                            val nick = d.optString("nickname").ifBlank { d.optString("nick_name", "酷狗用户") }
                            val uid = d.optString("userid").ifBlank { extractCookieValue(cookie, "userid") }
                            AccountVerificationResult(platform, loggedIn = true, nickname = nick, userId = uid, memberStatus = member)
                        } else {
                            AccountVerificationResult(platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                        }
                    }.getOrElse {
                        AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                    }
                }
                val token = extractCookieValue(cookie, "token")
                val uid = extractCookieValue(cookie, "userid")
                if (token.isBlank() || uid.isBlank()) {
                    return AccountVerificationResult(platform = platform, loggedIn = false, memberStatus = MemberStatus.UNKNOWN)
                }
                val body = httpGet("http://mobilecdn.kugou.com/api/v3/user/info?userid=$uid&format=json", headers)
                    ?: return AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                runCatching {
                    val d = JSONObject(body).optJSONObject("data")
                    val nick = d?.optString("nickname").orEmpty().ifBlank { "酷狗用户 #$uid" }
                    val member = parseKugouMemberStatus(body)
                    AccountVerificationResult(platform, loggedIn = true, nickname = nick, userId = uid, memberStatus = member)
                }.getOrElse {
                    AccountVerificationResult(platform = platform, loggedIn = false, statusError = "账号状态暂无法确认")
                }
            }
        }
    }

    override fun fetchUserPlaylists(platform: OnlinePlatform): List<OnlinePlaylistSummary> {
        val cookie = credentialStore.loadCookie(platform)
        if (cookie.isBlank()) return emptyList()
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()
        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val profile = verifyNeteaseAccount() ?: return emptyList()
                fetchNeteaseUserPlaylists(profile.userId)
            }
            OnlinePlatform.QQ -> {
                val headers = mapOf("Referer" to "https://y.qq.com/", "Cookie" to cookie, "X-QQ-Session" to cookie, "User-Agent" to DESKTOP_UA)
                if (customBase.isNotEmpty()) {
                    val body = httpGet("$customBase/user/playlist", headers) ?: return emptyList()
                    val likedBody = httpGet("$customBase/user/liked-songs?offset=0&limit=1", headers)
                    return parseQqUserPlaylistsJson(body, likedBody)
                }
                val uin = extractCookieValue(cookie, "uin").ifBlank { extractCookieValue(cookie, "p_uin") }.removePrefix("o")
                if (uin.isBlank()) return emptyList()
                val url = "https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?cid=205360838&userid=$uin&reqfrom=1&reqtype=0&format=json"
                val body = httpGet(url, headers) ?: return emptyList()
                parseQqUserPlaylistsJson(body, null)
            }
            OnlinePlatform.KUGOU -> {
                val headers = mapOf("Referer" to "https://www.kugou.com/", "Cookie" to cookie, "User-Agent" to DESKTOP_UA)
                val myUid = extractCookieValue(cookie, "userid")
                val url = if (customBase.isNotEmpty()) {
                    "$customBase/user/playlist?pagesize=100"
                } else {
                    "https://gateway.kugou.com/v7/get_all_list?userid=$myUid&pagesize=100"
                }
                val body = httpGet(url, headers) ?: return emptyList()
                parseKugouUserPlaylistsJson(body, myUid)
            }
        }
    }

    override fun searchVideos(platform: OnlinePlatform, query: String): List<OnlineVideo> {
        val clean = query.trim()
        if (clean.isEmpty()) return emptyList()
        val cookie = credentialStore.loadCookie(platform)
        val base = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()
        val q = URLEncoder.encode(clean, "UTF-8")
        val headers = mapOf("Cookie" to cookie, "User-Agent" to DESKTOP_UA)
        val body = when (platform) {
            OnlinePlatform.NETEASE -> if (base.isNotBlank()) {
                httpGet("$base/cloudsearch?keywords=$q&type=1004&limit=20", headers)
            } else {
                eapiPost("/api/search/get", JSONObject().put("s", clean).put("type", 1004).put("limit", 20).put("offset", 0), cookie)
                    ?: httpGet("https://music.163.com/api/search/get?type=1004&limit=20&s=$q", headers + ("Referer" to "https://music.163.com/"))
            }
            OnlinePlatform.QQ -> if (base.isNotBlank()) {
                httpGet("$base/search?key=$q&type=12&pageSize=20", headers)
            } else {
                val uin = extractCookieValue(cookie, "uin").removePrefix("o").ifBlank { "0" }
                val request = JSONObject()
                    .put("comm", JSONObject().put("ct", 19).put("cv", 1859).put("uin", uin.toLongOrNull() ?: 0))
                    .put(
                        "req",
                        JSONObject()
                            .put("module", "music.search.SearchCgiService")
                            .put("method", "DoSearchForQQMusicDesktop")
                            .put("param", JSONObject().put("grp", 1).put("num_per_page", 20).put("page_num", 1).put("query", clean).put("search_type", 4)),
                    )
                val qqHeaders = headers + ("Referer" to "https://y.qq.com/")
                httpGet("https://u.y.qq.com/cgi-bin/musicu.fcg?data=" + URLEncoder.encode(request.toString(), "UTF-8"), qqHeaders)
                    ?: httpPost("https://u.y.qq.com/cgi-bin/musicu.fcg", request.toString(), qqHeaders + ("Content-Type" to "application/json"))
            }
            OnlinePlatform.KUGOU -> if (base.isNotBlank()) {
                httpGet("$base/search?keywords=$q&type=mv&pagesize=20", headers)
            } else {
                // 直连酷狗公开 MV 检索接口（mobilecdn 仅 HTTP 证书匹配，与项目现有用户信息/歌单接口保持一致）
                httpGet(
                    "http://mobilecdn.kugou.com/api/v3/search/mv?format=json&keyword=$q&page=1&pagesize=20",
                    headers + ("Referer" to "https://www.kugou.com/"),
                )
            }
        } ?: return emptyList()
        return VideoWire.parse(platform, body)
    }

    override fun resolveVideo(video: OnlineVideo): String? = resolveVideoDetailed(video).url

    override fun resolveVideoDetailed(video: OnlineVideo): VideoResolveResult {
        val cookie = credentialStore.loadCookie(video.platform)
        val base = credentialStore.loadAccountStates()[video.platform]?.customApiBaseUrl.orEmpty()
        val id = video.remoteId
        if (!VideoWire.validId(video.platform, id)) {
            return VideoResolveResult(errorMessage = "无效的 MV 编号")
        }
        val headers = mapOf("Cookie" to cookie, "User-Agent" to DESKTOP_UA)
        return when (video.platform) {
            OnlinePlatform.NETEASE -> {
                if (base.isNotBlank()) {
                    var lastErr: String? = null
                    for (res in listOf(720, 480, 240)) {
                        val raw = httpGet("$base/mv/url?id=$id&r=$res", headers)
                        val url = VideoWire.stream(video.platform, raw, id)
                        if (url != null) return VideoResolveResult(url = url)
                        lastErr = VideoWire.extractErrorReason(video.platform, raw, id) ?: lastErr
                    }
                    VideoResolveResult(errorMessage = lastErr ?: "网易云未返回可播放的 MV 地址")
                } else {
                    var lastErr: String? = null
                    var copyrightBlocked = false
                    // 优先 eapi 依次尝试 720/480/240，遇到版权限制 -125 立即停止并保留真实原因
                    for (res in listOf(720, 480, 240)) {
                        val raw = eapiPost("/api/song/enhance/play/mv/url", JSONObject().put("id", id).put("r", res), cookie)
                        val streamUrl = VideoWire.stream(video.platform, raw, id)
                        if (streamUrl != null) return VideoResolveResult(url = streamUrl)
                        lastErr = VideoWire.extractErrorReason(video.platform, raw, id) ?: lastErr
                        val blocked = runCatching {
                            JSONObject(raw ?: return@runCatching false).optJSONObject("data")?.optInt("code", 0) == -125
                        }.getOrDefault(false)
                        if (blocked) {
                            copyrightBlocked = true
                            break
                        }
                    }
                    // 非版权封禁时回退到公开 /api/mv/detail?type=mp4 读取 brs 画质列表
                    if (!copyrightBlocked) {
                        val detailRaw = httpGet(
                            "https://music.163.com/api/mv/detail?id=$id&type=mp4",
                            headers + ("Referer" to "https://music.163.com/"),
                        )
                        val detailUrl = VideoWire.stream(video.platform, detailRaw, id)
                        if (detailUrl != null) return VideoResolveResult(url = detailUrl)
                        lastErr = VideoWire.extractErrorReason(video.platform, detailRaw, id) ?: lastErr
                    }
                    VideoResolveResult(errorMessage = lastErr ?: "网易云暂无可用 MV 直链（可能受版权或地区限制）")
                }
            }
            OnlinePlatform.QQ -> {
                if (base.isNotBlank()) {
                    val raw = httpGet("$base/mv/url?vid=$id", headers)
                    val url = VideoWire.stream(video.platform, raw, id)
                    if (url != null) VideoResolveResult(url = url)
                    else VideoResolveResult(errorMessage = VideoWire.extractErrorReason(video.platform, raw, id) ?: "QQ 音乐未返回有权限的完整 MV 地址")
                } else {
                    val uin = extractCookieValue(cookie, "uin").removePrefix("o").ifBlank { "0" }
                    val qqHeaders = headers + ("Referer" to "https://y.qq.com/")
                    val guid = System.currentTimeMillis().toString()
                    val payloads = listOf(
                        JSONObject()
                            .put("comm", JSONObject().put("ct", 24).put("cv", 4747474).put("uin", uin).put("format", "json"))
                            .put(
                                "req",
                                JSONObject()
                                    .put("module", "music.stream.MvUrlProxy")
                                    .put("method", "GetMvUrls")
                                    .put("param", JSONObject().put("vids", JSONArray().put(id)).put("request_type", 10003).put("guid", guid)),
                            ),
                        JSONObject()
                            .put("comm", JSONObject().put("ct", 24).put("cv", 4747474).put("uin", uin).put("format", "json"))
                            .put(
                                "mvUrl",
                                JSONObject()
                                    .put("module", "gosrf.Stream.MvUrlProxy")
                                    .put("method", "GetMvUrls")
                                    .put(
                                        "param",
                                        JSONObject()
                                            .put("vids", JSONArray().put(id))
                                            .put("request_type", 10003)
                                            .put("addrtype", 3)
                                            .put("format", 264)
                                            .put("maxFiletype", 60)
                                            .put("guid", guid),
                                    ),
                            ),
                    )
                    var lastErr: String? = video.unavailableReason
                    for (req in payloads) {
                        val raw = httpPost("https://u.y.qq.com/cgi-bin/musicu.fcg", req.toString(), qqHeaders + ("Content-Type" to "application/json"))
                            ?: httpGet("https://u.y.qq.com/cgi-bin/musicu.fcg?data=" + URLEncoder.encode(req.toString(), "UTF-8"), qqHeaders)
                        val url = VideoWire.stream(video.platform, raw, id)
                        if (url != null) return VideoResolveResult(url = url)
                        lastErr = VideoWire.extractErrorReason(video.platform, raw, id) ?: lastErr
                    }
                    VideoResolveResult(errorMessage = lastErr ?: "QQ 音乐暂无可用 MV 直链（可尝试登录后或切换平台重试）")
                }
            }
            OnlinePlatform.KUGOU -> {
                if (base.isNotBlank()) {
                    val permRaw = httpGet("$base/video_privilege?hash=$id", headers)
                    if (!VideoWire.kugouPermitted(permRaw, id)) {
                        return VideoResolveResult(errorMessage = VideoWire.extractErrorReason(video.platform, permRaw, id) ?: "酷狗未确认该 MV 的免费完整播放权限")
                    }
                    val urlRaw = httpGet("$base/video_url?hash=$id", headers)
                    val url = VideoWire.stream(video.platform, urlRaw, id)
                    if (url != null) VideoResolveResult(url = url)
                    else VideoResolveResult(errorMessage = VideoWire.extractErrorReason(video.platform, urlRaw, id) ?: "酷狗未返回可播放的 MV 地址")
                } else {
                    val kgHeaders = headers + ("Referer" to "https://www.kugou.com/")
                    val mvKey = md5Hex(id + "kugoumvcloud")
                    val endpoints = listOf(
                        "http://m.kugou.com/app/i/mv.php?cmd=100&hash=$id&ismp3=0&ext=mp4",
                        "http://trackermv.kugou.com/interface/index/cmd=100&hash=$id&key=$mvKey&pid=6&ext=mp4&ismp3=0",
                    )
                    var lastErr: String? = null
                    for (endpoint in endpoints) {
                        val raw = httpGet(endpoint, kgHeaders)
                        val url = VideoWire.stream(video.platform, raw, id)
                        if (url != null) return VideoResolveResult(url = url)
                        lastErr = VideoWire.extractErrorReason(video.platform, raw, id) ?: lastErr
                    }
                    VideoResolveResult(errorMessage = lastErr ?: "酷狗暂无可用 MV 直链（受权限限制或需配置自定义 API）")
                }
            }
        }
    }
    override fun togetherRequest(action:String,data:JSONObject):JSONObject? {
        val path=TogetherWire.paths[action] ?: return null
        val cookie=credentialStore.loadCookie(OnlinePlatform.NETEASE)
        if(cookie.isBlank())return null
        val response=eapiPost(path,data,cookie) ?: return null
        return runCatching{JSONObject(response)}.getOrNull()
    }

    override fun fetchSingleTrack(platform: OnlinePlatform, remoteId: String): OnlineTrack? {
        val cleanId = remoteId.trim()
        if (cleanId.isEmpty()) return null
        val cookie = credentialStore.loadCookie(platform)
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()
        return when (platform) {
            OnlinePlatform.NETEASE -> fetchNeteaseSongsByIds(listOf(cleanId), cookie, customBase).firstOrNull()
            OnlinePlatform.QQ -> {
                val reqJson = JSONObject().put(
                    "songinfo",
                    JSONObject()
                        .put("module", "music.pf_song_detail_svr")
                        .put("method", "get_song_detail_yqq")
                        .put("param", JSONObject().put("song_mid", cleanId)),
                ).toString()
                val url = "https://u.y.qq.com/cgi-bin/musicu.fcg?data=${URLEncoder.encode(reqJson, "UTF-8")}"
                val body = httpGet(url, mapOf("Referer" to "https://y.qq.com/", "Cookie" to cookie, "User-Agent" to DESKTOP_UA))
                    ?: return null
                runCatching {
                    val info = JSONObject(body).optJSONObject("songinfo")?.optJSONObject("data")?.optJSONObject("track_info")
                        ?: return null
                    val name = info.optString("name").ifBlank { info.optString("title") }.trim()
                    if (name.isEmpty()) return null
                    val singers = info.optJSONArray("singer")
                    val artist = if (singers != null && singers.length() > 0) {
                        (0 until singers.length()).joinToString(" / ") { singers.getJSONObject(it).optString("name") }
                    } else {
                        "ヨルシカ"
                    }
                    val albumObj = info.optJSONObject("album")
                    OnlineTrack(
                        id = "qq:$cleanId",
                        platform = OnlinePlatform.QQ,
                        remoteId = cleanId,
                        title = name,
                        artist = artist.ifBlank { "ヨルシカ" },
                        album = albumObj?.optString("name").orEmpty(),
                        durationMs = info.optLong("interval", 240L) * 1000L,
                        coverUrl = qqAlbumCoverUrl(albumObj?.optString("mid")),
                    )
                }.getOrNull()
            }
            OnlinePlatform.KUGOU -> null
        }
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

    override fun fetchNeteaseTracks(ids: List<String>): List<OnlineTrack> {
        val cookie = credentialStore.loadCookie(OnlinePlatform.NETEASE)
        val base = credentialStore.loadAccountStates()[OnlinePlatform.NETEASE]?.customApiBaseUrl.orEmpty()
        return ids.filter { it.matches(Regex("[1-9][0-9]*")) }.distinct().take(80)
            .chunked(50).flatMap { fetchNeteaseSongsByIds(it, cookie, base) }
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

    override fun resolveStreamUrl(track: OnlineTrack): String? = resolveStreamUrl(track, AudioQuality.HIGH)

    override fun resolveStreamUrl(track: OnlineTrack, quality: AudioQuality): String? {
        if (track.streamUrl.startsWith("http://") || track.streamUrl.startsWith("https://")) {
            return track.streamUrl
        }
        val cookie = credentialStore.loadCookie(track.platform)
        val customBase = credentialStore.loadAccountStates()[track.platform]?.customApiBaseUrl.orEmpty()
        return when (track.platform) {
            OnlinePlatform.NETEASE -> {
                // 按目标音质依次尝试并自动向下兼容降级（如无损不可用时回退至高品质/标准）
                val levels = when (quality) {
                    AudioQuality.LOSSLESS -> listOf("lossless", "exhigh", "standard")
                    AudioQuality.HIGH -> listOf("exhigh", "standard")
                    AudioQuality.STANDARD -> listOf("standard")
                }
                for (level in levels) {
                    val encodeType = if (level == "lossless") "flac" else "mp3"
                    val body = if (customBase.isNotEmpty()) {
                        val headers = buildMap {
                            put("Referer", "https://music.163.com/")
                            put("User-Agent", DESKTOP_UA)
                            if (cookie.isNotEmpty()) put("Cookie", cookie)
                        }
                        httpGet("$customBase/song/url/v1?id=${track.remoteId}&level=$level", headers)
                    } else {
                        val eapiHeader = JSONObject()
                            .put("os", "pc")
                            .put("appver", "2.9.7")
                            .put("channel", "netease")
                            .put("requestId", System.currentTimeMillis().toString())
                            .toString()
                        val payload = JSONObject()
                            .put("ids", "[${track.remoteId}]")
                            .put("level", level)
                            .put("encodeType", encodeType)
                            .put("header", eapiHeader)
                        eapiPost("/api/song/enhance/player/url/v1", payload, cookie)
                    } ?: continue
                    val resolved = extractNeteasePlayableUrl(body, track.durationMs)
                    if (!resolved.isNullOrBlank()) return resolved
                }
                null
            }
            OnlinePlatform.QQ -> {
                if (customBase.isNotEmpty()) {
                    val body = httpGet("$customBase/song/url?id=${track.remoteId}&quality=${quality.name.lowercase()}", mapOf("Cookie" to cookie)) ?: return null
                    return runCatching {
                        JSONObject(body).optString("data").takeIf { it.startsWith("http") }
                    }.getOrNull()
                }
                val cookieUin = extractCookieValue(cookie, "uin")
                    .ifBlank { extractCookieValue(cookie, "p_uin") }
                    .removePrefix("o")
                    .ifBlank { "0" }
                val headers = buildMap {
                    put("Referer", "https://y.qq.com/")
                    put("User-Agent", DESKTOP_UA)
                    if (cookie.isNotEmpty()) put("Cookie", cookie)
                }
                // 按音质优先尝试指定文件名前缀（F000 无损 / M800 高品质 / M500 标准），失败回退默认 songmid 查询
                val prefixes = when (quality) {
                    AudioQuality.LOSSLESS -> listOf("F000" to "flac", "M800" to "mp3", "M500" to "mp3", "" to "")
                    AudioQuality.HIGH -> listOf("M800" to "mp3", "M500" to "mp3", "" to "")
                    AudioQuality.STANDARD -> listOf("M500" to "mp3", "" to "")
                }
                for ((prefix, ext) in prefixes) {
                    val param = JSONObject()
                        .put("guid", "10000")
                        .put("songmid", JSONArray().put(track.remoteId))
                        .put("songtype", JSONArray().put(0))
                        .put("uin", cookieUin)
                        .put("loginflag", 1)
                        .put("platform", "20")
                    if (prefix.isNotEmpty()) {
                        param.put("filename", JSONArray().put("${prefix}${track.remoteId}${track.remoteId}.$ext"))
                    }
                    val vkeyReq = JSONObject().put(
                        "req_0",
                        JSONObject()
                            .put("module", "vkey.GetVkeyServer")
                            .put("method", "CgiGetVkey")
                            .put("param", param),
                    ).toString()
                    val url = "https://u.y.qq.com/cgi-bin/musicu.fcg?data=${URLEncoder.encode(vkeyReq, "UTF-8")}"
                    val body = httpGet(url, headers) ?: continue
                    val stream = runCatching {
                        val dataObj = JSONObject(body).optJSONObject("req_0")?.optJSONObject("data") ?: return@runCatching null
                        val sip = dataObj.optJSONArray("sip")?.optString(0)?.takeIf { it.startsWith("http") }
                            ?: "https://ws.stream.qqmusic.qq.com/"
                        val info = dataObj.optJSONArray("midurlinfo")?.optJSONObject(0) ?: return@runCatching null
                        val isTry = info.optInt("is_try", 0) == 1 || info.optInt("try_begin", 0) > 0
                        if (OnlineTrackMatcher.isTrialStream(0L, track.durationMs, isExplicitTryFlag = isTry)) return@runCatching null
                        val purl = info.optString("purl").orEmpty()
                        if (purl.isNotBlank()) "$sip$purl" else null
                    }.getOrNull()
                    if (!stream.isNullOrBlank()) return stream
                }
                null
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
                    val isTry = obj.optInt("is_try", 0) == 1 || obj.optInt("privilege", 0) == 10 && obj.optLong("timeLength", 0L) in 1L..45L
                    val returnedMs = obj.optLong("timeLength", 0L) * 1000L
                    if (OnlineTrackMatcher.isTrialStream(returnedMs, track.durationMs, isExplicitTryFlag = isTry)) return null
                    obj.optString("url").takeIf { it.startsWith("http") }
                        ?: obj.optJSONArray("url")?.optString(0)?.takeIf { it.startsWith("http") }
                }.getOrNull()
            }
        }
    }

    override fun createQrLogin(platform: OnlinePlatform): QrLoginSession? =
        createQrLogin(platform, QrLoginMode.DEFAULT)

    override fun createQrLogin(platform: OnlinePlatform, mode: QrLoginMode): QrLoginSession? {
        if (mode == QrLoginMode.WECHAT && (platform == OnlinePlatform.QQ || platform == OnlinePlatform.KUGOU)) {
            return createWechatQrLogin(platform)
        }
        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val path = "/api/login/qrcode/unikey"
                val payload = JSONObject().put("type", NETEASE_QR_TYPE)
                val primary = eapiPostRaw(path, payload, "")
                val eapiKey = parseNeteaseQrKey(primary?.bodyText.orEmpty())
                val key = eapiKey ?: parseNeteaseQrKey(neteaseQrWebRequest(path, payload)?.bodyText.orEmpty())
                if (key == null) null else QrLoginSession(
                    platform = OnlinePlatform.NETEASE,
                    sessionKey = key,
                    qrUrl = "https://music.163.com/login?codekey=" + URLEncoder.encode(key, "UTF-8"),
                    extraToken = if (eapiKey != null) "eapi" else "web",
                    status = QrLoginStatus.WAITING_SCAN,
                    mode = QrLoginMode.DEFAULT,
                )
            }
            OnlinePlatform.QQ -> {
                val rand = Math.random()
                val url = "https://ssl.ptlogin2.qq.com/ptqrshow?appid=716027609&e=2&l=M&s=3&d=72&v=4&t=$rand&daid=383&pt_3rd_aid=100497308"
                val raw = defaultHttpRaw(
                    method = "GET",
                    url = url,
                    headers = mapOf("Referer" to "https://xui.ptlogin2.qq.com/", "User-Agent" to DESKTOP_UA),
                    followRedirects = false,
                ) ?: return null
                val qrsig = extractSetCookieValue(raw.setCookies(), "qrsig")
                if (qrsig.isBlank() || raw.bodyBytes.isEmpty()) null else QrLoginSession(
                    platform = OnlinePlatform.QQ,
                    sessionKey = qrsig,
                    qrImageBase64 = Base64.getEncoder().encodeToString(raw.bodyBytes),
                    status = QrLoginStatus.WAITING_SCAN,
                    mode = QrLoginMode.DEFAULT,
                )
            }
            OnlinePlatform.KUGOU -> {
                val mid = md5Hex("yorushika-kg-${UUID.randomUUID()}")
                val uuid = md5Hex("yorushika-uuid-${UUID.randomUUID()}")
                val params = mutableMapOf(
                    "appid" to "1001",
                    "clientver" to "1000",
                    "mid" to mid,
                    "plat" to "4",
                    "qrcode_txt" to "https://h5.kugou.com/apps/loginQRCode/html/index.html?appid=1001&",
                    "srcappid" to "2919",
                    "type" to "1",
                    "uuid" to uuid,
                    "clienttime" to System.currentTimeMillis().toString(),
                )
                params["signature"] = kugouWebSign(params)
                val query = params.entries.joinToString("&") { (k, v) -> "$k=${URLEncoder.encode(v, "UTF-8")}" }
                val body = httpGet("https://login-user.kugou.com/v2/qrcode?$query", mapOf("User-Agent" to DESKTOP_UA)) ?: return null
                parseKugouQrCreateJson(body, mid, uuid)
            }
        }
    }

    private fun createWechatQrLogin(platform: OnlinePlatform): QrLoginSession? {
        val customBase = credentialStore.loadAccountStates()[platform]?.customApiBaseUrl.orEmpty()
        if (customBase.isNotEmpty()) {
            if (platform == OnlinePlatform.KUGOU) {
                val body = httpGet("$customBase/login/wx/create", mapOf("User-Agent" to DESKTOP_UA)) ?: return null
                val parsed = WechatQrParser.parseQrJson(body) ?: return null
                return QrLoginSession(
                    platform = OnlinePlatform.KUGOU,
                    sessionKey = parsed.uuid,
                    qrImageBase64 = parsed.imageBase64,
                    extraToken = "custom_wx",
                    status = QrLoginStatus.WAITING_SCAN,
                    mode = QrLoginMode.WECHAT,
                )
            }
            if (platform == OnlinePlatform.QQ) {
                val keyBody = httpGet("$customBase/login/qr/key?channel=wechat", mapOf("User-Agent" to DESKTOP_UA)) ?: return null
                val unikey = runCatching { JSONObject(keyBody).optJSONObject("data")?.optString("unikey").orEmpty() }.getOrDefault("")
                if (unikey.isBlank()) return null
                val imgBody = httpGet("$customBase/login/qr/create?key=${URLEncoder.encode(unikey, "UTF-8")}", mapOf("User-Agent" to DESKTOP_UA)) ?: return null
                val qrImg = runCatching { JSONObject(imgBody).optJSONObject("data")?.optString("qrimg").orEmpty() }.getOrDefault("")
                val cleanB64 = qrImg.substringAfter("base64,", qrImg).trim()
                if (cleanB64.isBlank()) return null
                return QrLoginSession(
                    platform = OnlinePlatform.QQ,
                    sessionKey = unikey,
                    qrImageBase64 = cleanB64,
                    extraToken = "custom_wx",
                    status = QrLoginStatus.WAITING_SCAN,
                    mode = QrLoginMode.WECHAT,
                )
            }
        }
        val pageUrl = when (platform) {
            OnlinePlatform.QQ -> {
                val redirectHtml = httpGet("https://y.qq.com/portal/wx_redirect.html", mapOf("User-Agent" to DESKTOP_UA))
                    ?: return null
                val appId = Regex("""strAppid\s*:\s*["'](wx[0-9a-f]{16})["']""")
                    .find(redirectHtml)
                    ?.groupValues
                    ?.get(1)
                    ?: return null
                val redirect = "https%3A%2F%2Fy.qq.com%2Fportal%2Fwx_redirect.html%3Flogin_type%3D2%26surl%3Dhttps%253A%252F%252Fy.qq.com%252F"
                "https://open.weixin.qq.com/connect/qrconnect?appid=$appId&redirect_uri=$redirect&response_type=code&scope=snsapi_login&state=STATE#wechat_redirect"
            }
            OnlinePlatform.KUGOU -> "https://openplat-user.kugou.com/weixin/index.php?ktype=0"
            OnlinePlatform.NETEASE -> return null
        }
        val html = httpGet(pageUrl, mapOf("User-Agent" to DESKTOP_UA)) ?: return null
        val uuid = Regex("""/connect/qrcode/([A-Za-z0-9_=-]{6,200})""").find(html)?.groupValues?.get(1) ?: return null
        val imgRaw = defaultHttpRaw(
            method = "GET",
            url = "https://open.weixin.qq.com/connect/qrcode/$uuid",
            headers = mapOf("Referer" to "https://open.weixin.qq.com/", "User-Agent" to DESKTOP_UA),
        ) ?: return null
        if (imgRaw.bodyBytes.isEmpty()) return null
        return QrLoginSession(
            platform = platform,
            sessionKey = uuid,
            qrUrl = "https://open.weixin.qq.com/connect/confirm?uuid=$uuid",
            qrImageBase64 = Base64.getEncoder().encodeToString(imgRaw.bodyBytes),
            extraToken = "direct_wx",
            status = QrLoginStatus.WAITING_SCAN,
            mode = QrLoginMode.WECHAT,
        )
    }

    private fun pollWechatQrLogin(session: QrLoginSession): QrPollResult {
        val customBase = credentialStore.loadAccountStates()[session.platform]?.customApiBaseUrl.orEmpty()
        if (session.extraToken == "custom_wx" && customBase.isNotEmpty()) {
            if (session.platform == OnlinePlatform.QQ) {
                val raw = defaultHttpRaw("GET", "$customBase/login/qr/check?key=${URLEncoder.encode(session.sessionKey, "UTF-8")}", headers = mapOf("User-Agent" to DESKTOP_UA))
                    ?: return QrPollResult(QrLoginStatus.ERROR)
                return runCatching {
                    val code = JSONObject(raw.bodyText).optInt("code", 800)
                    when (code) {
                        801 -> QrPollResult(QrLoginStatus.WAITING_SCAN)
                        802 -> QrPollResult(QrLoginStatus.SCANNED_CONFIRM)
                        800 -> QrPollResult(QrLoginStatus.EXPIRED)
                        803 -> {
                            val cookie = extractSetCookieValue(raw.setCookies(), "qqmusic_session")
                                .ifBlank { parseCookieMap(raw.setCookies()).entries.joinToString("; ") { (k, v) -> "$k=$v" } }
                            if (cookie.isNotBlank()) QrPollResult(QrLoginStatus.CONFIRMED, cookie = cookie) else QrPollResult(QrLoginStatus.ERROR)
                        }
                        else -> QrPollResult(QrLoginStatus.ERROR)
                    }
                }.getOrElse { QrPollResult(QrLoginStatus.ERROR) }
            }
            if (session.platform == OnlinePlatform.KUGOU) {
                val body = httpGet("$customBase/login/wx/check?uuid=${URLEncoder.encode(session.sessionKey, "UTF-8")}&timestamp=${System.currentTimeMillis()}", mapOf("User-Agent" to DESKTOP_UA))
                    ?: return QrPollResult(QrLoginStatus.ERROR)
                val parsed = WechatQrParser.parsePoll(body)
                val status = WechatQrParser.toQrLoginStatus(parsed)
                if (status != QrLoginStatus.CONFIRMED) return QrPollResult(status)
                val exchange = httpGet("$customBase/login/openplat?code=${URLEncoder.encode(parsed.code, "UTF-8")}", mapOf("User-Agent" to DESKTOP_UA))
                    ?: return QrPollResult(QrLoginStatus.ERROR)
                return parseKugouOpenplatJson(exchange)
            }
        }
        val pollUrl = "https://lp.open.weixin.qq.com/connect/l/qrconnect?uuid=${URLEncoder.encode(session.sessionKey, "UTF-8")}&_=${System.currentTimeMillis()}"
        val body = httpGet(pollUrl, mapOf("Referer" to "https://open.weixin.qq.com/", "User-Agent" to DESKTOP_UA))
            ?: return QrPollResult(QrLoginStatus.ERROR)
        val parsed = WechatQrParser.parsePoll(body)
        val status = WechatQrParser.toQrLoginStatus(parsed)
        if (status != QrLoginStatus.CONFIRMED) return QrPollResult(status)
        return when (session.platform) {
            OnlinePlatform.QQ -> exchangeQqWechatCode(parsed.code)
            OnlinePlatform.KUGOU -> exchangeKugouWechatCode(parsed.code)
            OnlinePlatform.NETEASE -> QrPollResult(QrLoginStatus.ERROR)
        }
    }

    private fun exchangeQqWechatCode(code: String): QrPollResult {
        val payload = JSONObject()
            .put("comm", JSONObject().put("platform", "yqq").put("format", "json"))
            .put(
                "req",
                JSONObject()
                    .put("module", "QQConnectLogin.LoginServer")
                    .put("method", "WXLogin")
                    .put("param", JSONObject().put("code", code)),
            )
            .toString()
        val res = defaultHttpRaw(
            method = "POST",
            url = "https://u.y.qq.com/cgi-bin/musicu.fcg",
            formBody = payload,
            headers = mapOf("Content-Type" to "application/json", "Referer" to "https://y.qq.com/", "User-Agent" to DESKTOP_UA),
        ) ?: return QrPollResult(QrLoginStatus.ERROR)
        return runCatching {
            val data = JSONObject(res.bodyText).optJSONObject("req")?.optJSONObject("data")
            val musickey = data?.optString("musickey").orEmpty()
            val musicid = data?.optLong("musicid", 0L) ?: 0L
            val nick = data?.optString("nick").orEmpty()
            if (musickey.isNotBlank()) {
                QrPollResult(QrLoginStatus.CONFIRMED, cookie = "uin=$musicid; qm_keyst=$musickey", nickname = nick)
            } else {
                QrPollResult(QrLoginStatus.ERROR)
            }
        }.getOrElse { QrPollResult(QrLoginStatus.ERROR) }
    }

    private fun exchangeKugouWechatCode(code: String): QrPollResult {
        val mid = md5Hex("yorushika-wx-${UUID.randomUUID()}")
        val params = mutableMapOf(
            "appid" to "1001",
            "clientver" to "1000",
            "code" to code,
            "mid" to mid,
            "plat" to "4",
            "srcappid" to "2919",
            "clienttime" to System.currentTimeMillis().toString(),
        )
        params["signature"] = kugouWebSign(params)
        val query = params.entries.joinToString("&") { (k, v) -> "$k=${URLEncoder.encode(v, "UTF-8")}" }
        val body = httpGet("https://login-user.kugou.com/v2/login_by_openplat?$query", mapOf("User-Agent" to DESKTOP_UA))
            ?: return QrPollResult(QrLoginStatus.ERROR)
        return parseKugouOpenplatJson(body)
    }

    override fun pollQrLogin(session: QrLoginSession): QrPollResult {
        if (session.mode == QrLoginMode.WECHAT) {
            return pollWechatQrLogin(session)
        }
        return when (session.platform) {
        OnlinePlatform.NETEASE -> {
            val path = "/api/login/qrcode/client/login"
            val payload = JSONObject().put("key", session.sessionKey).put("type", NETEASE_QR_TYPE)
            val webFirst = session.extraToken == "web"
            fun request(web: Boolean): QrPollResult {
                val raw = if (web) neteaseQrWebRequest(path, payload) else eapiPostRaw(path, payload, "")
                return raw?.let { parseNeteaseQrPollResponse(it.bodyText, it.setCookies()) }
                    ?: QrPollResult(QrLoginStatus.ERROR)
            }
            val result = request(webFirst)
            if (result.status == QrLoginStatus.ERROR) request(!webFirst) else result
        }
        OnlinePlatform.QQ -> {
            val token = qqPtqrToken(session.sessionKey)
            val pollUrl = "https://ssl.ptlogin2.qq.com/ptqrlogin?" +
                "u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump" +
                "&ptqrtoken=$token&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052" +
                "&action=0-0-${System.currentTimeMillis()}&js_ver=20102616&js_type=1&login_sig=&pt_uistyle=40" +
                "&aid=716027609&daid=383&pt_3rd_aid=100497308&has_onekey=1"
            val body = httpGet(
                pollUrl,
                mapOf(
                    "Referer" to "https://xui.ptlogin2.qq.com/",
                    "Cookie" to "qrsig=${session.sessionKey}",
                    "User-Agent" to DESKTOP_UA,
                ),
            ) ?: return QrPollResult(QrLoginStatus.ERROR)
            val parsed = parseQqPtuiCb(body)
            if (parsed.status == QrLoginStatus.CONFIRMED && parsed.cookie.startsWith("http")) {
                exchangeQqCheckSigForSession(parsed.cookie, parsed.nickname)
            } else {
                parsed
            }
        }
        OnlinePlatform.KUGOU -> {
            val parts = session.extraToken.split("|")
            val mid = parts.getOrNull(0).orEmpty().ifBlank { md5Hex("yorushika-kg-default") }
            val uuid = parts.getOrNull(1).orEmpty().ifBlank { md5Hex("yorushika-uuid-default") }
            val params = mutableMapOf(
                "appid" to "1001",
                "clientver" to "1000",
                "mid" to mid,
                "plat" to "4",
                "qrcode" to session.sessionKey,
                "srcappid" to "2919",
                "uuid" to uuid,
                "clienttime" to System.currentTimeMillis().toString(),
            )
            params["signature"] = kugouWebSign(params)
            val query = params.entries.joinToString("&") { (k, v) -> "$k=${URLEncoder.encode(v, "UTF-8")}" }
            val body = httpGet("https://login-user.kugou.com/v2/get_userinfo_qrcode?$query", mapOf("User-Agent" to DESKTOP_UA))
                ?: return QrPollResult(QrLoginStatus.ERROR)
            parseKugouQrPollJson(body)
        }
    }
    }

    private fun exchangeQqCheckSigForSession(checkSigUrl: String, fallbackNick: String): QrPollResult {
        val sigRes = defaultHttpRaw(
            method = "GET",
            url = checkSigUrl,
            headers = mapOf("Referer" to "https://xui.ptlogin2.qq.com/", "User-Agent" to DESKTOP_UA),
            followRedirects = false,
        ) ?: return QrPollResult(QrLoginStatus.ERROR)
        val cookieMap = parseCookieMap(sigRes.setCookies())
        val pSkey = cookieMap["p_skey"].orEmpty()
        val uinRaw = cookieMap["uin"].orEmpty().ifBlank { cookieMap["p_uin"].orEmpty() }
        val cookieHeader = cookieMap.entries.joinToString("; ") { (k, v) -> "$k=$v" }

        if (pSkey.isNotBlank()) {
            val gtk = qqGtk(pSkey)
            val authForm = "response_type=code&client_id=100497308" +
                "&redirect_uri=${URLEncoder.encode("https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https%3A%2F%2Fy.qq.com%2F", "UTF-8")}" +
                "&scope=get_user_info&state=state&switch=&from_ptlogin=1&src=1&update_auth=1&openapi=1010_1030" +
                "&g_tk=$gtk&auth_time=${System.currentTimeMillis()}&ui=${UUID.randomUUID()}"
            val authRes = defaultHttpRaw(
                method = "POST",
                url = "https://graph.qq.com/oauth2.0/authorize",
                formBody = authForm,
                headers = mapOf(
                    "Content-Type" to "application/x-www-form-urlencoded",
                    "Referer" to "https://graph.qq.com/",
                    "Cookie" to cookieHeader,
                    "User-Agent" to DESKTOP_UA,
                ),
                followRedirects = false,
            )
            val location = authRes?.locationHeader().orEmpty()
            val codeMatch = Regex("""[?&]code=([^&]+)""").find(location)?.groupValues?.get(1).orEmpty()
            if (codeMatch.isNotBlank()) {
                val loginPayload = JSONObject()
                    .put("comm", JSONObject().put("g_tk", gtk).put("platform", "yqq").put("format", "json"))
                    .put(
                        "req",
                        JSONObject()
                            .put("module", "QQConnectLogin.LoginServer")
                            .put("method", "QQLogin")
                            .put("param", JSONObject().put("code", codeMatch)),
                    )
                    .toString()
                val loginRes = defaultHttpRaw(
                    method = "POST",
                    url = "https://u.y.qq.com/cgi-bin/musicu.fcg",
                    formBody = loginPayload,
                    headers = mapOf(
                        "Content-Type" to "application/json",
                        "Referer" to "https://y.qq.com/",
                        "Cookie" to cookieHeader,
                        "User-Agent" to DESKTOP_UA,
                    ),
                )
                val parsedMusic = runCatching {
                    val data = JSONObject(loginRes?.bodyText.orEmpty()).optJSONObject("req")?.optJSONObject("data")
                    val musickey = data?.optString("musickey").orEmpty()
                    val musicid = data?.optLong("musicid", 0L) ?: 0L
                    val nick = data?.optString("nick").orEmpty().ifBlank { fallbackNick }
                    if (musickey.isNotBlank()) {
                        val finalUin = if (musicid > 0L) musicid.toString() else uinRaw.removePrefix("o")
                        QrPollResult(
                            status = QrLoginStatus.CONFIRMED,
                            cookie = "uin=$finalUin; qm_keyst=$musickey; p_skey=$pSkey",
                            nickname = nick,
                        )
                    } else {
                        null
                    }
                }.getOrNull()
                if (parsedMusic != null) return parsedMusic
            }
        }
        return if (cookieHeader.isNotBlank()) {
            QrPollResult(status = QrLoginStatus.CONFIRMED, cookie = cookieHeader, nickname = fallbackNick)
        } else {
            QrPollResult(QrLoginStatus.ERROR)
        }
    }

    private fun neteaseQrWebRequest(path: String, payload: JSONObject): HttpRawResponse? {
        val form = payload.keys().asSequence().joinToString("&") { key ->
            "$key=" + URLEncoder.encode(payload.optString(key), "UTF-8")
        }
        return defaultHttpRaw("POST", "https://music.163.com$path", form, mapOf(
            "Content-Type" to "application/x-www-form-urlencoded",
            "Referer" to "https://music.163.com/",
            "User-Agent" to DESKTOP_UA,
        ), followRedirects = false)
    }

    private fun buildNeteaseEapiPayload(payload: JSONObject): JSONObject {
        val copy = JSONObject(payload.toString())
        if (!copy.has("header")) {
            val header = JSONObject()
                .put("os", "pc")
                .put("appver", "3.1.17.204416")
                .put("osver", "Microsoft-Windows-10-Professional-build-19045-64bit")
                .put("channel", "netease")
                .put("requestId", "${System.currentTimeMillis()}_${(1000..9999).random()}")
            copy.put("header", header.toString())
        }
        return copy
    }

    private fun buildNeteaseEapiCookie(cookie: String): String {
        val base = "os=pc; appver=3.1.17.204416; __remember_me=true"
        return if (cookie.isBlank()) base else "$base; $cookie"
    }

    private fun eapiPostRaw(apiPath: String, payload: JSONObject, cookie: String): HttpRawResponse? {
        val enriched = buildNeteaseEapiPayload(payload)
        val encryptedParams = eapiEncrypt(apiPath, enriched.toString())
        val endpoint = "https://interface3.music.163.com" + apiPath.replaceFirst("/api/", "/eapi/")
        val headers = buildMap {
            put("Content-Type", "application/x-www-form-urlencoded")
            put("Referer", "https://music.163.com/")
            put("User-Agent", NETEASE_EAPI_UA)
            put("Cookie", buildNeteaseEapiCookie(cookie))
        }
        return defaultHttpRaw("POST", endpoint, "params=${URLEncoder.encode(encryptedParams, "UTF-8")}", headers)
    }

    private fun eapiPost(apiPath: String, payload: JSONObject, cookie: String): String? {
        val enriched = buildNeteaseEapiPayload(payload)
        val encryptedParams = eapiEncrypt(apiPath, enriched.toString())
        val endpoint = "https://interface3.music.163.com" + apiPath.replaceFirst("/api/", "/eapi/")
        val headers = buildMap {
            put("Content-Type", "application/x-www-form-urlencoded")
            put("Referer", "https://music.163.com/")
            put("User-Agent", NETEASE_EAPI_UA)
            put("Cookie", buildNeteaseEapiCookie(cookie))
        }
        return httpPost(endpoint, "params=${URLEncoder.encode(encryptedParams, "UTF-8")}", headers)
    }

    companion object {
        private const val DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        private const val NETEASE_EAPI_UA =
            "Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117"
        private const val NETEASE_QR_TYPE = 3
        private const val EAPI_KEY = "e82ckenh8dichen8"
        private const val KUGOU_WEB_SALT = "NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt"

        fun md5Hex(input: String): String =
            MessageDigest.getInstance("MD5").digest(input.toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it) }

        fun kugouWebSign(params: Map<String, String>): String {
            val sorted = params.entries.sortedBy { it.key }.joinToString("") { "${it.key}=${it.value}" }
            return md5Hex(KUGOU_WEB_SALT + sorted + KUGOU_WEB_SALT).uppercase()
        }

        fun qqPtqrToken(qrsig: String): Int {
            var e = 0
            for (ch in qrsig) {
                e += (e shl 5) + ch.code
            }
            return e and 2147483647
        }

        fun qqGtk(pSkey: String): Int {
            var hash = 5381
            for (ch in pSkey) {
                hash += (hash shl 5) + ch.code
            }
            return hash and 0x7fffffff
        }

        fun extractCookieValue(cookieHeader: String, name: String): String {
            for (part in cookieHeader.split(";")) {
                val kv = part.trim().split("=", limit = 2)
                if (kv.size == 2 && kv[0].trim() == name) return kv[1].trim()
            }
            return ""
        }

        fun parseCookieMap(setCookies: List<String>): Map<String, String> {
            val map = linkedMapOf<String, String>()
            for (line in setCookies) {
                val first = line.substringBefore(";").trim()
                val idx = first.indexOf('=')
                if (idx > 0) {
                    val key = first.substring(0, idx).trim()
                    val value = first.substring(idx + 1).trim()
                    if (key.isNotEmpty() && value.isNotEmpty()) map[key] = value
                }
            }
            return map
        }

        fun extractSetCookieValue(setCookies: List<String>, name: String): String =
            parseCookieMap(setCookies)[name].orEmpty()

        fun parseNeteaseQrKey(bodyText: String): String? = runCatching {
            val root = JSONObject(bodyText)
            val data = root.optJSONObject("data") ?: root
            data.optString("unikey").takeIf { it.isNotBlank() && it.length <= 512 }
        }.getOrNull()

        fun parseNeteaseQrPollResponse(bodyText: String, setCookies: List<String>): QrPollResult = runCatching {
            val root = JSONObject(bodyText)
            val data = root.optJSONObject("data") ?: root
            val code = data.optInt("code", root.optInt("code", -1))
            val nick = data.optString("nickname", root.optString("nickname"))
            val msg = data.optString("message", root.optString("message"))
            when (code) {
                800 -> QrPollResult(QrLoginStatus.EXPIRED, message = msg)
                801 -> QrPollResult(QrLoginStatus.WAITING_SCAN, message = msg)
                802 -> QrPollResult(QrLoginStatus.SCANNED_CONFIRM, nickname = nick, message = msg)
                803 -> {
                    val bodyCookie = data.optString("cookie", root.optString("cookie"))
                    val pairs = bodyCookie.split(';').mapNotNull { item ->
                        val key = item.substringBefore('=').trim()
                        val value = item.substringAfter('=', "").trim()
                        if (key.isNotBlank() && value.isNotBlank()) key to value else null
                    }.toMap() + parseCookieMap(setCookies)
                    if (pairs["MUSIC_U"].isNullOrBlank()) QrPollResult(QrLoginStatus.ERROR, message = msg)
                    else QrPollResult(QrLoginStatus.CONFIRMED, cookie = pairs.entries.joinToString("; ") { (k, v) -> "$k=$v" }, nickname = nick, message = msg)
                }
                else -> QrPollResult(QrLoginStatus.ERROR, message = msg)
            }
        }.getOrElse { QrPollResult(QrLoginStatus.ERROR) }

        fun parseQqPtuiCb(bodyText: String): QrPollResult {
            val match = Regex("""ptuiCB\((.*)\)""").find(bodyText) ?: return QrPollResult(QrLoginStatus.ERROR)
            val args = Regex("""'([^']*)'""").findAll(match.groupValues[1]).map { it.groupValues[1] }.toList()
            val code = args.getOrNull(0).orEmpty()
            val sigUrl = args.getOrNull(2).orEmpty()
            val message = args.getOrNull(4).orEmpty()
            val nick = args.getOrNull(5).orEmpty()
            return when (code) {
                "66" -> QrPollResult(QrLoginStatus.WAITING_SCAN, message = message)
                "67" -> QrPollResult(QrLoginStatus.SCANNED_CONFIRM, nickname = nick, message = message)
                "65" -> QrPollResult(QrLoginStatus.EXPIRED, message = message)
                "0" -> QrPollResult(QrLoginStatus.CONFIRMED, cookie = sigUrl, nickname = nick, message = message)
                else -> QrPollResult(QrLoginStatus.ERROR, message = message)
            }
        }

        fun parseKugouQrCreateJson(json: String, mid: String, uuid: String): QrLoginSession? = runCatching {
            val data = JSONObject(json).optJSONObject("data") ?: return null
            val qrcode = data.optString("qrcode").trim()
            if (qrcode.isEmpty()) return null
            val img = data.optString("qrcode_img").substringAfter("base64,", data.optString("qrcode_img")).trim()
            QrLoginSession(
                platform = OnlinePlatform.KUGOU,
                sessionKey = qrcode,
                qrUrl = "https://h5.kugou.com/apps/loginQRCode/html/index.html?qrcode=$qrcode",
                qrImageBase64 = img,
                extraToken = "$mid|$uuid",
                status = QrLoginStatus.WAITING_SCAN,
            )
        }.getOrNull()

        fun parseKugouQrPollJson(json: String): QrPollResult = runCatching {
            val data = JSONObject(json).optJSONObject("data") ?: return QrPollResult(QrLoginStatus.ERROR)
            val status = data.optInt("status", -1)
            val nick = data.optString("nickname").orEmpty()
            when (status) {
                0 -> QrPollResult(QrLoginStatus.EXPIRED)
                1 -> QrPollResult(QrLoginStatus.WAITING_SCAN)
                2 -> QrPollResult(QrLoginStatus.SCANNED_CONFIRM, nickname = nick)
                4 -> {
                    val token = data.optString("token").trim()
                    val userId = data.optString("userid").trim()
                    if (token.isNotEmpty()) {
                        QrPollResult(
                            status = QrLoginStatus.CONFIRMED,
                            cookie = "token=$token; userid=$userId",
                            nickname = nick,
                        )
                    } else {
                        QrPollResult(QrLoginStatus.ERROR)
                    }
                }
                else -> QrPollResult(QrLoginStatus.ERROR)
            }
        }.getOrElse { QrPollResult(QrLoginStatus.ERROR) }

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

        fun extractNeteasePlayableUrl(json: String, expectedDurationMs: Long = 0L): String? = runCatching {
            val data = JSONObject(json).optJSONArray("data") ?: return null
            if (data.length() == 0) return null
            val item = data.getJSONObject(0)
            val hasTrial = item.optJSONObject("freeTrialInfo") != null
            val returnedMs = item.optLong("time", 0L)
            if (OnlineTrackMatcher.isTrialStream(returnedMs, expectedDurationMs, hasFreeTrialInfo = hasTrial)) {
                return null
            }
            val url = item.optString("url")
            if (url.startsWith("http://") || url.startsWith("https://")) url else null
        }.getOrNull()

        fun parseKugouOpenplatJson(json: String): QrPollResult = runCatching {
            val root = JSONObject(json)
            val data = root.optJSONObject("data") ?: return QrPollResult(QrLoginStatus.ERROR)
            val token = data.optString("token").trim()
            val uid = data.optString("userid").trim()
            val nick = data.optString("nickname").orEmpty()
            if (token.isNotEmpty() && uid.matches(Regex("""^\d{1,20}$"""))) {
                QrPollResult(QrLoginStatus.CONFIRMED, cookie = "token=$token; userid=$uid", nickname = nick)
            } else {
                QrPollResult(QrLoginStatus.ERROR)
            }
        }.getOrElse { QrPollResult(QrLoginStatus.ERROR) }

        fun parseQqMemberStatus(json: String): MemberStatus = runCatching {
            val root = JSONObject(json)
            val data = root.optJSONObject("data") ?: root
            val level = data.optString("vipLevel").ifBlank { root.optString("vipLevel") }.lowercase()
            when (level) {
                "super", "green" -> return MemberStatus.YES
                "free" -> return MemberStatus.NO
            }
            val creator = data.optJSONObject("creator")
            val vipInfo = creator?.optJSONObject("vipinfo") ?: creator?.optJSONObject("vip")
            if (vipInfo != null) {
                val v = vipInfo.optInt("vip", -1)
                if (v > 0) return MemberStatus.YES
                if (v == 0) return MemberStatus.NO
            }
            MemberStatus.UNKNOWN
        }.getOrDefault(MemberStatus.UNKNOWN)

        fun parseKugouMemberStatus(json: String): MemberStatus = runCatching {
            val root = JSONObject(json)
            val data = root.optJSONObject("data") ?: root
            val busiFirst = data.optJSONArray("busi_vip")?.optJSONObject(0)
            val raw: Any? = when {
                data.has("is_vip") && !data.isNull("is_vip") -> data.opt("is_vip")
                data.has("vip_type") && !data.isNull("vip_type") -> data.opt("vip_type")
                busiFirst != null && busiFirst.has("is_vip") && !busiFirst.isNull("is_vip") -> busiFirst.opt("is_vip")
                else -> null
            }
            when (raw) {
                is Boolean -> if (raw) MemberStatus.YES else MemberStatus.NO
                is Number -> if (raw.toInt() > 0) MemberStatus.YES else MemberStatus.NO
                else -> MemberStatus.UNKNOWN
            }
        }.getOrDefault(MemberStatus.UNKNOWN)

        fun parseNeteaseUserPlaylistsJson(json: String, userId: Long): List<OnlinePlaylistSummary> = runCatching {
            val arr = JSONObject(json).optJSONArray("playlist") ?: return emptyList()
            val list = buildList {
                for (i in 0 until arr.length()) {
                    val pl = arr.getJSONObject(i)
                    val id = pl.optLong("id", 0L)
                    if (id <= 0L) continue
                    val specialType = pl.optInt("specialType", 0)
                    val creatorObj = pl.optJSONObject("creator")
                    val creatorUid = creatorObj?.optLong("userId", 0L) ?: 0L
                    val cat = when {
                        specialType == 5 -> OnlinePlaylistCategory.LIKED
                        creatorUid == userId -> OnlinePlaylistCategory.CREATED
                        else -> OnlinePlaylistCategory.COLLECTED
                    }
                    add(
                        OnlinePlaylistSummary(
                            id = "netease_pl:$id",
                            platform = OnlinePlatform.NETEASE,
                            remoteId = id.toString(),
                            name = pl.optString("name", "网易云歌单 #$id"),
                            creator = creatorObj?.optString("nickname").orEmpty(),
                            coverUrl = normalizeImageUrl(pl.optString("coverImgUrl")),
                            trackCount = pl.optInt("trackCount", 0),
                            tracks = emptyList(),
                            category = cat,
                        ),
                    )
                }
            }
            list.sortedBy { it.category.ordinal }
        }.getOrDefault(emptyList())

        fun parseQqUserPlaylistsJson(json: String, likedJson: String? = null): List<OnlinePlaylistSummary> = runCatching {
            val root = JSONObject(json)
            val seen = HashSet<String>()
            val out = mutableListOf<OnlinePlaylistSummary>()
            if (!likedJson.isNullOrBlank()) {
                runCatching {
                    val likedObj = JSONObject(likedJson)
                    if (likedObj.optInt("code", 0) == 200) {
                        val total = likedObj.optInt("total", likedObj.optJSONArray("songs")?.length() ?: 0)
                        seen.add("liked")
                        out += OnlinePlaylistSummary(
                            id = "qq_pl:liked",
                            platform = OnlinePlatform.QQ,
                            remoteId = "liked",
                            name = "我喜欢",
                            trackCount = total,
                            category = OnlinePlaylistCategory.LIKED,
                        )
                    }
                }
            }
            val apiPlaylist = root.optJSONArray("playlist")
            if (apiPlaylist != null) {
                for (i in 0 until apiPlaylist.length()) {
                    val x = apiPlaylist.getJSONObject(i)
                    val dirNum = x.optInt("dirid", 0)
                    val tid = x.optLong("tid", 0L).takeIf { it > 0L }?.toString().orEmpty()
                    val rid = tid.ifBlank { if (dirNum > 0) "dir:$dirNum" else x.optString("id") }.trim()
                    val name = x.optString("diss_name").ifBlank { x.optString("dissname").ifBlank { x.optString("name") } }.trim()
                    if (rid.isEmpty() || name.isEmpty() || !seen.add(rid)) continue
                    val isLiked = dirNum == 201 || name == "我喜欢"
                    if (isLiked && "liked" in seen) continue
                    val isCreated = !isLiked && (x.optBoolean("is_created", false) || x.optBoolean("owned", false) || dirNum > 0)
                    val cat = when {
                        isLiked -> OnlinePlaylistCategory.LIKED
                        isCreated -> OnlinePlaylistCategory.CREATED
                        else -> OnlinePlaylistCategory.COLLECTED
                    }
                    out += OnlinePlaylistSummary(
                        id = "qq_pl:$rid",
                        platform = OnlinePlatform.QQ,
                        remoteId = rid,
                        name = name,
                        coverUrl = normalizeImageUrl(x.optString("picurl").ifBlank { x.optString("logo") }),
                        trackCount = x.optInt("song_cnt", x.optInt("songnum", x.optInt("count", 0))),
                        category = cat,
                    )
                }
            }
            val data = root.optJSONObject("data")
            if (data != null) {
                val mymusic = data.optJSONArray("mymusic")
                if (mymusic != null && mymusic.length() > 0) {
                    val liked = mymusic.getJSONObject(0)
                    val rid = liked.optString("id").trim()
                    if (rid.isNotEmpty() && seen.add(rid)) {
                        out += OnlinePlaylistSummary(
                            id = "qq_pl:$rid",
                            platform = OnlinePlatform.QQ,
                            remoteId = rid,
                            name = liked.optString("title").ifBlank { "我喜欢" },
                            coverUrl = normalizeImageUrl(liked.optString("laypic")),
                            trackCount = liked.optInt("num0", 0),
                            category = OnlinePlaylistCategory.LIKED,
                        )
                    }
                }
                val mydiss = data.optJSONObject("mydiss")?.optJSONArray("list")
                if (mydiss != null) {
                    for (i in 0 until mydiss.length()) {
                        val x = mydiss.getJSONObject(i)
                        val rid = x.optString("dissid").trim()
                        val name = x.optString("title").trim()
                        if (rid.isNotEmpty() && name.isNotEmpty() && seen.add(rid)) {
                            out += OnlinePlaylistSummary(
                                id = "qq_pl:$rid",
                                platform = OnlinePlatform.QQ,
                                remoteId = rid,
                                name = name,
                                coverUrl = normalizeImageUrl(x.optString("picurl")),
                                trackCount = x.optString("subtitle").filter { it.isDigit() }.toIntOrNull() ?: 0,
                                category = OnlinePlaylistCategory.CREATED,
                            )
                        }
                    }
                }
            }
            out.sortedBy { it.category.ordinal }
        }.getOrDefault(emptyList())

        fun parseKugouUserPlaylistsJson(json: String, myUid: String = ""): List<OnlinePlaylistSummary> = runCatching {
            val root = JSONObject(json)
            val data = root.opt("data")
            val rows = when (data) {
                is JSONArray -> data
                is JSONObject -> data.optJSONArray("info") ?: data.optJSONArray("list") ?: data.optJSONArray("listinfo") ?: data.optJSONArray("lists")
                else -> null
            } ?: return emptyList()
            val out = mutableListOf<OnlinePlaylistSummary>()
            for (i in 0 until rows.length()) {
                val x = rows.getJSONObject(i)
                val rid = x.optString("global_collection_id").ifBlank { x.optString("listid").ifBlank { x.optString("id") } }.trim()
                val name = x.optString("name").ifBlank { x.optString("list_name").ifBlank { x.optString("title") } }.trim()
                if (rid.isEmpty() || name.isEmpty()) continue
                val isLiked = x.optInt("listid", -1) == 2 || x.optInt("type", -1) == 1 || name == "我喜欢"
                val creatorId = x.optString("list_create_userid").ifBlank { x.optString("userid") }
                val isCreated = !isLiked && (x.optInt("source", 0) == 1 || (myUid.isNotEmpty() && creatorId == myUid) || x.optInt("is_create", 0) == 1)
                val cat = when {
                    isLiked -> OnlinePlaylistCategory.LIKED
                    isCreated -> OnlinePlaylistCategory.CREATED
                    else -> OnlinePlaylistCategory.COLLECTED
                }
                out += OnlinePlaylistSummary(
                    id = "kugou_pl:$rid",
                    platform = OnlinePlatform.KUGOU,
                    remoteId = rid,
                    name = name,
                    coverUrl = normalizeImageUrl(x.optString("pic").ifBlank { x.optString("imgurl") }),
                    trackCount = x.optInt("count", x.optInt("song_count", x.optInt("songnum", 0))),
                    category = cat,
                )
            }
            out.sortedBy { it.category.ordinal }
        }.getOrDefault(emptyList())

        fun resolveWithFailover(
            service: OnlineMusicService,
            track: OnlineTrack,
            accounts: Map<OnlinePlatform, OnlineAccountState>,
            preferredOrder: List<OnlinePlatform>,
            respectUserOrder: Boolean,
            excludePlatforms: Set<OnlinePlatform> = emptySet(),
            quality: AudioQuality = AudioQuality.HIGH,
        ): OnlinePlaybackResolution? {
            if (track.platform !in excludePlatforms) {
                val directUrl = runCatching { service.resolveStreamUrl(track, quality) }.getOrNull()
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
            for (fallbackPlatform in ranked) {
                val queries = OnlineTrackMatcher.buildSearchQueries(track.title, track.artist, fallbackPlatform)
                val pooled = mutableListOf<OnlineTrack>()
                for (q in queries.take(2)) {
                    val found = runCatching { service.searchTracks(fallbackPlatform, q) }.getOrDefault(emptyList())
                    pooled += found
                    if (OnlineTrackMatcher.recoveryTrackCandidates(pooled, track.title, track.artist, track.album, track.durationMs).isNotEmpty()) {
                        break
                    }
                }
                val strictCandidates = OnlineTrackMatcher.recoveryTrackCandidates(
                    tracks = pooled,
                    title = track.title,
                    artist = track.artist,
                    albumHint = track.album,
                    expectedDurationMs = track.durationMs,
                )
                for (candidate in strictCandidates.take(3)) {
                    val url = runCatching { service.resolveStreamUrl(candidate, quality) }.getOrNull()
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

        private fun defaultHttpRaw(
            method: String,
            url: String,
            formBody: String? = null,
            headers: Map<String, String> = emptyMap(),
            followRedirects: Boolean = true,
        ): HttpRawResponse? {
            var result: HttpRawResponse? = null
            val worker = Thread {
                result = runCatching {
                    val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                        requestMethod = method
                        instanceFollowRedirects = followRedirects
                        connectTimeout = 9000
                        readTimeout = 10_000
                        if (formBody != null) doOutput = true
                        headers.forEach { (k, v) -> setRequestProperty(k, v) }
                    }
                    try {
                        if (formBody != null) {
                            conn.outputStream.use { it.write(formBody.toByteArray(Charsets.UTF_8)) }
                        }
                        val code = conn.responseCode
                        val stream = if (code in 200..399) conn.inputStream else conn.errorStream
                        val bytes = stream?.use { it.readBytes() } ?: ByteArray(0)
                        val hdrs = conn.headerFields.filterKeys { it != null }
                        HttpRawResponse(statusCode = code, bodyBytes = bytes, headers = hdrs)
                    } finally {
                        conn.disconnect()
                    }
                }.getOrNull()
            }
            worker.start()
            runCatching { worker.join(12_000L) }
            return result
        }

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
