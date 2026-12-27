package com.yorushika.player.online

import android.content.Context
import androidx.core.content.pm.PackageInfoCompat
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.time.Instant
import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import org.json.JSONObject

data class ReleaseInfo(
    val version: String,
    val name: String,
    val size: Long,
    val sha256: String,
    val publishedAt: String,
    val notes: String,
)

/** 仅在 Dispatchers.IO 调用；仅允许访问固定 HTTPS 源且禁止重定向。支持大文件 Range 多线程加速与完整 SHA-256 校验。 */
object ReleaseChecker {
    private const val API = "https://api.yorushikaa.dpdns.org/v1"
    private const val QUERY = "target=android&channel=stable"
    private const val METADATA_LIMIT = 128 * 1024
    // 超过 8 MiB 时启用 4 路 HTTP Range 并发分块下载，显著提升国内直连 Cloudflare R2 吞吐
    private const val PARALLEL_THRESHOLD = 8L * 1024 * 1024
    private const val CHUNK_SIZE = 4L * 1024 * 1024
    private const val CONCURRENCY = 4
    private const val MAX_CHUNK_RETRIES = 3
    class NoPackage : Exception()

    private fun openConnection(address: String, rangeHeader: String? = null): HttpURLConnection {
        return (URL(address).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 30_000
            useCaches = false
            instanceFollowRedirects = false
            setRequestProperty("Accept-Encoding", "identity")
            if (rangeHeader != null) {
                setRequestProperty("Range", rangeHeader)
            }
        }
    }

    private fun <T> request(address: String, read: (InputStream) -> T): T {
        val connection = openConnection(address)
        try {
            if (connection.responseCode == 404 && address == "$API/check?$QUERY") throw NoPackage()
            check(connection.responseCode == 200)
            return connection.inputStream.use(read)
        } finally {
            connection.disconnect()
        }
    }

    private fun metadata(path: String): JSONObject = request(API + path) { input ->
        val bytes = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        while (true) {
            val read = input.read(buffer)
            if (read == -1) break
            require(bytes.size() + read <= METADATA_LIMIT)
            bytes.write(buffer, 0, read)
        }
        JSONObject(bytes.toString("UTF-8"))
    }

    fun latestRelease(): ReleaseInfo = parseRelease(metadata("/check?$QUERY"))

    internal fun parseRelease(data: JSONObject): ReleaseInfo {
        require(data.getString("target") == "android" && data.getString("channel") == "stable")
        val version = data.getString("version")
        require(version.matches(Regex("""\d{1,9}\.\d{1,9}\.\d{1,9}""")))
        val name = data.getString("name")
        require(name.lowercase() in listOf("yorushika-$version-android.apk", "yorushika-$version-android-release.apk"))
        val size = data.get("size")
        require((size is Long || size is Int) && data.getLong("size") in 1L..400L * 1024 * 1024)
        val hash = data.getString("sha256")
        require(hash.matches(Regex("[a-f0-9]{64}")))
        val publishedAt = data.getString("publishedAt")
        Instant.parse(publishedAt)
        return ReleaseInfo(version, name, data.getLong("size"), hash, publishedAt, data.getString("notes"))
    }

    internal fun downloadAddress(data: JSONObject, info: ReleaseInfo): String {
        val url = data.getString("url")
        require(url == "https://download.yorushikaa.dpdns.org/releases/${info.sha256}/${info.name}")
        return url
    }

    internal fun verify(
        input: InputStream,
        info: ReleaseInfo,
        output: OutputStream? = null,
        onProgress: (Long, Long) -> Unit = { _, _ -> },
        checkActive: () -> Unit = {},
    ) {
        val hash = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(64 * 1024)
        var size = 0L
        var lastReport = 0L
        while (true) {
            checkActive()
            val read = input.read(buffer)
            if (read == -1) break
            size += read
            check(size <= info.size)
            hash.update(buffer, 0, read)
            output?.write(buffer, 0, read)
            val now = System.currentTimeMillis()
            if (now - lastReport >= 150L) {
                onProgress(size, info.size)
                lastReport = now
            }
        }
        check(size == info.size && hash.digest().joinToString("") { "%02x".format(it) } == info.sha256)
        onProgress(size, info.size)
    }

    /** 校验单个 Range 分块的 Content-Range 响应头是否严格匹配预期区间 */
    internal fun isExpectedContentRange(header: String?, start: Long, end: Long, total: Long): Boolean {
        return header?.trim() == "bytes $start-$end/$total"
    }

