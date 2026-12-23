package com.yorushika.player.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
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

data class CardInput(
    val id: String,
    val title: String,
    val artist: String,
    val excerpt: String,
    val fullText: String = excerpt,
    val coverUrl: String = "",
    val coverKey: String? = null,
    val progress: Float? = null,
    val translatedExcerpt: String = "",
    val translatedFull: String = "",
    val positionMs: Long? = null,
    val durationMs: Long? = null,
)

private val TEMPLATE_IDS = listOf("compact", "classic", "immersive", "depth", "quiet")
private val ALL_RATIO_IDS = listOf("auto", "4:5", "9:16", "1:1")
private val PHOTO_RATIO_IDS = listOf("9:16", "4:5", "1:1")
private val FONT_IDS = listOf("genryu", "genwan", "sans", "serif", "hand")
private val VARIANT_IDS = listOf("content", "tonal", "vibrant", "mono")
private val DARK_MODE_IDS = listOf("auto", "light", "dark")
private val BLUR_IDS = listOf("light", "mid", "heavy")

internal fun lyricBlocks(text: String): List<Pair<String, String>> = text.trim()
    .split(Regex("\\r?\\n[ \\t]*\\r?\\n"))
    .map { block ->
        val lines = block.lines().filter { it.isNotBlank() }
        lines.firstOrNull().orEmpty() to lines.drop(1).joinToString("\n")
    }.filter { it.first.isNotBlank() }

internal fun limitCardExcerpt(text: String, mode: String): String {
    if (mode != "blocks") return text.lines().take(5).joinToString("\n")
    var groups = 0
    var startsGroup = true
    return text.lines().takeWhile { line ->
        if (line.isBlank()) startsGroup = true
        else if (startsGroup) {
            groups++
            startsGroup = false
        }
        groups <= 5
    }.joinToString("\n")
}

internal fun Lyrics4UState.toFallbackCardDesign(neteaseId: String?): CardDesign {
    val tplIdx = TEMPLATE_IDS.indexOf(template).coerceAtLeast(0)
    val aspectIdx = when (ratio) {
        "1:1" -> 1
        "9:16" -> 2
        else -> 0
    }
    val fontIdx = when (font) {
        "sans" -> 1
        "hand" -> 3
        else -> 0
    }
    val paletteIdx = when (darkMode) {
        "light" -> 1
        "dark" -> 2
        else -> if (variant == "vibrant") 3 else 0
    }
    val blurIdx = when (blur) {
        "light" -> 1
        "mid" -> 2
        "heavy" -> 3
        else -> 0
    }
    return CardDesign(
        title = title,
        artist = artist,
        text = if (parseMode == "blocks") lyricBlocks(lyrics).joinToString("\n") { (original, translation) ->
            if (showTrans && translation.isNotBlank()) "$original  /  $translation" else original
        } else lyrics,
        template = tplIdx,
        aspect = aspectIdx,
        resolution = resolution,
        font = fontIdx,
        palette = paletteIdx,
        coverColors = useCoverColor,
        blur = blurIdx,
        shift = (depthX - 0.5f) * 2f,
        emphasis = focusIndex ?: -1,
        showDate = showDate,
        progress = if (showProgress) progress else null,
        neteaseId = neteaseId,
        showQr = showQr,
        showRuby = showRuby,
    )
}

/**
 * 歌词分享卡工坊（集成合作项目 Lyrics 4U 离线渲染引擎：spacedge/lyric-card-generator）。
 */
