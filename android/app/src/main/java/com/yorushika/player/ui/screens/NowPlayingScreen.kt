package com.yorushika.player.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.DragInteraction
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Album
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.FileOpen
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.ui.graphics.Color
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.OnlineLyricCandidate
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.ui.components.PlaybackSceneBackdrop
import com.yorushika.player.ui.components.SquareCoverArtwork
import com.yorushika.player.ui.components.YorushikaSeekSlider
import kotlinx.coroutines.delay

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
    onImportLyrics: (LyricTrackType) -> Unit,
    onAdjustLyricsOffset: (Long) -> Unit,
    onResetLyricsOffset: () -> Unit = {},
    onToggleShowLyrics: () -> Unit = {},
    onToggleShowTranslation: () -> Unit = {},
    onToggleShowRomaji: () -> Unit = {},
    onSetVolume: (Float) -> Unit = {},
    onToggleMute: () -> Unit = {},
    onPlayFromQueue: (String) -> Unit = {},
    onBookmarkActiveLine: (String, Long) -> Unit = { _, _ -> },
    onSearchOnlineLyrics: (String?) -> Unit = {},
    onApplyOnlineLyric: (OnlineLyricCandidate, Boolean, Boolean) -> Unit = { _, _, _ -> },
    onExportLyricCard: (List<String>) -> Unit = {},
    onCyclePlaybackScene: () -> Unit = {},
    onOpenImmersive: () -> Unit = {},
    onOpenLinkedMv: (String) -> Unit = {},
    onSwitchOnlineSource: () -> Unit = {},
) {
    val strings = LocalAppStrings.current
    var card by remember { mutableStateOf<CardInput?>(null) }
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
    var showQueueSheet by remember { mutableStateOf(false) }
    var showVolumeBar by remember { mutableStateOf(false) }
    var showImportTrackDialog by remember { mutableStateOf(false) }
    var showOnlineLyricPanel by remember(track?.id) { mutableStateOf(false) }
    var onlineLyricKeyword by remember(track?.id) { mutableStateOf(track?.title.orEmpty()) }
    var isSeeking by remember(track?.id) { mutableStateOf(false) }
    var dragPositionMs by remember(track?.id) { mutableLongStateOf(state.positionMs) }

    card?.let { CardStudio(it) { card = null } }
    val fullLyricsListState = rememberLazyListState()
    val previewLyricsListState = rememberLazyListState()
    var fullUserScrolling by remember { mutableStateOf(false) }
    var previewUserScrolling by remember { mutableStateOf(false) }

    // G04: detect manual drag on fullscreen lyrics, pause auto-follow and resume after 1.5s
    LaunchedEffect(fullLyricsListState) {
        fullLyricsListState.interactionSource.interactions.collect { interaction ->
            when (interaction) {
                is DragInteraction.Start -> fullUserScrolling = true
                is DragInteraction.Stop, is DragInteraction.Cancel -> {
                    delay(1_500L)
                    fullUserScrolling = false
                }
            }
        }
    }
    LaunchedEffect(previewLyricsListState) {
        previewLyricsListState.interactionSource.interactions.collect { interaction ->
            when (interaction) {
                is DragInteraction.Start -> previewUserScrolling = true
                is DragInteraction.Stop, is DragInteraction.Cancel -> {
                    delay(1_500L)
                    previewUserScrolling = false
                }
            }
        }
    }
    LaunchedEffect(activeLineIndex, fullScreenLyrics, fullUserScrolling) {
        if (fullScreenLyrics && activeLineIndex >= 0 && !fullUserScrolling) {
            runCatching { fullLyricsListState.animateScrollToItem((activeLineIndex - 2).coerceAtLeast(0)) }
        }
    }
    LaunchedEffect(activeLineIndex, fullScreenLyrics, previewUserScrolling) {
        if (!fullScreenLyrics && activeLineIndex >= 0 && !previewUserScrolling) {
            runCatching { previewLyricsListState.animateScrollToItem((activeLineIndex - 1).coerceAtLeast(0)) }
        }
    }

    BackHandler(enabled = fullScreenLyrics) {
        fullScreenLyrics = false
    }
    val previewLyricSize = state.creative.lyricSizes.getOrNull(0)?.sp ?: when (state.lyricFontScale) {
        "紧凑" -> 13.sp
        "较大" -> 17.sp
        else -> 15.sp
    }
    val fullActiveLyricSize = state.creative.lyricSizes.getOrNull(0)?.sp ?: when (state.lyricFontScale) {
        "紧凑" -> 20.sp
        "较大" -> 27.sp
        else -> 23.sp
    }
    val fullIdleLyricSize = state.creative.lyricSizes.getOrNull(0)?.let{(it-4).coerceAtLeast(12).sp} ?: when (state.lyricFontScale) {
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
            if (state.themeEffectsEnabled && !state.creative.reduceMotion) {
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
                        androidx.compose.material3.IconButton(onClick=onOpenImmersive){
                            Icon(Icons.Rounded.AutoAwesome,contentDescription=strings.studio.scene)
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
                            onClick = {
                                showOnlineLyricPanel = !showOnlineLyricPanel
                                if (showOnlineLyricPanel && state.onlineLyricResults.isEmpty()) {
                                    onSearchOnlineLyrics(onlineLyricKeyword.ifBlank { null })
                                }
                            },
                            enabled = track != null && !state.onlineLyricLoading,
                            modifier = Modifier.testTag("now_playing_search_online_lyrics"),
                        ) {
                            Icon(Icons.Rounded.CloudDownload, contentDescription = strings.searchOnlineLyrics)
                        }
                        IconButton(
                            onClick = { showImportTrackDialog = true },
                            enabled = track != null,
                            modifier = Modifier.testTag("now_playing_import_lyrics"),
                        ) {
                            Icon(Icons.Rounded.FileOpen, contentDescription = strings.importLrcLyrics)
                        }
                    }
                }

            if (showOnlineLyricPanel || state.onlineLyricResults.isNotEmpty()) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 6.dp),
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            androidx.compose.material3.OutlinedTextField(
                                value = onlineLyricKeyword,
                                onValueChange = { onlineLyricKeyword = it },
                                placeholder = { Text(strings.lyricsSearchKeywordHint) },
                                singleLine = true,
                                modifier = Modifier.weight(1f).testTag("online_lyric_keyword_input"),
                            )
                            TextButton(
                                onClick = { onSearchOnlineLyrics(onlineLyricKeyword.ifBlank { null }) },
                                enabled = !state.onlineLyricLoading,
                                modifier = Modifier.testTag("online_lyric_keyword_search"),
                            ) { Text(strings.search) }
                        }
                        if (state.onlineLyricResults.isNotEmpty()) {
                            Text(strings.onlineLyricsCandidates, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                            state.onlineLyricResults.take(4).forEach { candidate ->
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 4.dp)
                                        .testTag("online_lyric_candidate_${candidate.id}"),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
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
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        if (candidate.syncedLrc.isNotBlank() || candidate.plainLyrics.isNotBlank()) {
                                            OutlinedButton(
                                                onClick = { onApplyOnlineLyric(candidate, true, false) },
                                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
                                                modifier = Modifier.testTag("online_lyric_apply_lrc_${candidate.id}"),
                                            ) { Text(strings.applyLyricsOnlyAction, style = MaterialTheme.typography.labelSmall) }
                                        }
                                        if (candidate.coverUrl.isNotBlank()) {
                                            OutlinedButton(
                                                onClick = { onApplyOnlineLyric(candidate, false, true) },
                                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
                                                modifier = Modifier.testTag("online_lyric_apply_cover_${candidate.id}"),
                                            ) { Text(strings.applyCoverOnlyAction, style = MaterialTheme.typography.labelSmall) }
                                        }
                                    }
                                }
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
                            OutlinedButton(onClick = { showImportTrackDialog = true }) { Text(strings.importLocalLrcButton) }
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
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                FilterChip(
                                    selected = state.showTranslation,
                                    onClick = onToggleShowTranslation,
                                    label = { Text(strings.lyricTranslationShort, style = MaterialTheme.typography.labelSmall) },
                                    modifier = Modifier.testTag("lyrics_toggle_translation"),
                                )
                                FilterChip(
                                    selected = state.showRomaji,
                                    onClick = onToggleShowRomaji,
                                    label = { Text(strings.lyricRomajiShort, style = MaterialTheme.typography.labelSmall) },
                                    modifier = Modifier.testTag("lyrics_toggle_romaji"),
                                )
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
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
                                            track?.let { song ->
                                                card = CardInput(song.id,song.title,song.artist,snippet.joinToString("\n"),
                                                    lyrics.lines.joinToString("\n"){it.text}, song.coverUrl,release?.coverKey,
                                                    if(state.durationMs>0)state.positionMs.toFloat()/state.durationMs else null,
                                                    translatedExcerpt=lyrics.lines.drop(start).take(5).mapIndexed{offset,line->
                                                        listOfNotNull(line.text,LyricsParser.findMatchedText(lyrics.translationLines,line.timeMs,start+offset)).joinToString("  /  ")
                                                    }.joinToString("\n"),
                                                    translatedFull=lyrics.lines.mapIndexed{index,line->
                                                        listOfNotNull(line.text,LyricsParser.findMatchedText(lyrics.translationLines,line.timeMs,index)).joinToString("  /  ")
                                                    }.joinToString("\n"))
                                            }
                                        },
                                        modifier = Modifier.testTag("now_playing_share_card"),
                                    ) {
                                        Icon(Icons.Rounded.Share, contentDescription = strings.shareLyricCard)
                                    }
                                }
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            TextButton(
                                onClick = onResetLyricsOffset,
                                modifier = Modifier.testTag("lyrics_offset_reset"),
                            ) {
                                Text(
                                    text = "${strings.formatLyricsOffset(lyrics.offsetMs / 1000.0)} · ${strings.tapResetZero}",
                                    style = MaterialTheme.typography.labelMedium,
                                )
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(-500L) },
                                    contentPadding = PaddingValues(horizontal = 6.dp),
                                    modifier = Modifier.testTag("lyrics_offset_minus"),
                                ) { Text("-0.5s") }
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(-100L) },
                                    contentPadding = PaddingValues(horizontal = 6.dp),
                                    modifier = Modifier.testTag("lyrics_offset_minus_fine"),
                                ) { Text("-0.1s") }
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(100L) },
                                    contentPadding = PaddingValues(horizontal = 6.dp),
                                    modifier = Modifier.testTag("lyrics_offset_plus_fine"),
                                ) { Text("+0.1s") }
                                TextButton(
                                    onClick = { onAdjustLyricsOffset(500L) },
                                    contentPadding = PaddingValues(horizontal = 6.dp),
                                    modifier = Modifier.testTag("lyrics_offset_plus"),
                                ) { Text("+0.5s") }
                            }
                        }
                        LazyColumn(
                            state = fullLyricsListState,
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
                                        text = if(state.creative.vertical)line.text.toCharArray().joinToString("\n") else line.text,
                                        style = MaterialTheme.typography.titleLarge.copy(
                                            fontFamily = FontFamily.Serif,
                                            fontSize = if (active) fullActiveLyricSize else fullIdleLyricSize,
                                            lineHeight = if (active) (fullActiveLyricSize.value + 11f).sp else (fullIdleLyricSize.value + 10f).sp,
                                        ),
                                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                        color = if (active) (com.yorushika.player.ui.theme.parseHexColorOrNull(state.creative.highlight) ?: MaterialTheme.colorScheme.primary) else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f),
                                        textAlign = TextAlign.Start,
                                    )
                                    if (!translation.isNullOrBlank()) {
                                        Text(
                                            text = translation,
                                            style = MaterialTheme.typography.bodyMedium.copy(fontSize = (state.creative.lyricSizes.getOrNull(1) ?: 14).sp),
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    if (!romaji.isNullOrBlank()) {
                                        Text(
                                            text = romaji,
                                            style = MaterialTheme.typography.labelMedium.copy(fontSize = (state.creative.lyricSizes.getOrNull(2) ?: 12).sp),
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
                    coverUrl = track?.coverUrl?.ifBlank { release?.coverUrl },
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
                            text = track?.let{CatalogData.localizedSongTitle(it.title,state.creative.titleLanguage,state.appLanguage)} ?: strings.noTrackSelected,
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
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TextButton(
                            onClick = onToggleShowLyrics,
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier.testTag("lyrics_toggle_visibility"),
                        ) {
                            Text(
                                text = if (state.showLyrics) strings.lyricToggleHide else strings.lyricToggleShow,
                                style = MaterialTheme.typography.labelMedium,
                            )
                        }
                        IconButton(
                            onClick = { showVolumeBar = !showVolumeBar },
                            modifier = Modifier.testTag("now_playing_volume_toggle"),
                        ) {
                            Icon(
                                imageVector = if (state.muted || state.volume <= 0.001f) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                                contentDescription = strings.volumeLabel,
                                tint = if (showVolumeBar) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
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
                }

                Spacer(Modifier.height(10.dp))

                if (!state.showLyrics) {
                    Spacer(Modifier.weight(1f))
                } else {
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
                                OutlinedButton(onClick = { showImportTrackDialog = true }) {
                                    Text(strings.importLocalLrcButton)
                                }
                            }
                        }
                    } else {
                        Column(modifier = Modifier.fillMaxSize()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = strings.lyricsTapToExpand,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    TextButton(
                                        onClick = { onAdjustLyricsOffset(-500L) },
                                        contentPadding = PaddingValues(horizontal = 6.dp),
                                        modifier = Modifier.testTag("lyrics_offset_minus"),
                                    ) { Text("-0.5s") }
                                    TextButton(
                                        onClick = onResetLyricsOffset,
                                        contentPadding = PaddingValues(horizontal = 4.dp),
                                    ) { Text("%.1fs".format(lyrics.offsetMs / 1000.0)) }
                                    TextButton(
                                        onClick = { onAdjustLyricsOffset(500L) },
                                        contentPadding = PaddingValues(horizontal = 6.dp),
                                        modifier = Modifier.testTag("lyrics_offset_plus"),
                                    ) { Text("+0.5s") }
                                }
                            }
                            LazyColumn(
                                state = previewLyricsListState,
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
                                    val romaji = if (state.showRomaji) {
                                        LyricsParser.findMatchedText(lyrics.romajiLines, line.timeMs, index)
                                    } else null
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { fullScreenLyrics = true }
                                            .padding(vertical = 4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                    ) {
                                        Text(
                                            text = if(state.creative.vertical)line.text.toCharArray().joinToString("\n") else line.text,
                                            style = MaterialTheme.typography.bodyMedium.copy(fontSize = previewLyricSize),
                                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                            color = if (active) (com.yorushika.player.ui.theme.parseHexColorOrNull(state.creative.highlight) ?: MaterialTheme.colorScheme.primary) else MaterialTheme.colorScheme.onSurfaceVariant,
                                            textAlign = TextAlign.Center,
                                        )
                                        if (!translation.isNullOrBlank()) {
                                            Text(
                                                text = translation,
                                                style = MaterialTheme.typography.labelMedium.copy(fontSize = (state.creative.lyricSizes.getOrNull(1) ?: 14).sp),
                                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                                                textAlign = TextAlign.Center,
                                            )
                                        }
                                        if (!romaji.isNullOrBlank()) {
                                            Text(
                                                text = romaji,
                                                style = MaterialTheme.typography.labelSmall.copy(fontSize = (state.creative.lyricSizes.getOrNull(2) ?: 12).sp),
                                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.65f),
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
            }

            if (showVolumeBar) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp)
                        .testTag("now_playing_volume_bar"),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        IconButton(
                            onClick = onToggleMute,
                            modifier = Modifier.testTag("now_playing_mute_button"),
                        ) {
                            Icon(
                                imageVector = if (state.muted || state.volume <= 0.001f) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                                contentDescription = if (state.muted) strings.unmuteAction else strings.muteAction,
                                tint = MaterialTheme.colorScheme.primary,
                            )
                        }
                        Slider(
                            value = state.effectiveVolume,
                            onValueChange = onSetVolume,
                            valueRange = 0f..1f,
                            modifier = Modifier.weight(1f),
                        )
                        Text(
                            text = "${(state.effectiveVolume * 100).toInt()}%",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(start = 6.dp, end = 4.dp),
                        )
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            val maxDuration = state.durationMs.coerceAtLeast(1L)
            val displayedPos = if (isSeeking) dragPositionMs else state.positionMs
            YorushikaSeekSlider(
                value = displayedPos.coerceIn(0L, maxDuration).toFloat(),
                onValueChange = {
                    isSeeking = true
                    dragPositionMs = it.toLong()
                },
                onValueChangeFinished = {
                    isSeeking = false
                    if (state.durationMs > 0L) {
                        onSeek(dragPositionMs)
                    }
                },
                valueRange = 0f..maxDuration.toFloat(),
                thumbPreset = state.seekThumbPreset,
                playedColorHex = state.seekPlayedColorHex,
                remainingColorHex = state.seekRemainingColorHex,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("now_playing_slider"),
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    LyricsParser.formatTimestamp(displayedPos),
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
                IconButton(onClick = { showQueueSheet = true }, modifier = Modifier.testTag("now_playing_queue_button")) {
                    Icon(Icons.AutoMirrored.Rounded.QueueMusic, contentDescription = strings.playQueueTitle)
                }
            }
            }

            // D03: Current Play Queue Bottom Sheet Modal Dialog (full touch & accessibility isolation)
            if (showQueueSheet) {
                val trackMap = state.tracks.associateBy { it.id }
                val queueTracks = state.queueIds.mapNotNull { trackMap[it] }
                Dialog(
                    onDismissRequest = { showQueueSheet = false },
                    properties = DialogProperties(usePlatformDefaultWidth = false),
                ) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                                .clickable(
                                    interactionSource = remember { MutableInteractionSource() },
                                    indication = null,
                                ) { showQueueSheet = false },
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    color = MaterialTheme.colorScheme.background,
                                    shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp),
                                )
                                .padding(horizontal = 18.dp, vertical = 14.dp)
                                .testTag("now_playing_queue_sheet"),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = "${strings.playQueueTitle} (${queueTracks.size})",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onBackground,
                                )
                                TextButton(
                                    onClick = { showQueueSheet = false },
                                    modifier = Modifier.testTag("queue_sheet_close_button"),
                                ) {
                                    Text(strings.close)
                                }
                            }
                            Spacer(Modifier.height(6.dp))
                            if (queueTracks.isEmpty()) {
                                Text(
                                    text = strings.playQueueEmpty,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(vertical = 24.dp),
                                )
                            } else {
                                LazyColumn(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(max = 380.dp),
                                    contentPadding = PaddingValues(bottom = 16.dp),
                                ) {
                                    itemsIndexed(queueTracks, key = { idx, item -> "${idx}_${item.id}" }) { idx, qTrack ->
                                        val isCurrent = qTrack.id == state.currentTrackId
                                        Surface(
                                            onClick = {
                                                onPlayFromQueue(qTrack.id)
                                                showQueueSheet = false
                                            },
                                            color = Color.Transparent,
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("queue_item_${qTrack.id}"),
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .padding(vertical = 10.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                            ) {
                                                Text(
                                                    text = "%02d".format(idx + 1),
                                                    style = MaterialTheme.typography.labelMedium,
                                                    color = if (isCurrent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                                    modifier = Modifier.width(28.dp),
                                                )
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(
                                                        text = qTrack.title,
                                                        style = MaterialTheme.typography.bodyMedium,
                                                        fontWeight = if (isCurrent) FontWeight.SemiBold else FontWeight.Normal,
                                                        color = if (isCurrent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                    )
                                                    Text(
                                                        text = qTrack.artist,
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                        maxLines = 1,
                                                    )
                                                }
                                                if (isCurrent) {
                                                    Icon(
                                                        Icons.Rounded.PlayArrow,
                                                        contentDescription = null,
                                                        tint = MaterialTheme.colorScheme.primary,
                                                        modifier = Modifier.size(18.dp),
                                                    )
                                                }
                                            }
                                        }
                                        HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // G01: 3-track lyrics import selector dialog
            if (showImportTrackDialog) {
                AlertDialog(
                    onDismissRequest = { showImportTrackDialog = false },
                    title = { Text(strings.lyricImportDialogTitle) },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(
                                LyricTrackType.ORIGINAL to strings.lyricTrackOriginal,
                                LyricTrackType.TRANSLATION to strings.lyricTrackTranslation,
                                LyricTrackType.ROMAJI to strings.lyricTrackRomaji,
                            ).forEach { (type, label) ->
                                OutlinedButton(
                                    onClick = {
                                        showImportTrackDialog = false
                                        onImportLyrics(type)
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("import_lyric_track_${type.name}"),
                                ) {
                                    Text(label)
                                }
                            }
                        }
                    },
                    confirmButton = {},
                    dismissButton = {
                        TextButton(onClick = { showImportTrackDialog = false }) { Text(strings.cancel) }
                    },
                    modifier = Modifier.testTag("lyrics_import_track_dialog"),
                )
            }
        }
    }
}
