package com.yorushika.player.ui.screens

import android.content.Intent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.yorushika.player.core.*
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.components.SquareCoverArtwork
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun TogetherScreen(state: PlayerUiState, controller: PlayerController) {
    val strings = LocalAppStrings.current
    val s = strings.studio
    val room by controller.room.collectAsState()
    val details by controller.roomTracks.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var invite by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var expanded by remember(room.id) { mutableStateOf(false) }
    var picker by remember(room.id) { mutableStateOf(false) }
    val activeId = room.playback?.songId
    val active = activeId?.let(details::get)
    val ids = (listOfNotNull(activeId) + room.songs).distinct()

    LaunchedEffect(room.id, ids) {
        if (room.id.isNotBlank()) withContext(Dispatchers.IO) { controller.refreshRoomTrackDetails(ids) }
    }
    fun request(block: () -> Unit) {
        if (busy) return
        busy = true
        scope.launch {
            try { withContext(Dispatchers.IO) { block() } }
            finally { busy = false }
        }
    }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        CreativeHeader(s.together) { controller.openSecondary(null) }
        if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (room.error) Text(s.togetherError, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 8.dp))
        LazyColumn(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp),
            contentPadding = PaddingValues(bottom = 16.dp, top = 8.dp)) {
            if (room.id.isBlank()) {
                item {
                    Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(12.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(invite, { invite = it }, label = { Text(s.invite) }, modifier = Modifier.fillMaxWidth())
                            Button({ request { controller.enterRoom("join", invite) } },
                                enabled = invite.isNotBlank() && !busy, modifier = Modifier.fillMaxWidth()) { Text(s.joinRoom) }
                            OutlinedButton({ request { controller.enterRoom("create") } }, enabled = !busy,
                                modifier = Modifier.fillMaxWidth()) { Text(s.createRoom) }
                            TextButton({ request { controller.enterRoom("attach") } }, enabled = !busy) { Text(s.attachRoom) }
                        }
                    }
                }
            } else {
                item {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(if (room.reconnecting) s.reconnecting else s.togetherReady,
                                style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                            Text(s.members + " · " + room.members.size, style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (room.invite.isNotBlank()) IconButton({
                            context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND)
                                .setType("text/plain").putExtra(Intent.EXTRA_TEXT, room.invite), s.invite))
                        }) { Icon(Icons.Rounded.Share, s.invite) }
                        TextButton({ request { controller.leaveRoom() } }, enabled = !busy) { Text(s.leaveRoom) }
                    }
                }
                item {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(room.members.joinToString(" · ").ifBlank { s.members },
                            color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
                    }
                }
                item {
                    Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(12.dp)) {
                        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(strings.nowPlayingHeader, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                            RoomSongRow(active?.title ?: state.currentTrack?.title ?: strings.playQueueEmpty,
                                active?.artist ?: state.currentTrack?.artist.orEmpty(),
                                active?.coverUrl ?: state.currentTrack?.coverUrl.orEmpty(), null)
                            if (room.playback != null) {
                                val duration = active?.durationMs ?: state.durationMs
                                if (duration > 0) LinearProgressIndicator(
                                    progress = { ((room.playback?.position ?: 0).toFloat() / duration).coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth())
                            }
                        }
                    }
                }
                item {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Row(Modifier.weight(1f).clickable { expanded = !expanded }.padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Icon(if (expanded) Icons.Rounded.KeyboardArrowUp else Icons.Rounded.KeyboardArrowDown, null)
                            Spacer(Modifier.width(8.dp))
                            Text(s.roomQueue + " · " + room.songs.size, style = MaterialTheme.typography.titleMedium)
                        }
                        IconButton({ picker = true; expanded = true }, enabled = !busy && room.songs.size < 80) {
                            Icon(Icons.Rounded.Add, strings.addAction)
                        }
                    }
                    if (room.songs.size >= 80) Text(s.roomQueueFull, style = MaterialTheme.typography.labelSmall)
                    TextButton({ request { controller.syncRoomQueue() } }, enabled = !busy) { Text(s.syncPlaylist) }
                }
                if (expanded) {
                    if (room.songs.isEmpty()) item { Text(strings.playQueueEmpty, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    items(room.songs.distinct(), key = { it }) { id ->
                        val song = details[id]
                        val playing = id == activeId
                        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.weight(1f).clickable(enabled = !busy) { request { controller.playRoomTrack(id) } }) {
                                RoomSongRow(song?.title ?: s.roomTrackUnavailable, song?.artist.orEmpty(),
                                    song?.coverUrl.orEmpty(), if (playing) strings.nowPlayingBadge else null)
                            }
                            IconButton({ request { controller.removeRoomTrack(id) } }, enabled = !busy) {
                                Icon(Icons.Rounded.Close, strings.removeFromPlaylist, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
                    }
                }
            }
        }
    }
    if (picker) RoomTrackPicker(state, controller, room.songs, busy, { picker = false },
        onLocal = { id -> request { controller.addLocalTrackToRoom(id) }; picker = false },
        onOnline = { track -> request { controller.addRoomTrack(track) }; picker = false })
}

