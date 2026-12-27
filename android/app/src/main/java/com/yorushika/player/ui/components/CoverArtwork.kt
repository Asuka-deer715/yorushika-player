package com.yorushika.player.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.yorushika.player.R
import com.yorushika.player.ui.theme.coverDrawableForKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest

/**
 * Lightweight two-tier (in-memory LRU + app cacheDir disk) image loader supporting both
 * remote HTTP(S) official cover URLs and local content:// / file:// gallery image URIs.
 */
object RemoteCoverCache {
    // 网络下载并发提升至 8，避免多张海外画廊图排队堵死首屏加载
    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    internal val dispatcher = Dispatchers.IO.limitedParallelism(8)

    private val memoryCache = object : LruCache<String, Bitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }

    fun peekMemory(key: String): Bitmap? = memoryCache.get(key)

    private fun thumbFile(context: Context, url: String, maxSizePx: Int): File {
        val dir = File(context.cacheDir, "thumbs").apply { mkdirs() }
        return File(dir, "${hashKey(url)}_${maxSizePx}.thumb.jpg")
    }

    private fun saveThumb(file: File, bitmap: Bitmap) {
        runCatching {
            file.outputStream().use { out ->
                bitmap.compress(Bitmap.CompressFormat.JPEG, 82, out)
            }
        }
    }

    /**
     * 针对国内网易云 CDN（p1~p4.music.126.net）直接附加原生 ?param=WxW 服务端缩图参数，
     * 避免下载原图节省流量且秒开；仅当遇到尚未替换的少数日本 S3 历史链接时，才在缩略图场景走 wsrv.nl 代理兜底。
     */
    private fun optimizedThumbnailUrl(url: String, maxSizePx: Int): String? {
        if (maxSizePx > 600) return null
        val host = runCatching { URL(url).host.lowercase() }.getOrNull() ?: return null
        if (host.endsWith(".music.126.net") && !url.contains("?")) {
            return "$url?param=${maxSizePx}y${maxSizePx}"
        }
        val isSlowS3 = host == "s3-aop.plusmember.jp" || host == "aop-emtg-jp.s3-ap-northeast-1.amazonaws.com"
        if (isSlowS3) {
            val encoded = URLEncoder.encode(url, "UTF-8")
            return "https://wsrv.nl/?url=$encoded&w=$maxSizePx&q=80"
        }
        return null
    }

    private fun downloadBytes(url: String, connectTimeoutMs: Int, readTimeoutMs: Int): ByteArray? = runCatching {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = true
            connectTimeout = connectTimeoutMs
            readTimeout = readTimeoutMs
            setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36")
        }
        try {
            if (conn.responseCode in 200..299) {
                conn.inputStream.use { it.readBytes() }
            } else {
                null
            }
        } finally {
            conn.disconnect()
        }
    }.getOrNull()

    fun loadSync(context: Context, rawUrl: String, maxSizePx: Int = 512): Bitmap? {
        val url = rawUrl.trim()
        if (url.isEmpty()) return null
        val cacheKey = "$url#$maxSizePx"
        memoryCache.get(cacheKey)?.let { return it }

        // 1. 优先命中磁盘缩略图缓存（本地 content:// / file:// 和远程 http(s) 全部秒开，几 KB 免解码原图）
        val thumb = thumbFile(context, url, maxSizePx)
        if (thumb.exists() && thumb.length() > 0L) {
            runCatching { BitmapFactory.decodeFile(thumb.absolutePath) }.getOrNull()?.let { bmp ->
                memoryCache.put(cacheKey, bmp)
                return bmp
            }
        }

        // 2. 本地 Android SAF content:// 或 file:// 图片：采样解码并写入持久化缩略图缓存
        if (url.startsWith("content://") || url.startsWith("file://") || url.startsWith("/")) {
            val bytes = runCatching {
                when {
                    url.startsWith("content://") -> context.contentResolver.openInputStream(Uri.parse(url))?.use { it.readBytes() }
                    url.startsWith("file://") -> File(Uri.parse(url).path.orEmpty()).takeIf { it.exists() }?.readBytes()
                    else -> File(url).takeIf { it.exists() }?.readBytes()
                }
            }.getOrNull() ?: return null
            val bitmap = decodeSampled(bytes, maxSizePx) ?: return null
            memoryCache.put(cacheKey, bitmap)
            saveThumb(thumb, bitmap)
            return bitmap
        }

        if (!url.startsWith("http://") && !url.startsWith("https://")) return null

        // 3. 兼容旧版原始封面磁盘缓存
        val cacheDir = File(context.cacheDir, "covers").apply { mkdirs() }
        val file = File(cacheDir, hashKey(url) + ".img")
        if (file.exists() && file.length() > 0L) {
            decodeSampled(file.readBytes(), maxSizePx)?.let { bmp ->
                memoryCache.put(cacheKey, bmp)
                saveThumb(thumb, bmp)
                return bmp
            }
        }

        // 4. 列表缩略图优先请求网易云原生缩图或代理（失败/超时自动回退直连原图）
        val optimizedUrl = optimizedThumbnailUrl(url, maxSizePx)
        val optimizedBytes = optimizedUrl?.let { downloadBytes(it, connectTimeoutMs = 4_000, readTimeoutMs = 4_500) }
        if (optimizedBytes != null) {
            decodeSampled(optimizedBytes, maxSizePx)?.let { bmp ->
                saveThumb(thumb, bmp)
                memoryCache.put(cacheKey, bmp)
                return bmp
            }
        }

        val legacyPrefix = "https://cdn.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/gallery-thumbs/"
        val newPrefix = "https://cdn.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/gallery-thumbs/"
        val galleryFile = listOf(legacyPrefix, newPrefix).firstOrNull { url.startsWith(it) }
            ?.let { url.removePrefix(it) }?.takeIf { it.matches(Regex("[A-Za-z0-9._-]+")) }
        val candidates = if (galleryFile != null) listOf(newPrefix + galleryFile, legacyPrefix + galleryFile) else listOf(url)
        val result = candidates.firstNotNullOfOrNull { candidate ->
            val data = downloadBytes(candidate, connectTimeoutMs = 6_000, readTimeoutMs = 10_000)
            data?.let { bytes -> decodeSampled(bytes, maxSizePx)?.let { bitmap -> bytes to bitmap } }
        } ?: return null
        val (bytes, bitmap) = result
        runCatching { file.writeBytes(bytes) }
        saveThumb(thumb, bitmap)
        memoryCache.put(cacheKey, bitmap)
        return bitmap
    }

    private fun decodeSampled(bytes: ByteArray, maxSizePx: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (bounds.outWidth / sample > maxSizePx || bounds.outHeight / sample > maxSizePx) {
            sample *= 2
        }
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
    }

    private fun hashKey(value: String): String {
        val digest = MessageDigest.getInstance("MD5").digest(value.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }
}

