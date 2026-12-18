package com.yorushika.player

import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LyricCardRenderer
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.ui.theme.coverDrawableForKey
import java.io.File
import java.io.FileOutputStream
import com.yorushika.player.data.AndroidKeystoreCredentialStore
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.playback.PlaybackEngine
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.playback.YorushikaPlaybackService
import com.yorushika.player.ui.YorushikaApp
import com.yorushika.player.ui.components.RemoteCoverCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var mediaControllerFuture: ListenableFuture<MediaController>? = null
    private var mediaController: MediaController? = null
    private lateinit var playerController: PlayerController

    private val audioPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        val imported = uris.map { uri ->
            runCatching {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            resolveDisplayName(uri) to uri.toString()
        }
        playerController.importTracks(imported)
    }

    private val lyricsPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        val text = runCatching {
            contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
        }.getOrNull() ?: return@registerForActivityResult
        playerController.importLyricsForCurrent(text)
    }

    private val galleryPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        runCatching {
            contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        playerController.importGalleryImage(resolveDisplayName(uri), uri.toString())
    }

    private val mvPicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        val imported = uris.map { uri ->
            runCatching {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            resolveDisplayName(uri) to uri.toString()
        }
        playerController.importMvVideos(imported)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val repository = SqlitePlayerRepository(this)
        var pendingTrackToPlay: Pair<MediaTrack, Long>? = null

        fun startOnController(mc: MediaController, track: MediaTrack, startPositionMs: Long = 0L) {
            val metaBuilder = MediaMetadata.Builder()
                .setTitle(track.title)
                .setArtist(track.artist)
            if (track.album.isNotBlank()) {
                metaBuilder.setAlbumTitle(track.album)
            }
            if (track.coverUrl.startsWith("http://") || track.coverUrl.startsWith("https://")) {
                metaBuilder.setArtworkUri(Uri.parse(track.coverUrl))
            }
            val item = MediaItem.Builder()
                .setUri(track.uri)
                .setMediaMetadata(metaBuilder.build())
                .build()
            mc.setMediaItem(item)
            if (startPositionMs > 0L) mc.seekTo(startPositionMs)
            mc.prepare()
            mc.play()
        }

        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) {
                runOnUiThread {
                    val mc = mediaController
                    if (mc == null) {
                        pendingTrackToPlay = track to 0L
                        return@runOnUiThread
                    }
                    startOnController(mc, track, 0L)
                }
            }

            override fun setPlaying(playing: Boolean) {
                runOnUiThread {
                    val mc = mediaController ?: return@runOnUiThread
                    if (playing) {
                        if (mc.mediaItemCount == 0) {
                            val restored = playerController.state.value.currentTrack
                            if (restored != null) {
                                if (restored.uri.startsWith("online://")) {
                                    lifecycleScope.launch(Dispatchers.IO) {
                                        playerController.playTrack(restored.id)
                                    }
                                } else {
                                    startOnController(mc, restored, playerController.state.value.positionMs)
                                }
                                return@runOnUiThread
                            }
                        }
                        mc.play()
                    } else {
                        mc.pause()
                    }
                }
            }

            override fun seekTo(positionMs: Long) {
                runOnUiThread {
                    mediaController?.seekTo(positionMs)
                }
            }
        }
        val credentialStore = AndroidKeystoreCredentialStore(this)
        playerController = PlayerController(
            repository = repository,
            engine = engine,
            credentialStore = credentialStore,
        )

        val token = SessionToken(this, ComponentName(this, YorushikaPlaybackService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        mediaControllerFuture = future
        future.addListener({
            val mc = runCatching { future.get() }.getOrNull()
            mediaController = mc
            if (mc != null) {
                mc.addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (playbackState == Player.STATE_ENDED) {
                            lifecycleScope.launch(Dispatchers.IO) {
                                playerController.skipNext()
                            }
                        }
                    }
                })
                pendingTrackToPlay?.let { (track, pos) ->
                    pendingTrackToPlay = null
                    startOnController(mc, track, pos)
                }
            }
        }, ContextCompat.getMainExecutor(this))

        lifecycleScope.launch {
            while (isActive) {
                mediaController?.let { mc ->
                    if (mc.mediaItemCount > 0) {
                        playerController.syncPlaybackProgress(
                            positionMs = mc.currentPosition,
                            durationMs = mc.duration.coerceAtLeast(0L),
                            isPlaying = mc.isPlaying,
                        )
                    }
                }
                delay(500L)
            }
        }

        lifecycleScope.launch {
            var sleepJob: Job? = null
            playerController.state
                .map { it.sleepTimerMinutes }
                .distinctUntilChanged()
                .collect { minutes ->
                    sleepJob?.cancel()
                    if (minutes > 0) {
                        sleepJob = launch {
                            delay(minutes * 60_000L)
                            playerController.onSleepTimerExpired()
                        }
                    }
                }
        }

        setContent {
            YorushikaApp(
                controller = playerController,
                onRequestImportAudio = { audioPicker.launch(arrayOf("audio/*")) },
                onRequestImportLyrics = { lyricsPicker.launch(arrayOf("text/*", "application/octet-stream")) },
                onRequestImportGalleryImage = { galleryPicker.launch(arrayOf("image/*")) },
                onRequestImportMv = { mvPicker.launch(arrayOf("video/*")) },
                onExportLyricCard = { lines ->
                    val current = playerController.state.value.currentTrack ?: return@YorushikaApp
                    val preset = playerController.state.value.themePreset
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
                        playerController.notifyStatus(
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
        mediaController = null
        super.onDestroy()
    }
}
