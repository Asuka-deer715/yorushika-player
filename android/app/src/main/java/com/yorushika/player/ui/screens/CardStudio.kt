package com.yorushika.player.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.horizontalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.yorushika.player.core.*
import com.yorushika.player.ui.components.RemoteCoverCache
import com.yorushika.player.ui.theme.coverDrawableForKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class CardInput(val id: String, val title: String, val artist: String, val excerpt: String,
    val fullText: String = excerpt, val coverUrl: String = "", val coverKey: String? = null, val progress: Float? = null, val translatedExcerpt:String="",val translatedFull:String="")

@Composable
fun CardStudio(input: CardInput, dismiss: () -> Unit) {
    val strings = LocalAppStrings.current
    val s = strings.studio
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val netease = input.id.takeIf { it.startsWith("netease:") }?.substringAfter(':')
    var draft by remember(input) { mutableStateOf(CardDesign(input.title,input.artist,input.excerpt, progress = input.progress, neteaseId = netease)) }
    var whole by remember { mutableStateOf(false) }
    var bilingual by remember { mutableStateOf(false) }
    var useProgress by remember { mutableStateOf(input.progress != null) }
    var coverUri by remember { mutableStateOf<Uri?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var exporting by remember { mutableStateOf(false) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { coverUri = it }
    val cover by produceState<Bitmap?>(null,input.coverUrl,coverUri) {
        value = withContext(Dispatchers.IO) {
            val uri = coverUri
            if(uri != null) runCatching { RemoteCoverCache.loadSync(context,uri.toString(),768) }.getOrNull()
            else RemoteCoverCache.loadSync(context,input.coverUrl,768) ?: BitmapFactory.decodeResource(context.resources, coverDrawableForKey(input.coverKey))
        }
    }
    val preview by produceState<Bitmap?>(null, draft, cover, useProgress) {
        value = withContext(Dispatchers.Default) { CardDesignRenderer.render(draft.copy(progress=if(useProgress) input.progress else null),cover,480) }
    }
    val export = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { uri ->
        if(uri!=null) {
            exporting=true
            val snapshot = draft.copy(progress=if(useProgress) input.progress else null)
            val image = cover
            scope.launch {
                notice = withContext(Dispatchers.IO) { runCatching {
                    val bitmap=CardDesignRenderer.render(snapshot,image)
                    try { context.contentResolver.openOutputStream(uri)?.use{ check(bitmap.compress(Bitmap.CompressFormat.PNG,100,it)) } ?: error("output") }
                    finally { bitmap.recycle() }
                }.fold({s.exportDone},{s.exportFailed}) }
                exporting=false
            }
        }
    }
    Dialog(onDismissRequest=dismiss,properties=DialogProperties(usePlatformDefaultWidth=false)) {
        Column(Modifier.fillMaxSize().padding(18.dp).verticalScroll(rememberScrollState()), verticalArrangement=Arrangement.spacedBy(9.dp)) {
            Surface(color=MaterialTheme.colorScheme.surface, modifier=Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                        Text(s.studio,style=MaterialTheme.typography.titleLarge)
                        TextButton(dismiss){Text(strings.close)}
                    }
                    preview?.let { Image(it.asImageBitmap(),s.studio,Modifier.fillMaxWidth().aspectRatio(draft.ratio)) }
                    CardChoices(s.layout,listOf(s.compact,s.classic,s.immersive,s.depth,s.space),draft.template){draft=draft.copy(template=it)}
                    CardChoices(s.aspect,listOf("3:4","1:1","9:16","16:9"),draft.aspect){draft=draft.copy(aspect=it)}
                    CardChoices(s.font,listOf(s.serif,s.sans,s.mono,s.hand),draft.font){draft=draft.copy(font=it)}
                    CardChoices(s.style,listOf(s.natural,s.light,s.dark,s.colorful),draft.palette){draft=draft.copy(palette=it)}
                    CardChoices(s.blur,listOf("0","1","2","3"),draft.blur){draft=draft.copy(blur=it)}
                    if(draft.template==3) Slider(draft.shift,{draft=draft.copy(shift=it)},valueRange=-1f..1f)
                    CardChoices("",listOf(s.snippet,s.wholeSong),if(whole)1 else 0){
                        whole=it==1; draft=draft.copy(text=if(whole) (if(bilingual)input.translatedFull.ifBlank{input.fullText}else input.fullText) else (if(bilingual)input.translatedExcerpt.ifBlank{input.excerpt}else input.excerpt))
                    }
                    OutlinedTextField(draft.title,{draft=draft.copy(title=it)},label={Text(s.trackInfo)},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(draft.artist,{draft=draft.copy(artist=it)},modifier=Modifier.fillMaxWidth())
                    OutlinedTextField(draft.text,{draft=draft.copy(text=if(whole)it else it.lines().take(5).joinToString("\n"))},label={Text(s.lyricsEdit)},modifier=Modifier.fillMaxWidth())
                    Text(s.focus)
                    Row(Modifier.horizontalScroll(rememberScrollState())) {
                        draft.text.lines().take(100).forEachIndexed { index,line ->
                            FilterChip(draft.emphasis==index,{draft=draft.copy(emphasis=if(draft.emphasis==index)-1 else index)},{Text(line.take(20))})
                        }
                    }
                    TextButton({picker.launch("image/*")}) {Text(s.cover)}
                    if(input.translatedExcerpt.isNotBlank()||input.translatedFull.isNotBlank())CardToggle(s.bilingual,bilingual){value->
                        bilingual=value;draft=draft.copy(text=if(whole)(if(value)input.translatedFull.ifBlank{input.fullText}else input.fullText)
                            else(if(value)input.translatedExcerpt.ifBlank{input.excerpt}else input.excerpt))
                    }
                    CardToggle(s.ruby,draft.showRuby){draft=draft.copy(showRuby=it)}
                    CardToggle(s.coverColor,draft.coverColors){draft=draft.copy(coverColors=it)}
                    CardToggle(s.date,draft.showDate){draft=draft.copy(showDate=it)}
                    if(input.progress!=null) CardToggle(s.progress,useProgress){useProgress=it}
                    if(netease!=null) CardToggle(s.qr,draft.showQr){draft=draft.copy(showQr=it)}
                    CardChoices("",listOf("1080","2160"),if(draft.resolution==2160)1 else 0){draft=draft.copy(resolution=if(it==1)2160 else 1080)}
                    Button({export.launch("yorushika-card.png")},enabled=!exporting){Text(s.export)}
                    Button({
                        exporting=true
                        val snapshot=draft.copy(progress=if(useProgress)input.progress else null)
                        scope.launch{
                            val uri=withContext(Dispatchers.IO){runCatching{
                                val dir=java.io.File(context.cacheDir,"lyric-cards").apply{mkdirs()}
                                val file=java.io.File(dir,"card-"+System.currentTimeMillis()+".png")
                                val bitmap=CardDesignRenderer.render(snapshot,cover)
                                try{file.outputStream().use{check(bitmap.compress(Bitmap.CompressFormat.PNG,100,it))}}finally{bitmap.recycle()}
                                androidx.core.content.FileProvider.getUriForFile(context,context.packageName+".share",file)
                            }.getOrNull()}
                            if(uri!=null){val intent=android.content.Intent(android.content.Intent.ACTION_SEND).setType("image/png")
                                .putExtra(android.content.Intent.EXTRA_STREAM,uri).addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                context.startActivity(android.content.Intent.createChooser(intent,s.share))}
                            else notice=s.exportFailed
                            exporting=false
                        }
                    },enabled=!exporting){Text(s.share)}
                    notice?.let{Text(it)}
                }
            }
        }
    }
}
@Composable
internal fun CardChoices(label:String,values:List<String>,selected:Int,onSelect:(Int)->Unit) {
    if(label.isNotBlank()) Text(label,style=MaterialTheme.typography.labelMedium)
    Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(5.dp)){
        values.forEachIndexed { index,value -> FilterChip(index==selected,{onSelect(index)},{Text(value)}) }
    }
}
@Composable
internal fun CardToggle(label:String, value:Boolean, onChange:(Boolean)->Unit) {
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) { Text(label); Switch(value,onChange) }
}
