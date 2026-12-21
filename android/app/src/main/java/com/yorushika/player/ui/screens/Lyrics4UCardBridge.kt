package com.yorushika.player.ui.screens

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color as AndroidColor
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.yorushika.player.core.CardDesign
import com.yorushika.player.core.CardDesignRenderer
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * 合作项目 Lyrics 4U（https://github.com/spacedge/lyric-card-generator）渲染状态模型。
 * 字段结构与 PC 端 src/desktop/lyrics/card-generator/render/index.js 保持一致。
 */
data class Lyrics4UState(
    val template: String = "compact", // compact | classic | immersive | depth | quiet
    val ratio: String = "auto",       // auto | 4:5 | 9:16 | 1:1
    val font: String = "genryu",      // genryu | genwan | sans | serif | hand
    val variant: String = "content",  // content | tonal | vibrant | mono
    val darkMode: String = "auto",    // auto | light | dark
    val blur: String = "mid",         // light | mid | heavy
    val depthX: Float = 0.5f,
    val title: String = "",
    val artist: String = "",
    val lyrics: String = "",
    val parseMode: String = "single", // single | bilingual
    val focusIndex: Int? = null,
    val showTrans: Boolean = true,
    val showRuby: Boolean = true,
    val useCoverColor: Boolean = true,
    val showDate: Boolean = false,
    val showProgress: Boolean = false,
    val progress: Float? = null,
    val showQr: Boolean = false,
    val shareLink: String = "",
    val noteText: String = "",
    val resolution: Int = 1080,       // 1080 (scale=2) | 2160 (scale=4)
) {
    val exportScale: Int get() = if (resolution >= 2160) 4 else 2

    val supportsStyle: Boolean get() = template in setOf("compact", "classic", "quiet")
    val supportsBlur: Boolean get() = template in setOf("immersive", "depth")
    val supportsCrop: Boolean get() = template == "depth"
    val supportsQr: Boolean get() = template in setOf("compact", "classic")
    val supportsNote: Boolean get() = template == "quiet"
    val supportsAutoRatio: Boolean get() = template !in setOf("immersive", "depth")
}

internal fun buildLyrics4UStateJson(state: Lyrics4UState): String {
    val templates = listOf("compact", "classic", "immersive", "depth", "quiet")
    val darkObj = JSONObject().apply {
        templates.forEach { put(it, state.darkMode) }
    }
    val blurObj = JSONObject().apply {
        put("immersive", state.blur)
        put("depth", state.blur)
    }
    val focusArr = JSONArray().apply {
        state.focusIndex?.takeIf { it >= 0 }?.let { put(it) }
    }
    val progressRatio = state.progress?.coerceIn(0f, 1f)
    val fakeDurationSec = 240
    val curSec = progressRatio?.let { (it * fakeDurationSec).toInt() } ?: 0
    val curClock = String.format(Locale.US, "%02d:%02d", curSec / 60, curSec % 60)
    val durClock = String.format(Locale.US, "%02d:%02d", fakeDurationSec / 60, fakeDurationSec % 60)
    val today = SimpleDateFormat("yyyy.MM.dd", Locale.US).format(Date())

    val extras = JSONObject().apply {
        put("date", state.showDate)
        put("dateText", if (state.showDate) today else "")
        put("note", state.supportsNote && state.noteText.isNotBlank())
        put("noteText", state.noteText.trim())
        put("progress", state.showProgress && progressRatio != null)
        put("cur", curClock)
        put("dur", durClock)
        put("qr", state.supportsQr && state.showQr && state.shareLink.isNotBlank())
        put("link", state.shareLink)
        put("source", if (state.shareLink.contains("music.163.com")) "网易云音乐" else "Yorushika Player")
    }

    return JSONObject().apply {
        put("template", state.template)
        put("ratio", if (!state.supportsAutoRatio && state.ratio == "auto") "9:16" else state.ratio)
        put("font", state.font)
        put("variant", state.variant)
        put("dark", darkObj)
        put("blur", blurObj)
        put("depthX", state.depthX.coerceIn(0f, 1f).toDouble())
        put("title", state.title)
        put("artist", state.artist)
        put("lyrics", state.lyrics)
        put("parseMode", state.parseMode)
        put("focus", focusArr)
        put("showTrans", state.showTrans)
        put("showRuby", state.showRuby)
        put("useCoverColor", state.useCoverColor)
        put("watermark", true)
        put("extras", extras)
    }.toString()
}

