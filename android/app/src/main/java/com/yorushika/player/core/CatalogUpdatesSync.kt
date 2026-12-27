package com.yorushika.player.core

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * 作品目录双源联网同步模块（国内免 VPN CDN + 实时 Apple iTunes 官方接口）：
 * 1. 先经由 jsDelivr 国内 CDN（回退 GitHub raw）拉取仓库维护的 catalog-updates.json（含精准简介/致敬翻唱/封面）；
 * 2. 再直接联网请求 Apple iTunes Japan Lookup API（ヨルシカ artistId=1250709916），
 *    即使仓库 JSON 尚未手动更新，也能实时发现并拉取最新发行单曲/专辑与 600x600 官方封面；
 * 3. 全部结果落盘缓存至本地，离线启动也能秒开展示。
 */
object CatalogUpdatesSync {
    // 优先走 jsDelivr CDN，避开国内无 VPN 访问 raw.githubusercontent.com 慢/超时的限制
    private val REMOTE_CATALOG_URLS = listOf(
        "https://cdn.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/catalog-updates.json",
        "https://fastly.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/catalog-updates.json",
        "https://raw.githubusercontent.com/Yorushika-Player/yorushika-player/main/catalog-updates.json",
        "https://cdn.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/catalog-updates.json",
        "https://fastly.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/catalog-updates.json",
        "https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/catalog-updates.json",
    )
    private const val YORUSHIKA_ITUNES_ARTIST_ID = "1250709916"
    private const val BUILTIN_LATEST_DATE = "2026-03-04" // 《二人称》发行日，仅实时增补更新的新作
    private const val CACHE_FILE_NAME = "catalog-updates.json"
    private const val MAX_BYTES = 1024 * 1024
    private const val CONNECT_TIMEOUT_MS = 6_000
    private const val READ_TIMEOUT_MS = 6_000

