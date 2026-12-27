package com.yorushika.player.playback

import android.os.Bundle
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.playbackFormatLabel
import com.yorushika.player.data.AndroidKeystoreCredentialStore
import com.yorushika.player.data.AudioFileCache
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.data.audioAccessible
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.ForwardingPlayer
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.CommandButton
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.yorushika.player.R

@OptIn(UnstableApi::class)
class YorushikaPlaybackService : MediaSessionService() {
    private var mediaSession: MediaSession? = null
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val handler = Handler(Looper.getMainLooper())
    private val skipMutex = Mutex()
    private lateinit var playerController: PlayerController
    private var seekStallRecoveryJob: Job? = null
    private var seekStallRetriedForTargetMs = -1L
    private var floatingLyricsOverlay: FloatingLyricsOverlay? = null

    private fun runOnMain(action: () -> Unit) {
        if (!serviceScope.isActive) return
        if (Looper.myLooper() == Looper.getMainLooper()) action()
        else handler.post { if (serviceScope.isActive) action() }
    }

    override fun onCreate() {
        super.onCreate()
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        val exoPlayer = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        fun startOnPlayer(mc: ExoPlayer, track: MediaTrack, startPositionMs: Long = 0L, streamUrlOverride: String? = null,
                          autoPlay: Boolean = true) {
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
            mc.playWhenReady = autoPlay
            mc.prepare()
        }

        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) {
                loadAndPlay(track, streamUrlOverride = null, startPositionMs = 0L)
            }

            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) {
                runOnMain {
                    seekStallRecoveryJob?.cancel()
                    val mc = exoPlayer
                    startOnPlayer(mc, track, startPositionMs, streamUrlOverride)
                }
            }

            override fun replaceStream(track: MediaTrack, url: String, positionMs: Long, playing: Boolean) {
                runOnMain {
                    if (playerController.state.value.currentTrackId != track.id) return@runOnMain
                    seekStallRecoveryJob?.cancel()
                    startOnPlayer(exoPlayer, track, positionMs, url, autoPlay = playing)
                }
            }

            override fun setPlaying(playing: Boolean) {
                runOnMain {
                    if (!playing) seekStallRecoveryJob?.cancel()
                    val mc = exoPlayer
                    if (playing) {
                        if (mc.mediaItemCount == 0 ||
                            mc.currentMediaItem?.mediaId != playerController.state.value.currentTrackId) {
                            val restored = playerController.state.value.currentTrack
                            val resumePos = playerController.state.value.positionMs
                            if (restored != null) {
                                if (restored.uri.startsWith("online://")) {
                                    serviceScope.launch(Dispatchers.IO) {
                                        playerController.playTrack(
                                            trackId = restored.id,
                                            queue = playerController.state.value.queueIds.ifEmpty { null },
                                            startPositionMs = resumePos,
                                        )
                                    }
                                } else {
                                    startOnPlayer(mc, restored, resumePos)
                                }
                                return@runOnMain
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
                runOnMain {
                    val mc = exoPlayer
                    mc.seekTo(positionMs)
                    seekStallRecoveryJob?.cancel()
                    val currentState = playerController.state.value
                    val isOnline = currentState.activeOnlinePlatform != null ||
                        currentState.currentTrack?.uri?.startsWith("online://") == true
                    if (isOnline && currentState.isPlaying) {
                        val gen = playerController.currentLoadGeneration()
                        if (seekStallRetriedForTargetMs != positionMs) {
                            seekStallRecoveryJob = serviceScope.launch {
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
                runOnMain {
                    exoPlayer.volume = volume.coerceIn(0f, 1f)
                }
            }
        }
        val repository = SqlitePlayerRepository(applicationContext)
        val credentialStore = AndroidKeystoreCredentialStore(applicationContext)
        val audioCache = AudioFileCache(File(cacheDir, "audio_cache"))
        playerController = PlayerController(
            repository = repository,
            engine = engine,
            credentialStore = credentialStore,
            audioFileCache = audioCache,
        )

        serviceScope.launch(Dispatchers.IO) {
            playerController.recheckMissingFiles { audioAccessible(it.uri) }
        }

        exoPlayer.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_READY) {
                    seekStallRecoveryJob?.cancel()
                    seekStallRetriedForTargetMs = -1L
                }
                if (playbackState == Player.STATE_ENDED && exoPlayer.playWhenReady &&
                    exoPlayer.playbackSuppressionReason == Player.PLAYBACK_SUPPRESSION_REASON_NONE) {
                    val endedId = exoPlayer.currentMediaItem?.mediaId?.takeIf { it.isNotBlank() } ?: return
                    val generation = playerController.currentLoadGeneration()
                    // Interrupted playback and prematurely ended streams must retain their queue position.
                    if (exoPlayer.duration > 0 && exoPlayer.currentPosition + 1500 < exoPlayer.duration) {
                        playerController.syncPlaybackProgress(exoPlayer.currentPosition, exoPlayer.duration, false)
                        return
                    }
                    serviceScope.launch(Dispatchers.IO) {
                        skipMutex.withLock { playerController.onTrackEnded(endedId, generation) }
                    }
                }
            }
        })

        // Queue switching is managed by PlayerController while ExoPlayer holds the active item;
        // expose next/previous commands so lockscreen, notification, and Bluetooth controls work in background.
        val sessionPlayer = object : ForwardingPlayer(exoPlayer) {
            override fun getAvailableCommands(): Player.Commands {
                return super.getAvailableCommands().buildUpon()
                    .add(Player.COMMAND_SEEK_TO_NEXT)
                    .add(Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM)
                    .add(Player.COMMAND_SEEK_TO_PREVIOUS)
                    .add(Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM)
                    .build()
            }

            override fun isCommandAvailable(command: Int): Boolean {
                return when (command) {
                    Player.COMMAND_SEEK_TO_NEXT,
                    Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
                    Player.COMMAND_SEEK_TO_PREVIOUS,
                    Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM -> true
                    else -> super.isCommandAvailable(command)
                }
            }

            override fun hasNextMediaItem(): Boolean = true

            override fun hasPreviousMediaItem(): Boolean = true

            override fun seekToNext() {
                dispatchMediaAction(ACTION_SKIP_NEXT)
            }

            override fun seekToNextMediaItem() {
                dispatchMediaAction(ACTION_SKIP_NEXT)
            }

            override fun seekToPrevious() {
                dispatchMediaAction(ACTION_SKIP_PREVIOUS)
            }

            override fun seekToPreviousMediaItem() {
                dispatchMediaAction(ACTION_SKIP_PREVIOUS)
            }
        }

        val callback = object : MediaSession.Callback {
            override fun onConnect(
                session: MediaSession,
                controller: MediaSession.ControllerInfo,
            ): MediaSession.ConnectionResult {
                val sessionCommands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon()
                if (controller.isTrusted || controller.packageName == packageName) {
                    sessionCommands.add(SessionCommand(ACTION_TOGGLE_LIKE, Bundle.EMPTY))
                        .add(SessionCommand(ACTION_TOGGLE_LYRICS, Bundle.EMPTY))
                }
                return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                    .setAvailableSessionCommands(sessionCommands.build())
                    .build()
            }

            override fun onCustomCommand(
                session: MediaSession,
                controller: MediaSession.ControllerInfo,
                customCommand: SessionCommand,
                args: Bundle,
            ): ListenableFuture<SessionResult> {
                val result = when {
                    !controller.isTrusted && controller.packageName != packageName -> SessionResult.RESULT_ERROR_PERMISSION_DENIED
                    customCommand.customAction !in setOf(ACTION_TOGGLE_LIKE, ACTION_TOGGLE_LYRICS) -> SessionResult.RESULT_ERROR_NOT_SUPPORTED
                    dispatchMediaAction(customCommand.customAction) -> SessionResult.RESULT_SUCCESS
                    else -> SessionResult.RESULT_ERROR_INVALID_STATE
                }
                return Futures.immediateFuture(SessionResult(result))
            }
        }

        val state = playerController.state.value
        mediaSession = MediaSession.Builder(this, sessionPlayer)
            .setCallback(callback)
            .setCustomLayout(buildCustomButtons(state.currentTrack?.liked == true, state.creative.desktopLyricsEnabled, state.creative.desktopLyricsLocked, state.appLanguage))
            .build()
        activeInstance = this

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
        serviceScope.launch {
            var lastItem: MediaItem? = null
            var lastFormat: androidx.media3.common.Format? = null
            while (isActive) {
                if (exoPlayer.mediaItemCount > 0 &&
                    exoPlayer.currentMediaItem?.mediaId == playerController.state.value.currentTrackId) {
                    val item = exoPlayer.currentMediaItem
                    val format = exoPlayer.audioFormat.takeIf { exoPlayer.playbackState == Player.STATE_READY }
                    if (item != null && (lastItem !== item || lastFormat != format)) {
                        lastItem = item
                        lastFormat = format
                        playerController.syncPlaybackFormat(item.mediaId, format?.let {
                            playbackFormatLabel(it.sampleMimeType, it.sampleRate, it.averageBitrate)
                        })
                    }
                    playerController.syncPlaybackProgress(
                        positionMs = exoPlayer.currentPosition,
                        durationMs = exoPlayer.duration.coerceAtLeast(0L),
                        isPlaying = exoPlayer.isPlaying,
                    )
                }
                floatingLyricsOverlay?.render(resolveFloatingLyricSnapshot(playerController.state.value))
                delay(500L)
            }
        }
        serviceScope.launch {
            while (isActive) {
                delay(2500L)
                withContext(Dispatchers.IO) { playerController.pollRoom() }
            }
        }
        serviceScope.launch {
            playerController.state.map {
                it.appLanguage to Triple(it.currentTrack?.liked == true, it.creative.desktopLyricsEnabled, it.creative.desktopLyricsLocked)
            }.distinctUntilChanged().collect { (language, flags) ->
                val (liked, enabled, locked) = flags
                mediaSession?.setCustomLayout(buildCustomButtons(liked, enabled, locked, language))
            }
        }
        serviceScope.launch {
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

    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

    internal fun dispatchMediaAction(action: String): Boolean {
        if (!serviceScope.isActive || !::playerController.isInitialized) return false
        when (action) {
            ACTION_SKIP_NEXT, ACTION_SKIP_PREVIOUS -> serviceScope.launch(Dispatchers.IO) {
                skipMutex.withLock {
                    if (action == ACTION_SKIP_NEXT) playerController.skipNext() else playerController.skipPrevious()
                }
            }
            ACTION_TOGGLE_LIKE -> {
                val id = playerController.state.value.currentTrackId ?: return false
                playerController.toggleLike(id)
            }
            ACTION_TOGGLE_LYRICS -> {
                val creative = playerController.state.value.creative
                when {
                    creative.desktopLyricsLocked -> playerController.updateCreative { it.copy(desktopLyricsLocked = false) }
                    creative.desktopLyricsEnabled -> playerController.updateCreative { it.copy(desktopLyricsEnabled = false, desktopLyricsLocked = false) }
                    canDrawFloatingLyrics(applicationContext) -> playerController.updateCreative { it.copy(desktopLyricsEnabled = true, desktopLyricsLocked = false) }
                    else -> return false
                }
            }
            else -> return false
        }
        return true
    }

    override fun onDestroy() {
        if (activeInstance === this) activeInstance = null
        serviceScope.cancel()
        handler.removeCallbacksAndMessages(null)
        floatingLyricsOverlay?.hide()
        floatingLyricsOverlay = null
        mediaSession?.run {
            player.release()
            release()
        }
        mediaSession = null
        super.onDestroy()
    }

    companion object {
        const val ACTION_TOGGLE_LIKE = "com.yorushika.player.action.TOGGLE_LIKE"
        const val ACTION_TOGGLE_LYRICS = "com.yorushika.player.action.TOGGLE_LYRICS"
        const val ACTION_SKIP_NEXT = "com.yorushika.player.action.SKIP_NEXT"
        const val ACTION_SKIP_PREVIOUS = "com.yorushika.player.action.SKIP_PREVIOUS"

        @Volatile
        private var activeInstance: YorushikaPlaybackService? = null

        internal fun controllerForActivity(): PlayerController? = activeInstance?.playerController

        private fun buildCustomButtons(
            liked: Boolean,
            lyricsEnabled: Boolean,
            lyricsLocked: Boolean,
            language: AppLanguage,
        ): ImmutableList<CommandButton> {
            val strings = AppStringsCatalog.forLanguage(language)
            val likeButton = CommandButton.Builder()
                .setDisplayName(if (liked) strings.unlike else strings.like)
                .setIconResId(if (liked) R.drawable.ic_media_heart_filled else R.drawable.ic_media_heart_outline)
                .setSessionCommand(SessionCommand(ACTION_TOGGLE_LIKE, Bundle.EMPTY))
                .build()

            val lyricsLabel = when {
                lyricsLocked -> strings.studio.desktopLyricsUnlock
                lyricsEnabled -> strings.studio.desktopLyricsHide
                else -> strings.studio.desktopLyricsShow
            }
            val lyricsIcon = if (lyricsLocked) R.drawable.ic_media_lyrics_locked else R.drawable.ic_media_lyrics
            val lyricsButton = CommandButton.Builder()
                .setDisplayName(lyricsLabel)
                .setIconResId(lyricsIcon)
                .setSessionCommand(SessionCommand(ACTION_TOGGLE_LYRICS, Bundle.EMPTY))
                .build()

            return ImmutableList.of(likeButton, lyricsButton)
        }
    }
}