internal fun bitmapToPngDataUrl(bitmap: Bitmap?): String {
    if (bitmap == null) return ""
    val out = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.JPEG, 88, out)
    val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    return "data:image/jpeg;base64,$encoded"
}

private fun decodeDataUrlBitmap(dataUrl: String): Bitmap? = runCatching {
    val comma = dataUrl.indexOf(',')
    val raw = if (comma >= 0) dataUrl.substring(comma + 1) else dataUrl
    val bytes = Base64.decode(raw, Base64.DEFAULT)
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
}.getOrNull()

class Lyrics4UExportController {
    internal var webView: WebView? = null
    internal var ready: Boolean = false
    private val seq = AtomicInteger(1)
    private val pending = ConcurrentHashMap<String, CompletableDeferred<Bitmap?>>()
    private val mainHandler = Handler(Looper.getMainLooper())

    internal fun onExportReady(requestId: String, dataUrl: String) {
        val deferred = pending.remove(requestId) ?: return
        deferred.complete(decodeDataUrlBitmap(dataUrl))
    }

    internal fun onExportError(requestId: String) {
        pending.remove(requestId)?.complete(null)
    }

    suspend fun exportBitmap(state: Lyrics4UState): Bitmap? {
        val wv = webView ?: return null
        if (!ready) return null
        val id = seq.getAndIncrement().toString()
        val deferred = CompletableDeferred<Bitmap?>()
        pending[id] = deferred
        val json = buildLyrics4UStateJson(state)
        val escaped = JSONObject.quote(json)
        mainHandler.post {
            wv.evaluateJavascript(
                "window.Lyrics4UHost && window.Lyrics4UHost.exportPng('$id', $escaped, ${state.exportScale});",
                null,
            )
        }
        return withTimeoutOrNull(12_000L) { deferred.await() }
            ?: run {
                pending.remove(id)
                null
            }
    }

    fun release() {
        pending.values.forEach { it.complete(null) }
        pending.clear()
        webView = null
        ready = false
    }
}

