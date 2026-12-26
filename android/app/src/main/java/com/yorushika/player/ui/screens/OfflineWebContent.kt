package com.yorushika.player.ui.screens

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import com.yorushika.player.R
import java.io.ByteArrayInputStream

/**
 * Serves the two bundled renderers on a synthetic HTTPS origin. Every URL is
 * resolved against the fixed asset set, including subresources; nothing falls
 * through to the network or the application's private file system.
 */
internal enum class OfflineRenderer(val entry: String, val files: Set<String>) {
    CARD(
        "card-generator/index.html",
        setOf("card-generator/index.html", "card-generator/lyrics4u.bundle.js"),
    ),
    INKFLOW(
        "scenes/inkflow.html",
        setOf("scenes/inkflow.html", "scenes/inkflow-theme.css", "scenes/inkflow-mobile.js", "scenes/inkflow.bundle.js"),
    );

    val entryUrl: String get() = "$ORIGIN/assets/$entry"

    companion object {
        const val ORIGIN = "https://appassets.androidplatform.net"
        private const val HOST = "appassets.androidplatform.net"
        // 复用 res/font 中的源流明朝/源云明朝 .otf，避免在 assets/fonts 再存一份 22MB 的 .woff2 重复副本
        private val sharedFontRes = mapOf(
            "fonts/gen_ryu_min_bold.otf" to R.font.gen_ryu_min_bold,
            "fonts/gen_wan_min_regular.otf" to R.font.gen_wan_min_regular,
        )
    }

    fun assetFor(uri: Uri): String? {
        if (uri.scheme != "https" || uri.host != HOST || uri.userInfo != null ||
            uri.port != -1 || uri.query != null || uri.fragment != null) return null
        val path = uri.encodedPath ?: return null
        if (!path.startsWith("/assets/")) return null
        val asset = path.removePrefix("/assets/")
        return asset.takeIf { it in files || it in sharedFontRes }
    }

    fun fontResFor(asset: String): Int? = sharedFontRes[asset]
}

private const val OFFLINE_CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; " +
    "style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; " +
    "connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

@Suppress("DEPRECATION")
internal fun WebView.configureOfflineAccess(domStorage: Boolean) {
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = domStorage
    settings.allowFileAccess = false
    settings.allowContentAccess = false
    settings.allowFileAccessFromFileURLs = false
    settings.allowUniversalAccessFromFileURLs = false
    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
    settings.cacheMode = WebSettings.LOAD_NO_CACHE
}

internal class OfflineRendererClient(
    private val context: Context,
    private val renderer: OfflineRenderer,
    private val onReady: () -> Unit = {},
    private val onError: () -> Unit = {},
) : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
        !request.isForMainFrame || renderer.assetFor(request.url) != renderer.entry

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
        val asset = renderer.assetFor(request.url) ?: return denied()
        if (request.method != "GET") return denied()
        val type = when {
            asset.endsWith(".html") -> "text/html"
            asset.endsWith(".css") -> "text/css"
            asset.endsWith(".js") -> "application/javascript"
            asset.endsWith(".otf") -> "font/otf"
            asset.endsWith(".woff2") -> "font/woff2"
            else -> return denied()
        }
        val fontResId = renderer.fontResFor(asset)
        val input = runCatching {
            if (fontResId != null) context.resources.openRawResource(fontResId)
            else context.assets.open(asset)
        }.getOrNull() ?: return denied()
        return WebResourceResponse(type, if (type.startsWith("font/")) null else "UTF-8", 200, "OK",
            mapOf("Content-Security-Policy" to OFFLINE_CSP, "X-Content-Type-Options" to "nosniff"), input)
    }

    override fun onPageFinished(view: WebView, url: String?) {
        if (url == renderer.entryUrl) onReady()
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (request.isForMainFrame) onError()
    }

    private fun denied() = WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
        mapOf("Content-Security-Policy" to "default-src 'none'"), ByteArrayInputStream(ByteArray(0)))
}
