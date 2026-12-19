package com.yorushika.player.ui.components

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.yorushika.player.core.OnlinePlatform
import java.io.File
import java.io.FileOutputStream
import java.util.Base64

data class QrSaveLaunchResult(
    val saved: Boolean,
    val launchedApp: Boolean,
)

object QrCodeRenderer {
    fun decodeOrGenerateBitmap(
        qrImageBase64: String,
        qrUrl: String,
        sizePx: Int = 512,
    ): Bitmap? {
        if (qrImageBase64.isNotBlank()) {
            val clean = qrImageBase64.substringAfter("base64,", qrImageBase64).trim()
            val bytes = runCatching { Base64.getDecoder().decode(clean) }.getOrNull()
            if (bytes != null && bytes.isNotEmpty()) {
                val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                if (decoded != null) return decoded
            }
        }
        if (qrUrl.isNotBlank()) {
            return generateQrBitmap(qrUrl, sizePx)
        }
        return null
    }

    fun generateQrBitmap(content: String, sizePx: Int = 512): Bitmap? = runCatching {
        val hints = mapOf(
            EncodeHintType.CHARACTER_SET to "UTF-8",
            EncodeHintType.MARGIN to 2,
        )
        val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
        val pixels = IntArray(sizePx * sizePx)
        for (y in 0 until sizePx) {
            val offset = y * sizePx
            for (x in 0 until sizePx) {
                pixels[offset + x] = if (matrix[x, y]) Color.BLACK else Color.WHITE
            }
        }
        Bitmap.createBitmap(pixels, sizePx, sizePx, Bitmap.Config.ARGB_8888)
    }.getOrNull()

    fun saveQrBitmapToGallery(context: Context, bitmap: Bitmap, platformKey: String): Boolean = runCatching {
        val filename = "yorushika-qr-$platformKey-${System.currentTimeMillis()}.png"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, filename)
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/YorushikaPlayer")
            }
            val uri = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return false
            context.contentResolver.openOutputStream(uri)?.use { out ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            } ?: return false
            true
        } else {
            val dir = File(context.getExternalFilesDir(Environment.DIRECTORY_PICTURES) ?: context.filesDir, "YorushikaPlayer").apply { mkdirs() }
            FileOutputStream(File(dir, filename)).use { out ->
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
            }
            true
        }
    }.getOrDefault(false)

    /**
     * Saves the QR code image into the device Gallery and immediately launches the corresponding
     * official app (NetEase Cloud Music / Mobile QQ / Kugou Music) so single-device users can
     * scan from album and switch right back.
     */
    fun saveQrAndOpenOfficialApp(
        context: Context,
        bitmap: Bitmap,
        platform: OnlinePlatform,
    ): QrSaveLaunchResult {
        val saved = saveQrBitmapToGallery(context, bitmap, platform.name.lowercase())
        val launched = launchOfficialApp(context, platform)
        return QrSaveLaunchResult(saved = saved, launchedApp = launched)
    }

    fun launchOfficialApp(context: Context, platform: OnlinePlatform): Boolean {
        val pm = context.packageManager
        val candidateIntents: List<Intent> = when (platform) {
            OnlinePlatform.NETEASE -> listOfNotNull(
                pm.getLaunchIntentForPackage("com.netease.cloudmusic"),
                Intent(Intent.ACTION_VIEW, Uri.parse("orpheus://")),
            )
            OnlinePlatform.QQ -> listOfNotNull(
                Intent(Intent.ACTION_VIEW, Uri.parse("mqqapi://qrcode/scan_qrcode?version=1&src_type=app")),
                pm.getLaunchIntentForPackage("com.tencent.mobileqq"),
                pm.getLaunchIntentForPackage("com.tencent.tim"),
            )
            OnlinePlatform.KUGOU -> listOfNotNull(
                pm.getLaunchIntentForPackage("com.kugou.android"),
                pm.getLaunchIntentForPackage("com.kugou.android.lite"),
                Intent(Intent.ACTION_VIEW, Uri.parse("kugouURL://")),
            )
        }
        for (intent in candidateIntents) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val resolved = runCatching { pm.resolveActivity(intent, 0) != null }.getOrDefault(false)
            if (resolved) {
                val started = runCatching { context.startActivity(intent) }.isSuccess
                if (started) return true
            }
        }
        return false
    }
}
