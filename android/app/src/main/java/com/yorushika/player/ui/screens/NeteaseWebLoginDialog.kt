package com.yorushika.player.ui.screens

import android.annotation.SuppressLint
import android.net.Uri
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
import com.yorushika.player.core.LocalAppStrings
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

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

private val loginCookieOrigins = listOf("https://music.163.com", "https://y.music.163.com")

internal fun isNeteaseLoginUrl(uri: Uri): Boolean {
    val host = uri.host?.lowercase() ?: return false
    return uri.scheme == "https" && uri.userInfo == null && uri.port in listOf(-1, 443) &&
        (host == "music.163.com" || host.endsWith(".music.163.com") ||
            host in setOf("passport.163.com", "reg.163.com", "id.163.com", "account.163.com", "login.163.com"))
}

private fun musicToken(cookie: String): String? = cookie.split(';')
    .map { it.trim() }.firstOrNull { it.startsWith("MUSIC_U=") }?.substringAfter('=')

private fun CookieManager.loginCookies(): List<String> = loginCookieOrigins
    .mapNotNull { extractNeteaseEssentialCookie(getCookie(it)) }

private suspend fun CookieManager.expireLoginCookies() {
    for (origin in loginCookieOrigins) {
        for (name in listOf("MUSIC_U", "MUSIC_A", "__csrf")) {
            for (domain in listOf("", "; Domain=.music.163.com", "; Domain=.163.com")) {
                suspendCancellableCoroutine<Unit> { continuation ->
                    setCookie(origin, "$name=; Max-Age=0; Path=/$domain") {
                        if (continuation.isActive) continuation.resume(Unit)
                    }
                }
            }
        }
    }
    flush()
}

/**
 * 对齐 PC 端 netease-web-login.cjs 的网易云官网登录弹窗：
 * 支持手机号验证码 / 密码 / 扫码在官方页面登录，自动读取 MUSIC_U Cookie 后关闭。
 */
@SuppressLint("SetJavaScriptEnabled")
@Suppress("DEPRECATION")
@Composable
internal fun NeteaseWebLoginDialog(
    onCookieCaptured: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val strings = LocalAppStrings.current
    var captured by remember { mutableStateOf(false) }
    var existingAccountCookie by remember { mutableStateOf<String?>(null) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    fun capture(cookie: String) {
        if (captured) return
        captured = true
        onCookieCaptured(cookie)
    }

    LaunchedEffect(webViewRef) {
        val webView = webViewRef ?: return@LaunchedEffect
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        val oldTokens = cm.loginCookies().mapNotNull(::musicToken).toSet()
        cm.expireLoginCookies()
        webView.loadUrl("https://y.music.163.com/m/login")
        while (!captured) {
            delay(1200L)
            val cookies = cm.loginCookies()
            val fresh = cookies.firstOrNull { musicToken(it) !in oldTokens }
            if (fresh != null) {
                capture(fresh)
                break
            }
            existingAccountCookie = cookies.firstOrNull()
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
                        Text(strings.studio.neteaseWebLogin, style = MaterialTheme.typography.titleMedium)
                        Text(
                            strings.studio.neteaseWebLoginHint,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    TextButton(onClick = onDismiss) { Text(strings.close) }
                }

                existingAccountCookie?.let { cookie ->
                    TextButton(onClick = { capture(cookie) }) { Text(strings.studio.neteaseUseCurrentAccount) }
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
                            settings.allowFileAccess = false
                            settings.allowContentAccess = false
                            settings.allowFileAccessFromFileURLs = false
                            settings.allowUniversalAccessFromFileURLs = false
                            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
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
                                    val navigation = request ?: return true
                                    return navigation.isForMainFrame && !isNeteaseLoginUrl(navigation.url)
                                }
                            }
                            webViewRef = this
                        }
                    },
                )
            }
        }
    }
}