    /** 将指定区间分块写入临时文件，遇到瞬时网络抖动时仅重下该分块 */
    private suspend fun downloadChunk(
        address: String,
        part: File,
        start: Long,
        end: Long,
        totalSize: Long,
        received: AtomicLong,
        onProgress: (Long, Long) -> Unit,
    ) {
        val expectedLength = end - start + 1
        var attempt = 0
        var lastError: Exception? = null
        while (attempt < MAX_CHUNK_RETRIES) {
            currentCoroutineContext().ensureActive()
            var chunkWritten = 0L
            val connection = openConnection(address, "bytes=$start-$end")
            try {
                check(connection.responseCode == 206) { "Range 分块返回 HTTP ${connection.responseCode}" }
                check(isExpectedContentRange(connection.getHeaderField("Content-Range"), start, end, totalSize)) {
                    "Range 响应区间不匹配"
                }
                RandomAccessFile(part, "rw").use { raf ->
                    raf.seek(start)
                    connection.inputStream.use { input ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            currentCoroutineContext().ensureActive()
                            val read = input.read(buffer)
                            if (read == -1) break
                            chunkWritten += read
                            check(chunkWritten <= expectedLength) { "Range 分块超出预期长度" }
                            raf.write(buffer, 0, read)
                            val totalReceived = received.addAndGet(read.toLong()).coerceAtMost(totalSize)
                            onProgress(totalReceived, totalSize)
                        }
                    }
                }
                check(chunkWritten == expectedLength) { "Range 分块未下载完整" }
                return
            } catch (e: Exception) {
                // 回滚本次失败尝试累加的进度计数，避免百分比虚高
                if (chunkWritten > 0L) {
                    received.addAndGet(-chunkWritten)
                }
                lastError = e
                attempt++
                if (attempt < MAX_CHUNK_RETRIES) {
                    delay(400L * attempt)
                }
            } finally {
                connection.disconnect()
            }
        }
        throw lastError ?: IllegalStateException("分块下载失败")
    }

    suspend fun download(
        context: Context,
        info: ReleaseInfo,
        onProgress: (Long, Long) -> Unit = { _, _ -> },
    ): File {
        val task = currentCoroutineContext()
        val meta = metadata("/download?$QUERY&version=${info.version}&sha256=${info.sha256}")
        val address = downloadAddress(meta, info)
        val directory = File(context.cacheDir, "updates").apply { mkdirs() }
        val file = File(directory, info.name)
        // 如果本地缓存中已有通过完整 SHA-256 校验的同版本安装包，直接复用
        if (file.isFile && runCatching { file.inputStream().use { verify(it, info) } }.isSuccess) {
            onProgress(info.size, info.size)
            return file
        }
        val part = File.createTempFile("download-", ".part", directory)
        try {
            if (info.size >= PARALLEL_THRESHOLD) {
                // 先请求首块探测服务端是否支持 206 Partial Content
                val firstEnd = (CHUNK_SIZE - 1).coerceAtMost(info.size - 1)
                val firstConn = openConnection(address, "bytes=0-$firstEnd")
                val code = try {
                    firstConn.responseCode
                } catch (e: Exception) {
                    firstConn.disconnect()
                    throw e
                }
                if (code == 206 && isExpectedContentRange(firstConn.getHeaderField("Content-Range"), 0L, firstEnd, info.size)) {
                    // 预分配文件长度并写入首块，再并发拉取剩余分块
                    RandomAccessFile(part, "rw").use { it.setLength(info.size) }
                    val received = AtomicLong(0L)
                    var lastReport = 0L
                    val throttledProgress: (Long, Long) -> Unit = { cur, total ->
                        val now = System.currentTimeMillis()
                        if (now - lastReport >= 150L || cur >= total) {
                            lastReport = now
                            onProgress(cur, total)
                        }
                    }
                    try {
                        RandomAccessFile(part, "rw").use { raf ->
                            raf.seek(0L)
                            firstConn.inputStream.use { input ->
                                val buffer = ByteArray(64 * 1024)
                                var written = 0L
                                val expected = firstEnd + 1
                                while (true) {
                                    task.ensureActive()
                                    val read = input.read(buffer)
                                    if (read == -1) break
                                    written += read
                                    check(written <= expected)
                                    raf.write(buffer, 0, read)
                                    throttledProgress(received.addAndGet(read.toLong()), info.size)
                                }
                                check(written == expected)
                            }
                        }
                    } finally {
                        firstConn.disconnect()
                    }
                    // 并发下载剩余分块
                    val ranges = mutableListOf<Pair<Long, Long>>()
                    var offset = firstEnd + 1
                    while (offset < info.size) {
                        val end = (offset + CHUNK_SIZE - 1).coerceAtMost(info.size - 1)
                        ranges += offset to end
                        offset = end + 1
                    }
                    coroutineScope {
                        val semaphore = Semaphore(CONCURRENCY)
                        ranges.map { (start, end) ->
                            async(Dispatchers.IO) {
                                semaphore.withPermit {
                                    downloadChunk(address, part, start, end, info.size, received, throttledProgress)
                                }
                            }
                        }.awaitAll()
                    }
                    // 全部写入完成后做完整顺序 SHA-256 校验
                    part.inputStream().use { verify(it, info) { task.ensureActive() } }
                    onProgress(info.size, info.size)
                } else if (code == 200) {
                    // 服务端不支持 Range 时平滑回退单流下载，复用本次连接
                    try {
                        firstConn.inputStream.use { input ->
                            part.outputStream().use { output ->
                                verify(input, info, output, onProgress) { task.ensureActive() }
                            }
                        }
                    } finally {
                        firstConn.disconnect()
                    }
                } else {
                    firstConn.disconnect()
                    error("下载失败（HTTP $code）")
                }
            } else {
                request(address) { input ->
                    part.outputStream().use { output ->
                        verify(input, info, output, onProgress) { task.ensureActive() }
                    }
                }
            }
            task.ensureActive()
            if (file.exists()) file.delete()
            check(part.renameTo(file))
            return file
        } finally {
            part.delete()
        }
    }

    fun validateInstaller(context: Context, info: ReleaseInfo, file: File) {
        file.inputStream().use { verify(it, info) }
        val manager = context.packageManager
        val apk = checkNotNull(manager.getPackageArchiveInfo(file.absolutePath, 0))
        val current = manager.getPackageInfo(context.packageName, 0)
        check(apk.packageName == context.packageName && apk.versionName == info.version)
        check(PackageInfoCompat.getLongVersionCode(apk) > PackageInfoCompat.getLongVersionCode(current))
        // Android's package installer enforces signing identity for the in-place upgrade.
    }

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
