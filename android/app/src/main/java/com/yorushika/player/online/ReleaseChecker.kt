package com.yorushika.player.online

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * GitHub Release 检查结果：自动生成国内加速下载源（免 VPN 直连下载）。
 */
data class ReleaseInfo(
    val tagName: String,
    val releasePageUrl: String,
    val downloadUrl: String,
    val chinaMirrorUrl: String,
    val backupMirrorUrl: String,
)

object ReleaseChecker {
    private const val REPO = "Asuka-deer715/yorushika-player"
    private const val GITHUB_API = "https://api.github.com/repos/$REPO/releases/latest"
    private const val GITHUB_RELEASES_PAGE = "https://github.com/$REPO/releases/latest"
    // 已实测可用的国内 GitHub 加速镜像（首选 gh-proxy.com，备用 ghproxy.net）
    private const val CHINA_MIRROR_PRIMARY = "https://gh-proxy.com/"
    private const val CHINA_MIRROR_BACKUP = "https://ghproxy.net/"

    fun latestTag(): String? = latestRelease(assetSuffix = ".apk")?.tagName

    /** 依次通过 GitHub 官方 API 与国内代理检查最新版本，并匹配对应后缀的安装包下载地址。 */
    fun latestRelease(assetSuffix: String = ".apk"): ReleaseInfo? {
        val apiEndpoints = listOf(
            GITHUB_API,
            "$CHINA_MIRROR_PRIMARY$GITHUB_API",
        )
        for (endpoint in apiEndpoints) {
            val raw = fetchText(endpoint) ?: continue
            val parsed = parseReleaseJson(raw, assetSuffix)
            if (parsed != null) return parsed
        }
        return null
    }

    private fun parseReleaseJson(raw: String, assetSuffix: String): ReleaseInfo? = runCatching {
        val root = JSONObject(raw)
        val tag = root.optString("tag_name").trim()
        if (version(tag) == null) return null
        val htmlUrl = root.optString("html_url").trim().ifBlank { GITHUB_RELEASES_PAGE }
        var matchedAssetUrl = ""
        val assets = root.optJSONArray("assets")
        if (assets != null) {
            for (i in 0 until assets.length()) {
                val item = assets.optJSONObject(i) ?: continue
                val name = item.optString("name").lowercase()
                val dl = item.optString("browser_download_url").trim()
                if (dl.startsWith("https://") && name.endsWith(assetSuffix.lowercase())) {
                    matchedAssetUrl = dl
                    break
                }
            }
        }
        val targetUrl = matchedAssetUrl.ifBlank { htmlUrl }
        ReleaseInfo(
            tagName = tag,
            releasePageUrl = htmlUrl,
            downloadUrl = targetUrl,
            chinaMirrorUrl = if (targetUrl.startsWith("https://github.com/")) "$CHINA_MIRROR_PRIMARY$targetUrl" else targetUrl,
            backupMirrorUrl = if (targetUrl.startsWith("https://github.com/")) "$CHINA_MIRROR_BACKUP$targetUrl" else targetUrl,
        )
    }.getOrNull()

    private fun fetchText(url: String): String? = runCatching {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 6_000
            readTimeout = 6_000
            instanceFollowRedirects = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "YorushikaPlayer")
        }
        try {
            if (connection.responseCode !in 200..299) return null
            connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }.getOrNull()

    private fun version(value: String): List<Int>? {
        val match = Regex("""^[vV]?(\d+)\.(\d+)\.(\d+)$""").matchEntire(value) ?: return null
        return match.groupValues.drop(1).map { it.toIntOrNull() ?: return null }
    }

    fun isNewer(candidate: String, current: String): Boolean {
        val left = version(candidate) ?: return false
        val right = version(current) ?: return false
        return left.indices.firstOrNull { left[it] != right[it] }?.let { left[it] > right[it] } ?: false
    }
}
