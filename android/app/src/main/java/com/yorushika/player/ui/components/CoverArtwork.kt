package com.yorushika.player.ui.components

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import com.yorushika.player.ui.theme.coverDrawableForKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Lightweight two-tier (in-memory LRU + app cacheDir disk) square cover image loader for remote
 * album & playlist artwork without requiring extra network image libraries.
 */
object RemoteCoverCache {
    private val memoryCache = object : LruCache<String, Bitmap>(24 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }

    fun peekMemory(url: String): Bitmap? = memoryCache.get(url)

    fun loadSync(context: Context, rawUrl: String, maxSizePx: Int = 512): Bitmap? {
        val url = rawUrl.trim()
        if (!url.startsWith("http://") && !url.startsWith("https://")) return null
        memoryCache.get(url)?.let { return it }

        val cacheDir = File(context.cacheDir, "covers").apply { mkdirs() }
        val file = File(cacheDir, hashKey(url) + ".img")
        if (file.exists() && file.length() > 0L) {
            decodeSampled(file.readBytes(), maxSizePx)?.let { bmp ->
                memoryCache.put(url, bmp)
                return bmp
            }
        }

        val bytes = runCatching {
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = true
                connectTimeout = 8_000
                readTimeout = 8_000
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
        }.getOrNull() ?: return null

        val bitmap = decodeSampled(bytes, maxSizePx) ?: return null
        runCatching { file.writeBytes(bytes) }
        memoryCache.put(url, bitmap)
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
 * Renders a sharp square cover image: prefers remote [coverUrl] (with LRU + disk cache) and falls
 * back seamlessly to local release artwork [fallbackCoverKey].
 */
@Composable
fun SquareCoverArtwork(
    coverUrl: String?,
    fallbackCoverKey: String?,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    maxSizePx: Int = 512,
) {
    val cleanUrl = coverUrl?.trim().orEmpty()
    val hasRemote = cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")
    val context = LocalContext.current
    var bitmap by remember(cleanUrl) {
        mutableStateOf(if (hasRemote) RemoteCoverCache.peekMemory(cleanUrl) else null)
    }

    if (hasRemote && bitmap == null) {
        LaunchedEffect(cleanUrl) {
            val loaded = withContext(Dispatchers.IO) {
                RemoteCoverCache.loadSync(context, cleanUrl, maxSizePx)
            }
            if (loaded != null) {
                bitmap = loaded
            }
        }
    }

    val loadedBitmap = bitmap
    if (loadedBitmap != null) {
        Image(
            bitmap = loadedBitmap.asImageBitmap(),
            contentDescription = contentDescription,
            contentScale = ContentScale.Crop,
            modifier = modifier,
        )
    } else {
        Image(
            painter = painterResource(coverDrawableForKey(fallbackCoverKey)),
            contentDescription = contentDescription,
            contentScale = ContentScale.Crop,
            modifier = modifier,
        )
    }
}
