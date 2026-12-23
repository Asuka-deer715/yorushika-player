package com.yorushika.player

import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.AppLanguage
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LyricCardRenderer
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.ui.theme.coverDrawableForKey
import java.io.File
import java.io.FileOutputStream
import com.yorushika.player.data.saveCroppedSquareImage
import com.yorushika.player.data.scanAudioDocumentTree
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.playback.YorushikaPlaybackService
import com.yorushika.player.ui.YorushikaApp
import com.yorushika.player.ui.components.RemoteCoverCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var mediaControllerFuture: ListenableFuture<MediaController>? = null
    private var pendingLyricTrackType: LyricTrackType = LyricTrackType.ORIGINAL
    private var pendingMvLyricsId: String? = null
    private var connectedController by mutableStateOf<PlayerController?>(null)
    private var connectionFailed by mutableStateOf(false)
    private val pendingControllerActions = mutableListOf<(PlayerController) -> Unit>()

    private fun withPlayerController(action: (PlayerController) -> Unit) {
        val controller = connectedController
        if (controller != null) action(controller) else pendingControllerActions.add(action)
    }

    private val audioPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        val imported = uris.map { uri ->
            runCatching {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            resolveDisplayName(uri) to uri.toString()
        }
        withPlayerController { it.importTracks(imported) }
    }

    private val lyricsPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        val text = runCatching {
            contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
        }.getOrNull() ?: return@registerForActivityResult
        val mvId = pendingMvLyricsId
        pendingMvLyricsId = null
        val type = pendingLyricTrackType
        withPlayerController { controller ->
            if (mvId != null) controller.importLyricsForMv(mvId, text, type)
            else controller.importLyricsForCurrent(text, type)
        }
    }

    private val galleryPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        val imported = uris.map { uri ->
            runCatching {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            resolveDisplayName(uri) to uri.toString()
        }
        withPlayerController { it.importGalleryImages(imported) }
    }

    private val mvPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        val imported = uris.map { uri ->
            runCatching {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            resolveDisplayName(uri) to uri.toString()
        }
        withPlayerController { it.importMvVideos(imported) }
    }

    private val folderPicker = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { treeUri ->
        if (treeUri == null) return@registerForActivityResult
        runCatching {
            contentResolver.takePersistableUriPermission(treeUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        withPlayerController { controller ->
            controller.setFolderScanning(true)
            lifecycleScope.launch(Dispatchers.IO) {
                val scan = scanAudioDocumentTree(treeUri)
                val newIds = controller.importScannedFolder(scan.files, scan.failedFolders)
                if (newIds.isNotEmpty()) controller.autoEnrichTracks(newIds)
            }
        }
    }

    private val avatarPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        lifecycleScope.launch(Dispatchers.IO) {
            val saved = saveCroppedSquareImage(uri, "user_avatar_${System.currentTimeMillis()}.jpg", maxSizePx = 512)
            if (!saved.isNullOrBlank()) {
                kotlinx.coroutines.withContext(Dispatchers.Main) { withPlayerController { it.setUserAvatar(saved) } }
            }
        }
    }

    private val homeCoverPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        lifecycleScope.launch(Dispatchers.IO) {
            val saved = uris.mapNotNull { uri ->
                val path = saveCroppedSquareImage(uri, "hc_${System.currentTimeMillis()}_${uri.hashCode()}.jpg", maxSizePx = 720)
                if (path != null) path to resolveDisplayName(uri).substringBeforeLast('.') else null
            }
            if (saved.isNotEmpty()) {
                kotlinx.coroutines.withContext(Dispatchers.Main) { withPlayerController { it.addCustomHomeCovers(saved) } }
            }
        }
    }

    private fun connectPlayback() {
        mediaControllerFuture?.let { MediaController.releaseFuture(it) }
        connectionFailed = false
        val token = SessionToken(this, ComponentName(this, YorushikaPlaybackService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        mediaControllerFuture = future
        future.addListener({
            if (!isDestroyed && mediaControllerFuture === future) {
                val controller = runCatching { future.get() }.getOrNull()
                    ?.let { YorushikaPlaybackService.controllerForActivity() }
                if (controller != null) {
                    connectedController = controller
                    pendingControllerActions.forEach { it(controller) }
                    pendingControllerActions.clear()
                } else {
                    connectionFailed = true
                }
            }
        }, ContextCompat.getMainExecutor(this))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        connectPlayback()

        setContent {
            val controller = connectedController
            if (controller == null) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    if (connectionFailed) {
                        val locale = resources.configuration.locales[0]
                        val language = when (locale.language) {
                            "zh" -> if (locale.country in listOf("TW", "HK", "MO")) AppLanguage.ZH_TW else AppLanguage.ZH_CN
                            "ja" -> AppLanguage.JA
                            else -> AppLanguage.EN
                        }
                        val strings = AppStringsCatalog.forLanguage(language)
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(strings.studio.playbackConnectionFailed)
                            TextButton(onClick = ::connectPlayback) { Text(strings.studio.reload) }
                        }
                    } else {
                        CircularProgressIndicator()
                    }
                }
                return@setContent
            }
            YorushikaApp(
                controller = controller,
                onRequestImportAudio = { audioPicker.launch(arrayOf("audio/*")) },
                onRequestImportFolder = { folderPicker.launch(null) },
                onRequestPickAvatar = { avatarPicker.launch(arrayOf("image/*")) },
                onRequestPickHomeCovers = { homeCoverPicker.launch(arrayOf("image/*")) },
                onRequestImportLyrics = { trackType ->
                    pendingMvLyricsId = null
                    pendingLyricTrackType = trackType
                    lyricsPicker.launch(arrayOf("text/*", "application/octet-stream"))
                },
                onRequestImportMvLyrics = { mvId, trackType ->
                    pendingMvLyricsId = mvId
                    pendingLyricTrackType = trackType
                    lyricsPicker.launch(arrayOf("text/*", "application/octet-stream"))
                },
                onRequestImportGalleryImage = { galleryPicker.launch(arrayOf("image/*")) },
                onRequestImportMv = { mvPicker.launch(arrayOf("video/*")) },
                onExportLyricCard = { lines ->
                    val current = controller.state.value.currentTrack ?: return@YorushikaApp
                    val preset = controller.state.value.themePreset
                    lifecycleScope.launch(Dispatchers.IO) {
                        val release = current.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
                        val cover = current.coverUrl.takeIf { it.startsWith("http") }
                            ?.let { RemoteCoverCache.loadSync(this@MainActivity, it, maxSizePx = 640) }
                            ?: BitmapFactory.decodeResource(resources, coverDrawableForKey(release?.coverKey))
                        val card = LyricCardRenderer.renderCard(
                            trackTitle = current.title,
                            artist = current.artist,
                            lines = lines,
                            preset = preset,
                            coverBitmap = cover,
                        )
                        val outDir = File(getExternalFilesDir(null) ?: filesDir, "lyric-cards").apply { mkdirs() }
                        val outFile = File(outDir, "yorushika-card-${System.currentTimeMillis()}.png")
                        val saved = runCatching {
                            FileOutputStream(outFile).use { card.compress(Bitmap.CompressFormat.PNG, 100, it) }
                        }.isSuccess
                        card.recycle()
                        controller.notifyStatus(
                            if (saved) "已导出歌词分享卡：${outFile.name}" else "歌词分享卡导出失败",
                        )
                    }
                },
                asyncNetwork = true,
            )
        }
    }

    private fun resolveDisplayName(uri: Uri): String {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (index >= 0) {
                    val value = cursor.getString(index)
                    if (!value.isNullOrBlank()) return value
                }
            }
        }
        return uri.lastPathSegment ?: "track"
    }

    override fun onDestroy() {
        mediaControllerFuture?.let { MediaController.releaseFuture(it) }
        mediaControllerFuture = null
        pendingControllerActions.clear()
        super.onDestroy()
    }
}
