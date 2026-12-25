package com.yorushika.player.online

import com.yorushika.player.core.OnlinePlatform
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

data class OnlineVideo(
    val platform: OnlinePlatform,
    val remoteId: String,
    val title: String,
    val artist: String,
    val cover: String = "",
    val durationSeconds: Int = 0,
    val unavailableReason: String? = null,
)

data class VideoResolveResult(
    val url: String? = null,
    val errorMessage: String? = null,
)

object VideoWire {
    private val NETEASE_DOMAINS = listOf("music.126.net", "music.163.com", "vod.126.net")
    private val QQ_DOMAINS = listOf(
        "music.tc.qq.com",
        "mv.music.tc.qq.com",
        "video.qq.com",
        "qqmusic.qq.com",
        "stream.qqmusic.qq.com",
        "qmv-xyy.tencentmusic.com",
        "apd-vlive.tc.qq.com",
        "qmv.gtimg.cn",
    )
    private val KUGOU_DOMAINS = listOf("kugou.com")
    private val KUGOU_QUALITY_KEYS = listOf("rq", "sq", "hd", "sd", "le")
    private val NETEASE_BRS_KEYS = listOf("1080", "720", "480", "240")

    fun validId(p: OnlinePlatform, id: String) = when (p) {
        OnlinePlatform.NETEASE -> id.matches(Regex("[1-9][0-9]*"))
        OnlinePlatform.QQ -> id.matches(Regex("[A-Za-z0-9]{1,32}"))
        OnlinePlatform.KUGOU -> id.matches(Regex("[a-fA-F0-9]{32}"))
    }

    fun parse(p: OnlinePlatform, raw: String): List<OnlineVideo> = runCatching {
        val root = JSONObject(raw)
        val d = root.optJSONObject("req")?.optJSONObject("data")?.optJSONObject("body")
            ?: root.optJSONObject("data")
            ?: root
        val rows = when (p) {
            OnlinePlatform.NETEASE -> root.optJSONObject("result")?.optJSONArray("mvs")
            OnlinePlatform.QQ -> d.optJSONObject("mv")?.optJSONArray("list") ?: d.optJSONArray("list")
            OnlinePlatform.KUGOU -> d.optJSONArray("lists") ?: d.optJSONArray("info")
        } ?: JSONArray()
        (0 until rows.length()).mapNotNull { index ->
            val row = rows.optJSONObject(index) ?: return@mapNotNull null
            val id = when (p) {
                OnlinePlatform.NETEASE -> row.optString("id")
                OnlinePlatform.QQ -> row.optString("vid").ifBlank { row.optString("v_id") }
                OnlinePlatform.KUGOU -> row.optString("MvHash").ifBlank { row.optString("hash") }
            }
            if (!validId(p, id)) return@mapNotNull null
            val title = row.optString("name")
                .ifBlank { row.optString("title") }
                .ifBlank { row.optString("MvName") }
                .ifBlank { row.optString("mv_name") }
                .ifBlank { row.optString("filename") }
                .trim()
            if (title.isBlank()) return@mapNotNull null
            val singers = row.optJSONArray("singer_list")
            val artist = row.optString("artistName")
                .ifBlank { row.optString("SingerName") }
                .ifBlank { row.optString("singername") }
                .ifBlank {
                    singers?.let {
                        (0 until it.length()).mapNotNull { idx -> it.optJSONObject(idx)?.optString("name") }
                            .joinToString(" / ")
                    }.orEmpty()
                }
                .trim()
            // QQ 排除非官方上传者条目，但保留官方 MV 的版权/地区受限提示，避免用户误以为“搜索无结果”
            if (p == OnlinePlatform.QQ && row.optString("uploader_uin", "0") !in listOf("", "0")) {
                return@mapNotNull null
            }
            val unavailable = if (p == OnlinePlatform.QQ) {
                val msg = row.optString("msg").trim()
                when {
                    msg.isNotEmpty() -> msg
                    row.optInt("notplay", 0) != 0 -> "当前平台标记为暂不可播放"
                    else -> null
                }
            } else null
            val rawCover = row.optString("cover")
                .ifBlank { row.optString("mv_pic_url") }
                .ifBlank { row.optString("Pic") }
                .ifBlank { row.optString("imgurl") }
                .replace("{size}", "400")
            val cover = normalizeMediaUrl(rawCover)
            val durationSec = when (p) {
                OnlinePlatform.NETEASE -> row.optInt("duration", 0) / 1000
                else -> row.optInt("duration", 0)
            }.coerceAtLeast(0)
            OnlineVideo(
                platform = p,
                remoteId = id,
                title = title,
                artist = artist,
                cover = cover,
                durationSeconds = durationSec,
                unavailableReason = unavailable,
            )
        }.take(20)
    }.getOrDefault(emptyList())

