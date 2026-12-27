package com.yorushika.player.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.pm.ActivityInfo
import android.os.Build
import android.view.TextureView
import android.view.WindowManager
import androidx.annotation.OptIn
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.compose.runtime.mutableFloatStateOf
import java.net.URI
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.ui.platform.LocalConfiguration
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
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.produceState
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.ui.window.Dialog
import androidx.compose.foundation.verticalScroll
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.online.OnlineVideo
import com.yorushika.player.core.OnlinePlatform
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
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
    controller: PlayerController? = null,
    isFullscreen: Boolean = false,
    onFullscreenChanged: (Boolean) -> Unit = {},
) {
    val strings = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    var online by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    // 0 = 全平台并发检索，1..3 对应网易云 / QQ / 酷狗
    var platformTab by remember { mutableStateOf(0) }
    var results by remember { mutableStateOf(emptyList<OnlineVideo>()) }
    var busy by remember { mutableStateOf(false) }
    var videoError by remember { mutableStateOf(false) }
    var resolveErrorMessage by remember { mutableStateOf<String?>(null) }
    var remote by remember { mutableStateOf<MvItem?>(null) }
    var category by remember { mutableStateOf(-1) }
    var filter by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<MvItem?>(null) }
    var title by remember { mutableStateOf("") }
    val s=strings.studio
    val localMv = state.activeMvId?.let { id -> state.mvItems.firstOrNull { it.id == id } }
        ?: state.mvItems.firstOrNull()
    val activeMv=remote ?: localMv
    val linkedLyrics = remember(activeMv?.id, activeMv?.linkedTrackId, activeMv?.lyricsOffsetMs, state.mvLyricsRevision, state.statusMessage) {
        activeMv?.let { loadLyricsForMv(it.id) }
    }
    val context = LocalContext.current
    val hostView = LocalView.current

    LaunchedEffect(activeMv?.id, isFullscreen) {
        if (activeMv == null && isFullscreen) onFullscreenChanged(false)
    }

    // 进入 MV 全屏时自动切换横屏、启用全面屏延伸并隐藏系统栏，退出或离开页面时恢复
    DisposableEffect(isFullscreen) {
        val activity = context.findMvActivity()
        val window = activity?.window
        val insetsController = window?.let { WindowCompat.getInsetsController(it, hostView) }
        val prevOrientation = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        val prevCutout = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && window != null) {
            window.attributes.layoutInDisplayCutoutMode
        } else 0
        if (isFullscreen) {
            activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            if (window != null) {
                WindowCompat.setDecorFitsSystemWindows(window, false)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    window.attributes = window.attributes.apply {
                        layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                    }
                }
            }
            insetsController?.apply {
                systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                hide(WindowInsetsCompat.Type.systemBars())
            }
        }
        onDispose {
            if (isFullscreen) {
                activity?.requestedOrientation = prevOrientation
                if (window != null) {
                    WindowCompat.setDecorFitsSystemWindows(window, true)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        window.attributes = window.attributes.apply {
                            layoutInDisplayCutoutMode = prevCutout
                        }
                    }
                }
                insetsController?.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }

    val cleanCurrentTitle = remember(state.currentTrack?.title) {
        cleanTrackTitleForMvSearch(state.currentTrack?.title.orEmpty())
    }
    LaunchedEffect(online) {
        if (online && query.isBlank() && cleanCurrentTitle.isNotBlank()) {
            query = cleanCurrentTitle
        }
    }
    if (online && controller != null) Dialog(onDismissRequest = { online = false }) {
        Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp)) {
            Column(
                Modifier.padding(14.dp).verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(s.onlineMv, style = MaterialTheme.typography.titleMedium)
                CardChoices(
                    "",
                    listOf(s.allPlatforms) + OnlinePlatform.entries.map { strings.platformShortLabel(it) },
                    platformTab,
                ) {
                    platformTab = it
                    results = emptyList()
                    videoError = false
                    resolveErrorMessage = null
                }
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("搜索歌名或 ヨルシカ") },
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            val cleanQuery = query.trim()
                            busy = true
                            videoError = false
                            resolveErrorMessage = null
                            scope.launch {
                                val loaded = withContext(Dispatchers.IO) {
                                    if (platformTab == 0) {
                                        // 全平台并发检索，避免某个平台版权/地区受限时只能手动逐个切换
                                        coroutineScope {
                                            OnlinePlatform.entries.map { p ->
                                                async { runCatching { controller.searchVideos(p, cleanQuery) }.getOrDefault(emptyList()) }
                                            }.awaitAll().flatten()
                                        }
                                    } else {
                                        controller.searchVideos(OnlinePlatform.entries[platformTab - 1], cleanQuery)
                                    }
                                }
                                results = loaded
                                busy = false
                                videoError = loaded.isEmpty()
                            }
                        },
                        enabled = query.isNotBlank() && !busy,
                    ) { Text(strings.search) }
                    cleanCurrentTitle.takeIf { it.isNotBlank() && it != query.trim() }?.let { trackTitle ->
                        TextButton(onClick = { query = trackTitle }) {
                            Text("当前曲目", maxLines = 1)
                        }
                    }
                }
                if (busy) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        Text(s.searchingMv, style = MaterialTheme.typography.labelMedium)
                    }
                }
                results.forEach { candidate ->
                    val durText = if (candidate.durationSeconds > 0) {
                        " · %d:%02d".format(candidate.durationSeconds / 60, candidate.durationSeconds % 60)
                    } else ""
                    TextButton(
                        onClick = {
                            busy = true
                            resolveErrorMessage = null
                            scope.launch {
                                val res = withContext(Dispatchers.IO) { controller.resolveVideoDetailed(candidate) }
                                if (res.url != null) {
                                    remote = MvItem(candidate.platform.name + ":" + candidate.remoteId, candidate.title, res.url)
                                    online = false
                                    onPauseAudioForVideo()
                                } else {
                                    resolveErrorMessage = "「${candidate.title}」(${strings.platformShortLabel(candidate.platform)})：" +
                                        (res.errorMessage ?: s.mvCopyrightBlocked)
                                }
                                busy = false
                            }
                        },
                        enabled = !busy,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            Text(
                                "[${strings.platformShortLabel(candidate.platform)}] ${candidate.title}",
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                "${candidate.artist}$durText",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            candidate.unavailableReason?.let { reason ->
                                Text(
                                    reason,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.error,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
                resolveErrorMessage?.let { msg ->
                    Text(msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                }
                if (videoError) Text(strings.searchNoResult, style = MaterialTheme.typography.bodySmall)
                TextButton({ online = false }) { Text(strings.close) }
            }
        }
    }
    editing?.let{mv->AlertDialog(onDismissRequest={editing=null},title={Text(s.rename)},text={
        Column{OutlinedTextField(title,{title=it});CardChoices(s.category,listOf(s.officialMv,s.live,s.unclassified),state.creative.videoCategories[mv.id]?:2){value->controller?.updateCreative{it.copy(videoCategories=it.videoCategories+(mv.id to value))}}}
    },confirmButton={TextButton({controller?.updateCreative{it.copy(videoTitles=it.videoTitles+(mv.id to title.trim()))};editing=null},enabled=title.isNotBlank()){Text(strings.saveAction)}},dismissButton={TextButton({editing=null}){Text(strings.cancel)}})}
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

        if (!isFullscreen && controller != null) {
            Row {
                TextButton({ online = true }) { Text(s.onlineMv) }
            }
            CardChoices("",listOf(strings.all,s.officialMv,s.live,s.unclassified),category+1){category=it-1}
            OutlinedTextField(filter,{filter=it},Modifier.fillMaxWidth(),singleLine=true,placeholder={Text(strings.search)})
        }
        if (activeMv != null) {
            val maxStageHeight = (LocalConfiguration.current.screenHeightDp * 0.44f).dp.coerceIn(180.dp, 340.dp)
            Box(
                modifier = if (isFullscreen) {
                    Modifier.fillMaxSize()
                } else {
                    Modifier.fillMaxWidth().padding(horizontal = 16.dp)
                },
                contentAlignment = Alignment.Center,
            ) {
                MvVideoStage(
                    mv = activeMv,
                    linkedLyrics = linkedLyrics,
                    showTranslation = state.showTranslation,
                    effectiveVolume = state.effectiveVolume,
                    audioPlayGeneration = state.audioPlayGeneration,
                    isFullscreen = isFullscreen,
                    onToggleFullscreen = { onFullscreenChanged(!isFullscreen) },
                    onPauseAudioForVideo = onPauseAudioForVideo,
                    onSwitchPlatform = {
                        onFullscreenChanged(false)
                        if (query.isBlank()) query = cleanTrackTitleForMvSearch(activeMv.title)
                        online = true
                    },
                    onVideoUpdate = { controller?.updateVideoNowPlaying(it) },
                    videoCommand = state.videoCommand,
                    onShiftLine = { index, delta -> controller?.shiftLyricsFrom(index, delta, activeMv.id) },
                    onAdjustOffset = { delta -> onAdjustMvLyricsOffset(activeMv.id, delta) },
                    onResetOffset = { onResetMvLyricsOffset(activeMv.id) },
                    onImportMvLyrics = { onRequestImportMvLyrics(activeMv.id, LyricTrackType.ORIGINAL) },
                    modifier = if (isFullscreen) {
                        Modifier.fillMaxSize()
                    } else {
                        // 横屏窗口下限制非全屏舞台最大高度，避免 16:9 画面挤没顶栏与底部迷你播放条
                        Modifier
                            .heightIn(max = maxStageHeight)
                            .aspectRatio(16f / 9f)
                    },
                )
            }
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
                items(state.mvItems.filter { mv -> (category<0||(state.creative.videoCategories[mv.id]?:2)==category) &&
                    (state.creative.videoTitles[mv.id]?:mv.title).contains(filter,ignoreCase=true) }, key = { it.id }) { mv ->
                    val isCurrent = activeMv?.id == mv.id
                    val mvTrack = mv.linkedTrackId?.let { id -> state.tracks.firstOrNull { it.id == id } }
                    var linkMenuOpen by remember { mutableStateOf(false) }

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { remote=null;onSelectMv(mv.id) }
                            .testTag("mv_item_${mv.id}"),
                        color = if (isCurrent) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            VideoThumbnail(mv.uri)
                            Icon(
                                Icons.Rounded.Movie,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = state.creative.videoTitles[mv.id]?:mv.title,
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
                            if(controller!=null)TextButton({title=state.creative.videoTitles[mv.id]?:mv.title;editing=mv}){Text(s.rename)}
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
                                    if (controller != null && mvTrack != null) {
                                        val selected = state.creative.preferredVideos[mvTrack.id] == mv.id
                                        DropdownMenuItem(text = { Text(strings.preferredMv + if (selected) " ✓" else "") },
                                            onClick = {
                                                controller.updateCreative {
                                                    it.copy(preferredVideos = if (selected) it.preferredVideos - mvTrack.id
                                                        else it.preferredVideos + (mvTrack.id to mv.id))
                                                }
                                                linkMenuOpen = false
                                            })
                                        state.playlists.forEach { playlist ->
                                            DropdownMenuItem(
                                                text = { Text(strings.addToPlaylist + " · " + playlist.name) },
                                                onClick = { controller.addTrackToPlaylist(playlist.id, mvTrack.id); linkMenuOpen = false },
                                            )
                                        }
                                    }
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

@OptIn(UnstableApi::class)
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
    onSwitchPlatform: () -> Unit = {},
    onShiftLine: (Int, Long) -> Unit,
    onAdjustOffset: (Long) -> Unit,
    onResetOffset: () -> Unit,
    onImportMvLyrics: () -> Unit,
    onVideoUpdate:(com.yorushika.player.core.VideoNowPlaying?)->Unit = {},
    videoCommand:Long=0,
    modifier: Modifier = Modifier,
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current
    var isPlaying by remember(mv.id) { mutableStateOf(false) }
    var isBuffering by remember(mv.id) { mutableStateOf(mv.uri.startsWith("http")) }
    var playbackError by remember(mv.id) { mutableStateOf<String?>(null) }
    var videoAspectRatio by remember(mv.id) { mutableFloatStateOf(16f / 9f) }
    var positionMs by remember(mv.id) { mutableLongStateOf(0L) }
    var durationMs by remember(mv.id) { mutableLongStateOf(180_000L) }
    var isSeeking by remember(mv.id) { mutableStateOf(false) }
    var dragPosMs by remember(mv.id) { mutableLongStateOf(0L) }

    var coverOnly by remember(mv.id){mutableStateOf(false)}
    val isRemoteMv = mv.uri.startsWith("http://") || mv.uri.startsWith("https://")
    val refererHeader = remember(mv.uri) { videoRefererForUrl(mv.uri) }

    // 按平台域名注入 Referer 与 User-Agent，解决网易云 vod.126.net 等 CDN 无 Referer 返回 HTTP 403 的问题
    val exoPlayer = remember(context, refererHeader) {
        runCatching {
            val httpFactory = DefaultHttpDataSource.Factory()
                .setUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
                .setAllowCrossProtocolRedirects(true)
                .setDefaultRequestProperties(
                    buildMap {
                        if (refererHeader.isNotBlank()) put("Referer", refererHeader)
                    },
                )
            val dataSourceFactory = DefaultDataSource.Factory(context, httpFactory)
            ExoPlayer.Builder(context)
                .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
                .build()
        }.getOrNull()
    }

    DisposableEffect(exoPlayer) {
        val listener = object : Player.Listener {
            override fun onIsPlayingChanged(playing: Boolean) {
                isPlaying = playing
                if (playing) onPauseAudioForVideo()
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                isBuffering = playbackState == Player.STATE_BUFFERING
                if (playbackState == Player.STATE_READY && exoPlayer != null && exoPlayer.duration > 0L) {
                    durationMs = exoPlayer.duration
                    playbackError = null
                }
            }

            override fun onVideoSizeChanged(videoSize: VideoSize) {
                if (videoSize.width > 0 && videoSize.height > 0) {
                    val ratio = (videoSize.width * videoSize.pixelWidthHeightRatio) / videoSize.height.toFloat()
                    if (ratio.isFinite() && ratio > 0.2f && ratio < 5f) {
                        videoAspectRatio = ratio
                    }
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                isBuffering = false
                isPlaying = false
                playbackError = "视频加载失败（${error.errorCodeName}），可重试或切换其他音乐平台。"
            }
        }
        exoPlayer?.addListener(listener)
        onDispose {
            exoPlayer?.removeListener(listener)
            onVideoUpdate(null)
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

    LaunchedEffect(mv.uri, exoPlayer, isRemoteMv) {
        if (exoPlayer != null) {
            playbackError = null
            isBuffering = isRemoteMv
            runCatching {
                exoPlayer.volume = effectiveVolume
                exoPlayer.setMediaItem(MediaItem.fromUri(mv.uri))
                exoPlayer.prepare()
                // 选中在线 MV 后立即自动起播，避免停在黑屏等待手动点击
                if (isRemoteMv) {
                    onPauseAudioForVideo()
                    exoPlayer.playWhenReady = true
                    exoPlayer.play()
                }
            }.onFailure {
                isBuffering = false
                playbackError = "无法解析视频地址，请重试或切换其他音乐平台。"
            }
        }
    }

    var lastCommand by remember {mutableLongStateOf(videoCommand)}
    LaunchedEffect(videoCommand){
        if(videoCommand!=lastCommand){
            lastCommand=videoCommand
            if(!isPlaying)onPauseAudioForVideo()
            isPlaying=!isPlaying
            if(isPlaying)exoPlayer?.play()else exoPlayer?.pause()
        }
    }
    LaunchedEffect(mv.id,isPlaying,positionMs,durationMs){onVideoUpdate(com.yorushika.player.core.VideoNowPlaying(mv.title,positionMs,durationMs,isPlaying))}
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
            .background(Color(0xFF0A0D10))
            .testTag("mv_player_stage"),
        contentAlignment = Alignment.Center,
    ) {
        if (exoPlayer != null && !coverOnly) {
            AndroidView(
                factory = { ctx ->
                    TextureView(ctx).also { texture ->
                        runCatching { exoPlayer.setVideoTextureView(texture) }
                    }
                },
                update = { texture ->
                    runCatching { exoPlayer.setVideoTextureView(texture) }
                },
                modifier = Modifier
                    .aspectRatio(videoAspectRatio)
                    .fillMaxSize(),
            )
        }

        if (isBuffering && playbackError == null) {
            CircularProgressIndicator(
                color = Color.White,
                modifier = Modifier.size(34.dp),
                strokeWidth = 3.dp,
            )
        }

        playbackError?.let { msg ->
            Column(
                modifier = Modifier
                    .background(Color.Black.copy(alpha = 0.72f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(msg, color = Color.White, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = {
                        playbackError = null
                        isBuffering = true
                        exoPlayer?.prepare()
                        exoPlayer?.play()
                    }) { Text(strings.studio.retry, color = Color.White) }
                    Button(onClick = onSwitchPlatform) { Text("切换平台搜索") }
                }
            }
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
                        MvTimingMenu(mv.title, linkedLyrics, activeLineIndex, onShiftLine, onAdjustOffset, onResetOffset)
                    }
                    IconButton(onClick = onImportMvLyrics, modifier = Modifier.testTag("mv_import_lyrics")) {
                        Icon(Icons.Rounded.FileOpen, contentDescription = strings.mvImportLyrics, tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    TextButton({coverOnly=!coverOnly}){Text(strings.studio.coverOnly,color=Color.White)}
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

private fun Context.findMvActivity(): Activity? {
    var ctx = this
    while (ctx is ContextWrapper) {
        if (ctx is Activity) return ctx
        ctx = ctx.baseContext
    }
    return null
}

private fun cleanTrackTitleForMvSearch(raw: String): String =
    raw.trim()
        .replace(Regex("""\s*[（(【\[][^）)】\]]*[）)】\]]\s*$"""), "")
        .trim()
        .ifBlank { raw.trim() }

private fun videoRefererForUrl(url: String): String {
    val host = runCatching { URI(url).host.orEmpty().lowercase() }.getOrDefault("")
    return when {
        host.endsWith("126.net") || host.endsWith("163.com") -> "https://music.163.com/"
        host.endsWith("qq.com") || host.endsWith("tencentmusic.com") || host.endsWith("gtimg.cn") -> "https://y.qq.com/"
        host.endsWith("kugou.com") -> "https://www.kugou.com/"
        else -> ""
    }
}

private val thumbnailCache=android.util.LruCache<String,android.graphics.Bitmap>(36)
@Composable
private fun VideoThumbnail(uri:String){
    val context=LocalContext.current
    val image by produceState(thumbnailCache.get(uri),uri){
        if(value==null)value=withContext(Dispatchers.IO){
            val retriever=android.media.MediaMetadataRetriever()
            try{
                retriever.setDataSource(context,android.net.Uri.parse(uri))
                (if(android.os.Build.VERSION.SDK_INT>=27)retriever.getScaledFrameAtTime(-1,android.media.MediaMetadataRetriever.OPTION_CLOSEST_SYNC,144,81) else retriever.frameAtTime?.let{android.graphics.Bitmap.createScaledBitmap(it,144,81,true)})?.also{thumbnailCache.put(uri,it)}
            }catch(_:Exception){null}finally{retriever.release()}
        }
    }
    image?.let{Image(it.asImageBitmap(),null,Modifier.size(width=60.dp,height=38.dp))}
}
