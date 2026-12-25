package com.yorushika.player.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.OnlineLinkParseResult
import com.yorushika.player.core.OnlineLinkParser
import com.yorushika.player.core.OnlineLinkPlatform
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.VideoNowPlaying
import kotlinx.coroutines.delay
import java.net.URLEncoder

// 使用移动端 Chrome UA 并访问 m.bilibili.com，避开桌面端 www.bilibili.com 实测的 HTTP 412 风控白屏
private const val BILI_MOBILE_UA =
    "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

private fun buildBilibiliMobileVideoUrl(remoteId: String, part: Int): String =
    "https://m.bilibili.com/video/$remoteId?p=${part.coerceIn(1, 9999)}"

private fun buildBilibiliSearchUrl(keyword: String): String {
    val clean = keyword.trim().ifBlank { "ヨルシカ MV" }
    return "https://m.bilibili.com/search?keyword=${URLEncoder.encode(clean, "UTF-8")}"
}

private fun Context.findHostActivity(): Activity? {
    var ctx = this
    while (ctx is ContextWrapper) {
        if (ctx is Activity) return ctx
        ctx = ctx.baseContext
    }
    return null
}

@Composable
fun BilibiliViewer(
    state: PlayerUiState,
    pauseAudio: () -> Unit,
    update: (VideoNowPlaying?) -> Unit = {},
    initialUrl: String = "",
    initialQuery: String = "",
    dismiss: () -> Unit,
) {
    val strings = LocalAppStrings.current
    val s = strings.studio
    val context = LocalContext.current
    val hostView = LocalView.current

    var input by remember(initialUrl) { mutableStateOf(initialUrl) }
    var part by remember(initialUrl) {
        mutableStateOf((OnlineLinkParser.parse(initialUrl) as? OnlineLinkParseResult.Success)?.link?.part?.toString() ?: "1")
    }
    var danmaku by remember { mutableStateOf(true) }
    var playingUrl by remember { mutableStateOf("") }
    var error by remember { mutableStateOf(false) }
    var loadErrorMessage by remember { mutableStateOf<String?>(null) }
    var loadProgress by remember { mutableIntStateOf(0) }
    var showInputPanel by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var position by remember { mutableFloatStateOf(0f) }
    var duration by remember { mutableFloatStateOf(0f) }
    var customFullscreenView by remember { mutableStateOf<View?>(null) }
    var customViewCallback by remember { mutableStateOf<WebChromeClient.CustomViewCallback?>(null) }

    // B 站网页内点全屏时自动锁横屏并隐藏系统栏，退出时恢复
    DisposableEffect(customFullscreenView != null) {
        val activity = context.findHostActivity()
        val window = activity?.window
        val insetsController = window?.let { WindowCompat.getInsetsController(it, hostView) }
        val prevOrientation = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        val prevCutout = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && window != null) {
            window.attributes.layoutInDisplayCutoutMode
        } else 0
        if (customFullscreenView != null) {
            activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            if (window != null) {
                WindowCompat.setDecorFitsSystemWindows(window, false)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    window.attributes = window.attributes.apply {
                        layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                    }
                }
            }
            insetsController?.apply {
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                hide(WindowInsetsCompat.Type.systemBars())
            }
        }
        onDispose {
            if (customFullscreenView != null) {
                activity?.requestedOrientation = prevOrientation
                if (window != null) {
                    WindowCompat.setDecorFitsSystemWindows(window, true)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        window.attributes = window.attributes.apply {
                            layoutInDisplayCutoutMode = prevCutout
                        }
                    }
                }
                insetsController?.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }

    val web = remember {
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.loadWithOverviewMode = true
            settings.useWideViewPort = true
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.userAgentString = BILI_MOBILE_UA
            val cookieManager = CookieManager.getInstance()
            cookieManager.setAcceptCookie(true)
            cookieManager.setAcceptThirdPartyCookies(this, true)
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    val scheme = uri.scheme.orEmpty().lowercase()
                    val host = uri.host.orEmpty().lowercase()
                    // 拦截 bilibili:// 等唤起客户端协议，防止网页报 net::ERR_UNKNOWN_URL_SCHEME
                    if (scheme != "https" && scheme != "http") return true
                    val allowedHost = host == "bilibili.com" || host.endsWith(".bilibili.com") || host == "b23.tv"
                    if (request.isForMainFrame && !allowedHost) return true
                    return false
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    super.onPageFinished(view, url)
                    if (!url.isNullOrBlank()) {
                        playingUrl = url
                    }
                }

                override fun onReceivedError(view: WebView, request: WebResourceRequest, err: WebResourceError) {
                    super.onReceivedError(view, request, err)
                    if (request.isForMainFrame) {
                        loadErrorMessage = "页面加载失败（${err.errorCode}）：${err.description}"
                    }
                }

                override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, err: WebResourceResponse) {
                    super.onReceivedHttpError(view, request, err)
                    if (request.isForMainFrame && err.statusCode >= 400) {
                        loadErrorMessage = "B 站返回 HTTP ${err.statusCode}，可点击「重新加载」或登录账号后重试"
                    }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    loadProgress = newProgress
                }

                override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                    if (view == null) return
                    customViewCallback?.onCustomViewHidden()
                    customFullscreenView = view
                    customViewCallback = callback
                }

                override fun onHideCustomView() {
                    customViewCallback?.onCustomViewHidden()
                    customViewCallback = null
                    customFullscreenView = null
                }
            }
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            customViewCallback?.onCustomViewHidden()
            customFullscreenView = null
            update(null)
            web.stopLoading()
            web.onPause()
            web.destroy()
        }
    }

    // 解决旧版无 initialUrl 时停留在 about:blank 白屏：默认直接打开 B 站移动端搜索页
    LaunchedEffect(initialUrl, initialQuery) {
        loadErrorMessage = null
        val parsed = OnlineLinkParser.parse(initialUrl) as? OnlineLinkParseResult.Success
        val target = when {
            parsed?.link?.platform == OnlineLinkPlatform.BILIBILI -> {
                pauseAudio()
                buildBilibiliMobileVideoUrl(parsed.link.remoteId, parsed.link.part)
            }
            initialUrl.startsWith("https://") && Uri.parse(initialUrl).host.orEmpty().contains("bilibili.com") -> {
                initialUrl.replace("://www.bilibili.com/", "://m.bilibili.com/")
            }
            else -> buildBilibiliSearchUrl(initialQuery)
        }
        playingUrl = target
        web.loadUrl(target)
    }

    val danmakuScript = "(()=>{let s=document.getElementById('yorushika-danmaku');if(!s){s=document.createElement('style');s.id='yorushika-danmaku';document.head.append(s);}s.textContent=" +
        if (danmaku) "'';})()" else "'[class*=\"danmaku\"][class*=\"container\"],.bilibili-player-video-danmaku,.bpx-player-dm-wrap,.mplayer-danmaku-wrap{visibility:hidden!important}';})()"
    LaunchedEffect(danmaku) { web.evaluateJavascript(danmakuScript, null) }

    var lastCommand by remember { mutableLongStateOf(state.videoCommand) }
    LaunchedEffect(state.videoCommand) {
        if (state.videoCommand != lastCommand) {
            lastCommand = state.videoCommand
            web.evaluateJavascript("(()=>{let v=document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}})()", null)
        }
    }
    LaunchedEffect(state.audioPlayGeneration) {
        web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.pause())", null)
    }
    LaunchedEffect(state.effectiveVolume) {
        web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>{v.volume=${state.effectiveVolume};v.muted=${state.muted}})", null)
    }
    LaunchedEffect(web, playingUrl, danmaku, state.effectiveVolume, state.muted) {
        if (playingUrl.isNotEmpty()) {
            while (true) {
                web.evaluateJavascript(danmakuScript, null)
                web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>{v.volume=${state.effectiveVolume};v.muted=${state.muted}})", null)
                web.evaluateJavascript("(()=>{const v=document.querySelector('video');return v ? JSON.stringify({title:document.title,position:v.currentTime,duration:v.duration,playing:!v.paused}) : ''})()") { raw ->
                    runCatching {
                        val json = org.json.JSONTokener(raw).nextValue() as? String ?: ""
                        val data = org.json.JSONObject(json)
                        title = data.optString("title")
                        position = data.optDouble("position", 0.0).toFloat()
                        duration = data.optDouble("duration", 0.0).toFloat()
                        if (data.optBoolean("playing")) pauseAudio()
                        if (duration.isFinite() && duration > 0) {
                            update(VideoNowPlaying(title, (position * 1000).toLong(), (duration * 1000).toLong(), data.optBoolean("playing")))
                        }
                    }
                }
                delay(900)
            }
        }
    }

    Dialog(onDismissRequest = dismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(modifier = Modifier.fillMaxSize()) {
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.fillMaxSize().padding(horizontal = 8.dp, vertical = 6.dp)) {
                    CreativeHeader(s.bilibili, dismiss)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TextButton(onClick = { showInputPanel = !showInputPanel }) {
                            Text(if (showInputPanel) "收起链接栏" else "粘贴 BV")
                        }
                        TextButton(onClick = {
                            loadErrorMessage = null
                            val searchUrl = buildBilibiliSearchUrl(initialQuery)
                            playingUrl = searchUrl
                            web.loadUrl(searchUrl)
                        }) { Text("搜夜鹿") }
                        TextButton(onClick = {
                            loadErrorMessage = null
                            if (playingUrl.isNotEmpty()) web.loadUrl(playingUrl) else web.reload()
                        }) { Text(s.reload) }
                        TextButton(onClick = {
                            loadErrorMessage = null
                            web.loadUrl("https://passport.bilibili.com/login")
                        }) { Text(s.videoLogin) }
                    }
                    if (showInputPanel) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            OutlinedTextField(
                                value = input,
                                onValueChange = { input = it },
                                label = { Text(s.videoLink) },
                                modifier = Modifier.weight(1f),
                                singleLine = true,
                            )
                            OutlinedTextField(
                                value = part,
                                onValueChange = { part = it.filter(Char::isDigit).take(4) },
                                label = { Text(s.videoPart) },
                                modifier = Modifier.width(68.dp),
                                singleLine = true,
                            )
                            Button(onClick = {
                                val link = (OnlineLinkParser.parse(input) as? OnlineLinkParseResult.Success)?.link
                                if (link?.platform == OnlineLinkPlatform.BILIBILI) {
                                    loadErrorMessage = null
                                    playingUrl = buildBilibiliMobileVideoUrl(link.remoteId, part.toIntOrNull() ?: link.part)
                                    web.loadUrl(playingUrl)
                                    pauseAudio()
                                    error = false
                                    showInputPanel = false
                                } else {
                                    error = true
                                }
                            }) { Text(s.openVideo) }
                        }
                        CardToggle(s.danmaku, danmaku) { danmaku = it }
                        if (error) Text(s.invalidLink, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.labelSmall)
                    }
                    if (loadProgress in 1..99) {
                        LinearProgressIndicator(
                            progress = { loadProgress / 100f },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                    loadErrorMessage?.let { msg ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(MaterialTheme.colorScheme.errorContainer)
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = msg,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                style = MaterialTheme.typography.labelSmall,
                                modifier = Modifier.weight(1f),
                            )
                            Spacer(Modifier.width(8.dp))
                            TextButton(onClick = {
                                loadErrorMessage = null
                                if (playingUrl.isNotEmpty()) web.loadUrl(playingUrl) else web.reload()
                            }) { Text("重试") }
                        }
                    }
                    AndroidView(
                        factory = { web },
                        modifier = Modifier.weight(1f).fillMaxWidth(),
                    )
                    if (title.isNotBlank()) Text(title, maxLines = 1, style = MaterialTheme.typography.labelMedium)
                    if (duration.isFinite() && duration > 0) {
                        Slider(
                            value = position.coerceIn(0f, duration),
                            onValueChange = { value ->
                                position = value
                                web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.currentTime=$value)", null)
                            },
                            valueRange = 0f..duration,
                        )
                    }
                }
            }
            // B 站 HTML5 视频全屏承载容器（挂载 WebChromeClient.onShowCustomView 返回的视图）
            customFullscreenView?.let { fsView ->
                AndroidView(
                    factory = { ctx ->
                        FrameLayout(ctx).apply {
                            setBackgroundColor(android.graphics.Color.BLACK)
                            (fsView.parent as? ViewGroup)?.removeView(fsView)
                            addView(
                                fsView,
                                FrameLayout.LayoutParams(
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                ),
                            )
                        }
                    },
                    modifier = Modifier.fillMaxSize().background(Color.Black),
                )
            }
        }
    }
}