    fun kugouPermitted(raw: String?, id: String): Boolean = runCatching {
        val root = JSONObject(raw ?: return false)
        val rows = root.optJSONArray("data") ?: return false
        root.optInt("status") == 1 && (0 until rows.length()).any {
            val row = rows.optJSONObject(it) ?: return@any false
            row.optString("hash").equals(id, true) &&
                row.optInt("status") == 1 &&
                row.optInt("fail_process", -1) == 0 &&
                row.optInt("pay_type", -1) == 0 &&
                row.optInt("privilege", -1) == 0
        }
    }.getOrDefault(false)

    fun stream(p: OnlinePlatform, raw: String?, id: String): String? = runCatching {
        val root = JSONObject(raw ?: return null)
        val d = root.optJSONObject("data") ?: root
        val rawUrl = when (p) {
            OnlinePlatform.NETEASE -> {
                if (root.optInt("code") != 200) "" else {
                    d.optString("url").ifBlank {
                        // 兼容 /api/mv/detail?id=...&type=mp4 返回的 data.brs 画质映射
                        val brs = d.optJSONObject("brs")
                        if (brs != null) {
                            NETEASE_BRS_KEYS.firstNotNullOfOrNull { q -> brs.optString(q).takeIf(String::isNotBlank) }.orEmpty()
                        } else ""
                    }
                }
            }
            OnlinePlatform.QQ -> extractQqVideoUrl(root, d, id)
            OnlinePlatform.KUGOU -> extractKugouVideoUrl(root, d, id)
        }
        val normalized = if (p == OnlinePlatform.NETEASE && rawUrl.startsWith("http://")) {
            // 实测网易云 vod.126.net 支持 HTTPS 且可避开 iOS ATS 与部分网络明文拦截
            rawUrl.replaceFirst("http://", "https://")
        } else {
            rawUrl
        }
        val uri = URI(normalized)
        val host = uri.host.orEmpty().lowercase()
        val domains = when (p) {
            OnlinePlatform.NETEASE -> NETEASE_DOMAINS
            OnlinePlatform.QQ -> QQ_DOMAINS
            OnlinePlatform.KUGOU -> KUGOU_DOMAINS
        }
        normalized.takeIf {
            uri.scheme in listOf("http", "https") &&
                uri.userInfo == null &&
                uri.port == -1 &&
                domains.any { host == it || host.endsWith(".$it") } &&
                !Regex("preview|trial|\\.m3u8", RegexOption.IGNORE_CASE).containsMatchIn(uri.path.orEmpty())
        }
    }.getOrNull()

    fun extractErrorReason(p: OnlinePlatform, raw: String?, id: String): String? = runCatching {
        val root = JSONObject(raw ?: return null)
        when (p) {
            OnlinePlatform.NETEASE -> {
                val data = root.optJSONObject("data")
                val code = data?.optInt("code", root.optInt("code", 0)) ?: root.optInt("code", 0)
                val msg = data?.optString("msg").orEmpty().ifBlank { root.optString("msg") }.trim()
                when {
                    code == -125 -> msg.ifBlank { "网易云：版权方要求，当前资源暂时无法使用" }
                    msg.isNotEmpty() -> "网易云：$msg"
                    code != 200 && code != 0 -> "网易云返回错误码 $code"
                    else -> null
                }
            }
            OnlinePlatform.QQ -> {
                val node = root.optJSONObject("req") ?: root.optJSONObject("mvUrl") ?: return null
                val mp4s = node.optJSONObject("data")?.optJSONObject(id)?.optJSONArray("mp4") ?: return null
                val codes = (0 until mp4s.length()).mapNotNull { mp4s.optJSONObject(it)?.optInt("code", 0) }
                when {
                    codes.contains(2000) -> "QQ 音乐：该 MV 在当前国家/地区受版权限制，暂不支持播放"
                    codes.contains(1000) -> "QQ 音乐：该 MV 需要账号授权或暂无免费播放权限"
                    else -> null
                }
            }
            OnlinePlatform.KUGOU -> {
                val tip = root.optString("play_limit_tips").trim().ifBlank { root.optString("error").trim() }
                val privilege = root.optInt("privilege", -1)
                when {
                    tip.isNotEmpty() -> "酷狗音乐：$tip"
                    privilege > 0 -> "酷狗音乐：该 MV 受版权或会员权限限制（privilege=$privilege），未返回免费直链"
                    else -> null
                }
            }
        }
    }.getOrNull()