@Composable
fun CardStudio(input: CardInput, dismiss: () -> Unit) {
    val strings = LocalAppStrings.current
    val s = strings.studio
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val netease = input.id.takeIf { it.startsWith("netease:") }?.substringAfter(':')
    val shareLink = netease?.let { "https://music.163.com/song?id=$it" }.orEmpty()
    val hasBilingual = input.translatedExcerpt.isNotBlank() || input.translatedFull.isNotBlank()

    var whole by remember { mutableStateOf(false) }
    var bilingual by remember { mutableStateOf(hasBilingual) }
    var draft by remember(input) {
        val initialText = if (hasBilingual) input.translatedExcerpt.ifBlank { input.excerpt } else input.excerpt
        mutableStateOf(
            Lyrics4UState(
                title = input.title,
                artist = input.artist,
                lyrics = initialText,
                parseMode = if (hasBilingual) "blocks" else "single",
                showTrans = hasBilingual,
                showProgress = input.progress != null,
                progress = input.progress,
                positionMs = input.positionMs,
                durationMs = input.durationMs,
                shareLink = shareLink,
            ),
        )
    }

    var coverUri by remember { mutableStateOf<Uri?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var exporting by remember { mutableStateOf(false) }
    val exportController = remember { Lyrics4UExportController() }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { coverUri = it }

    val cover by produceState<Bitmap?>(null, input.coverUrl, coverUri) {
        value = withContext(Dispatchers.IO) {
            val uri = coverUri
            if (uri != null) {
                runCatching { RemoteCoverCache.loadSync(context, uri.toString(), 768) }.getOrNull()
            } else {
                RemoteCoverCache.loadSync(context, input.coverUrl, 768)
                    ?: BitmapFactory.decodeResource(context.resources, coverDrawableForKey(input.coverKey))
            }
        }
    }

    suspend fun renderFinalBitmap(snapshot: Lyrics4UState, coverBitmap: Bitmap?): Bitmap {
        return exportController.exportBitmap(snapshot)
            ?: withContext(Dispatchers.Default) {
                CardDesignRenderer.render(snapshot.toFallbackCardDesign(netease), coverBitmap)
            }
    }

    val export = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { uri ->
        if (uri != null) {
            exporting = true
            val snapshot = draft
            val image = cover
            scope.launch {
                notice = runCatching {
                    val bitmap = renderFinalBitmap(snapshot, image)
                    withContext(Dispatchers.IO) {
                        try {
                            context.contentResolver.openOutputStream(uri)?.use {
                                check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it))
                            } ?: error("output")
                        } finally {
                            bitmap.recycle()
                        }
                    }
                }.fold({ s.exportDone }, { s.exportFailed })
                exporting = false
            }
        }
    }

    val ratioIds = if (draft.supportsAutoRatio) ALL_RATIO_IDS else PHOTO_RATIO_IDS
    val ratioLabels = ratioIds.map { if (it == "auto") s.cardAutoRatio else it }
    val selectedRatioIdx = ratioIds.indexOf(draft.ratio).coerceAtLeast(0)

    Dialog(onDismissRequest = dismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(
            Modifier
                .fillMaxSize()
                .padding(14.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = MaterialTheme.colorScheme.surface,
                tonalElevation = 2.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text(s.studio, style = MaterialTheme.typography.titleLarge)
                            Text(
                                "Powered by Lyrics 4U",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        TextButton(dismiss) { Text(strings.close) }
                    }

                    Lyrics4UCardPreview(
                        state = draft,
                        coverBitmap = cover,
                        exportController = exportController,
                        modifier = Modifier
                            .shadow(10.dp, RoundedCornerShape(16.dp))
                            .clip(RoundedCornerShape(16.dp)),
                    )

                    CardChoices(
                        s.layout,
                        listOf(s.compact, s.classic, s.immersive, s.depth, s.space),
                        TEMPLATE_IDS.indexOf(draft.template).coerceAtLeast(0),
                    ) { idx ->
                        val nextTpl = TEMPLATE_IDS[idx]
                        val nextRatio = if (nextTpl in setOf("immersive", "depth") && draft.ratio == "auto") "9:16" else draft.ratio
                        draft = draft.copy(template = nextTpl, ratio = nextRatio)
                    }

                    CardChoices(s.aspect, ratioLabels, selectedRatioIdx) { idx ->
                        draft = draft.copy(ratio = ratioIds[idx])
                    }

                    CardChoices(
                        s.font,
                        listOf(s.cardGenRyu, s.cardGenWan, s.sans, s.serif, s.hand),
                        FONT_IDS.indexOf(draft.font).coerceAtLeast(0),
                    ) { idx ->
                        draft = draft.copy(font = FONT_IDS[idx])
                    }

                    CardChoices(
                        s.cardThemeMode,
                        listOf(s.cardThemeAuto, s.light, s.dark),
                        DARK_MODE_IDS.indexOf(draft.darkMode).coerceAtLeast(0),
                    ) { idx ->
                        draft = draft.copy(darkMode = DARK_MODE_IDS[idx])
                    }

                    if (draft.supportsStyle) {
                        CardChoices(
                            s.style,
                            listOf(s.cardVariantContent, s.cardVariantTonal, s.cardVariantVibrant, s.cardVariantMono),
                            VARIANT_IDS.indexOf(draft.variant).coerceAtLeast(0),
                        ) { idx ->
                            draft = draft.copy(variant = VARIANT_IDS[idx])
                        }
                    }

                    if (draft.supportsBlur) {
                        CardChoices(
                            s.blur,
                            listOf(s.cardBlurLight, s.cardBlurMid, s.cardBlurHeavy),
                            BLUR_IDS.indexOf(draft.blur).coerceAtLeast(1),
                        ) { idx ->
                            draft = draft.copy(blur = BLUR_IDS[idx])
                        }
                    }

                    if (draft.supportsCrop) {
                        Slider(
                            value = draft.depthX,
                            onValueChange = { draft = draft.copy(depthX = it) },
                            valueRange = 0f..1f,
                        )
                    }

                    CardChoices("", listOf(s.snippet, s.wholeSong), if (whole) 1 else 0) { idx ->
                        whole = idx == 1
                        val nextText = if (whole) {
                            if (bilingual) input.translatedFull.ifBlank { input.fullText } else input.fullText
                        } else {
                            if (bilingual) input.translatedExcerpt.ifBlank { input.excerpt } else input.excerpt
                        }
                        draft = draft.copy(lyrics = nextText, focusIndex = null)
                    }

                    OutlinedTextField(
                        draft.title,
                        { draft = draft.copy(title = it) },
                        label = { Text(s.trackInfo) },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        draft.artist,
                        { draft = draft.copy(artist = it) },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        draft.lyrics,
                        { next ->
                            val limited = if (whole) next else limitCardExcerpt(next, draft.parseMode)
                            draft = draft.copy(lyrics = limited)
                        },
                        label = { Text(s.lyricsEdit) },
                        modifier = Modifier.fillMaxWidth(),
                    )

                    if (draft.supportsNote) {
                        OutlinedTextField(
                            draft.noteText,
                            { draft = draft.copy(noteText = it) },
                            label = { Text(s.cardNote) },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    Text(s.focus, style = MaterialTheme.typography.labelMedium)
                    val selectableLines = remember(draft.lyrics, draft.parseMode) {
                        val raw = draft.lyrics.lines().filter { it.isNotBlank() }
                        if (draft.parseMode == "blocks") lyricBlocks(draft.lyrics).map { it.first }
                        else raw
                    }
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        selectableLines.take(60).forEachIndexed { index, line ->
                            FilterChip(
                                selected = draft.focusIndex == index,
                                onClick = {
                                    draft = draft.copy(focusIndex = if (draft.focusIndex == index) null else index)
                                },
                                label = { Text(line.take(20)) },
                            )
                        }
                    }

                    TextButton({ picker.launch("image/*") }) { Text(s.cover) }

                    if (hasBilingual) {
                        CardToggle(s.bilingual, bilingual) { value ->
                            bilingual = value
                            val nextText = if (whole) {
                                if (value) input.translatedFull.ifBlank { input.fullText } else input.fullText
                            } else {
                                if (value) input.translatedExcerpt.ifBlank { input.excerpt } else input.excerpt
                            }
                            draft = draft.copy(
                                lyrics = nextText,
                                parseMode = if (value) "blocks" else "single",
                                showTrans = value,
                                focusIndex = null,
                            )
                        }
                    }
                    CardToggle(s.ruby, draft.showRuby) { draft = draft.copy(showRuby = it) }
                    CardToggle(s.coverColor, draft.useCoverColor) { draft = draft.copy(useCoverColor = it) }
                    CardToggle(s.date, draft.showDate) { draft = draft.copy(showDate = it) }
                    if (input.durationMs != null && input.progress != null) {
                        CardToggle(s.progress, draft.showProgress) { draft = draft.copy(showProgress = it) }
                    }
                    if (draft.supportsQr && shareLink.isNotBlank()) {
                        CardToggle(s.qr, draft.showQr) { draft = draft.copy(showQr = it) }
                    }
                    CardChoices("", listOf("1080", "2160"), if (draft.resolution == 2160) 1 else 0) {
                        draft = draft.copy(resolution = if (it == 1) 2160 else 1080)
                    }

                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(
                            { export.launch("yorushika-card.png") },
                            enabled = !exporting,
                            modifier = Modifier.weight(1f),
                        ) { Text(s.export) }
                        Button(
                            onClick = {
                                exporting = true
                                val snapshot = draft
                                val image = cover
                                scope.launch {
                                    val uri = runCatching {
                                        val bitmap = renderFinalBitmap(snapshot, image)
                                        withContext(Dispatchers.IO) {
                                            val dir = java.io.File(context.cacheDir, "lyric-cards").apply { mkdirs() }
                                            val file = java.io.File(dir, "card-${System.currentTimeMillis()}.png")
                                            try {
                                                file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) }
                                            } finally {
                                                bitmap.recycle()
                                            }
                                            androidx.core.content.FileProvider.getUriForFile(
                                                context,
                                                "${context.packageName}.share",
                                                file,
                                            )
                                        }
                                    }.getOrNull()
                                    if (uri != null) {
                                        val intent = android.content.Intent(android.content.Intent.ACTION_SEND)
                                            .setType("image/png")
                                            .putExtra(android.content.Intent.EXTRA_STREAM, uri)
                                            .addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                        context.startActivity(android.content.Intent.createChooser(intent, s.share))
                                    } else {
                                        notice = s.exportFailed
                                    }
                                    exporting = false
                                }
                            },
                            enabled = !exporting,
                            modifier = Modifier.weight(1f),
                        ) { Text(s.share) }
                    }
                    notice?.let { Text(it) }
                }
            }
        }
    }
}

@Composable
internal fun CardChoices(label: String, values: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    if (label.isNotBlank()) Text(label, style = MaterialTheme.typography.labelMedium)
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        values.forEachIndexed { index, value ->
            FilterChip(index == selected, { onSelect(index) }, { Text(value) })
        }
    }
}

@Composable
internal fun CardToggle(label: String, value: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label)
        Switch(value, onChange)
    }
}
