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
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.ui.theme.coverDrawableForKey
import java.io.File
import java.io.FileOutputStream
import com.yorushika.player.data.AndroidKeystoreCredentialStore
import com.yorushika.player.data.AudioFileCache
import com.yorushika.player.data.audioAccessible
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.data.saveCroppedSquareImage
import com.yorushika.player.data.scanAudioDocumentTree
import com.yorushika.player.playback.FloatingLyricsOverlay
import com.yorushika.player.playback.PlaybackEngine
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.playback.YorushikaPlaybackService
import com.yorushika.player.playback.canDrawFloatingLyrics
import com.yorushika.player.playback.resolveFloatingLyricSnapshot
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
    private var pendingLyricTrackType: LyricTrackType = LyricTrackType.ORIGINAL
    private var pendingMvLyricsId: String? = null
    private var seekStallRecoveryJob: Job? = null
    private var seekStallRetriedForTargetMs: Long = -1L
    private var floatingLyricsOverlay: FloatingLyricsOverlay? = null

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
        val mvId = pendingMvLyricsId
        pendingMvLyricsId = null
        if (mvId != null) {
            playerController.importLyricsForMv(mvId, text, pendingLyricTrackType)
        } else {
            playerController.importLyricsForCurrent(text, pendingLyricTrackType)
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
        playerController.importGalleryImages(imported)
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

    private val folderPicker = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { treeUri ->
        if (treeUri == null) return@registerForActivityResult
        runCatching {
            contentResolver.takePersistableUriPermission(treeUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        playerController.setFolderScanning(true)
        lifecycleScope.launch(Dispatchers.IO) {
            val scan = scanAudioDocumentTree(treeUri)
            val newIds = playerController.importScannedFolder(scan.files, scan.failedFolders)
            if (newIds.isNotEmpty()) {
                playerController.autoEnrichTracks(newIds)
            }
        }
    }

    private val avatarPicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@registerForActivityResult
        lifecycleScope.launch(Dispatchers.IO) {
            val saved = saveCroppedSquareImage(uri, "user_avatar_${System.currentTimeMillis()}.jpg", maxSizePx = 512)
            if (!saved.isNullOrBlank()) {
                playerController.setUserAvatar(saved)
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
                playerController.addCustomHomeCovers(saved)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val repository = SqlitePlayerRepository(this)
        var pendingTrackToPlay: Pair<MediaTrack, Long>? = null

        fun startOnController(mc: MediaController, track: MediaTrack, startPositionMs: Long = 0L, streamUrlOverride: String? = null) {
            val effectiveUri = streamUrlOverride?.takeIf { it.isNotBlank() } ?: track.uri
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
                .setMediaId(track.id)
                .setUri(effectiveUri)
                .setMediaMetadata(metaBuilder.build())
                .build()
            mc.volume = playerController.state.value.effectiveVolume
            mc.setMediaItem(item)
            if (startPositionMs > 0L) mc.seekTo(startPositionMs)
            mc.prepare()
            mc.play()
        }

        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) {
                loadAndPlay(track, streamUrlOverride = null, startPositionMs = 0L)
            }

            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) {
                runOnUiThread {
                    seekStallRecoveryJob?.cancel()
                    val mc = mediaController
                    if (mc == null) {
                        val effectiveTrack = if (streamUrlOverride != null) track.copy(uri = streamUrlOverride) else track
                        pendingTrackToPlay = effectiveTrack to startPositionMs
                        return@runOnUiThread
                    }
                    startOnController(mc, track, startPositionMs, streamUrlOverride)
                }
            }

            override fun setPlaying(playing: Boolean) {
                runOnUiThread {
                    if (!playing) seekStallRecoveryJob?.cancel()
                    val mc = mediaController ?: return@runOnUiThread
                    if (playing) {
                        if (mc.mediaItemCount == 0 ||
                            mc.currentMediaItem?.mediaId != playerController.state.value.currentTrackId) {
                            val restored = playerController.state.value.currentTrack
                            val resumePos = playerController.state.value.positionMs
                            if (restored != null) {
                                if (restored.uri.startsWith("online://")) {
                                    lifecycleScope.launch(Dispatchers.IO) {
                                        playerController.playTrack(
                                            trackId = restored.id,
                                            queue = playerController.state.value.queueIds.ifEmpty { null },
                                            startPositionMs = resumePos,
                                        )
                                    }
                                } else {
                                    startOnController(mc, restored, resumePos)
                                }
                                return@runOnUiThread
                            }
                        }
                        mc.volume = playerController.state.value.effectiveVolume
                        if (mc.playbackState == Player.STATE_ENDED && mc.duration > 0 &&
                            playerController.state.value.positionMs + 1500 < mc.duration) {
                            mc.seekTo(playerController.state.value.positionMs)
                            mc.prepare()
                        }
                        mc.play()
                    } else {
                        mc.pause()
                    }
                }
            }

            override fun seekTo(positionMs: Long) {
                runOnUiThread {
                    val mc = mediaController ?: return@runOnUiThread
                    mc.seekTo(positionMs)
                    seekStallRecoveryJob?.cancel()
                    val currentState = playerController.state.value
                    val isOnline = currentState.activeOnlinePlatform != null ||
                        currentState.currentTrack?.uri?.startsWith("online://") == true
                    if (isOnline && currentState.isPlaying) {
                        val gen = playerController.currentLoadGeneration()
                        if (seekStallRetriedForTargetMs != positionMs) {
                            seekStallRecoveryJob = lifecycleScope.launch {
                                val startPos = mc.currentPosition
                                delay(20_000L)
                                val stillSame = playerController.currentLoadGeneration() == gen &&
                                    playerController.state.value.isPlaying && mc.playWhenReady &&
                                    mc.playbackSuppressionReason == Player.PLAYBACK_SUPPRESSION_REASON_NONE
                                val stalled = mc.playbackState == Player.STATE_BUFFERING ||
                                    (mc.currentPosition == startPos && !mc.isPlaying)
                                if (stillSame && stalled) {
                                    seekStallRetriedForTargetMs = positionMs
                                    launch(Dispatchers.IO) {
                                        playerController.reloadCurrentOnlineTrackAt(positionMs)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            override fun setVolume(volume: Float) {
                runOnUiThread {
                    mediaController?.volume = volume.coerceIn(0f, 1f)
                }
            }
        }
        val credentialStore = AndroidKeystoreCredentialStore(this)
        val audioCache = AudioFileCache(File(cacheDir, "audio_cache"))
        playerController = PlayerController(
            repository = repository,
            engine = engine,
            credentialStore = credentialStore,
            audioFileCache = audioCache,
        )

        lifecycleScope.launch(Dispatchers.IO) {
            playerController.recheckMissingFiles { audioAccessible(it.uri) }
        }

        val token = SessionToken(this, ComponentName(this, YorushikaPlaybackService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        mediaControllerFuture = future
        future.addListener({
            val mc = runCatching { future.get() }.getOrNull()
            mediaController = mc
            if (mc != null) {
                mc.addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (playbackState == Player.STATE_READY) {
                            seekStallRecoveryJob?.cancel()
                            seekStallRetriedForTargetMs = -1L
                        }
                        if (playbackState == Player.STATE_ENDED &&
                            mc.playbackSuppressionReason == Player.PLAYBACK_SUPPRESSION_REASON_NONE) {
                            val endedId = mc.currentMediaItem?.mediaId?.takeIf { it.isNotBlank() } ?: return
                            val generation = playerController.currentLoadGeneration()
                            // Interruption or a prematurely ended network stream is not a genuine track end.
                            if (mc.duration > 0 && mc.currentPosition + 1500 < mc.duration) {
                                playerController.syncPlaybackProgress(mc.currentPosition, mc.duration, false)
                                return
                            }
                            lifecycleScope.launch(Dispatchers.IO) {
                                playerController.onTrackEnded(endedId, generation)
                            }
                        }
                    }
                })
                mc.volume = playerController.state.value.effectiveVolume
                val pending = pendingTrackToPlay
                if (pending != null) {
                    pendingTrackToPlay = null
                    startOnController(mc, pending.first, pending.second)
                } else {
                    mc.currentMediaItem?.mediaId?.takeIf { it.isNotBlank() }?.let { id ->
                        playerController.attachActivePlayback(id, mc.currentPosition, mc.duration, mc.isPlaying)
                    }
                }
            }
        }, ContextCompat.getMainExecutor(this))

        lifecycleScope.launch {
            while (isActive) {
                mediaController?.let { mc ->
                    if (mc.mediaItemCount > 0 &&
                        mc.currentMediaItem?.mediaId == playerController.state.value.currentTrackId) {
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

        floatingLyricsOverlay = FloatingLyricsOverlay(
            context = applicationContext,
            onToggleLock = {
                playerController.updateCreative { it.copy(desktopLyricsLocked = !it.desktopLyricsLocked) }
            },
            onDismiss = {
                playerController.updateCreative {
                    it.copy(desktopLyricsEnabled = false, desktopLyricsLocked = false)
                }
            },
            onPositionChanged = { ratio ->
                playerController.updateCreative { it.copy(desktopLyricsYRatio = ratio) }
            },
        )
        YorushikaPlaybackService.onMediaAction = { action ->
            runOnUiThread {
                when (action) {
                    YorushikaPlaybackService.ACTION_SKIP_NEXT -> {
                        lifecycleScope.launch(Dispatchers.IO) {
                            playerController.skipNext()
                        }
                    }
                    YorushikaPlaybackService.ACTION_SKIP_PREVIOUS -> {
                        lifecycleScope.launch(Dispatchers.IO) {
                            playerController.skipPrevious()
                        }
                    }
                    YorushikaPlaybackService.ACTION_TOGGLE_LIKE -> {
                        playerController.state.value.currentTrackId?.let { playerController.toggleLike(it) }
                    }
                    YorushikaPlaybackService.ACTION_TOGGLE_LYRICS -> {
                        val c = playerController.state.value.creative
                        when {
                            c.desktopLyricsLocked -> {
                                playerController.updateCreative { it.copy(desktopLyricsLocked = false) }
                            }
                            c.desktopLyricsEnabled -> {
                                playerController.updateCreative {
                                    it.copy(desktopLyricsEnabled = false, desktopLyricsLocked = false)
                                }
                            }
                            canDrawFloatingLyrics(applicationContext) -> {
                                playerController.updateCreative {
                                    it.copy(desktopLyricsEnabled = true, desktopLyricsLocked = false)
                                }
                            }
                        }
                    }
                }
            }
        }
        lifecycleScope.launch {
            playerController.state
                .map { Triple(it.currentTrack?.liked == true, it.creative.desktopLyricsEnabled, it.creative.desktopLyricsLocked) }
                .distinctUntilChanged()
                .collect { (liked, enabled, locked) ->
                    YorushikaPlaybackService.syncCustomButtons(liked, enabled, locked)
                }
        }

        lifecycleScope.launch {
            playerController.state
                .map { resolveFloatingLyricSnapshot(it) }
                .distinctUntilChanged()
                .collect { snapshot ->
                    floatingLyricsOverlay?.render(snapshot)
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
        YorushikaPlaybackService.onMediaAction = null
        floatingLyricsOverlay?.hide()
        floatingLyricsOverlay = null
        mediaControllerFuture?.let { MediaController.releaseFuture(it) }
        mediaControllerFuture = null
        mediaController = null
        super.onDestroy()
    }
}
