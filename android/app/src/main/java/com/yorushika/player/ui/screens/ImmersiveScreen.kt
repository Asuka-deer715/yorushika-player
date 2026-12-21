package com.yorushika.player.ui.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import com.yorushika.player.R
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.yorushika.player.core.*
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.components.SquareCoverArtwork
import kotlin.math.*

@Composable
fun ImmersiveScreen(state:PlayerUiState,controller:PlayerController){
    val strings=LocalAppStrings.current
    val s=strings.studio
    var scene by remember {mutableIntStateOf(when(state.themePreset){
        ThemePreset.MAKEINU->1
        ThemePreset.MANUSCRIPT->2
        ThemePreset.TSUKI->3
        ThemePreset.FIRE_451->if(state.theme451Unlocked)4 else 0
        else->0
    })}
    var windowVideo by remember { mutableStateOf(false) }
    val linked=state.mvItems.firstOrNull{it.linkedTrackId==state.currentTrackId}
    var picture by remember {mutableIntStateOf(0)}
    var bursts by remember {mutableIntStateOf(0)}
    val entries=state.creative.filmPhotos
    val context=LocalContext.current
    val moonChapters=MoonChapters.titles
    val chapter=moonChapters.firstOrNull { CatalogData.sameSongTitle(state.currentTrack?.title.orEmpty(),it) }
    var showChapters by remember { mutableStateOf(false) }
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()){uris->
        uris.forEach{uri->runCatching{context.contentResolver.takePersistableUriPermission(uri,android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)}}
        controller.updateCreative{it.copy(filmPhotos=(it.filmPhotos+uris.map{uri->uri.toString()}).distinct().take(18))}
    }
    LaunchedEffect(chapter,state.isPlaying,scene){if(chapter!=null&&state.isPlaying&&scene==3)controller.updateCreative{it.copy(moonWalked=it.moonWalked+chapter)}}
    if(showChapters) AlertDialog(onDismissRequest={showChapters=false},title={Text(s.moon)},text={
        Column(Modifier.verticalScroll(rememberScrollState())){
            moonChapters.forEachIndexed{index,title->Text(("%02d".format(index+1))+" · "+title+(if(title in state.creative.moonWalked)" ✓" else ""))}
        }
    },confirmButton={TextButton({showChapters=false}){Text(strings.close)}})
    val activeLine=state.currentLyrics?.let{ lyrics ->lyrics.lines.getOrNull(LyricsParser.activeLineIndex(lyrics.lines,state.positionMs,lyrics.offsetMs))?.text}.orEmpty()
    val motion=state.themeEffectsEnabled&&!state.creative.reduceMotion&&android.animation.ValueAnimator.areAnimatorsEnabled()
    val phase=if(motion){val transition=rememberInfiniteTransition(label="immersive");val value by transition.animateFloat(0f,1f,infiniteRepeatable(tween(16000,easing=LinearEasing)),label="scene");value}else 0.4f
    val progress=if(state.durationMs>0)(state.positionMs.toFloat()/state.durationMs).coerceIn(0f,1f) else 0f
    Column(Modifier.fillMaxSize().padding(12.dp)){
        CreativeHeader(s.scene){controller.openSecondary(null)}
        CardChoices("",listOf(s.window,s.film,s.ink,s.moon)+if(state.theme451Unlocked)listOf(s.fire)else emptyList(),scene){scene=it}
        if(scene==0 && linked!=null)CardToggle(s.onlineMv,windowVideo){windowVideo=it}
        if(scene==1) Row {
            TextButton({picker.launch(arrayOf("image/*"))}){Text(s.illustration+" · "+entries.size+"/18")}
            if(entries.isNotEmpty())TextButton({val entry=entries[picture%entries.size];controller.updateCreative{it.copy(filmPhotos=it.filmPhotos-entry)}}){Text(strings.delete)}
        }
        if(scene==3)TextButton({showChapters=true}){Text((chapter ?: s.moon)+" · "+state.creative.moonWalked.size+"/15")}
        Box(Modifier.weight(1f).fillMaxWidth().clickable{bursts++},contentAlignment=Alignment.Center){
            if(scene==2){
                val activeIdx = state.currentLyrics?.let { LyricsParser.activeLineIndex(it.lines, state.positionMs, it.offsetMs) } ?: -1
                InkflowWebViewSceneContent(
                    phase = phase,
                    motion = motion,
                    trackId = state.currentTrack?.id.orEmpty(),
                    lyrics = state.currentLyrics,
                    activeIdx = activeIdx,
                    positionMs = state.positionMs,
                    durationMs = state.durationMs,
                    isPlaying = state.isPlaying,
                    trackTitle = state.currentTrack?.title.orEmpty(),
                    artist = state.currentTrack?.artist.orEmpty(),
                    onSeekTo = { ms -> controller.seekTo(ms) },
                    onToggleHud = {},
                    fallback = {
                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Canvas(Modifier.fillMaxSize()) {
                                val w = size.width; val h = size.height
                                drawRect(Color(0xFFE5DED1))
                                for (j in 1..10) drawLine(Color(0xFF9A8D80).copy(alpha = .3f), Offset(j * w / 11, 0f), Offset(j * w / 11, h), 1f)
                                drawCircle(Color(0xFF81656A).copy(alpha = .14f), w * (.16f + .4f * phase), Offset(w * .76f, h * .22f))
                            }
                            Text(activeLine.toCharArray().joinToString("\n"), color = Color(0xFF302820), fontSize = 22.sp, textAlign = TextAlign.Center, maxLines = 19)
                        }
                    },
                )
            } else {
            Canvas(Modifier.fillMaxSize()){
                val w=size.width;val h=size.height
                when(scene){
                    0->{
                        drawRect(Brush.verticalGradient(listOf(Color(0xFF132D49),Color(0xFF486A81),Color(0xFF101F35))))
                        for (j in 0..12){
                            val x=((j*.19f-phase*.7f)%1f+1f)%1f*w
                            val height=h*(.12f+(j%4)*.06f)
                            drawRect(Color(0xFF14272E),Offset(x,h*.69f-height),Size(w*.13f,height))
                            for(k in 0..2) drawRect(Color(0xFFD3B882),Offset(x+w*.01f,h*.69f-height+k*height/4),Size(w*.018f,height*.1f))
                        }
                        drawRect(Color(0xFF12181F),Offset(0f,h*.68f),Size(w,h*.045f))
                        drawRect(Color(0xFF12181F),Offset(w*.48f,0f),Size(w*.045f,h*.72f))
                        for(j in 0 until bursts.coerceAtMost(8))for(k in 0..12){
                            val t=k*PI/6
                            val radius=w*(.03f+.13f*phase)
                            val center=Offset(w*(.2f+(j%3)*.27f),h*(.2f+(j%2)*.17f))
                            drawLine(Color(0xFFFFD08B),center+Offset(cos(t).toFloat()*radius*.7f,sin(t).toFloat()*radius*.7f),center+Offset(cos(t).toFloat()*radius,sin(t).toFloat()*radius),2f)
                        }
                    }
                    1->{drawRect(Color(0xFF25201A));for(j in 0..16){drawRoundRect(Color(0xFFE9D7B8),Offset(w*.03f,j*h/16),Size(w*.055f,h*.027f));drawRoundRect(Color(0xFFE9D7B8),Offset(w*.91f,j*h/16),Size(w*.055f,h*.027f))}}
                    2->{drawRect(Color(0xFFE5DED1));for(j in 1..10)drawLine(Color(0xFF9A8D80).copy(alpha=.3f),Offset(j*w/11,0f),Offset(j*w/11,h),1f);drawCircle(Color(0xFF81656A).copy(alpha=.14f),w*(.16f+.4f*phase),Offset(w*.76f,h*.22f))}
                    3->{
                        drawRect(Brush.verticalGradient(listOf(Color(0xFF07142F),Color(0xFF315070),Color(0xFF15223F))))
                        drawCircle(Color(0xFFF7E5A2),w*.14f,Offset(w*.7f,h*.21f))
                        for(j in 0..36)drawCircle(Color.White.copy(alpha=.4f),1.3f,Offset((j*71%101)*w/101,(j*43%58)*h/100))
                        drawLine(Color(0xFFCFB978),Offset(0f,h*.79f),Offset(w,h*.79f),2f)
                        for(j in 0..12)drawOval(Color(0xFFE4D18A).copy(alpha=if(j/12f<=progress) .8f else .12f),Offset(j*w/14+w*.015f,h*.78f+(j%2)*7),Size(w*.027f,w*.045f))
                    }
                    else->{
                        drawRect(Color(0xFF160A0B))
                        for(j in 0..21){
                            val x=(j*43%101)*w/101;val top=h*(.42f+.3f*sin(j+phase*6.28f).toFloat())
                            val path=Path().apply{moveTo(x,h);quadraticTo(x-w*.05f,top+h*.18f,x+w*.04f,top);quadraticTo(x+w*.10f,top+h*.25f,x+w*.09f,h);close()}
                            drawPath(path,Brush.verticalGradient(listOf(Color(0xFFFFC666),Color(0xFF9F1D1F)),startY=top,endY=h))
                        }
                    }
                }
            }
            if(scene==0){
                Box(Modifier.fillMaxWidth().aspectRatio(1.6f)){
                    if(windowVideo && linked!=null) TrainWindowVideo(linked.uri,state,Modifier.fillMaxSize())
                    Image(painterResource(R.drawable.scene_train),null,Modifier.fillMaxSize(),contentScale=ContentScale.FillBounds)
                    Image(painterResource(R.drawable.scene_train_grips),null,Modifier.fillMaxSize(),contentScale=ContentScale.FillBounds)
                }
            }
            if(scene==3)Image(painterResource(R.drawable.scene_moon_girl),null,
                Modifier.align(Alignment.BottomEnd).fillMaxHeight(.48f).fillMaxWidth(.44f),contentScale=ContentScale.Fit)
            if(scene==0 && CatalogData.sameSongTitle(state.currentTrack?.title.orEmpty(),"春泥棒")&&progress>.8f){
                Canvas(Modifier.fillMaxSize()){
                    for(j in 0..24){
                        val x=((j*.17f+phase*.3f)%1f)*size.width
                        val y=((j*.13f+phase)%1f)*size.height
                        drawOval(Color(0xFFF2C0C9).copy(alpha=.68f),Offset(x,y),Size(10f,6f))
                    }
                }
            }
            Column(Modifier.padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){
                if(scene==1&&entries.isNotEmpty()){
                    val entry=entries[picture%entries.size]
                    SquareCoverArtwork(entry,null,null,Modifier.fillMaxWidth(.72f).aspectRatio(1f))
                    TextButton({picture++}){Text(s.next,color=Color.White)}
                }else if(scene==3 && (state.creative.moonWalked.size>=5 || chapter==moonChapters.last())){
                    Text("🐸",fontSize=36.sp,color=Color.White)
                    Text(activeLine,color=Color.White,textAlign=TextAlign.Center)
                }else if(scene==4){
                    val reveal=if(motion)(phase*1.8f).coerceIn(0f,1f) else 1f
                    Text(activeLine.take((activeLine.length*reveal).toInt()),color=Color(0xFFFFCC99),fontSize=26.sp,textAlign=TextAlign.Center)
                }else if(scene==2) {
                    Text(activeLine.toCharArray().joinToString("\n"),color=Color(0xFF302820),fontSize=22.sp,textAlign=TextAlign.Center,maxLines=19)
                }else if(scene!=0){
                    Text(activeLine.ifBlank{state.currentTrack?.title.orEmpty()},color=Color.White,fontSize=23.sp,textAlign=TextAlign.Center)
                }
            }
            }
        }
        if(scene==0 && activeLine.isNotBlank())Text(activeLine,style=MaterialTheme.typography.bodyMedium)
        Text(state.currentTrack?.title.orEmpty(),style=MaterialTheme.typography.titleMedium)
        LinearProgressIndicator(progress={progress},modifier=Modifier.fillMaxWidth())
        Button(controller::togglePlayPause){Text(if(state.isPlaying)strings.pause else strings.play)}
    }
}

@Composable
private fun TrainWindowVideo(uri:String,state:PlayerUiState,modifier:Modifier){
    val context=LocalContext.current
    val player=remember(uri){ExoPlayer.Builder(context).build().apply{
        volume=0f;setMediaItem(MediaItem.fromUri(uri));prepare()
    }}
    DisposableEffect(player){onDispose{player.release()}}
    LaunchedEffect(player,state.positionMs,state.isPlaying){
        if(kotlin.math.abs(player.currentPosition-state.positionMs)>1000)player.seekTo(state.positionMs)
        player.playWhenReady=state.isPlaying
    }
    AndroidView(factory={ctx->android.view.TextureView(ctx).also{player.setVideoTextureView(it)}},modifier=modifier)
}
