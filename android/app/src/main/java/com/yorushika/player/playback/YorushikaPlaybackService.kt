package com.yorushika.player.playback

import android.os.Bundle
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

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        val exoPlayer = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build()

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
                onMediaAction?.invoke(ACTION_SKIP_NEXT)
            }

            override fun seekToNextMediaItem() {
                onMediaAction?.invoke(ACTION_SKIP_NEXT)
            }

            override fun seekToPrevious() {
                onMediaAction?.invoke(ACTION_SKIP_PREVIOUS)
            }

            override fun seekToPreviousMediaItem() {
                onMediaAction?.invoke(ACTION_SKIP_PREVIOUS)
            }
        }

        val callback = object : MediaSession.Callback {
            override fun onConnect(
                session: MediaSession,
                controller: MediaSession.ControllerInfo,
            ): MediaSession.ConnectionResult {
                val sessionCommands = MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS
                    .buildUpon()
                    .add(SessionCommand(ACTION_TOGGLE_LIKE, Bundle.EMPTY))
                    .add(SessionCommand(ACTION_TOGGLE_LYRICS, Bundle.EMPTY))
                    .build()
                return MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                    .setAvailableSessionCommands(sessionCommands)
                    .build()
            }

            override fun onCustomCommand(
                session: MediaSession,
                controller: MediaSession.ControllerInfo,
                customCommand: SessionCommand,
                args: Bundle,
            ): ListenableFuture<SessionResult> {
                when (customCommand.customAction) {
                    ACTION_TOGGLE_LIKE -> onMediaAction?.invoke(ACTION_TOGGLE_LIKE)
                    ACTION_TOGGLE_LYRICS -> onMediaAction?.invoke(ACTION_TOGGLE_LYRICS)
                }
                return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
            }
        }

        mediaSession = MediaSession.Builder(this, sessionPlayer)
            .setCallback(callback)
            .setCustomLayout(buildCustomButtons(lastLiked, lastLyricsEnabled, lastLyricsLocked))
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = mediaSession

    private fun refreshCustomLayout() {
        val session = mediaSession ?: return
        session.setCustomLayout(buildCustomButtons(lastLiked, lastLyricsEnabled, lastLyricsLocked))
    }

    override fun onDestroy() {
        if (activeInstance === this) activeInstance = null
        mediaSession?.run {
            player.release()
            release()
            mediaSession = null
        }
        super.onDestroy()
    }

    companion object {
        const val ACTION_TOGGLE_LIKE = "com.yorushika.player.action.TOGGLE_LIKE"
        const val ACTION_TOGGLE_LYRICS = "com.yorushika.player.action.TOGGLE_LYRICS"
        const val ACTION_SKIP_NEXT = "com.yorushika.player.action.SKIP_NEXT"
        const val ACTION_SKIP_PREVIOUS = "com.yorushika.player.action.SKIP_PREVIOUS"

        @Volatile
        private var activeInstance: YorushikaPlaybackService? = null

        @Volatile
        private var lastLiked: Boolean = false

        @Volatile
        private var lastLyricsEnabled: Boolean = false

        @Volatile
        private var lastLyricsLocked: Boolean = false

        @Volatile
        var onMediaAction: ((String) -> Unit)? = null

        fun syncCustomButtons(liked: Boolean, lyricsEnabled: Boolean, lyricsLocked: Boolean) {
            if (lastLiked == liked && lastLyricsEnabled == lyricsEnabled && lastLyricsLocked == lyricsLocked) return
            lastLiked = liked
            lastLyricsEnabled = lyricsEnabled
            lastLyricsLocked = lyricsLocked
            activeInstance?.refreshCustomLayout()
        }

        private fun buildCustomButtons(
            liked: Boolean,
            lyricsEnabled: Boolean,
            lyricsLocked: Boolean,
        ): ImmutableList<CommandButton> {
            val likeButton = CommandButton.Builder()
                .setDisplayName(if (liked) "取消喜欢" else "喜欢")
                .setIconResId(if (liked) R.drawable.ic_media_heart_filled else R.drawable.ic_media_heart_outline)
                .setSessionCommand(SessionCommand(ACTION_TOGGLE_LIKE, Bundle.EMPTY))
                .build()

            val lyricsLabel = when {
                lyricsLocked -> "解锁桌面歌词"
                lyricsEnabled -> "关闭桌面歌词"
                else -> "开启桌面歌词"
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
