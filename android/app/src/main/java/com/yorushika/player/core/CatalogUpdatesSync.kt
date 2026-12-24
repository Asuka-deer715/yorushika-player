package com.yorushika.player.core

import android.content.Context
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * 远程作品目录静默同步模块（对齐 PC 端 src/main/catalog/catalog-updates.cjs）：
 * - 从 GitHub 仓库读取轻量静态文件 catalog-updates.json 并落盘缓存；
 * - 夜鹿发布新歌/翻唱（如 unravel 等）时无需重新打包即可自动刷新作品目录；
 * - 离线或网络超时时无缝使用本地缓存与内置目录。
 */
object CatalogUpdatesSync {
    const val REMOTE_CATALOG_URL =
        "https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/catalog-updates.json"
    private const val CACHE_FILE_NAME = "catalog-updates.json"
    private const val MAX_BYTES = 1024 * 1024
    private const val CONNECT_TIMEOUT_MS = 8_000
    private const val READ_TIMEOUT_MS = 8_000

    /** 解析并清洗远程 catalog-updates.json，返回合法的作品列表与简介覆盖表。 */
    internal fun parsePayload(rawJson: String): Pair<List<YorushikaRelease>, Map<String, String>> {
        val root = runCatching { JSONObject(rawJson) }.getOrNull() ?: return emptyList<YorushikaRelease>() to emptyMap()
        val releaseArr = root.optJSONArray("releases")
        val releases = mutableListOf<YorushikaRelease>()
        if (releaseArr != null) {
            val count = minOf(releaseArr.length(), 200)
            for (i in 0 until count) {
                val obj = releaseArr.optJSONObject(i) ?: continue
                val id = obj.optString("id").trim()
                val title = obj.optString("name").trim().ifBlank { obj.optString("title").trim() }
                val date = obj.optString("date").trim()
                val category = parseCategory(obj.optString("category").trim()) ?: continue
                if (id.isEmpty() || id.length > 80 || title.isEmpty() || !Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(date)) {
                    continue
                }
                val trackArr = obj.optJSONArray("tracks") ?: continue
                val tracks = buildList {
                    val tCount = minOf(trackArr.length(), 200)
                    for (j in 0 until tCount) {
                        val t = trackArr.optString(j).trim()
                        if (t.isNotEmpty()) add(t.take(200))
                    }
                }
                if (tracks.isEmpty()) continue
                val source = obj.optString("source").trim()
                    .takeIf { it.startsWith("https://") }
                    ?: "https://yorushika.com/discography/"
                val artist = obj.optString("artist").trim().ifBlank {
                    when (category) {
                        ReleaseCategory.BAND -> "ヨルシカ"
                        ReleaseCategory.NBUNA, ReleaseCategory.COLLAB_N -> "n-buna"
                        ReleaseCategory.SUIS, ReleaseCategory.COLLAB_S -> "suis"
                        ReleaseCategory.OTHER, ReleaseCategory.ALL -> "ヨルシカ"
                    }
                }
                val coverUrl = obj.optString("coverUrl").trim().takeIf { it.startsWith("https://") }.orEmpty()
                val album = obj.optString("album").trim()
                val credit = obj.optString("credit").trim()
                releases += YorushikaRelease(
                    id = id,
                    title = title.take(200),
                    romaji = obj.optString("romaji").trim(),
                    year = date.take(4),
                    releaseDate = date,
                    kind = obj.optString("kind").trim().ifBlank { album.ifBlank { if (tracks.size == 1) "Digital Single" else "Album" } },
                    category = category,
                    description = obj.optString("description").trim(),
                    coverKey = "",
                    coverUrl = coverUrl,
                    artist = artist.take(120),
                    credit = credit.take(200),
                    sourceUrl = source,
                    tracks = tracks,
                )
            }
        }
        val descriptions = mutableMapOf<String, String>()
        val descObj = root.optJSONObject("descriptions")
        if (descObj != null) {
            val keys = descObj.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val value = descObj.optString(key).trim()
                if (key.isNotBlank() && value.isNotEmpty()) {
                    descriptions[key.take(80)] = value.take(1000)
                }
            }
        }
        return releases to descriptions
    }

    private fun parseCategory(raw: String): ReleaseCategory? = when (raw.lowercase()) {
        "band" -> ReleaseCategory.BAND
        "nbuna" -> ReleaseCategory.NBUNA
        "suis" -> ReleaseCategory.SUIS
        "collab-n" -> ReleaseCategory.COLLAB_N
        "collab-s" -> ReleaseCategory.COLLAB_S
        "other" -> ReleaseCategory.OTHER
        else -> null
    }

    /** 启动时立即读取本地缓存并合入内存目录，保证离线状态下也能看到上次更新的作品。 */
    fun loadCached(context: Context): Int {
        val file = File(context.filesDir, CACHE_FILE_NAME)
        if (!file.exists()) return 0
        val raw = runCatching { file.readText(Charsets.UTF_8) }.getOrNull() ?: return 0
        val (releases, descriptions) = parsePayload(raw)
        return CatalogData.applyRemoteReleases(releases, descriptions)
    }

    /** 从 GitHub 拉取最新 catalog-updates.json，成功时落盘缓存并合并进 CatalogData。 */
    fun syncRemote(context: Context): Int {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(REMOTE_CATALOG_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                instanceFollowRedirects = true
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", "yorushika-player-android")
            }
            if (conn.responseCode !in 200..299) {
                return 0
            }
            val bytes = conn.inputStream.use { input ->
                val out = java.io.ByteArrayOutputStream()
                val buf = ByteArray(4096)
                var total = 0
                while (true) {
                    val read = input.read(buf)
                    if (read <= 0) break
                    total += read
                    if (total > MAX_BYTES) return 0
                    out.write(buf, 0, read)
                }
                out.toByteArray()
            }
            val raw = bytes.toString(Charsets.UTF_8)
            val (releases, descriptions) = parsePayload(raw)
            // 仅在 JSON 合法包含 releases 数组时覆写缓存
            val validRoot = runCatching { JSONObject(raw).has("releases") }.getOrDefault(false)
            if (!validRoot) return 0
            runCatching {
                File(context.filesDir, CACHE_FILE_NAME).writeText(raw, Charsets.UTF_8)
            }
            CatalogData.applyRemoteReleases(releases, descriptions)
        } catch (err: Throwable) {
            Log.w("CatalogUpdatesSync", "syncRemote failed", err)
            0
        } finally {
            conn?.disconnect()
        }
    }
}
