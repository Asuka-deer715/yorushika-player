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
) {
    val strings = LocalAppStrings.current
    val scope=rememberCoroutineScope()
    var online by remember { mutableStateOf(false) }
    var bili by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var platform by remember { mutableStateOf(OnlinePlatform.NETEASE) }
    var results by remember { mutableStateOf(emptyList<OnlineVideo>()) }
    var busy by remember { mutableStateOf(false) }
    var videoError by remember { mutableStateOf(false) }
    var remote by remember { mutableStateOf<MvItem?>(null) }
    var category by remember { mutableStateOf(-1) }
    var filter by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<MvItem?>(null) }
    var title by remember { mutableStateOf("") }
    val s=strings.studio
    val localMv = state.activeMvId?.let { id -> state.mvItems.firstOrNull { it.id == id } }
        ?: state.mvItems.firstOrNull()
    val activeMv=remote ?: localMv
    val linkedLyrics = remember(activeMv?.id, activeMv?.linkedTrackId, activeMv?.lyricsOffsetMs, state.statusMessage) {
        activeMv?.let { loadLyricsForMv(it.id) }
    }
    var isFullscreen by remember { mutableStateOf(false) }

    if(bili) BilibiliViewer(state,onPauseAudioForVideo,{controller?.updateVideoNowPlaying(it)}){bili=false}
    if(online&&controller!=null) Dialog(onDismissRequest={online=false}){
        Surface(Modifier.fillMaxWidth()){
            Column(Modifier.padding(12.dp).verticalScroll(rememberScrollState())){
                Text(s.onlineMv,style=MaterialTheme.typography.titleMedium)
                CardChoices("",OnlinePlatform.entries.map{strings.platformShortLabel(it)},platform.ordinal){platform=OnlinePlatform.entries[it];results=emptyList()}
                OutlinedTextField(query,{query=it},singleLine=true)
                Button({
                    busy=true;videoError=false
                    scope.launch{results=withContext(Dispatchers.IO){controller.searchVideos(platform,query)};busy=false;videoError=results.isEmpty()}
                },enabled=query.isNotBlank()&&!busy){Text(strings.search)}
                results.forEach{candidate->TextButton({
                    busy=true;scope.launch{
                        val url=withContext(Dispatchers.IO){controller.resolveVideo(candidate)}
                        if(url!=null){remote=MvItem(candidate.platform.name+":"+candidate.remoteId,candidate.title,url);online=false;onPauseAudioForVideo()}
                        else videoError=true
                        busy=false
                    }
                },enabled=!busy){Text(candidate.title+" · "+candidate.artist)}}
                if(videoError)Text(strings.searchNoResult)
                TextButton({online=false}){Text(strings.close)}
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
                TextButton({online=true}){Text(s.onlineMv)}
                TextButton({bili=true}){Text(s.bilibili)}
            }
            CardChoices("",listOf(strings.all,s.officialMv,s.live,s.unclassified),category+1){category=it-1}
            OutlinedTextField(filter,{filter=it},Modifier.fillMaxWidth(),singleLine=true,placeholder={Text(strings.search)})
        }
        if (activeMv != null && !bili) {
            MvVideoStage(
                mv = activeMv,
                linkedLyrics = linkedLyrics,
                showTranslation = state.showTranslation,
                effectiveVolume = state.effectiveVolume,
                audioPlayGeneration = state.audioPlayGeneration,
                isFullscreen = isFullscreen,
                onToggleFullscreen = { isFullscreen = !isFullscreen },
                onPauseAudioForVideo = onPauseAudioForVideo,
                onVideoUpdate = {controller?.updateVideoNowPlaying(it)},
                videoCommand=state.videoCommand,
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
    onVideoUpdate:(com.yorushika.player.core.VideoNowPlaying?)->Unit = {},
    videoCommand:Long=0,
    modifier: Modifier = Modifier,
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current
    var isPlaying by remember(mv.id) { mutableStateOf(false) }
    var positionMs by remember(mv.id) { mutableLongStateOf(0L) }
    var durationMs by remember(mv.id) { mutableLongStateOf(180_000L) }
    var isSeeking by remember(mv.id) { mutableStateOf(false) }
    var dragPosMs by remember(mv.id) { mutableLongStateOf(0L) }

    var coverOnly by remember(mv.id){mutableStateOf(false)}
    val exoPlayer = remember(context) {
        runCatching { ExoPlayer.Builder(context).build() }.getOrNull()
    }

    DisposableEffect(exoPlayer) {
        onDispose {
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

    LaunchedEffect(mv.uri, exoPlayer) {
        if (exoPlayer != null) {
            runCatching {
                exoPlayer.volume = effectiveVolume
                exoPlayer.setMediaItem(MediaItem.fromUri(mv.uri))
                exoPlayer.prepare()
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
            .background(Color(0xFF101519))
            .testTag("mv_player_stage"),
    ) {
        if (exoPlayer != null && !coverOnly) {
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
