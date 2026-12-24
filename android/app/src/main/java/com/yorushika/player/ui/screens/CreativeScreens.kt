package com.yorushika.player.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import com.yorushika.player.core.*
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.components.SquareCoverArtwork
import com.yorushika.player.ui.theme.parseHexColorOrNull
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

@Composable
internal fun CreativeHeader(title:String,back:()->Unit) {
    Row(verticalAlignment=Alignment.CenterVertically) {
        IconButton(back){Icon(Icons.AutoMirrored.Rounded.ArrowBack,LocalAppStrings.current.back)}
        Text(title,style=MaterialTheme.typography.titleLarge)
    }
}
@Composable
fun PersonalStories(state:PlayerUiState,controller:PlayerController,play:(()->Unit)->Unit) {
    val strings=LocalAppStrings.current
    val s=strings.studio
    val context=LocalContext.current
    var selected by remember { mutableStateOf<String?>(null) }
    var deletion by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf(true) }
    val note=state.creative.stories.find{it.id==selected}
    fun save(transform:(StoryNote)->StoryNote) {
        controller.updateCreative { data -> data.copy(stories=data.stories.map{if(it.id==selected)transform(it) else it}) }
    }
    val picker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
        if(uri!=null) {
            runCatching{context.contentResolver.takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION)}
            save{it.copy(image=uri.toString())}
        }
    }
    Column(Modifier.fillMaxSize().padding(horizontal=16.dp)){
        CreativeHeader(s.story){if(selected!=null)selected=null else controller.openSecondary(SecondaryDestination.STORY)}
        if(note==null){
            Button({val id=UUID.randomUUID().toString();controller.updateCreative{it.copy(stories=listOf(StoryNote(id))+it.stories)};selected=id;editing=true}){Text(s.newStory)}
            LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){
                if(state.creative.stories.isEmpty())item{Text(s.storyEmpty)}
                items(state.creative.stories,key={it.id}){entry->
                    Row(verticalAlignment=Alignment.CenterVertically){
                        TextButton({selected=entry.id;editing=false},Modifier.weight(1f)){Text(entry.title.ifBlank{s.storyTitle})}
                        TextButton({deletion=entry.id}){Text(strings.delete)}
                    }
                }
            }
        }else{
            Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(10.dp)) {
                TextButton({editing=!editing}){Text(if(editing)strings.doneAction else strings.manageAction)}
                if(editing){
                    OutlinedTextField(note.title,{value->save{it.copy(title=value)}},label={Text(s.storyTitle)},modifier=Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton({ save { it.copy(body = it.body + "**" + s.text + "**") } }) { Text("B", fontWeight = FontWeight.Bold) }
                        TextButton({ save { it.copy(body = it.body + "*" + s.text + "*") } }) { Text("I", fontStyle = FontStyle.Italic) }
                        TextButton({ save { it.copy(body = it.body + "<u>" + s.text + "</u>") } }) { Text("U", textDecoration = TextDecoration.Underline) }
                    }
                    OutlinedTextField(note.body,{value->save{it.copy(body=value)}},label={Text(s.storyBody)},modifier=Modifier.fillMaxWidth().heightIn(min=160.dp))
                }else{
                    Text(note.title,style=MaterialTheme.typography.headlineMedium)
                    Text(remember(note.body) {
                        buildAnnotatedString {
                            val pattern = Regex("""(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(<u>([^<]+)</u>)""")
                            var position = 0
                            pattern.findAll(note.body).forEach { match ->
                                append(note.body.substring(position, match.range.first))
                                when {
                                    match.groups[2] != null -> withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(match.groupValues[2]) }
                                    match.groups[4] != null -> withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { append(match.groupValues[4]) }
                                    else -> withStyle(SpanStyle(textDecoration = TextDecoration.Underline)) { append(match.groupValues[6]) }
                                }
                                position = match.range.last + 1
                            }
                            append(note.body.substring(position))
                        }
                    },style=MaterialTheme.typography.bodyLarge)
                }
                if(note.image.isNotEmpty()) SquareCoverArtwork(note.image,null,null,Modifier.fillMaxWidth().aspectRatio(1f))
                if(editing) {
                    TextButton({picker.launch(arrayOf("image/*"))}){Text(s.illustration)}
                    if(note.image.isNotEmpty())TextButton({save{it.copy(image="")}}){Text(strings.delete)}
                    OutlinedTextField(query,{query=it},label={Text(s.addClip)},modifier=Modifier.fillMaxWidth())
                    if(query.isNotBlank()) GlobalSearch.local(state.tracks,query,state.missingTrackIds).filterNot{it.missing}.forEach{hit->
                        TextButton({save{it.copy(clipTrackId=hit.track.id,clipStartMs=0)};query=""}){Text(hit.track.title)}
                    }
                }
                val track=state.tracks.find{it.id==note.clipTrackId}
                if(track!=null){
                    Text(s.clip+" · "+track.title)
                    if(editing){
                        val end=(track.durationMs-30_000L).coerceAtLeast(1L)
                        Slider(note.clipStartMs.coerceAtMost(end).toFloat(),{value->save{it.copy(clipStartMs=value.toLong())}},valueRange=0f..end.toFloat())
                    }
                    Text(HomeTools.formatQuoteTime(note.clipStartMs)+" – "+HomeTools.formatQuoteTime(note.clipStartMs+30_000))
                    Row{
                        Button({play{controller.playStoryExcerpt(track.id,note.clipStartMs)}}){Text(strings.play)}
                        TextButton(controller::stopStoryExcerpt){Text(s.stopClip)}
                    }
                }
            }
        }
    }
    deletion?.let{id->AlertDialog(onDismissRequest={deletion=null},title={Text(s.storyDelete)},confirmButton={TextButton({
        controller.updateCreative{it.copy(stories=it.stories.filterNot{entry->entry.id==id})};deletion=null
    }){Text(strings.delete)}},dismissButton={TextButton({deletion=null}){Text(strings.cancel)}})}
}
@Composable
fun InterviewScreen(back:()->Unit) {
    val strings=LocalAppStrings.current
    val context=LocalContext.current
    Column(Modifier.fillMaxSize().padding(16.dp)){
        CreativeHeader(strings.studio.interviews,back)
        LazyColumn(verticalArrangement=Arrangement.spacedBy(12.dp)){
            item{Text(strings.studio.interviewNote,style=MaterialTheme.typography.bodySmall)}
            items(InterviewArchive.entries){entry->
                Text(entry.title,style=MaterialTheme.typography.titleLarge)
                Text(entry.meta,style=MaterialTheme.typography.bodySmall)
                Text(entry.lead)
                entry.questions.forEach{pair->
                    Text(pair.question,style=MaterialTheme.typography.titleMedium)
                    Text(pair.speaker,style=MaterialTheme.typography.labelMedium,color=MaterialTheme.colorScheme.primary)
                    Text(pair.answer)
                }
                Text(entry.source,style=MaterialTheme.typography.bodySmall)
                entry.url?.let{url->TextButton({runCatching{context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)))}}){Text(strings.studio.source)}}
            }
        }
    }
}
@Composable
fun AdvancedSettings(state:PlayerUiState,controller:PlayerController) {
    val strings=LocalAppStrings.current
    val s=strings.studio
    val context=LocalContext.current
    val scope=rememberCoroutineScope()
    val scheme=MaterialTheme.colorScheme
    var release by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    fun hex(color:Color)=String.format("#%06X",android.graphics.Color.rgb((color.red*255).toInt(),(color.green*255).toInt(),(color.blue*255).toInt()) and 0xffffff)
    val defaults=listOf(scheme.background,scheme.surface,scheme.onSurface,scheme.onSurfaceVariant,scheme.primary,scheme.outline).map(::hex)
    var palette by remember { mutableStateOf(state.creative.colors.takeIf{it.size==6}?:defaults) }
    var highlight by remember { mutableStateOf(state.creative.highlight) }
    val sizes=state.creative.lyricSizes.takeIf{it.size==3}?:listOf(23,16,14)
    val parsedColors=palette.map{parseHexColorOrNull(it)}
    val previewBg=parsedColors[0]?:scheme.background
    val previewSurface=parsedColors[1]?:scheme.surface
    val previewText=parsedColors[2]?:scheme.onSurface
    val previewMuted=parsedColors[3]?:scheme.onSurfaceVariant
    val previewAccent=parsedColors[4]?:scheme.primary
    val previewOutline=parsedColors[5]?:scheme.outline
    val previewHighlight=parseHexColorOrNull(highlight)?:previewAccent
    val contrast=(maxOf(previewSurface.luminance(),previewText.luminance())+.05f)/(minOf(previewSurface.luminance(),previewText.luminance())+.05f)

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
        CreativeHeader(s.advanced){controller.openSecondary(null)}

        AdvancedAppearancePreviewCard(
            bg = previewBg,
            surface = previewSurface,
            text = previewText,
            muted = previewMuted,
            accent = previewAccent,
            outline = previewOutline,
            highlight = previewHighlight,
            origSizeSp = sizes[0],
            transSizeSp = sizes[1],
            romaSizeSp = sizes[2],
            vertical = state.creative.vertical,
            contrastRatio = contrast,
        )

        Text(s.customPalette,style=MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            listOf(
                "纸本浅色" to listOf("#F5F5F1", "#FFFFFF", "#202C35", "#65717B", "#356D8B", "#D8D2C5"),
                "月夜深蓝" to listOf("#0E1D42", "#152857", "#F4ECD4", "#9AB2DB", "#F3E4A2", "#2C4378"),
                "春泥暖粉" to listOf("#FDF6F5", "#FFFFFF", "#2D1E22", "#8C6E76", "#C45C74", "#EBD5DA"),
            ).forEach { (presetName, presetCols) ->
                OutlinedButton(
                    onClick = {
                        palette = presetCols
                        highlight = presetCols[4]
                    },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Box(
                        Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(parseHexColorOrNull(presetCols[4]) ?: scheme.primary),
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(presetName, style = MaterialTheme.typography.labelMedium)
                }
            }
        }
        listOf(s.background,s.surface,s.text,s.muted,s.accent,s.outline).forEachIndexed{index,label->
            val swatch=parsedColors[index]
            OutlinedTextField(
                value = palette[index],
                onValueChange = { value -> palette = palette.toMutableList().also { it[index] = value } },
                label = { Text(label) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                leadingIcon = {
                    Box(
                        Modifier
                            .size(18.dp)
                            .clip(CircleShape)
                            .background(swatch ?: Color.Transparent)
                            .border(1.dp, if (swatch != null) scheme.outline else scheme.error, CircleShape),
                    )
                },
            )
        }
        if(contrast<4.5f)Text(s.contrast,color=MaterialTheme.colorScheme.error)
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
            Button({controller.updateCreative{it.copy(colors=palette)}},enabled=parsedColors.all{it!=null}){Text(strings.saveAction)}
            TextButton({controller.updateCreative{it.copy(colors=emptyList())};palette=defaults}){Text(strings.followThemeColor)}
        }
        Text(s.lyricsSize,style=MaterialTheme.typography.titleMedium)
        listOf(s.original,s.translation,s.romaji).forEachIndexed{index,label->
            Text("$label · "+sizes[index]);Slider(sizes[index].toFloat(),{value->controller.updateCreative{it.copy(lyricSizes=sizes.toMutableList().also{it[index]=value.toInt()})}},valueRange=12f..48f,steps=35)
        }
        OutlinedTextField(
            value = highlight,
            onValueChange = { highlight = it },
            label = { Text(s.highlight) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            leadingIcon = {
                Box(
                    Modifier
                        .size(18.dp)
                        .clip(CircleShape)
                        .background(previewHighlight)
                        .border(1.dp, scheme.outline, CircleShape),
                )
            },
        )
        Button({controller.updateCreative{it.copy(highlight=highlight)}},enabled=highlight.isBlank()||parseHexColorOrNull(highlight)!=null){Text(strings.saveAction)}
        CardToggle(s.vertical,state.creative.vertical){value->controller.updateCreative{it.copy(vertical=value)}}
        CardToggle(s.reduceMotion,state.creative.reduceMotion){value->controller.updateCreative{it.copy(reduceMotion=value)}}
        CardChoices(s.titleLanguage,listOf(s.follow,s.japanese,s.chinese,s.english),state.creative.titleLanguage){value->controller.updateCreative{it.copy(titleLanguage=value)}}
        Text(s.guide,style=MaterialTheme.typography.titleMedium);Text(s.guideText)
        Text(s.about,style=MaterialTheme.typography.titleMedium)
        Text("Yorushika Player · v0.1.7")
        Text("Lyrics 4U")
        Text(s.credentialNote)
        TextButton({context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/Asuka-deer715/yorushika-player")))}){Text(s.repo)}
        TextButton({context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/Asuka-deer715/yorushika-player/issues")))}){Text(s.feedback)}
        Button({
            loading=true
            scope.launch {
                release=withContext(Dispatchers.IO){com.yorushika.player.online.ReleaseChecker.latestTag()?.let{s.latest+" · "+it}?:s.updateFailed}
                loading=false
            }
        },enabled=!loading){Text(s.checkUpdate)}
        if(release.isNotBlank())Text(release)
    }
}

@Composable
private fun AdvancedAppearancePreviewCard(
    bg: Color,
    surface: Color,
    text: Color,
    muted: Color,
    accent: Color,
    outline: Color,
    highlight: Color,
    origSizeSp: Int,
    transSizeSp: Int,
    romaSizeSp: Int,
    vertical: Boolean,
    contrastRatio: Float,
) {
    val onAccent = if (accent.luminance() > 0.45f) Color(0xFF111111) else Color.White
    val goodContrast = contrastRatio >= 4.5f
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = bg,
        border = BorderStroke(1.dp, outline),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("advanced_live_preview"),
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "实时预览",
                    style = MaterialTheme.typography.labelMedium,
                    color = muted,
                )
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = if (goodContrast) accent.copy(alpha = 0.14f) else Color(0x28EF4444),
                ) {
                    Text(
                        text = String.format("对比度 %.1f · %s", contrastRatio, if (goodContrast) "良好" else "偏低"),
                        style = MaterialTheme.typography.labelSmall,
                        color = if (goodContrast) accent else Color(0xFFEF4444),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
            }

            Surface(
                shape = RoundedCornerShape(12.dp),
                color = surface,
                border = BorderStroke(1.dp, outline.copy(alpha = 0.8f)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(accent),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text("夜", color = onAccent, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "だから僕は音楽を辞めた",
                                color = text,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "ヨルシカ · 外观联动效果",
                                color = muted,
                                style = MaterialTheme.typography.labelSmall,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(accent),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text("▶", color = onAccent, fontSize = 11.sp)
                        }
                    }

                    HorizontalDivider(thickness = 0.6.dp, color = outline.copy(alpha = 0.65f))

                    if (vertical) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.Top,
                        ) {
                            Text(
                                text = "考\nえ\nた\nっ\nて",
                                color = highlight,
                                fontSize = origSizeSp.coerceIn(13, 24).sp,
                                lineHeight = (origSizeSp.coerceIn(13, 24) + 3).sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Spacer(Modifier.width(18.dp))
                            Text(
                                text = "就\n算\n思\n考\n也",
                                color = text,
                                fontSize = transSizeSp.coerceIn(12, 20).sp,
                                lineHeight = (transSizeSp.coerceIn(12, 20) + 3).sp,
                            )
                        }
                    } else {
                        Column(
                            modifier = Modifier.padding(vertical = 2.dp),
                            verticalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Text(
                                text = "考えたってわからないし",
                                color = highlight,
                                fontSize = origSizeSp.coerceIn(13, 30).sp,
                                lineHeight = (origSizeSp.coerceIn(13, 30) + 6).sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "就算思考也弄不明白",
                                color = text,
                                fontSize = transSizeSp.coerceIn(12, 24).sp,
                                lineHeight = (transSizeSp.coerceIn(12, 24) + 5).sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "kangaetatte wakaranai shi",
                                color = muted,
                                fontSize = romaSizeSp.coerceIn(11, 20).sp,
                                lineHeight = (romaSizeSp.coerceIn(11, 20) + 4).sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text("01:14", color = muted, style = MaterialTheme.typography.labelSmall)
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(4.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(outline.copy(alpha = 0.7f)),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(0.58f)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(accent),
                            )
                        }
                        Text("04:02", color = muted, style = MaterialTheme.typography.labelSmall)
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(bg, surface, text, muted, accent, outline).forEach { col ->
                        Box(
                            Modifier
                                .size(12.dp)
                                .clip(CircleShape)
                                .background(col)
                                .border(0.6.dp, outline, CircleShape),
                        )
                    }
                }
                Text(
                    text = if (vertical) "竖排歌词" else "横排歌词",
                    style = MaterialTheme.typography.labelSmall,
                    color = muted,
                )
            }
        }
    }
}
