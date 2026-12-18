package com.yorushika.player.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Album
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.FileOpen
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.SwapHoriz
import com.yorushika.player.core.OnlineLyricCandidate
import com.yorushika.player.ui.components.PlaybackSceneBackdrop
import com.yorushika.player.ui.components.SquareCoverArtwork
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.ui.theme.coverDrawableForKey

@Composable
fun NowPlayingScreen(
    state: PlayerUiState,
    onCollapse: () -> Unit,
    onTogglePlayPause: () -> Unit,
    onSkipPrevious: () -> Unit,
    onSkipNext: () -> Unit,
    onSeek: (Long) -> Unit,
    onCycleMode: () -> Unit,
    onToggleLike: (String) -> Unit,
    onImportLyrics: () -> Unit,
    onAdjustLyricsOffset: (Long) -> Unit,
    onBookmarkActiveLine: (String, Long) -> Unit = { _, _ -> },
    onSearchOnlineLyrics: () -> Unit = {},
    onApplyOnlineLyric: (OnlineLyricCandidate) -> Unit = {},
    onExportLyricCard: (List<String>) -> Unit = {},
    onCyclePlaybackScene: () -> Unit = {},
    onOpenLinkedMv: (String) -> Unit = {},
    onSwitchOnlineSource: () -> Unit = {},
) {
    val strings = LocalAppStrings.current
    val track = state.currentTrack
    val linkedMv = track?.let { t -> state.mvItems.firstOrNull { it.linkedTrackId == t.id } }
    val release = track?.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
    val lyrics = state.currentLyrics
    val activeLineIndex = lyrics?.let {
        LyricsParser.activeLineIndex(it.lines, state.positionMs, it.offsetMs)
    } ?: -1
    var fullScreenLyrics by remember(state.portraitDefaultPage) {
        mutableStateOf(state.portraitDefaultPage == "歌词")
    }
    BackHandler(enabled = fullScreenLyrics) {
        fullScreenLyrics = false
    }
    val previewLyricSize = when (state.lyricFontScale) {
        "紧凑" -> 13.sp
        "较大" -> 17.sp
        else -> 15.sp
    }
    val fullActiveLyricSize = when (state.lyricFontScale) {
        "紧凑" -> 20.sp
        "较大" -> 27.sp
        else -> 23.sp
    }
    val fullIdleLyricSize = when (state.lyricFontScale) {
        "紧凑" -> 16.sp
        "较大" -> 21.sp
        else -> 18.sp
    }

    Surface(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_now_playing"),
        color = MaterialTheme.colorScheme.background,
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            if (state.themeEffectsEnabled) {
                PlaybackSceneBackdrop(
                    scene = state.playbackScene,
                    isPlaying = state.isPlaying,
                )
            }
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 22.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    IconButton(
                        onClick = {
                            if (fullScreenLyrics) fullScreenLyrics = false else onCollapse()
                        },
                        modifier = Modifier.testTag("now_playing_collapse"),
                    ) {
                        Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = strings.collapsePlayer)
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (fullScreenLyrics) (track?.title ?: strings.lyricsTitle) else (release?.title ?: strings.nowPlayingHeader),
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (fullScreenLyrics && track != null) {
                            Text(
                                text = track.artist,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                            )
                        }
                    }
                    Row {
                        if (state.activeOnlinePlatform != null) {
                            IconButton(
                                onClick = onSwitchOnlineSource,
                                modifier = Modifier.testTag("now_playing_switch_source"),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.SwapHoriz,
                                    contentDescription = "${strings.switchSourceAction} (${strings.platformShortLabel(state.activeOnlinePlatform)})",
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                        if (linkedMv != null) {
                            IconButton(
                                onClick = { onOpenLinkedMv(linkedMv.id) },
                                modifier = Modifier.testTag("now_playing_open_mv"),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Movie,
                                    contentDescription = strings.playLinkedMv,
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                        IconButton(
                            onClick = onCyclePlaybackScene,
                            modifier = Modifier.testTag("now_playing_cycle_scene"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = "${strings.switchSceneAction} (${strings.playbackSceneLabel(state.playbackScene)})",
                                tint = MaterialTheme.colorScheme.primary,
                            )
                        }
                        IconButton(
                            onClick = { fullScreenLyrics = !fullScreenLyrics },
                            modifier = Modifier.testTag("now_playing_toggle_lyrics_view"),
                        ) {
                            Icon(
                                imageVector = if (fullScreenLyrics) Icons.Rounded.Album else Icons.Rounded.Lyrics,
                                contentDescription = if (fullScreenLyrics) strings.returnToCover else strings.expandLyrics,
                                tint = if (fullScreenLyrics) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onBackground,
                            )
                        }
                        IconButton(
                            onClick = onSearchOnlineLyrics,
                            enabled = track != null && !state.onlineLyricLoading,
                            modifier = Modifier.testTag("now_playing_search_online_lyrics"),
                        ) {
                            Icon(Icons.Rounded.CloudDownload, contentDescription = strings.searchOnlineLyrics)
                        }
                        IconButton(
                            onClick = onImportLyrics,
                            enabled = track != null,
                            modifier = Modifier.testTag("now_playing_import_lyrics"),
                        ) {
                            Icon(Icons.Rounded.FileOpen, contentDescription = strings.importLrcLyrics)
                        }
                    }
                }

            if (state.onlineLyricResults.isNotEmpty()) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 6.dp),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(strings.onlineLyricsCandidates, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                        state.onlineLyricResults.take(3).forEach { candidate ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onApplyOnlineLyric(candidate) }
                                    .padding(vertical = 6.dp)
                                    .testTag("online_lyric_candidate_${candidate.id}"),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = "${candidate.title} · ${candidate.artist}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = if (candidate.syncedLrc.isNotBlank()) strings.syncedTag else strings.plainTag,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                    }
                }
            }

            if (fullScreenLyrics) {
                // 全屏沉浸歌词栏：大字号逐行同步，点击任意行跳转，顶部保留偏移调节
                if (lyrics == null || lyrics.lines.isEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .testTag("screen_fullscreen_lyrics"),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(strings.noLyricsYet, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(10.dp))
                        if (track != null) {
                            OutlinedButton(onClick = onImportLyrics) { Text(strings.importLocalLrcButton) }
                        }
                    }
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .testTag("screen_fullscreen_lyrics"),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = strings.formatLyricsOffset(lyrics.offsetMs / 1000.0),
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Row {
                                val currentLine = lyrics.lines.getOrNull(activeLineIndex.coerceAtLeast(0))
                                if (currentLine != null) {
                                    IconButton(
                                        onClick = { onBookmarkActiveLine(currentLine.text, currentLine.timeMs ?: state.positionMs) },
                                        modifier = Modifier.testTag("now_playing_bookmark_line"),
                                    ) {
                                        Icon(Icons.Rounded.BookmarkAdd, contentDescription = strings.bookmarkThisLine)
                                    }
                                    IconButton(
                                        onClick = {
                                            val start = activeLineIndex.coerceAtLeast(0)
                                            val snippet = lyrics.lines.drop(start).take(3).map { it.text }
                                            onExportLyricCard(snippet)
                                        },
                                        modifier = Modifier.testTag("now_playing_share_card"),
                                    ) {
                                        Icon(Icons.Rounded.Share, contentDescription = strings.shareLyricCard)
                                    }
                                }
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(-500L) },
                                    modifier = Modifier.testTag("lyrics_offset_minus"),
                                ) { Text("-0.5s") }
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(500L) },
                                    modifier = Modifier.testTag("lyrics_offset_plus"),
                                ) { Text("+0.5s") }
                            }
                        }
                        LazyColumn(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f),
                            contentPadding = PaddingValues(vertical = 28.dp),
                            verticalArrangement = Arrangement.spacedBy(20.dp),
                        ) {
                            itemsIndexed(lyrics.lines) { index, line ->
                                val active = index == activeLineIndex
                                val translation = if (state.showTranslation) {
                                    LyricsParser.findMatchedText(lyrics.translationLines, line.timeMs, index)
                                } else null
                                val romaji = if (state.showRomaji) {
                                    LyricsParser.findMatchedText(lyrics.romajiLines, line.timeMs, index)
                                } else null
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable(enabled = line.timeMs != null) {
                                            line.timeMs?.let(onSeek)
                                        }
                                        .padding(vertical = 4.dp),
                                ) {
                                    Text(
                                        text = line.text,
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontFamily = FontFamily.Serif,
                                            fontSize = if (active) fullActiveLyricSize else fullIdleLyricSize,
                                            lineHeight = if (active) (fullActiveLyricSize.value + 11f).sp else (fullIdleLyricSize.value + 10f).sp,
                                        ),
                                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                        color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f),
                                        textAlign = TextAlign.Start,
                                    )
                                    if (!translation.isNullOrBlank()) {
                                        Text(
                                            text = translation,
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    if (!romaji.isNullOrBlank()) {
                                        Text(
                                            text = romaji,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                Spacer(Modifier.height(12.dp))

                // 直角正方形实体唱片封面
                SquareCoverArtwork(
                    coverUrl = track?.coverUrl,
                    fallbackCoverKey = release?.coverKey,
                    contentDescription = track?.title ?: "Yorushika",
                    modifier = Modifier.size(224.dp),
                    maxSizePx = 640,
                )

                Spacer(Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = track?.title ?: strings.noTrackSelected,
                            style = MaterialTheme.typography.titleLarge,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = track?.artist ?: strings.importInLibraryToPlay,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (track != null) {
                        IconButton(
                            onClick = { onToggleLike(track.id) },
                            modifier = Modifier.testTag("now_playing_like"),
                        ) {
                            Icon(
                                imageVector = if (track.liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                contentDescription = if (track.liked) strings.unlike else strings.like,
                                tint = if (track.liked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))

                // 点击歌词预览卡片即可展开全屏歌词栏
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .clickable { fullScreenLyrics = true }
                        .testTag("now_playing_lyrics_card"),
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                ) {
                    if (lyrics == null || lyrics.lines.isEmpty()) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(
                                text = strings.noLyricsYet,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Spacer(Modifier.height(8.dp))
                            if (track != null) {
                                OutlinedButton(onClick = onImportLyrics) {
                                    Text(strings.importLocalLrcButton)
                                }
                            }
                        }
                    } else {
                        Column(modifier = Modifier.fillMaxSize()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = strings.lyricsTapToExpand,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                Row {
                                    TextButton(
                                        onClick = { onAdjustLyricsOffset(-500L) },
                                        modifier = Modifier.testTag("lyrics_offset_minus"),
                                    ) { Text("-0.5s") }
                                    TextButton(
                                        onClick = { onAdjustLyricsOffset(500L) },
                                        modifier = Modifier.testTag("lyrics_offset_plus"),
                                    ) { Text("+0.5s") }
                                }
                            }
                            LazyColumn(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(horizontal = 14.dp, vertical = 4.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                itemsIndexed(lyrics.lines) { index, line ->
                                    val active = index == activeLineIndex
                                    val translation = if (state.showTranslation) {
                                        LyricsParser.findMatchedText(lyrics.translationLines, line.timeMs, index)
                                    } else null
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { fullScreenLyrics = true }
                                            .padding(vertical = 4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            text = line.text,
                                            style = MaterialTheme.typography.bodyMedium.copy(fontSize = previewLyricSize),
                                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                            color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                            textAlign = TextAlign.Center,
                                        )
                                        if (!translation.isNullOrBlank()) {
                                            Text(
                                                text = translation,
                                                style = MaterialTheme.typography.labelMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                                                textAlign = TextAlign.Center,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            val maxDuration = state.durationMs.coerceAtLeast(1L)
            Slider(
                value = state.positionMs.coerceIn(0L, maxDuration).toFloat(),
                onValueChange = { onSeek(it.toLong()) },
                valueRange = 0f..maxDuration.toFloat(),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("now_playing_slider"),
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    LyricsParser.formatTimestamp(state.positionMs),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    LyricsParser.formatTimestamp(state.durationMs),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceEvenly,
            ) {
                IconButton(onClick = onCycleMode, modifier = Modifier.testTag("now_playing_mode")) {
                    val icon = when (state.playbackMode) {
                        PlaybackMode.REPEAT_ONE -> Icons.Rounded.RepeatOne
                        PlaybackMode.SHUFFLE -> Icons.Rounded.Shuffle
                        else -> Icons.Rounded.Repeat
                    }
                    Icon(icon, contentDescription = strings.playbackModeLabel(state.playbackMode))
                }
                IconButton(onClick = onSkipPrevious, modifier = Modifier.testTag("now_playing_prev")) {
                    Icon(Icons.Rounded.SkipPrevious, contentDescription = strings.previous, modifier = Modifier.size(32.dp))
                }
                FilledIconButton(
                    onClick = onTogglePlayPause,
                    shape = CircleShape,
                    modifier = Modifier
                        .size(60.dp)
                        .testTag("now_playing_play_pause"),
                ) {
                    Icon(
                        imageVector = if (state.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (state.isPlaying) strings.pause else strings.play,
                        modifier = Modifier.size(32.dp),
                    )
                }
                IconButton(onClick = onSkipNext, modifier = Modifier.testTag("now_playing_next")) {
                    Icon(Icons.Rounded.SkipNext, contentDescription = strings.next, modifier = Modifier.size(32.dp))
                }
                Spacer(Modifier.width(48.dp))
            }
            }
        }
    }
}