    /** 解析并清洗目录 JSON，返回合法的作品列表与简介覆盖表。 */
    internal fun parsePayload(rawJson: String): Pair<List<YorushikaRelease>, Map<String, String>> {
        val root = runCatching { JSONObject(rawJson) }.getOrNull() ?: return emptyList<YorushikaRelease>() to emptyMap()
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

    /** 启动时立即读取本地缓存并合入内存目录，保证离线状态下也能看到上次同步的作品。 */
    fun loadCached(context: Context): Int {
        val file = File(context.filesDir, CACHE_FILE_NAME)
        if (!file.exists()) return 0
        val raw = runCatching { file.readText(Charsets.UTF_8) }.getOrNull() ?: return 0
        val (releases, descriptions) = parsePayload(raw)
        return CatalogData.applyRemoteReleases(releases, descriptions)
    }

    /** 执行双源联网同步：CDN 目录 JSON + Apple iTunes 官方实时新歌探测。 */
    fun syncRemote(context: Context): Int {
        var totalChanged = 0
        val mergedRoot = JSONObject().apply {
            put("version", 1)
            put("releases", JSONArray())
            put("descriptions", JSONObject())
            put("coverUrls", JSONObject())
        }
        val knownReleases = mutableListOf<YorushikaRelease>()
        val knownDescriptions = mutableMapOf<String, String>()

        // 1. 先加载已落盘的缓存作为基线，避免某个源临时波动丢失历史已同步作品
        val cacheFile = File(context.filesDir, CACHE_FILE_NAME)
        if (cacheFile.exists()) {
            runCatching { cacheFile.readText(Charsets.UTF_8) }.getOrNull()?.let { raw ->
                runCatching { JSONObject(raw) }.getOrNull()?.let { obj ->
                    obj.optJSONObject("coverUrls")?.let { covers ->
                        covers.keys().forEach { k -> mergedRoot.getJSONObject("coverUrls").put(k, covers.optString(k)) }
                    }
                    obj.optJSONObject("descriptions")?.let { descs ->
                        descs.keys().forEach { k ->
                            mergedRoot.getJSONObject("descriptions").put(k, descs.optString(k))
                            knownDescriptions[k] = descs.optString(k)
                        }
                    }
                }
                val (cachedList, _) = parsePayload(raw)
                knownReleases += cachedList
            }
        }

        // 2. 通过国内 CDN 镜像拉取仓库维护的 catalog-updates.json（失败自动回退下一个源）
        val remoteJson = REMOTE_CATALOG_URLS.firstNotNullOfOrNull { url ->
            fetchText(url)?.takeIf { raw ->
                runCatching { JSONObject(raw).optJSONArray("releases") != null }.getOrDefault(false)
            }
        }
        if (remoteJson != null) {
            val remoteObj = runCatching { JSONObject(remoteJson) }.getOrNull()
            if (remoteObj != null && remoteObj.has("releases")) {
                val (parsed, descs) = parsePayload(remoteJson)
                val coverObj = remoteObj.optJSONObject("coverUrls")
                val targetCovers = mergedRoot.getJSONObject("coverUrls")
                if (coverObj != null) {
                    coverObj.keys().forEach { k ->
                        val v = coverObj.optString(k).trim()
                        if (v.startsWith("https://")) targetCovers.put(k, v)
                    }
                }
                val targetDescs = mergedRoot.getJSONObject("descriptions")
                descs.forEach { (k, v) ->
                    targetDescs.put(k, v)
                    knownDescriptions[k] = v
                }
                val byId = knownReleases.associateBy { it.id }.toMutableMap()
                parsed.forEach { rel ->
                    val cover = if (rel.coverUrl.startsWith("https://")) rel.coverUrl else {
                        fetchItunesArtworkUrl(rel.artist, rel.title)?.also { targetCovers.put(rel.id, it) }.orEmpty()
                    }
                    byId[rel.id] = if (cover != rel.coverUrl) rel.copy(coverUrl = cover) else rel
                }
                knownReleases.clear()
                knownReleases += byId.values
            }
        }

        // 3. 实时直连 Apple iTunes Japan Lookup API，捕捉仓库 JSON 尚未手动录入的新单曲/专辑
        val liveNewReleases = fetchLiveItunesReleases(knownReleases)
        if (liveNewReleases.isNotEmpty()) {
            val targetCovers = mergedRoot.getJSONObject("coverUrls")
            val byId = knownReleases.associateBy { it.id }.toMutableMap()
            liveNewReleases.forEach { rel ->
                byId[rel.id] = rel
                if (rel.coverUrl.startsWith("https://")) {
                    targetCovers.put(rel.id, rel.coverUrl)
                }
            }
            knownReleases.clear()
            knownReleases += byId.values
        }

        // 4. 写回合并缓存并刷新内存目录
        val outReleases = JSONArray()
        knownReleases.forEach { rel ->
            outReleases.put(
                JSONObject().apply {
                    put("id", rel.id)
                    put("name", rel.title)
                    put("date", rel.releaseDate)
                    put("category", categoryKey(rel.category))
                    put("artist", rel.artist)
                    put("kind", rel.kind)
                    if (rel.description.isNotBlank()) put("description", rel.description)
                    if (rel.credit.isNotBlank()) put("credit", rel.credit)
                    put("source", rel.sourceUrl)
                    put("coverUrl", rel.coverUrl)
                    put("tracks", JSONArray(rel.tracks))
                },
            )
        }
        mergedRoot.put("releases", outReleases)
        if (knownReleases.isNotEmpty() || knownDescriptions.isNotEmpty()) {
            runCatching { cacheFile.writeText(mergedRoot.toString(), Charsets.UTF_8) }
            totalChanged = CatalogData.applyRemoteReleases(knownReleases, knownDescriptions)
        }
        return totalChanged
    }

    private fun categoryKey(cat: ReleaseCategory): String = when (cat) {
        ReleaseCategory.BAND, ReleaseCategory.ALL -> "band"
        ReleaseCategory.NBUNA -> "nbuna"
        ReleaseCategory.SUIS -> "suis"
        ReleaseCategory.COLLAB_N -> "collab-n"
        ReleaseCategory.COLLAB_S -> "collab-s"
        ReleaseCategory.OTHER -> "other"
    }

    /** 实时查询 Apple iTunes 官方接口，发现比内置最新专辑（《二人称》2026-03-04）更新的发行。 */
    private fun fetchLiveItunesReleases(existing: List<YorushikaRelease>): List<YorushikaRelease> {
        val url = "https://itunes.apple.com/lookup?id=$YORUSHIKA_ITUNES_ARTIST_ID&entity=album&country=jp&limit=30"
        val body = fetchText(url) ?: return emptyList()
        val results = runCatching { JSONObject(body).optJSONArray("results") }.getOrNull() ?: return emptyList()
        val existingIds = (CatalogData.releases.map { it.id } + existing.map { it.id }).toSet()
        val existingDatesAndNames = (CatalogData.releases + existing)
            .map { "${it.releaseDate}|${it.title.lowercase()}" }
            .toSet()
        val added = mutableListOf<YorushikaRelease>()
        for (i in 0 until results.length()) {
            val obj = results.optJSONObject(i) ?: continue
            if (obj.optString("wrapperType") != "collection") continue
            val colId = obj.optLong("collectionId", 0L)
            if (colId <= 0L) continue
            val releaseId = "itunes-$colId"
            val date = obj.optString("releaseDate").take(10)
            if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(date) || date <= BUILTIN_LATEST_DATE) continue
            val rawName = obj.optString("collectionName").trim()
                .replace(Regex("\\s*-\\s*(Single|EP)$", RegexOption.IGNORE_CASE), "")
                .trim()
            if (rawName.isEmpty() || releaseId in existingIds || "$date|${rawName.lowercase()}" in existingDatesAndNames) continue
            val art100 = obj.optString("artworkUrl100").trim()
            val coverUrl = if (art100.startsWith("https://")) {
                art100.replace(Regex("\\d+x\\d+bb"), "600x600bb")
            } else ""
            val trackCount = obj.optInt("trackCount", 1)
            val sourceUrl = obj.optString("collectionViewUrl").trim()
                .takeIf { it.startsWith("https://") }
                ?: "https://yorushika.com/discography/"
            // 对新发行拉取真实曲目列表，失败时使用单曲标题兜底
            val tracks = fetchItunesAlbumTracks(colId).ifEmpty { listOf(rawName) }
            added += YorushikaRelease(
                id = releaseId,
                title = rawName,
                romaji = "",
                year = date.take(4),
                releaseDate = date,
                kind = if (trackCount <= 1) "Digital Single" else "Album",
                category = ReleaseCategory.BAND,
                description = "实时同步自 Apple Music 官方发行库（$date）",
                coverKey = "",
                coverUrl = coverUrl,
                artist = "ヨルシカ",
                credit = "Apple Music 实时同步",
                sourceUrl = sourceUrl,
                tracks = tracks,
            )
        }
        return added
    }

