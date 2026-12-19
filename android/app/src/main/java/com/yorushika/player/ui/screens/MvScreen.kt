package com.yorushika.player.ui.screens

import android.view.SurfaceView
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FileOpen
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.FullscreenExit
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.MvItem
import com.yorushika.player.core.PlayerUiState
import kotlinx.coroutines.delay

@Composable
fun MvScreen(
    state: PlayerUiState,
    onBack: () -> Unit,
    onImportMv: () -> Unit,
    onSelectMv: (String) -> Unit,
    onDeleteMv: (String) -> Unit,
    onLinkTrack: (mvId: String, trackId: String?) -> Unit,
    onPauseAudioForVideo: () -> Unit = {},
    onAdjustMvLyricsOffset: (mvId: String, deltaMs: Long) -> Unit = { _, _ -> },
    onResetMvLyricsOffset: (mvId: String) -> Unit = {},
    onRequestImportMvLyrics: (mvId: String, LyricTrackType) -> Unit = { _, _ -> },
    loadLyricsForMv: (String) -> LyricsData?,
) {
    val strings = LocalAppStrings.current
    val activeMv = state.activeMvId?.let { id -> state.mvItems.firstOrNull { it.id == id } }
        ?: state.mvItems.firstOrNull()
    val linkedLyrics = remember(activeMv?.id, activeMv?.linkedTrackId, activeMv?.lyricsOffsetMs, state.statusMessage) {
        activeMv?.let { loadLyricsForMv(it.id) }
    }
    var isFullscreen by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_mv"),
    ) {
        if (!isFullscreen) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("mv_back")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                    }
                    Text(
                        text = strings.mvLibrary,
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                }
                Button(
                    onClick = onImportMv,
                    modifier = Modifier.testTag("mv_import_button"),
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.mvImportVideo)
                }
            }
        }

        if (activeMv != null) {
            MvVideoStage(
                mv = activeMv,
                linkedLyrics = linkedLyrics,
                showTranslation = state.showTranslation,
                effectiveVolume = state.effectiveVolume,
                audioPlayGeneration = state.audioPlayGeneration,
                isFullscreen = isFullscreen,
                onToggleFullscreen = { isFullscreen = !isFullscreen },
                onPauseAudioForVideo = onPauseAudioForVideo,
                onAdjustOffset = { delta -> onAdjustMvLyricsOffset(activeMv.id, delta) },
                onResetOffset = { onResetMvLyricsOffset(activeMv.id) },
                onImportMvLyrics = { onRequestImportMvLyrics(activeMv.id, LyricTrackType.ORIGINAL) },
                modifier = if (isFullscreen) {
                    Modifier.fillMaxSize()
                } else {
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .aspectRatio(16f / 9f)
                },
            )
            if (isFullscreen) return
            Spacer(Modifier.height(12.dp))
        }

        if (state.mvItems.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        Icons.Rounded.Movie,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(34.dp),
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = strings.mvEmptyTitle,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.85f),
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = strings.mvEmptyHint,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(state.mvItems, key = { it.id }) { mv ->
                    val isCurrent = activeMv?.id == mv.id
                    val mvTrack = mv.linkedTrackId?.let { id -> state.tracks.firstOrNull { it.id == id } }
                    var linkMenuOpen by remember { mutableStateOf(false) }

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onSelectMv(mv.id) }
                            .testTag("mv_item_${mv.id}"),
                        color = if (isCurrent) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                Icons.Rounded.Movie,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = mv.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.86f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = if (mvTrack != null) "${strings.mvLinkedPrefix}${mvTrack.title}" else strings.mvUnlinked,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Box {
                                IconButton(
                                    onClick = { linkMenuOpen = true },
                                    modifier = Modifier.testTag("mv_link_${mv.id}"),
                                ) {
                                    Icon(Icons.Rounded.Link, contentDescription = strings.mvLinkAction)
                                }
                                DropdownMenu(
                                    expanded = linkMenuOpen,
                                    onDismissRequest = { linkMenuOpen = false },
                                ) {
                                    DropdownMenuItem(
                                        text = { Text(strings.mvUnlinkAction) },
                                        onClick = {
                                            onLinkTrack(mv.id, null)
                                            linkMenuOpen = false
                                        },
                                    )
                                    state.tracks.forEach { track ->
                                        DropdownMenuItem(
                                            text = { Text(track.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                                            onClick = {
                                                onLinkTrack(mv.id, track.id)
                                                linkMenuOpen = false
                                            },
                                        )
                                    }
                                }
                            }
                            IconButton(
                                onClick = { onDeleteMv(mv.id) },
                                modifier = Modifier.testTag("mv_delete_${mv.id}"),
                            ) {
                                Icon(Icons.Rounded.DeleteOutline, contentDescription = strings.mvDeleteAction)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MvVideoStage(
    mv: MvItem,
    linkedLyrics: LyricsData?,
    showTranslation: Boolean,
    effectiveVolume: Float,
    audioPlayGeneration: Long,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
    onPauseAudioForVideo: () -> Unit,
    onAdjustOffset: (Long) -> Unit,
    onResetOffset: () -> Unit,
    onImportMvLyrics: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current
    var isPlaying by remember(mv.id) { mutableStateOf(false) }
    var positionMs by remember(mv.id) { mutableLongStateOf(0L) }
    var durationMs by remember(mv.id) { mutableLongStateOf(180_000L) }
    var isSeeking by remember(mv.id) { mutableStateOf(false) }
    var dragPosMs by remember(mv.id) { mutableLongStateOf(0L) }

    val exoPlayer = remember(context) {
        runCatching { ExoPlayer.Builder(context).build() }.getOrNull()
    }

    DisposableEffect(exoPlayer) {
        onDispose {
            runCatching { exoPlayer?.release() }
        }
    }

    LaunchedEffect(effectiveVolume, exoPlayer) {
        runCatching { exoPlayer?.volume = effectiveVolume }
    }

    // D01: pause video immediately if audio player starts playing
    LaunchedEffect(audioPlayGeneration) {
        if (isPlaying) {
            isPlaying = false
            runCatching { exoPlayer?.pause() }
        }
    }

    LaunchedEffect(mv.uri, exoPlayer) {
        if (exoPlayer != null) {
            runCatching {
                exoPlayer.volume = effectiveVolume
                exoPlayer.setMediaItem(MediaItem.fromUri(mv.uri))
                exoPlayer.prepare()
            }
        }
    }

    LaunchedEffect(isPlaying, exoPlayer) {
        while (isPlaying && exoPlayer != null) {
            if (!isSeeking) {
                positionMs = exoPlayer.currentPosition.coerceAtLeast(0L)
            }
            if (exoPlayer.duration > 0L) durationMs = exoPlayer.duration
            delay(300L)
        }
    }

    val activeLineIndex = linkedLyrics?.let { lyrics ->
        LyricsParser.activeLineIndex(lyrics.lines, positionMs, mv.lyricsOffsetMs)
    } ?: -1
    val activeLyricLine = linkedLyrics?.lines?.getOrNull(activeLineIndex)
    val activeTranslation = if (showTranslation && activeLyricLine != null) {
        linkedLyrics?.let { LyricsParser.findMatchedText(it.translationLines, activeLyricLine.timeMs, activeLineIndex) }
    } else {
        null
    }

    Box(
        modifier = modifier
            .clip(if (isFullscreen) RoundedCornerShape(0.dp) else RoundedCornerShape(14.dp))
            .background(Color(0xFF101519))
            .testTag("mv_player_stage"),
    ) {
        if (exoPlayer != null) {
            AndroidView(
                factory = { ctx ->
                    SurfaceView(ctx).also { surface ->
                        runCatching { exoPlayer.setVideoSurfaceView(surface) }
                    }
                },
                modifier = Modifier.fillMaxSize(),
            )
        }

        // Overlay header + lyric line + controls
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(10.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = mv.title,
                    style = MaterialTheme.typography.titleSmall,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (linkedLyrics != null) {
                        TextButton(onClick = { onAdjustOffset(-500L) }) {
                            Text("-0.5s", color = Color.White, style = MaterialTheme.typography.labelSmall)
                        }
                        TextButton(onClick = onResetOffset, modifier = Modifier.testTag("mv_offset_reset")) {
                            Text(
                                "%.1fs".format(mv.lyricsOffsetMs / 1000.0),
                                color = Color.White,
                                style = MaterialTheme.typography.labelSmall,
                            )
                        }
                        TextButton(onClick = { onAdjustOffset(500L) }) {
                            Text("+0.5s", color = Color.White, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    IconButton(onClick = onImportMvLyrics, modifier = Modifier.testTag("mv_import_lyrics")) {
                        Icon(Icons.Rounded.FileOpen, contentDescription = strings.mvImportLyrics, tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    IconButton(
                        onClick = onToggleFullscreen,
                        modifier = Modifier.testTag("mv_fullscreen_toggle"),
                    ) {
                        Icon(
                            imageVector = if (isFullscreen) Icons.Rounded.FullscreenExit else Icons.Rounded.Fullscreen,
                            contentDescription = if (isFullscreen) strings.mvExitFullscreen else strings.mvFullscreen,
                            tint = Color.White,
                        )
                    }
                }
            }

            Column(modifier = Modifier.fillMaxWidth()) {
                if (activeLyricLine != null && activeLyricLine.text.isNotBlank()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color.Black.copy(alpha = 0.52f), RoundedCornerShape(8.dp))
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = activeLyricLine.text,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White,
                            textAlign = TextAlign.Center,
                        )
                        if (!activeTranslation.isNullOrBlank()) {
                            Text(
                                text = activeTranslation,
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.82f),
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    IconButton(
                        onClick = {
                            val next = !isPlaying
                            if (next) onPauseAudioForVideo()
                            isPlaying = next
                            runCatching {
                                if (next) exoPlayer?.play() else exoPlayer?.pause()
                            }
                        },
                        modifier = Modifier.testTag("mv_play_pause"),
                    ) {
                        Icon(
                            imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                            contentDescription = if (isPlaying) strings.pause else strings.play,
                            tint = Color.White,
                        )
                    }
                    Slider(
                        value = (if (isSeeking) dragPosMs else positionMs).toFloat().coerceIn(0f, durationMs.toFloat().coerceAtLeast(1f)),
                        onValueChange = {
                            isSeeking = true
                            dragPosMs = it.toLong()
                        },
                        onValueChangeFinished = {
                            isSeeking = false
                            positionMs = dragPosMs
                            runCatching { exoPlayer?.seekTo(dragPosMs) }
                        },
                        valueRange = 0f..durationMs.toFloat().coerceAtLeast(1f),
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}