@Composable
private fun RoomSongRow(title: String, artist: String, cover: String, badge: String?) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        SquareCoverArtwork(cover, null, null, Modifier.size(54.dp))
        Column(Modifier.weight(1f)) {
            Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleSmall,
                color = if (badge != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
            Text(artist, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (badge != null) Text(badge, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
        }
    }
}

@Composable
private fun RoomTrackPicker(state: PlayerUiState, controller: PlayerController, roomIds: List<String>, busy: Boolean,
    dismiss: () -> Unit, onLocal: (String) -> Unit, onOnline: (OnlineTrack) -> Unit) {
    val strings = LocalAppStrings.current
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var online by remember { mutableStateOf(false) }
    var searching by remember { mutableStateOf(false) }
    var results by remember { mutableStateOf(emptyList<OnlineTrack>()) }
    val local = if (query.isBlank()) state.tracks.filterNot { it.id in state.missingTrackIds }.take(60)
        else GlobalSearch.local(state.tracks, query, state.missingTrackIds).filterNot { it.missing }.map { it.track }
    Dialog(onDismissRequest = dismiss) {
        Surface(shape = RoundedCornerShape(12.dp), color = MaterialTheme.colorScheme.surface) {
            Column(Modifier.fillMaxWidth().heightIn(max = 580.dp).padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(strings.addAction, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                    IconButton(dismiss) { Icon(Icons.Rounded.Close, strings.close) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(!online, { online = false }, { Text(strings.searchLocalSection) })
                    FilterChip(online, { online = true }, { Text(strings.searchOnlineSection) })
                }
                OutlinedTextField(query, { query = it; results = emptyList() }, singleLine = true,
                    label = { Text(strings.searchPlaceholder) }, modifier = Modifier.fillMaxWidth())
                if (online) TextButton({
                    val input = query
                    searching = true
                    scope.launch {
                        val found = withContext(Dispatchers.IO) { runCatching { controller.searchRoomTracks(input) }.getOrDefault(emptyList()) }
                        if (query == input) results = found
                        searching = false
                    }
                }, enabled = !searching && query.isNotBlank()) { Text(strings.search) }
                if (searching) LinearProgressIndicator(Modifier.fillMaxWidth())
                LazyColumn(Modifier.weight(1f, fill = false).padding(top = 6.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (online) {
                        items(results, key = { it.id }) { track ->
                            val added = track.remoteId in roomIds
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.weight(1f)) { RoomSongRow(track.title, track.artist, track.coverUrl, null) }
                                IconButton({ onOnline(track) }, enabled = !busy && !added) { Icon(Icons.Rounded.Add, strings.addAction) }
                            }
                        }
                        if (results.isEmpty() && !searching) item { Text(strings.searchNoResult) }
                    } else {
                        items(local, key = { it.id }) { track ->
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.weight(1f)) { RoomSongRow(track.title, track.artist, track.coverUrl, null) }
                                IconButton({ onLocal(track.id) }, enabled = !busy) { Icon(Icons.Rounded.Add, strings.addAction) }
                            }
                        }
                        if (local.isEmpty()) item { Text(strings.searchNoResult) }
                    }
                }
            }
        }
    }
}
