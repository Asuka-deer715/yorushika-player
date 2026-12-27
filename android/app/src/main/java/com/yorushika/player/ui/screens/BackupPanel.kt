package com.yorushika.player.ui.screens

import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.platform.LocalContext
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.MobileBackup
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.playback.PlayerController
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
internal fun BackupPanel(state: PlayerUiState, controller: PlayerController) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var preview by remember { mutableStateOf<MobileBackup.Plan?>(null) }
    var applyTheme by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf("") }
    val output = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) scope.launch {
            feedback = withContext(Dispatchers.IO) {
                runCatching {
                    val data = controller.exportBackup()
                    checkNotNull(context.contentResolver.openOutputStream(uri)).bufferedWriter().use { it.write(data) }
                    strings.exportBackup + " ✓"
                }.getOrElse { strings.exportBackup + " ×" }
            }
        }
    }
    val input = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            applyTheme = false
            feedback = ""
            preview = withContext(Dispatchers.IO) {
                runCatching {
                    val text = checkNotNull(context.contentResolver.openInputStream(uri)).bufferedReader().use { reader ->
                        val buffer = CharArray(8192)
                        val result = StringBuilder()
                        while (true) {
                            val count = reader.read(buffer)
                            if (count < 0) break
                            require(result.length + count <= MobileBackup.MAX_BYTES)
                            result.append(buffer, 0, count)
                        }
                        result.toString()
                    }
                    MobileBackup.preview(text, state)
                }.getOrNull()
            }
            if (preview == null) feedback = strings.invalidBackup
        }
    }
    Text(strings.portableBackup, style = MaterialTheme.typography.titleMedium)
    Text(strings.backupHint, style = MaterialTheme.typography.bodySmall)
    Row {
        TextButton({ output.launch("yorushika-mobile.json") }) { Text(strings.exportBackup) }
        TextButton({ input.launch(arrayOf("application/json", "text/plain")) }) { Text(strings.importBackup) }
    }
    if (feedback.isNotEmpty()) Text(feedback)
    preview?.let { plan ->
        AlertDialog(onDismissRequest = { preview = null }, title = { Text(strings.importBackup) }, text = {
            androidx.compose.foundation.layout.Column {
                Text(strings.backupMatches + " " + plan.matched + "/" + plan.total)
                Text(strings.tabPlaylists + " " + plan.lists.size + " · " + strings.bookmarksTitle + " " + plan.marks.size)
                if (plan.theme != null) Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(applyTheme, onCheckedChange = { applyTheme = it })
                    Text(strings.applyAppearance)
                }
            }
        }, confirmButton = {
            TextButton(onClick = {
                preview = null
                scope.launch {
                    withContext(Dispatchers.IO) { controller.mergeBackup(plan, applyTheme) }
                    feedback = strings.importBackup + " ✓"
                }
            }) { Text(strings.confirm) }
        }, dismissButton = { TextButton({ preview = null }) { Text(strings.cancel) } })
    }
    TextButton({
        val url = Uri.parse("https://github.com/Asuka-deer715/yorushika-player/issues/new").buildUpon()
            .appendQueryParameter("body", "Yorushika Player 0.1.8 · Android API " + Build.VERSION.SDK_INT +
                "\nTheme " + state.themePreset.name + "\nScene " + state.playbackScene.name + "\n\n").build()
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, url)) }
    }) { Text(strings.reportIssue + " ↗") }
}
