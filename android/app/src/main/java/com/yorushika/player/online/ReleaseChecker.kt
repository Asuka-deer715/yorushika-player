package com.yorushika.player.online

import android.content.Context
import androidx.core.content.pm.PackageInfoCompat
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.time.Instant
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import org.json.JSONObject

data class ReleaseInfo(
    val version: String,
    val name: String,
    val size: Long,
    val sha256: String,
    val publishedAt: String,
    val notes: String,
)

/** Only called on Dispatchers.IO. Only the two fixed HTTPS origins are used, without redirects. */
object ReleaseChecker {
    private const val API = "https://api.yorushikaa.dpdns.org/v1"
    private const val QUERY = "target=android&channel=stable"
    private const val METADATA_LIMIT = 128 * 1024
    class NoPackage : Exception()

    private fun <T> request(address: String, read: (InputStream) -> T): T {
        val connection = (URL(address).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 30_000
            useCaches = false
            instanceFollowRedirects = false
            setRequestProperty("Accept-Encoding", "identity")
        }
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

    internal fun verify(input: InputStream, info: ReleaseInfo, output: OutputStream? = null, checkActive: () -> Unit = {}) {
        val hash = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(64 * 1024)
        var size = 0L
        while (true) {
            checkActive()
            val read = input.read(buffer)
            if (read == -1) break
            size += read
            check(size <= info.size)
            hash.update(buffer, 0, read)
            output?.write(buffer, 0, read)
        }
        check(size == info.size && hash.digest().joinToString("") { "%02x".format(it) } == info.sha256)
    }

    suspend fun download(context: Context, info: ReleaseInfo): File {
        val task = currentCoroutineContext()
        val meta = metadata("/download?$QUERY&version=${info.version}&sha256=${info.sha256}")
        val address = downloadAddress(meta, info)
        val directory = File(context.cacheDir, "updates").apply { mkdirs() }
        val file = File(directory, info.name)
        val part = File.createTempFile("download-", ".part", directory)
        try {
            request(address) { input ->
                part.outputStream().use { output -> verify(input, info, output) { task.ensureActive() } }
            }
            task.ensureActive()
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
