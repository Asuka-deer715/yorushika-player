package com.yorushika.player.online

import com.yorushika.player.core.OnlineLyricCandidate
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

interface OnlineLyricsService {
    fun search(title: String, artist: String = ""): List<OnlineLyricCandidate>
}

/**
 * Pure Kotlin LRCLIB public lyrics search client.
 * Always executes HTTP I/O on a worker thread so Android never throws NetworkOnMainThreadException.
 */
class LrclibOnlineLyricsService : OnlineLyricsService {
    override fun search(title: String, artist: String): List<OnlineLyricCandidate> {
        val cleanTitle = title.trim()
        if (cleanTitle.isEmpty()) return emptyList()
        val encodedTitle = URLEncoder.encode(cleanTitle, "UTF-8")
        val query = buildString {
            append("https://lrclib.net/api/search?track_name=")
            append(encodedTitle)
            if (artist.isNotBlank()) {
                append("&artist_name=")
                append(URLEncoder.encode(artist.trim(), "UTF-8"))
            }
        }
        var results: List<OnlineLyricCandidate> = emptyList()
        val worker = Thread {
            results = runCatching {
                val conn = (URL(query).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 9_000
                    readTimeout = 10_000
                    setRequestProperty("User-Agent", "YorushikaPlayerAndroid/0.1.7 (https://github.com/Asuka-deer715/yorushika-player)")
                }
                try {
                    if (conn.responseCode in 200..299) {
                        val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                        parseResponseJson(body)
                    } else {
                        emptyList()
                    }
                } finally {
                    conn.disconnect()
                }
            }.getOrDefault(emptyList())
        }
        worker.start()
        runCatching { worker.join(11_000L) }
        return results
    }

    companion object {
        fun parseResponseJson(rawJson: String): List<OnlineLyricCandidate> {
            val array = JSONArray(rawJson)
            val results = mutableListOf<OnlineLyricCandidate>()
            for (i in 0 until array.length()) {
                val obj = array.optJSONObject(i) ?: continue
                val synced = obj.optString("syncedLyrics", "").takeIf { it != "null" }.orEmpty()
                val plain = obj.optString("plainLyrics", "").takeIf { it != "null" }.orEmpty()
                if (synced.isBlank() && plain.isBlank()) continue
                results += OnlineLyricCandidate(
                    id = obj.optLong("id", i.toLong()),
                    title = obj.optString("trackName", "").ifBlank { obj.optString("name", "") },
                    artist = obj.optString("artistName", ""),
                    album = obj.optString("albumName", ""),
                    durationSeconds = obj.optDouble("duration", 0.0).toInt(),
                    syncedLrc = synced,
                    plainLyrics = plain,
                )
            }
            return results
        }
    }
}