/**
 * Renders a sharp cover/gallery artwork: prefers [coverUrl] (http/https/content/file URI with
 * LRU + disk cache) and falls back seamlessly to bundled [fallbackCoverKey].
 */
@Composable
fun SquareCoverArtwork(
    coverUrl: String?,
    fallbackCoverKey: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    maxSizePx: Int = 512,
    contentScale: ContentScale = ContentScale.Crop,
) {
    val cleanUrl = coverUrl?.trim().orEmpty()
    val hasDynamicSource = cleanUrl.startsWith("http://") ||
        cleanUrl.startsWith("https://") ||
        cleanUrl.startsWith("content://") ||
        cleanUrl.startsWith("file://") ||
        cleanUrl.startsWith("/")
    val cacheKey = "$cleanUrl#$maxSizePx"
    val context = LocalContext.current
    var bitmap by remember(cacheKey) {
        mutableStateOf(if (hasDynamicSource) RemoteCoverCache.peekMemory(cacheKey) else null)
    }

    var loadFinished by remember(cacheKey) {
        mutableStateOf(!hasDynamicSource || bitmap != null)
    }

    if (hasDynamicSource && bitmap == null) {
        LaunchedEffect(cacheKey) {
            val loaded = withContext(RemoteCoverCache.dispatcher) {
                RemoteCoverCache.loadSync(context, cleanUrl, maxSizePx)
            }
            if (loaded != null) {
                bitmap = loaded
            }
            loadFinished = true
        }
    }

    val loadedBitmap = bitmap
    if (loadedBitmap != null) {
        Image(
            bitmap = loadedBitmap.asImageBitmap(),
            contentDescription = contentDescription,
            contentScale = contentScale,
            modifier = modifier,
        )
    } else if (hasDynamicSource && !loadFinished) {
        // 图片正在从缩略图缓存或网络加载时，显示柔和主题色占位块，不再闪一下默认 LOGO
        Box(modifier = modifier.background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)))
    } else {
        // 未提供本地专辑封面或远程封面加载失败时，统一回退为夜鹿官方 LOGO（不再显示默认 Elma 图标）
        val fallbackRes = coverDrawableForKey(fallbackCoverKey)
        if (fallbackRes == R.drawable.ic_elma) {
            val isDarkSurface = MaterialTheme.colorScheme.background.luminance() < 0.45f
            val wordmarkRes = if (isDarkSurface) R.drawable.wordmark_yorushika_light else R.drawable.wordmark_yorushika_ink
            Box(
                modifier = modifier.background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.72f)),
                contentAlignment = Alignment.Center,
            ) {
                Image(
                    painter = painterResource(wordmarkRes),
                    contentDescription = contentDescription,
                    contentScale = ContentScale.Fit,
                    alpha = 0.78f,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
        } else {
            Image(
                painter = painterResource(fallbackRes),
                contentDescription = contentDescription,
                contentScale = contentScale,
                modifier = modifier,
            )
        }
    }
}
