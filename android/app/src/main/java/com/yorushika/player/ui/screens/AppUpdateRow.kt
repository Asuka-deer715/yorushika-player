package com.yorushika.player.ui.screens

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.text.format.Formatter
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.online.ReleaseChecker
import com.yorushika.player.online.ReleaseInfo
import java.io.File
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
internal fun AppUpdateRow() {
    val context = LocalContext.current
    val strings = LocalAppStrings.current
    val labels = strings.studio
    val current = remember { context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty() }
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var pending by remember { mutableStateOf<ReleaseInfo?>(null) }
    var ready by remember { mutableStateOf<Pair<ReleaseInfo, File>?>(null) }

    fun runUpdate(failure: String, block: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch {
            try {
                block()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: ReleaseChecker.NoPackage) {
                status = labels.noPackage
            } catch (_: Exception) {
                ready = null
                status = failure
            } finally {
                busy = false
            }
        }
    }

    SettingsNavRow(
        title = labels.checkUpdate,
        subtitle = listOf("v$current", status).filter { it.isNotBlank() }.joinToString(" · "),
        tag = "settings_check_app_update",
    ) {
        runUpdate(labels.updateFailed) {
            ready = null
            status = labels.checkingUpdate
            val info = withContext(Dispatchers.IO) { ReleaseChecker.latestRelease() }
            if (ReleaseChecker.isNewer(info.version, current)) {
                status = labels.latest + " · " + info.version
                pending = info
            } else status = labels.upToDate
        }
    }
    pending?.let { info ->
        AlertDialog(
            onDismissRequest = { pending = null },
            title = { Text(labels.latest + " · " + info.version) },
            text = {
                Text("${info.name} · ${Formatter.formatFileSize(context, info.size)}\n${info.publishedAt}\n${info.notes.take(320)}")
            },
            confirmButton = {
                Button(onClick = {
                    pending = null
                    runUpdate(labels.downloadFailed) {
                        status = labels.downloadingUpdate
                        val file = withContext(Dispatchers.IO) {
                            ReleaseChecker.download(context, info) { received, total ->
                                val percent = if (total > 0L) ((received * 100L) / total).toInt().coerceIn(0, 100) else 0
                                val downloaded = Formatter.formatShortFileSize(context, received)
                                val totalText = Formatter.formatShortFileSize(context, total)
                                scope.launch {
                                    status = "${labels.downloadingUpdate} $percent% ($downloaded / $totalText)"
                                }
                            }
                        }
                        ready = info to file
                        status = info.name
                    }
                }) { Text(labels.downloadUpdate) }
            },
            dismissButton = { TextButton(onClick = { pending = null }) { Text(strings.cancel) } },
        )
    }
    ready?.let { (info, file) ->
        Button(enabled = !busy, onClick = {
            runUpdate(labels.installFailed) {
                withContext(Dispatchers.IO) { ReleaseChecker.validateInstaller(context, info, file) }
                if (!context.packageManager.canRequestPackageInstalls()) {
                    status = labels.allowInstaller
                    context.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}")))
                } else {
                    val uri = FileProvider.getUriForFile(context, "${context.packageName}.share", file)
                    context.startActivity(Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, "application/vnd.android.package-archive")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    })
                }
            }
        }) { Text(labels.installUpdate) }
    }
}