    private fun extractQqVideoUrl(root: JSONObject, d: JSONObject, id: String): String {
        val direct = root.optJSONObject("req") ?: root.optJSONObject("mvUrl")
        if (direct != null) {
            if (direct.optInt("code", -1) != 0) return ""
            val files = direct.optJSONObject("data")?.optJSONObject(id)?.optJSONArray("mp4") ?: return ""
            val sorted = (0 until files.length()).mapNotNull { files.optJSONObject(it) }
                .sortedByDescending { it.optInt("filetype") }
            for (file in sorted) {
                // 优先取带完整文件路径的 https 链接，避免 QQ url 字段返回裸域名 http://mv6.music.tc.qq.com/ 触发 403
                val candidates = buildList {
                    addAll(allHttpUrls(file.optJSONArray("freeflow_url")))
                    addAll(allHttpUrls(file.optJSONArray("url")))
                    addAll(allHttpUrls(file.optJSONArray("comm_url")))
                    file.optString("validUrl").trim().takeIf(::isCompleteMediaUrl)?.let(::add)
                }.filter(::isCompleteMediaUrl)
                val best = candidates.firstOrNull { it.startsWith("https://") } ?: candidates.firstOrNull()
                if (best != null) return best
            }
            return ""
        }
        if (root.optInt("code") != 200) return ""
        val files = root.optJSONArray("files") ?: d.optJSONArray("files") ?: return ""
        return (0 until files.length()).mapNotNull { files.optJSONObject(it) }
            .sortedByDescending { it.optInt("quality") }
            .firstNotNullOfOrNull { file ->
                val list = allHttpUrls(file.optJSONArray("urls")).filter(::isCompleteMediaUrl)
                list.firstOrNull { it.startsWith("https://") } ?: list.firstOrNull()
            }
            .orEmpty()
    }

    private fun extractKugouVideoUrl(root: JSONObject, d: JSONObject, id: String): String {
        val status = root.optInt("status", 0)
        // 兼容自建 API 返回的 privileges + data[hash].downurl 结构
        val privileges = root.optJSONObject("privileges")
        if (privileges != null) {
            if (status != 1 || privileges.optInt(id.lowercase(), -1) != 0) return ""
            return (d.optJSONObject(id.lowercase()) ?: d.optJSONObject(id.uppercase()))
                ?.optString("downurl").orEmpty()
        }
        // 兼容酷狗直连 m.kugou.com/app/i/mv.php 与 trackermv 返回的 mvdata.{rq,sq,hd,sd,le} 结构
        if (status != 1) return ""
        val mvData = root.optJSONObject("mvdata") ?: return ""
        for (tier in KUGOU_QUALITY_KEYS) {
            val item = mvData.optJSONObject(tier) ?: continue
            val primary = item.optString("downurl").trim()
            if (primary.isNotEmpty()) return primary
            val backup = firstNonBlankUrl(item.optJSONArray("backupdownurl"))
            if (backup != null) return backup
        }
        return ""
    }

    private fun allHttpUrls(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        val list = ArrayList<String>(arr.length())
        for (i in 0 until arr.length()) {
            val value = arr.optString(i).trim()
            if (value.startsWith("http://") || value.startsWith("https://")) list.add(value)
        }
        return list
    }

    private fun firstNonBlankUrl(arr: JSONArray?): String? =
        allHttpUrls(arr).firstOrNull(::isCompleteMediaUrl)

    // 拦截 QQ 返回的裸根域名（如 http://mv6.music.tc.qq.com/），防止缺少文件路径导致 HTTP 403
    private fun isCompleteMediaUrl(raw: String): Boolean = runCatching {
        val uri = URI(raw)
        (uri.scheme == "http" || uri.scheme == "https") && !uri.host.isNullOrBlank() && uri.path.orEmpty().length > 1
    }.getOrDefault(false)

    private fun normalizeMediaUrl(raw: String): String = when {
        raw.startsWith("//") -> "https:$raw"
        raw.startsWith("http://") -> raw.replaceFirst("http://", "https://")
        else -> raw
    }
}
