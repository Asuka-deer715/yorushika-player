package com.yorushika.player.data

import com.yorushika.player.core.OnlinePlatform
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

/**
 * Wave 3B-5 (E15): Formal local audio stream cache matching desktop `audio-file-cache.cjs`.
 * - Keyed strictly by `sha256("${platform.name.lowercase()}:${remoteId}")`, NEVER by song title.
 * - NEVER stores user cookies, tokens, or signed temporary stream URLs.
 * - Enforces 256 MiB total cap (LRU eviction by mtime) and 64 MiB per-file cap.
 * - Only commits complete responses atomically (`.part` -> `.bin` + `.json`); skips `no-store` or partial content.
 */
class AudioFileCache(
    private val directory: File,
    val maxTotalBytes: Long = DEFAULT_MAX_TOTAL_BYTES,
    val maxFileBytes: Long = DEFAULT_MAX_FILE_BYTES,
) {
    private val inflight = ConcurrentHashMap.newKeySet<String>()

    companion object {
        const val DEFAULT_MAX_TOTAL_BYTES = 256L * 1024L * 1024L
        const val DEFAULT_MAX_FILE_BYTES = 64L * 1024L * 1024L

        fun cacheKey(platform: OnlinePlatform, remoteId: String): String {
            val raw = "${platform.name.lowercase()}:${remoteId.trim()}"
            val digest = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }
        }
    }

    private fun binFile(key: String) = File(directory, "$key.bin")
    private fun metaFile(key: String) = File(directory, "$key.bin.json")

    /** Returns a verified cached file URI (`file://...`) if present and complete, touching mtime for LRU. */
    fun getCachedFile(platform: OnlinePlatform, remoteId: String): File? {
        if (remoteId.isBlank()) return null
        val key = cacheKey(platform, remoteId)
        val file = binFile(key)
        val meta = metaFile(key)
        if (!file.exists() || !meta.exists()) return null
        val expectedSize = runCatching {
            val text = meta.readText(Charsets.UTF_8)
            Regex(""""size"\s*:\s*(\d+)""").find(text)?.groupValues?.get(1)?.toLongOrNull()
        }.getOrNull() ?: return null
        if (expectedSize <= 0L || file.length() != expectedSize) {
            runCatching { file.delete() }
            runCatching { meta.delete() }
            return null
        }
        runCatching { file.setLastModified(System.currentTimeMillis()) }
        return file
    }

    /** Stores a complete audio byte payload atomically (used by download & unit tests). */
    fun storeComplete(
        platform: OnlinePlatform,
        remoteId: String,
        bytes: ByteArray,
        contentType: String = "audio/mpeg",
        cacheControl: String = "",
    ): File? {
        if (remoteId.isBlank()) return null
        if (cacheControl.contains("no-store", ignoreCase = true)) return null
        val size = bytes.size.toLong()
        if (size <= 0L || size > maxFileBytes) return null
        val key = cacheKey(platform, remoteId)
        if (!inflight.add(key)) return null
        val target = binFile(key)
        val temp = File(directory, "$key.bin.part")
        return try {
            directory.mkdirs()
            FileOutputStream(temp).use { it.write(bytes) }
            if (temp.length() != size) {
                temp.delete()
                return null
            }
            if (target.exists()) target.delete()
            if (!temp.renameTo(target)) {
                temp.copyTo(target, overwrite = true)
                temp.delete()
            }
            val safeType = contentType.replace("\"", "").ifBlank { "audio/mpeg" }
            metaFile(key).writeText("""{"size":$size,"type":"$safeType"}""", Charsets.UTF_8)
            trimLru()
            target
        } catch (_: Exception) {
            runCatching { temp.delete() }
            null
        } finally {
            inflight.remove(key)
        }
    }

    /** Downloads a full audio file into cache in the background after legal playback authorization succeeds. */
    fun cacheStreamInBackground(platform: OnlinePlatform, remoteId: String, streamUrl: String) {
        if (remoteId.isBlank() || !streamUrl.startsWith("http")) return
        if (getCachedFile(platform, remoteId) != null) return
        val key = cacheKey(platform, remoteId)
        if (inflight.size >= 2 || !inflight.add(key)) return
        val target = binFile(key)
        val temp = File(directory, "$key.bin.part")
        try {
            val conn = (URL(streamUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 8000
                readTimeout = 20000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "Mozilla/5.0")
            }
            try {
                val code = conn.responseCode
                val cc = conn.getHeaderField("Cache-Control").orEmpty()
                val contentLength = conn.contentLengthLong
                if (code != 200 || cc.contains("no-store", ignoreCase = true) ||
                    contentLength <= 0L || contentLength > maxFileBytes
                ) {
                    return
                }
                directory.mkdirs()
                var written = 0L
                conn.inputStream.use { input ->
                    FileOutputStream(temp).use { out ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            written += n
                            if (written > contentLength || written > maxFileBytes) {
                                return
                            }
                            out.write(buf, 0, n)
                        }
                    }
                }
                if (written != contentLength) return
                if (target.exists()) target.delete()
                if (!temp.renameTo(target)) {
                    temp.copyTo(target, overwrite = true)
                    temp.delete()
                }
                val safeType = (conn.contentType ?: "audio/mpeg").substringBefore(';').replace("\"", "")
                metaFile(key).writeText("""{"size":$written,"type":"$safeType"}""", Charsets.UTF_8)
                trimLru()
            } finally {
                conn.disconnect()
            }
        } catch (_: Exception) {
            // Silent best-effort cache; never disrupts playback
        } finally {
            runCatching { if (temp.exists()) temp.delete() }
            inflight.remove(key)
        }
    }

    fun trimLru() {
        if (!directory.exists()) return
        val files = directory.listFiles { f -> f.isFile && f.name.endsWith(".bin") }?.toList().orEmpty()
        val sorted = files.sortedByDescending { it.lastModified() }
        var total = 0L
        for (f in sorted) {
            total += f.length()
            if (total > maxTotalBytes) {
                runCatching { f.delete() }
                runCatching { File(f.parentFile, "${f.name}.json").delete() }
            }
        }
    }

    fun totalBytes(): Long {
        if (!directory.exists()) return 0L
        return directory.listFiles { f -> f.isFile && f.name.endsWith(".bin") }?.sumOf { it.length() } ?: 0L
    }

    fun clearAll(): Long {
        if (!directory.exists()) return 0L
        directory.listFiles()?.forEach { runCatching { it.delete() } }
        return 0L
    }
}
