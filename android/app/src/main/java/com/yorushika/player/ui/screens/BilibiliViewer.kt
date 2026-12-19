package com.yorushika.player.ui.screens

import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.yorushika.player.core.*
import kotlinx.coroutines.delay

@Composable
fun BilibiliViewer(state:PlayerUiState, pauseAudio:()->Unit,update:(VideoNowPlaying?)->Unit = {},initialUrl:String="",dismiss:()->Unit) {
    val strings=LocalAppStrings.current
    val s=strings.studio
    val context=LocalContext.current
    var input by remember{mutableStateOf(initialUrl)}
    var part by remember{mutableStateOf((OnlineLinkParser.parse(initialUrl) as? OnlineLinkParseResult.Success)?.link?.part?.toString()?:"1")}
    var danmaku by remember{mutableStateOf(true)}
    var playingUrl by remember{mutableStateOf("")}
    var error by remember{mutableStateOf(false)}
    var title by remember{mutableStateOf("")}
    var position by remember{mutableFloatStateOf(0f)}
    var duration by remember{mutableFloatStateOf(0f)}
    val web=remember{
        WebView(context).apply{
            settings.javaScriptEnabled=true
            settings.domStorageEnabled=true
            settings.mediaPlaybackRequiresUserGesture=true
            settings.allowFileAccess=false
            settings.allowContentAccess=false
            CookieManager.getInstance().setAcceptCookie(true)
            webViewClient=object:WebViewClient(){
                override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest):Boolean{
                    val host=request.url.host.orEmpty()
                    return request.isForMainFrame&&(request.url.scheme!="https"||!(host=="bilibili.com"||host.endsWith(".bilibili.com")))
                }
            }
        }
    }
    DisposableEffect(Unit){onDispose{update(null);web.onPause();web.destroy()}}
    LaunchedEffect(initialUrl){
        if(initialUrl.isNotBlank()){
            val link=(OnlineLinkParser.parse(initialUrl) as? OnlineLinkParseResult.Success)?.link
            if(link?.platform==OnlineLinkPlatform.BILIBILI){playingUrl=link.url.replaceFirst("http:","https:");web.loadUrl(playingUrl);pauseAudio()}
        }
    }
    val danmakuScript="(()=>{let s=document.getElementById('yorushika-danmaku');if(!s){s=document.createElement('style');s.id='yorushika-danmaku';document.head.append(s);}s.textContent="+
        if(danmaku)"'';})()"else"'[class*=\"danmaku\"][class*=\"container\"],.bilibili-player-video-danmaku,.bpx-player-dm-wrap{visibility:hidden!important}';})()"
    LaunchedEffect(danmaku){web.evaluateJavascript(danmakuScript,null)}
    var lastCommand by remember { mutableLongStateOf(state.videoCommand) }
    LaunchedEffect(state.videoCommand) {
        if (state.videoCommand != lastCommand) {
            lastCommand = state.videoCommand
            web.evaluateJavascript("(()=>{let v=document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}})()", null)
        }
    }
    LaunchedEffect(state.audioPlayGeneration){web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.pause())",null)}
    LaunchedEffect(state.effectiveVolume){web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>{v.volume="+state.effectiveVolume+";v.muted="+state.muted+"})",null)}
    LaunchedEffect(web,playingUrl,danmaku,state.effectiveVolume,state.muted){
        if(playingUrl.isNotEmpty())while(true){
            web.evaluateJavascript(danmakuScript,null)
            web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>{v.volume="+state.effectiveVolume+";v.muted="+state.muted+"})",null)

            web.evaluateJavascript("(()=>{const v=document.querySelector('video');return v ? JSON.stringify({title:document.title,position:v.currentTime,duration:v.duration,playing:!v.paused}) : ''})()"){raw->
                runCatching{
                    val json=org.json.JSONTokener(raw).nextValue() as? String ?: ""
                    val data=org.json.JSONObject(json)
                    title=data.optString("title");position=data.optDouble("position",0.0).toFloat();duration=data.optDouble("duration",0.0).toFloat()
                    if(data.optBoolean("playing"))pauseAudio()
                    if(duration.isFinite()&&duration>0)update(VideoNowPlaying(title,(position*1000).toLong(),(duration*1000).toLong(),data.optBoolean("playing")))
                }
            }
            delay(900)
        }
    }
    Dialog(onDismissRequest=dismiss,properties=DialogProperties(usePlatformDefaultWidth=false)){
        Surface(Modifier.fillMaxSize()){
            Column(Modifier.padding(10.dp)){
                CreativeHeader(s.bilibili,dismiss)
                OutlinedTextField(input,{input=it},label={Text(s.videoLink)},modifier=Modifier.fillMaxWidth(),singleLine=true)
                OutlinedTextField(part,{part=it.filter(Char::isDigit).take(4)},label={Text(s.videoPart)},singleLine=true)
                Row{
                    Button({
                        val link=(OnlineLinkParser.parse(input) as? OnlineLinkParseResult.Success)?.link
                        if(link?.platform==OnlineLinkPlatform.BILIBILI){playingUrl="https://www.bilibili.com/video/"+link.remoteId+"?p="+(part.toIntOrNull()?.coerceIn(1,9999)?:link.part);web.loadUrl(playingUrl);pauseAudio();error=false}else error=true
                    }){Text(s.openVideo)}
                    TextButton({if(playingUrl.isNotEmpty())web.loadUrl(playingUrl) else web.reload()}){Text(s.reload)}
                    TextButton({web.loadUrl("https://passport.bilibili.com/login")}){Text(s.videoLogin)}
                }
                CardToggle(s.danmaku,danmaku){danmaku=it}
                if(error)Text(s.invalidLink,color=MaterialTheme.colorScheme.error)
                AndroidView(factory={web},modifier=Modifier.weight(1f).fillMaxWidth())
                if(title.isNotBlank())Text(title,maxLines=1)
                if(duration.isFinite()&&duration>0) Slider(position.coerceIn(0f,duration),{value->
                    position=value;web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.currentTime="+value+")",null)
                },valueRange=0f..duration)
            }
        }
    }
}
