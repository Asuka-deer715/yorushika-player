package com.yorushika.player.core

import android.content.Context
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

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
        // 兼容顶层 coverUrls 映射（避免改动 releases 元素结构影响桌面端单测）
        val coverUrlsMap = mutableMapOf<String, String>()
        val coverObj = root.optJSONObject("coverUrls")
        if (coverObj != null) {
            val keys = coverObj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                val v = coverObj.optString(k).trim()
                if (k.isNotBlank() && v.startsWith("https://")) {
                    coverUrlsMap[k] = v
                }
            }
        }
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
                val coverUrl = obj.optString("coverUrl").trim()
                    .takeIf { it.startsWith("https://") }
                    ?: coverUrlsMap[id].orEmpty()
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
            val root = runCatching { JSONObject(raw) }.getOrNull() ?: return 0
            if (!root.has("releases")) return 0
            val (parsedReleases, descriptions) = parsePayload(raw)
            // 若某些新同步曲目未提供 coverUrl，自动通过 iTunes Search API 补齐高清封面并写入缓存
            val coverUrlsObj = root.optJSONObject("coverUrls") ?: JSONObject().also { root.put("coverUrls", it) }
            val enrichedReleases = parsedReleases.map { rel ->
                if (rel.coverUrl.startsWith("https://")) {
                    rel
                } else {
                    val fetchedCover = fetchItunesArtworkUrl(rel.artist, rel.title)
                    if (!fetchedCover.isNullOrBlank()) {
                        coverUrlsObj.put(rel.id, fetchedCover)
                        rel.copy(coverUrl = fetchedCover)
                    } else {
                        rel
                    }
                }
            }
            runCatching {
                File(context.filesDir, CACHE_FILE_NAME).writeText(root.toString(), Charsets.UTF_8)
            }
            CatalogData.applyRemoteReleases(enrichedReleases, descriptions)
        } catch (err: Throwable) {
            Log.w("CatalogUpdatesSync", "syncRemote failed", err)
            0
        } finally {
            conn?.disconnect()
        }
    }

    /** 通过 iTunes Search API 按歌手+歌名兜底检索 600x600 官方专辑封面 URL。 */
    private fun fetchItunesArtworkUrl(artist: String, title: String): String? {
        val term = listOf(artist, title).filter { it.isNotBlank() }.joinToString(" ")
        if (term.isBlank()) return null
        var conn: HttpURLConnection? = null
        return try {
            val encoded = URLEncoder.encode(term, "UTF-8")
            val url = "https://itunes.apple.com/search?term=$encoded&country=jp&entity=song&limit=1"
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5_000
                readTimeout = 5_000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "yorushika-player-android")
            }
            if (conn.responseCode !in 200..299) return null
            val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val results = JSONObject(body).optJSONArray("results") ?: return null
            if (results.length() == 0) return null
            val art100 = results.getJSONObject(0).optString("artworkUrl100").trim()
            if (art100.startsWith("https://")) {
                art100.replace(Regex("\\d+x\\d+bb"), "600x600bb")
            } else null
        } catch (_: Throwable) {
            null
        } finally {
            conn?.disconnect()
        }
    }
}