/**
 * 离线无头 WebView 驱动 Lyrics 4U 渲染并回传 Bitmap 给原生 Compose Image 展示：
 * - 使用打包后的经典脚本 lyrics4u.bundle.js，彻底规避 Android WebView ES Module CORS 与 Dialog 滚动白屏问题；
 * - 首次启动瞬间显示原生回退预览，渲染完成立即无缝切换为 Lyrics 4U 像素级成品。
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun Lyrics4UCardPreview(
    state: Lyrics4UState,
    coverBitmap: Bitmap?,
    exportController: Lyrics4UExportController,
    modifier: Modifier = Modifier,
) {
    val mainHandler = remember { Handler(Looper.getMainLooper()) }
    var hostReady by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var renderedBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var cardAspect by remember { mutableFloatStateOf(0.75f) }

    val stateJson = remember(state) { buildLyrics4UStateJson(state) }
    val coverDataUrl = remember(coverBitmap) { bitmapToPngDataUrl(coverBitmap) }

    val fallbackPreview by produceState<Bitmap?>(null, state, coverBitmap) {
        if (renderedBitmap != null) return@produceState
        value = withContext(Dispatchers.Default) {
            runCatching {
                CardDesignRenderer.render(
                    CardDesign(
                        title = state.title,
                        artist = state.artist,
                        text = state.lyrics,
                        template = listOf("compact", "classic", "immersive", "depth", "quiet")
                            .indexOf(state.template).coerceAtLeast(0),
                        coverColors = state.useCoverColor,
                        showDate = state.showDate,
                        progress = if (state.showProgress) state.progress else null,
                        showRuby = state.showRuby,
                    ),
                    coverBitmap,
                    480,
                )
            }.getOrNull()
        }
    }

    LaunchedEffect(hostReady, coverDataUrl) {
        if (!hostReady) return@LaunchedEffect
        val quoted = JSONObject.quote(coverDataUrl)
        webViewRef?.evaluateJavascript("window.Lyrics4UHost && window.Lyrics4UHost.setCoverDataUrl($quoted);", null)
    }

    LaunchedEffect(hostReady, stateJson) {
        if (!hostReady) return@LaunchedEffect
        val quoted = JSONObject.quote(stateJson)
        webViewRef?.evaluateJavascript("window.Lyrics4UHost && window.Lyrics4UHost.renderPreview($quoted);", null)
    }

    DisposableEffect(Unit) {
        onDispose {
            exportController.release()
            webViewRef?.let { wv ->
                runCatching {
                    wv.removeJavascriptInterface("AndroidCardBridge")
                    wv.stopLoading()
                    wv.destroy()
                }
            }
            webViewRef = null
        }
    }

    val displayBitmap = renderedBitmap ?: fallbackPreview

    Box(
        modifier = modifier
            .fillMaxWidth()
            .testTag("lyrics4u_card_preview"),
        contentAlignment = Alignment.Center,
    ) {
        // 1x1 离线无头渲染引擎（不参与手势与弹窗滚动合成，避免 Android Dialog+WebView 白屏）
        AndroidView(
            modifier = Modifier
                .size(1.dp)
                .alpha(0f),
            factory = { ctx ->
                WebView(ctx).apply {
                    setBackgroundColor(AndroidColor.TRANSPARENT)
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.allowFileAccess = true
                    settings.allowContentAccess = true
                    @Suppress("DEPRECATION")
                    settings.allowFileAccessFromFileURLs = true
                    @Suppress("DEPRECATION")
                    settings.allowUniversalAccessFromFileURLs = true
                    settings.cacheMode = WebSettings.LOAD_NO_CACHE
                    addJavascriptInterface(
                        object {
                            @JavascriptInterface
                            fun onHostReady() {
                                mainHandler.post {
                                    hostReady = true
                                    exportController.ready = true
                                }
                            }

                            @JavascriptInterface
                            fun onPreviewBitmap(dataUrl: String, width: Int, height: Int) {
                                val bmp = decodeDataUrlBitmap(dataUrl) ?: return
                                mainHandler.post {
                                    renderedBitmap = bmp
                                    if (width > 0 && height > 0) {
                                        cardAspect = width.toFloat() / height.toFloat()
                                    }
                                }
                            }

                            @JavascriptInterface
                            fun onExportReady(requestId: String, dataUrl: String) {
                                exportController.onExportReady(requestId, dataUrl)
                            }

                            @JavascriptInterface
                            fun onExportError(requestId: String, @Suppress("UNUSED_PARAMETER") message: String) {
                                exportController.onExportError(requestId)
                            }

                            @JavascriptInterface
                            fun onHostError(@Suppress("UNUSED_PARAMETER") message: String) {
                                // 保持原生回退预览可见
                            }
                        },
                        "AndroidCardBridge",
                    )
                    webChromeClient = WebChromeClient()
                    webViewClient = WebViewClient()
                    exportController.webView = this
                    webViewRef = this
                    loadUrl("file:///android_asset/card-generator/index.html")
                }
            },
        )

        if (displayBitmap != null) {
            val ratio = if (displayBitmap.height > 0) {
                (displayBitmap.width.toFloat() / displayBitmap.height.toFloat()).coerceIn(0.35f, 1.5f)
            } else {
                cardAspect.coerceIn(0.45f, 1.25f)
            }
            Image(
                bitmap = displayBitmap.asImageBitmap(),
                contentDescription = "Lyrics 4U Preview",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(ratio),
            )
        }
    }
}
