package com.yorushika.player.ui.screens

import android.annotation.SuppressLint
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay

internal fun extractNeteaseEssentialCookie(rawCookie: String?): String? {
    if (rawCookie.isNullOrBlank()) return null
    val keep = setOf("MUSIC_U", "__csrf", "NMTID", "MUSIC_A")
    val map = linkedMapOf<String, String>()
    for (part in rawCookie.split(';')) {
        val idx = part.indexOf('=')
        if (idx <= 0) continue
        val key = part.substring(0, idx).trim()
        val value = part.substring(idx + 1).trim()
        if (key in keep && value.isNotEmpty()) {
            map[key] = value
        }
    }
    if (map["MUSIC_U"].isNullOrBlank()) return null
    return map.entries.joinToString("; ") { (k, v) -> "$k=$v" }
}

/**
 * 对齐 PC 端 netease-web-login.cjs 的网易云官网登录弹窗：
 * 支持手机号验证码 / 密码 / 扫码在官方页面登录，自动读取 MUSIC_U Cookie 后关闭。
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun NeteaseWebLoginDialog(
    onCookieCaptured: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var captured by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    LaunchedEffect(Unit) {
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        while (!captured) {
            delay(1200L)
            val cookie = extractNeteaseEssentialCookie(cm.getCookie("https://music.163.com"))
                ?: extractNeteaseEssentialCookie(cm.getCookie("https://y.music.163.com"))
            if (cookie != null) {
                captured = true
                onCookieCaptured(cookie)
                break
            }
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.let { wv ->
                runCatching {
                    wv.stopLoading()
                    wv.destroy()
                }
            }
            webViewRef = null
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(12.dp),
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surface,
        ) {
            Column(Modifier.fillMaxSize()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("网易云官网登录", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "登录成功后自动同步账号（支持验证码 / 密码 / 扫码）",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    TextButton(onClick = onDismiss) { Text("关闭") }
                }

                AndroidView(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    factory = { ctx ->
                        WebView(ctx).apply {
                            val cm = CookieManager.getInstance()
                            cm.setAcceptCookie(true)
                            cm.setAcceptThirdPartyCookies(this, true)
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.cacheMode = WebSettings.LOAD_DEFAULT
                            settings.userAgentString =
                                "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
                            webChromeClient = WebChromeClient()
                            webViewClient = object : WebViewClient() {
                                override fun shouldOverrideUrlLoading(
                                    view: WebView?,
                                    request: WebResourceRequest?,
                                ): Boolean {
                                    val url = request?.url ?: return false
                                    val host = url.host.orEmpty()
                                    if (url.scheme == "https" && (host.endsWith("163.com") || host.endsWith("126.net"))) {
                                        return false
                                    }
                                    return true
                                }
                            }
                            webViewRef = this
                            loadUrl("https://y.music.163.com/m/login")
                        }
                    },
                )
            }
        }
    }
}