    private fun fetchItunesAlbumTracks(collectionId: Long): List<String> {
        val body = fetchText("https://itunes.apple.com/lookup?id=$collectionId&entity=song&country=jp") ?: return emptyList()
        val results = runCatching { JSONObject(body).optJSONArray("results") }.getOrNull() ?: return emptyList()
        return buildList {
            for (i in 0 until results.length()) {
                val obj = results.optJSONObject(i) ?: continue
                if (obj.optString("wrapperType") != "track") continue
                val name = obj.optString("trackName").trim()
                if (name.isNotEmpty()) add(name)
            }
        }
    }

    /** 通过 iTunes Search API 按歌手+歌名兜底检索 600x600 官方专辑封面 URL。 */
    private fun fetchItunesArtworkUrl(artist: String, title: String): String? {
        val term = listOf(artist, title).filter { it.isNotBlank() }.joinToString(" ")
        if (term.isBlank()) return null
        val encoded = URLEncoder.encode(term, "UTF-8")
        val body = fetchText("https://itunes.apple.com/search?term=$encoded&country=jp&entity=song&limit=1") ?: return null
        val results = runCatching { JSONObject(body).optJSONArray("results") }.getOrNull() ?: return null
        if (results.length() == 0) return null
        val art100 = results.getJSONObject(0).optString("artworkUrl100").trim()
        return if (art100.startsWith("https://")) {
            art100.replace(Regex("\\d+x\\d+bb"), "600x600bb")
        } else null
    }

    private fun fetchText(url: String): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                instanceFollowRedirects = true
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", "yorushika-player-android")
            }
            if (conn.responseCode !in 200..299) return null
            val bytes = conn.inputStream.use { input ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(4096)
                var total = 0
                while (true) {
                    val read = input.read(buf)
                    if (read <= 0) break
                    total += read
                    if (total > MAX_BYTES) return null
                    out.write(buf, 0, read)
                }
                out.toByteArray()
            }
            bytes.toString(Charsets.UTF_8)
        } catch (err: Throwable) {
            Log.w("CatalogUpdatesSync", "fetch failed: $url", err)
            null
        } finally {
            conn?.disconnect()
        }
    }
}
