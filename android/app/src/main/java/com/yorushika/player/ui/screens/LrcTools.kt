package com.yorushika.player.ui.screens

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricTiming
import com.yorushika.player.core.LyricsData
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
internal fun rememberLrcExporter(): (String, LyricsData) -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var pending by remember { mutableStateOf<String?>(null) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/plain")) { uri ->
        val text = pending
        pending = null
        if (uri != null && text != null) scope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching {
                    checkNotNull(context.contentResolver.openOutputStream(uri)).bufferedWriter().use { it.write(text) }
                }
            }
            result.exceptionOrNull()?.let { Toast.makeText(context, it.localizedMessage, Toast.LENGTH_LONG).show() }
        }
    }
    return { title, data ->
        pending = LyricTiming.lrc(data.lines, data.offsetMs)
        picker.launch(title.ifBlank { "lyrics" }.replace('/', '_') + ".lrc")
    }
}

@Composable
internal fun ShiftLineItems(index: Int, onShift: (Long) -> Unit) {
    if (index < 0) return
    val label = LocalAppStrings.current.shiftFollowing
    listOf(-500L, 500L).forEach { delta ->
        DropdownMenuItem(text = { Text(label + if (delta < 0) " −0.5s" else " +0.5s") },
            onClick = { onShift(delta) }, modifier = Modifier.testTag("shift_lyrics_$delta"))
    }
}

@Composable
internal fun MvTimingMenu(title: String, data: LyricsData, index: Int, shift: (Int, Long) -> Unit,
                          adjust: (Long) -> Unit, reset: () -> Unit) {
    val strings = LocalAppStrings.current
    var expanded by remember { mutableStateOf(false) }
    val export = rememberLrcExporter()
    Box {
        TextButton(onClick = { expanded = true }) { Text("%.1fs".format(data.offsetMs / 1000.0), color = Color.White) }
        DropdownMenu(expanded, { expanded = false }) {
            ShiftLineItems(index) { shift(index, it); expanded = false }
            DropdownMenuItem(text = { Text(strings.exportLrc) }, onClick = { export(title, data); expanded = false })
            HorizontalDivider()
            DropdownMenuItem(text = { Text("-0.5s") }, onClick = { adjust(-500) })
            DropdownMenuItem(text = { Text(strings.tapResetZero) }, onClick = reset, modifier = Modifier.testTag("mv_offset_reset"))
            DropdownMenuItem(text = { Text("+0.5s") }, onClick = { adjust(500) })
        }
    }
}
