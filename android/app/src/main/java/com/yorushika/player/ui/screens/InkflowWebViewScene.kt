package com.yorushika.player.ui.screens

import android.annotation.SuppressLint
import android.graphics.Color as AndroidColor
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.LyricLine
import org.json.JSONArray
import org.json.JSONObject

private fun Color.toCssHex(): String {
    val argb = toArgb()
    return String.format("#%06X", argb and 0xFFFFFF)
}

private fun List<LyricLine>.toInkflowJsonArray(): JSONArray {
    val arr = JSONArray()
    for (line in this) {
        val text = line.text.trim()
        if (text.isEmpty()) continue
        val obj = JSONObject()
        val timeMs = line.timeMs
        if (timeMs != null) {
            obj.put("time", timeMs / 1000.0)
        } else {
            obj.put("time", JSONObject.NULL)
        }
        obj.put("text", text)
        if (line.words.isNotEmpty()) obj.put("words", JSONArray(line.words.map { word ->
            JSONObject().put("start", word.startMs / 1000.0).put("duration", word.durationMs / 1000.0).put("text", word.text)
        }))
        arr.put(obj)
    }
    return arr
}

internal fun buildInkflowPayloadJson(
    trackId: String,
    title: String,
    artist: String,
    durationMs: Long,
    positionMs: Long,
    isPlaying: Boolean,
    lyrics: LyricsData?,
    bgHex: String,
    surfaceHex: String,
    textHex: String,
    mutedHex: String,
    accentHex: String,
    lineHex: String,
): String {
    val tracks = JSONObject().apply {
        put("original", (lyrics?.lines ?: emptyList()).toInkflowJsonArray())
        val translations = lyrics?.lines.orEmpty().mapIndexedNotNull { index, line ->
            val text = LyricsParser.findMatchedText(lyrics?.translationLines.orEmpty(), line.timeMs, index)
            text?.let { LyricLine(line.timeMs, it) }
        }
        put("translation", translations.toInkflowJsonArray())
        put("romaji", (lyrics?.romajiLines ?: emptyList()).toInkflowJsonArray())
    }
    val lyricsObj = JSONObject().apply {
        put("offset", lyrics?.offsetMs ?: 0L)
        put("tracks", tracks)
    }
    return JSONObject().apply {
        put("trackId", trackId.ifBlank { "track" })
        put("title", title.ifBlank { "Yorushika" })
        put("artist", artist)
        put("album", "")
        put("durationMs", durationMs.coerceAtLeast(0L))
        put("positionMs", positionMs.coerceAtLeast(0L))
        put("isPlaying", isPlaying)
        put("lyrics", lyricsObj)
        put("bg", bgHex)
        put("surface", surfaceHex)
        put("text", textHex)
        put("muted", mutedHex)
        put("accent", accentHex)
        put("line", lineHex)
    }.toString()
}

private class InkflowJsBridge(
    private val onSeekTo: (Long) -> Unit,
    private val onToggleHud: () -> Unit,
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun seekTo(ms: Long) {
        mainHandler.post { onSeekTo(ms.coerceAtLeast(0L)) }
    }

    @JavascriptInterface
    fun toggleHud() {
        mainHandler.post { onToggleHud() }
    }
}

/**
 * 场景 2：原稿墨流（路线 A — 离线 WebView 100% 复刻 PC 端 inkflow-scene.ts 与 WebGL 渗墨长卷）。
 * 保留 InkflowNativeSceneContent 作为 WebView 异常或无渲染环境下的自动降级方案。
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun InkflowWebViewSceneContent(
    showTranslation: Boolean,
    activeTranslation: String,
    phase: Float,
    motion: Boolean,
    trackId: String,
    lyrics: LyricsData?,
    activeIdx: Int,
    positionMs: Long,
    durationMs: Long,
    isPlaying: Boolean,
    trackTitle: String,
    artist: String,
    onSeekTo: (Long) -> Unit,
    onToggleHud: () -> Unit,
) {
    var webViewFailed by remember { mutableStateOf(false) }
    var pageLoaded by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    val latestSeek by rememberUpdatedState(onSeekTo)
    val latestToggleHud by rememberUpdatedState(onToggleHud)

    // 统一采用 PC 原稿墨流暖宣纸色板，同时融合当前主题强调色
    val accentHex = MaterialTheme.colorScheme.primary.toCssHex()
    val payloadJson = remember(trackId, trackTitle, artist, durationMs, lyrics, accentHex) {
        buildInkflowPayloadJson(
            trackId = trackId,
            title = trackTitle,
            artist = artist,
            durationMs = durationMs,
            positionMs = positionMs,
            isPlaying = isPlaying,
            lyrics = lyrics,
            bgHex = "#DFD7D2",
            surfaceHex = "#EBE4E0",
            textHex = "#24272C",
            mutedHex = "#665C5D",
            accentHex = accentHex,
            lineHex = "#B7A8A4",
        )
    }

    if (webViewFailed) {
        InkflowNativeSceneContent(
            activeTranslation = activeTranslation,
            phase = phase,
            motion = motion,
            lyrics = lyrics,
            activeIdx = activeIdx,
            positionMs = positionMs,
            durationMs = durationMs,
            trackTitle = trackTitle,
            artist = artist,
            onSeekTo = onSeekTo,
        )
        return
    }

    LaunchedEffect(pageLoaded, payloadJson) {
        if (!pageLoaded) return@LaunchedEffect
        webViewRef?.evaluateJavascript(
            "if (localStorage.getItem('lyrics-translation') === null) " +
                "localStorage.setItem('lyrics-translation', '$showTranslation');" +
                "window.YorushikaScene && window.YorushikaScene.update($payloadJson);",
            null,
        )
    }

    LaunchedEffect(pageLoaded, positionMs, isPlaying) {
        if (!pageLoaded) return@LaunchedEffect
        webViewRef?.evaluateJavascript(
            "window.YorushikaScene && window.YorushikaScene.setPosition(${positionMs.coerceAtLeast(0L)}, $isPlaying);",
            null,
        )
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.let { wv ->
                runCatching {
                    wv.removeJavascriptInterface("AndroidBridge")
                    wv.stopLoading()
                    wv.destroy()
                }
            }
            webViewRef = null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .testTag("inkflow_webview_scene"),
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                runCatching {
                    WebView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        )
                        setBackgroundColor(AndroidColor.parseColor("#DFD7D2"))
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.useWideViewPort = true
                        settings.loadWithOverviewMode = true
                        settings.allowFileAccess = true
                        settings.allowContentAccess = true
                        @Suppress("DEPRECATION")
                        settings.allowFileAccessFromFileURLs = true
                        @Suppress("DEPRECATION")
                        settings.allowUniversalAccessFromFileURLs = true
                        settings.cacheMode = WebSettings.LOAD_NO_CACHE
                        settings.mediaPlaybackRequiresUserGesture = false
                        addJavascriptInterface(
                            InkflowJsBridge(
                                onSeekTo = { ms -> latestSeek(ms) },
                                onToggleHud = { latestToggleHud() },
                            ),
                            "AndroidBridge",
                        )
                        webChromeClient = WebChromeClient()
                        webViewClient = object : WebViewClient() {
                            override fun onPageFinished(view: WebView?, url: String?) {
                                pageLoaded = true
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: WebResourceError?,
                            ) {
                                if (request?.isForMainFrame == true) {
                                    webViewFailed = true
                                }
                            }
                        }
                        loadUrl("file:///android_asset/scenes/inkflow.html")
                        webViewRef = this
                    }
                }.getOrElse {
                    webViewFailed = true
                    WebView(ctx)
                }
            },
        )
    }
}
