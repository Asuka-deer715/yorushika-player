package com.yorushika.player.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Checklist
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import com.yorushika.player.playback.PlayerController
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.R
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.Playlist
import com.yorushika.player.core.PlaylistSortMode
import com.yorushika.player.ui.components.SquareCoverArtwork
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun PlaylistsScreen(
    state: PlayerUiState,
    onSelectPlaylist: (String?) -> Unit,
    onPlaylistQueryChange: (String) -> Unit = {},
    onCreatePlaylist: (name: String, description: String) -> Unit,
    onUpdatePlaylist: (playlistId: String, name: String, description: String) -> Unit = { _, _, _ -> },
    onDeletePlaylist: (String) -> Unit,
    onPlayTrack: (trackId: String, queue: List<String>) -> Unit,
    onToggleLike: (String) -> Unit,
    onAddTrackToPlaylist: (playlistId: String, trackId: String) -> Unit,
    onRemoveFromPlaylist: (playlistId: String, trackId: String) -> Unit,
    onRemoveTracksFromPlaylist: (playlistId: String, trackIds: Set<String>) -> Unit = { _, _ -> },
    onMoveTrackInPlaylist: (playlistId: String, trackId: String, delta: Int) -> Unit = { _, _, _ -> },
    onSortPlaylistTracks: (playlistId: String, mode: PlaylistSortMode) -> Unit = { _, _ -> },
    controller: PlayerController?=null,
) {
    val strings = LocalAppStrings.current
    val context=LocalContext.current
    var coverPlaylist by remember { mutableStateOf<String?>(null) }
    val coverPicker=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
        val id=coverPlaylist
        if(uri!=null&&id!=null){
            runCatching{context.contentResolver.takePersistableUriPermission(uri,android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)}
            controller?.setPlaylistCover(id,uri.toString())
        }
        coverPlaylist=null
    }
    var showCreateDialog by remember { mutableStateOf(false) }
    var ordering by remember { mutableStateOf(false) }
    fun movePlaylist(id: String, delta: Int) {
        controller?.updateCreative { creative ->
            val ids = state.playlists.map { it.id }
            val order = (creative.playlistOrder.filter { it in ids } + ids).distinct().toMutableList()
            val from = order.indexOf(id)
            val to = from + delta
            if (from < 0 || to !in order.indices) creative
            else { order.add(to, order.removeAt(from)); creative.copy(playlistOrder = order) }
        }
    }
    var editingPlaylist by remember { mutableStateOf<Playlist?>(null) }
    var pendingDeletePlaylist by remember { mutableStateOf<Playlist?>(null) }
    val selected = state.selectedPlaylistId?.let { id -> state.playlists.firstOrNull { it.id == id } }

    Box(modifier = Modifier.fillMaxSize()) {
        if (selected != null) {
            SpotifyPlaylistDetailView(
                playlist = selected,
                state = state,
                onBack = { onSelectPlaylist(null) },
                onEdit = { editingPlaylist = selected },
                onDelete = { pendingDeletePlaylist = selected },
                onPlayTrack = onPlayTrack,
                onToggleLike = onToggleLike,
                onAddTrack = { trackId -> onAddTrackToPlaylist(selected.id, trackId) },
                onRemoveFromPlaylist = { trackId -> onRemoveFromPlaylist(selected.id, trackId) },
                onRemoveTracksBatch = { ids -> onRemoveTracksFromPlaylist(selected.id, ids) },
                onMoveTrack = { trackId, delta -> onMoveTrackInPlaylist(selected.id, trackId, delta) },
                onSortTracks = { mode -> onSortPlaylistTracks(selected.id, mode) },
            )
        } else {
            val visiblePlaylists = state.filteredPlaylists
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 18.dp, vertical = 16.dp)
                    .testTag("screen_playlists"),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = strings.playlistsTitle,
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                    Button(
                        onClick = { showCreateDialog = true },
                        modifier = Modifier.testTag("playlist_create_button"),
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text(strings.createPlaylist)
                    }
                }

                if (state.playlists.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = state.playlistQuery,
                        onValueChange = onPlaylistQueryChange,
                        placeholder = { Text(strings.playlistSearchHint) },
                        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("playlist_search_input"),
                    )
                }

                if(controller!=null)CardChoices("",listOf(strings.studio.list,strings.studio.books,strings.studio.spines),state.creative.playlistView){value->controller.updateCreative{it.copy(playlistView=value)}}
                if (controller != null && state.playlists.size > 1) {
                    TextButton({ ordering = !ordering }) { Text(if (ordering) strings.doneAction else strings.sortCustom) }
                }
                Spacer(Modifier.height(14.dp))

                if (ordering && controller != null) {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(visiblePlaylists, key = { it.id }) { playlist ->
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Text(playlist.name, Modifier.weight(1f))
                                IconButton({ movePlaylist(playlist.id, -1) }) { Icon(Icons.Rounded.ArrowUpward, strings.moveUp) }
                                IconButton({ movePlaylist(playlist.id, 1) }) { Icon(Icons.Rounded.ArrowDownward, strings.moveDown) }
                            }
                        }
                    }
                } else if (visiblePlaylists.isEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(20.dp)) {
                            Text(
                                if (state.playlists.isEmpty()) strings.playlistsEmptyTitle else strings.libraryNoMatchTitle,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.85f),
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = if (state.playlists.isEmpty()) strings.playlistsEmptyHint else strings.libraryNoMatchHint,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                } else if(state.creative.playlistView!=0) {
                    LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){
                        items(visiblePlaylists,key={it.id}){playlist->
                            val songs=playlist.trackIds.mapNotNull{id->state.tracks.firstOrNull{it.id==id}}
                            Surface(color=MaterialTheme.colorScheme.surface,modifier=Modifier.fillMaxWidth().clickable{onSelectPlaylist(playlist.id)}){
                                Row(Modifier.padding(8.dp),verticalAlignment=Alignment.CenterVertically){
                                    if(state.creative.playlistView==1)PlaylistCoverMosaic(playlist.coverUrl,songs,Modifier.size(88.dp))
                                    else Box(Modifier.width(16.dp).height(80.dp).background(MaterialTheme.colorScheme.primary))
                                    Column(Modifier.weight(1f).padding(10.dp)){Text(playlist.name,style=MaterialTheme.typography.titleMedium);Text(strings.formatTracksCount(songs.size))}
                                    TextButton({coverPlaylist=playlist.id;coverPicker.launch(arrayOf("image/*"))}){Text(strings.studio.cover)}
                                }
                            }
                        }
                    }
                } else {
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        contentPadding = PaddingValues(bottom = 16.dp),
                    ) {
                        items(visiblePlaylists, key = { it.id }) { playlist ->
                            val tracks = playlist.trackIds.mapNotNull { id -> state.tracks.firstOrNull { it.id == id } }
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .clickable { onSelectPlaylist(playlist.id) }
                                    .testTag("playlist_item_${playlist.id}"),
                                color = MaterialTheme.colorScheme.surface,
                                shape = RoundedCornerShape(14.dp),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    PlaylistCoverMosaic(
                                        playlistCoverUrl = playlist.coverUrl,
                                        tracks = tracks,
                                        modifier = Modifier.size(56.dp),
                                    )
                                    Spacer(Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = playlist.name,
                                            style = MaterialTheme.typography.titleSmall,
                                            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.85f),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = strings.formatTracksCount(playlist.trackIds.size) + if (playlist.description.isNotBlank()) " · ${playlist.description}" else "",
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    IconButton(
                                        onClick = { editingPlaylist = playlist },
                                        modifier = Modifier.testTag("edit_playlist_${playlist.id}"),
                                    ) {
                                        Icon(
                                            Icons.Rounded.Edit,
                                            contentDescription = strings.editPlaylistTitle,
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    IconButton(
                                        onClick = { pendingDeletePlaylist = playlist },
                                        modifier = Modifier.testTag("delete_playlist_${playlist.id}"),
                                    ) {
                                        Icon(
                                            Icons.Rounded.DeleteOutline,
                                            contentDescription = strings.delete,
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Floating bubble dialog for creating a new playlist (name only)
        AnimatedVisibility(
            visible = showCreateDialog,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut() + scaleOut(targetScale = 0.94f),
        ) {
            var name by remember { mutableStateOf("") }
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.42f))
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) { showCreateDialog = false }
                    .testTag("playlist_create_dialog"),
                contentAlignment = Alignment.Center,
            ) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = MaterialTheme.colorScheme.background,
                    tonalElevation = 6.dp,
                    shadowElevation = 10.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 28.dp)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) {},
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 18.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Text(
                            text = strings.createPlaylist,
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text(strings.playlistNameHint) },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("playlist_name_input"),
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End,
                        ) {
                            TextButton(onClick = { showCreateDialog = false }) { Text(strings.cancel) }
                            Spacer(Modifier.width(8.dp))
                            Button(
                                onClick = {
                                    if (name.isNotBlank()) {
                                        onCreatePlaylist(name, "")
                                        showCreateDialog = false
                                    }
                                },
                                modifier = Modifier.testTag("playlist_confirm_create"),
                            ) {
                                Text(strings.createAction)
                            }
                        }
                    }
                }
            }
        }

        // F02: Edit playlist name & description bubble dialog
        val targetEdit = editingPlaylist
        AnimatedVisibility(
            visible = targetEdit != null,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut() + scaleOut(targetScale = 0.94f),
        ) {
            if (targetEdit != null) {
                var editName by remember(targetEdit.id) { mutableStateOf(targetEdit.name) }
                var editDesc by remember(targetEdit.id) { mutableStateOf(targetEdit.description) }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.42f))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) { editingPlaylist = null }
                        .testTag("playlist_edit_dialog"),
                    contentAlignment = Alignment.Center,
                ) {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.background,
                        tonalElevation = 6.dp,
                        shadowElevation = 10.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 28.dp)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {},
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Text(
                                text = strings.editPlaylistTitle,
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onBackground,
                            )
                            OutlinedTextField(
                                value = editName,
                                onValueChange = { editName = it },
                                label = { Text(strings.playlistNameHint) },
                                singleLine = true,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("playlist_edit_name_input"),
                            )
                            OutlinedTextField(
                                value = editDesc,
                                onValueChange = { editDesc = it },
                                label = { Text(strings.playlistDescHint) },
                                maxLines = 3,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("playlist_edit_desc_input"),
                            )
                            if(controller!=null)TextButton({coverPlaylist=targetEdit.id;coverPicker.launch(arrayOf("image/*"))}){Text(strings.studio.cover)}
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                            ) {
                                TextButton(onClick = { editingPlaylist = null }) { Text(strings.cancel) }
                                Spacer(Modifier.width(8.dp))
                                Button(
                                    onClick = {
                                        if (editName.isNotBlank()) {
                                            onUpdatePlaylist(targetEdit.id, editName, editDesc)
                                            editingPlaylist = null
                                        }
                                    },
                                    modifier = Modifier.testTag("playlist_confirm_edit"),
                                ) {
                                    Text(strings.saveAction)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Confirmation bubble dialog before deleting a playlist
        val targetDelete = pendingDeletePlaylist
        AnimatedVisibility(
            visible = targetDelete != null,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut() + scaleOut(targetScale = 0.94f),
        ) {
            if (targetDelete != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.42f))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) { pendingDeletePlaylist = null }
                        .testTag("playlist_delete_confirm_dialog"),
                    contentAlignment = Alignment.Center,
                ) {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.background,
                        tonalElevation = 6.dp,
                        shadowElevation = 10.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 28.dp)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {},
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 20.dp, vertical = 18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Text(
                                text = strings.deletePlaylistTitle,
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onBackground,
                            )
                            Text(
                                text = strings.formatDeletePlaylistBody(targetDelete.name),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End,
                            ) {
                                TextButton(
                                    onClick = { pendingDeletePlaylist = null },
                                    modifier = Modifier.testTag("playlist_cancel_delete"),
                                ) {
                                    Text(strings.cancel)
                                }
                                Spacer(Modifier.width(8.dp))
                                Button(
                                    onClick = {
                                        onDeletePlaylist(targetDelete.id)
                                        pendingDeletePlaylist = null
                                    },
                                    modifier = Modifier.testTag("playlist_confirm_delete"),
                                ) {
                                    Text(strings.confirmDelete)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SpotifyPlaylistDetailView(
    playlist: Playlist,
    state: PlayerUiState,
    onBack: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onPlayTrack: (trackId: String, queue: List<String>) -> Unit,
    onToggleLike: (String) -> Unit,
    onAddTrack: (String) -> Unit,
    onRemoveFromPlaylist: (String) -> Unit,
    onRemoveTracksBatch: (Set<String>) -> Unit,
    onMoveTrack: (trackId: String, delta: Int) -> Unit,
    onSortTracks: (PlaylistSortMode) -> Unit,
) {
    val strings = LocalAppStrings.current
    val tracks = playlist.trackIds.mapNotNull { id -> state.tracks.firstOrNull { it.id == id } }
    val totalMinutes = (tracks.sumOf { it.durationMs.coerceAtLeast(180_000L) } / 60_000L).coerceAtLeast(0L)
    var showAddPicker by remember { mutableStateOf(false) }
    var manageMode by remember(playlist.id) { mutableStateOf(false) }
    var selectedTrackIds by remember(playlist.id) { mutableStateOf(setOf<String>()) }
    var activeSort by remember(playlist.id) { mutableStateOf(PlaylistSortMode.CUSTOM) }
    val isPlaylistPlaying = state.isPlaying && state.currentTrackId in playlist.trackIds
    val createdDateStr = remember(playlist.createdAtMs) {
        SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date(playlist.createdAtMs))
    }

    val heroGradient = Brush.verticalGradient(
        colors = listOf(
            MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f),
            MaterialTheme.colorScheme.background,
        ),
    )

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_playlist_detail"),
        contentPadding = PaddingValues(bottom = 24.dp),
    ) {
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(heroGradient)
                    .padding(horizontal = 18.dp, vertical = 10.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("playlist_detail_back")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                    }
                    Row {
                        IconButton(onClick = onEdit, modifier = Modifier.testTag("playlist_detail_edit")) {
                            Icon(Icons.Rounded.Edit, contentDescription = strings.editPlaylistTitle)
                        }
                        IconButton(onClick = onDelete, modifier = Modifier.testTag("playlist_detail_delete")) {
                            Icon(Icons.Rounded.DeleteOutline, contentDescription = strings.delete)
                        }
                    }
                }

                Spacer(Modifier.height(6.dp))

                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = Alignment.Center,
                ) {
                    PlaylistCoverMosaic(
                        playlistCoverUrl = playlist.coverUrl,
                        tracks = tracks,
                        modifier = Modifier
                            .size(204.dp)
                            .clip(RectangleShape),
                    )
                }

                Spacer(Modifier.height(18.dp))

                Text(
                    text = playlist.name,
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onBackground,
                )

                if (playlist.description.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = playlist.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                Spacer(Modifier.height(10.dp))

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(R.drawable.ic_elma),
                        contentDescription = null,
                        modifier = Modifier
                            .size(22.dp)
                            .clip(CircleShape),
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "${strings.formatPlaylistDuration(tracks.size, totalMinutes)} · $createdDateStr",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Spotify-style action bar: add tracks + manage mode on left, shuffle + circular play FAB on right
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { showAddPicker = !showAddPicker }) {
                            Icon(
                                Icons.AutoMirrored.Rounded.PlaylistAdd,
                                contentDescription = strings.addLocalTracksTitle,
                                tint = MaterialTheme.colorScheme.onBackground,
                            )
                        }
                        if (tracks.isNotEmpty()) {
                            TextButton(
                                onClick = {
                                    manageMode = !manageMode
                                    if (!manageMode) selectedTrackIds = emptySet()
                                },
                                modifier = Modifier.testTag("playlist_manage_toggle"),
                            ) {
                                Icon(Icons.Rounded.Checklist, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(if (manageMode) strings.doneAction else strings.manageAction)
                            }
                        }
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        IconButton(
                            enabled = tracks.isNotEmpty(),
                            onClick = {
                                val shuffled = tracks.map { it.id }.shuffled()
                                shuffled.firstOrNull()?.let { onPlayTrack(it, shuffled) }
                            },
                        ) {
                            Icon(
                                Icons.Rounded.Shuffle,
                                contentDescription = strings.shufflePlay,
                                tint = MaterialTheme.colorScheme.primary,
                            )
                        }

                        FilledIconButton(
                            enabled = tracks.isNotEmpty(),
                            onClick = {
                                tracks.firstOrNull()?.let { first ->
                                    onPlayTrack(first.id, tracks.map { it.id })
                                }
                            },
                            shape = CircleShape,
                            colors = IconButtonDefaults.filledIconButtonColors(
                                containerColor = MaterialTheme.colorScheme.primary,
                                contentColor = MaterialTheme.colorScheme.onPrimary,
                            ),
                            modifier = Modifier
                                .size(54.dp)
                                .testTag("playlist_play_all"),
                        ) {
                            Icon(
                                imageVector = if (isPlaylistPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                                contentDescription = strings.playAll,
                                modifier = Modifier.size(30.dp),
                            )
                        }
                    }
                }

                // F11: In-playlist sort chips
                if (tracks.size > 1) {
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(
                            PlaylistSortMode.CUSTOM to strings.sortCustom,
                            PlaylistSortMode.ADDED_ASC to strings.sortAddedAsc,
                            PlaylistSortMode.ADDED_DESC to strings.sortAddedDesc,
                        ).forEach { (mode, label) ->
                            FilterChip(
                                selected = activeSort == mode,
                                onClick = {
                                    activeSort = mode
                                    onSortTracks(mode)
                                },
                                label = { Text(label, style = MaterialTheme.typography.labelSmall) },
                                modifier = Modifier.testTag("playlist_sort_${mode.name}"),
                            )
                        }
                    }
                }

                // F12: Batch select & remove bar
                if (manageMode && tracks.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        val allSelected = selectedTrackIds.size == tracks.size
                        OutlinedButton(
                            onClick = {
                                selectedTrackIds = if (allSelected) emptySet() else tracks.map { it.id }.toSet()
                            },
                            modifier = Modifier.testTag("playlist_select_all"),
                        ) {
                            Text(if (allSelected) strings.deselectAllAction else strings.selectAllAction)
                        }
                        Button(
                            enabled = selectedTrackIds.isNotEmpty(),
                            onClick = {
                                onRemoveTracksBatch(selectedTrackIds)
                                selectedTrackIds = emptySet()
                                manageMode = false
                            },
                            modifier = Modifier.testTag("playlist_batch_remove"),
                        ) {
                            Text(strings.formatBatchRemove(selectedTrackIds.size))
                        }
                    }
                }
            }
        }

        if (showAddPicker) {
            val candidates = state.tracks.filterNot { it.id in playlist.trackIds }
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 6.dp),
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                ) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(strings.addLocalTracksTitle, style = MaterialTheme.typography.titleMedium)
                        if (candidates.isEmpty()) {
                            Text(
                                strings.allTracksInPlaylist,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        } else {
                            candidates.forEach { candidate ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onAddTrack(candidate.id) }
                                        .padding(vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(candidate.title, style = MaterialTheme.typography.bodyMedium)
                                    Icon(Icons.Rounded.Add, contentDescription = strings.addAction, tint = MaterialTheme.colorScheme.primary)
                                }
                            }
                        }
                    }
                }
            }
        }

        if (tracks.isEmpty()) {
            item {
                Text(
                    text = strings.playlistEmptyTracksHint,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 18.dp, vertical = 16.dp),
                )
            }
        } else {
            itemsIndexed(tracks, key = { _, t -> t.id }) { index, track ->
                val checked = track.id in selectedTrackIds
                SpotifyTrackRow(
                    track = track,
                    isCurrent = state.currentTrackId == track.id,
                    manageMode = manageMode,
                    checked = checked,
                    canMoveUp = index > 0,
                    canMoveDown = index < tracks.lastIndex,
                    onClick = {
                        if (manageMode) {
                            selectedTrackIds = if (checked) selectedTrackIds - track.id else selectedTrackIds + track.id
                        } else {
                            onPlayTrack(track.id, tracks.map { it.id })
                        }
                    },
                    onToggleLike = { onToggleLike(track.id) },
                    onRemove = { onRemoveFromPlaylist(track.id) },
                    onMoveUp = {
                        activeSort = PlaylistSortMode.CUSTOM
                        onMoveTrack(track.id, -1)
                    },
                    onMoveDown = {
                        activeSort = PlaylistSortMode.CUSTOM
                        onMoveTrack(track.id, 1)
                    },
                )
            }
        }
    }
}

@Composable
private fun SpotifyTrackRow(
    track: MediaTrack,
    isCurrent: Boolean,
    manageMode: Boolean,
    checked: Boolean,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onClick: () -> Unit,
    onToggleLike: () -> Unit,
    onRemove: () -> Unit,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
) {
    val strings = LocalAppStrings.current
    val release = track.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
    var menuExpanded by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(start = if (manageMode) 8.dp else 18.dp, end = 6.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (manageMode) {
            Checkbox(
                checked = checked,
                onCheckedChange = { onClick() },
                modifier = Modifier.testTag("playlist_check_${track.id}"),
            )
        }
        SquareCoverArtwork(
            coverUrl = track.coverUrl,
            fallbackCoverKey = release?.coverKey,
            contentDescription = track.title,
            modifier = Modifier.size(48.dp),
            maxSizePx = 192,
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = track.title,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = if (isCurrent) FontWeight.SemiBold else FontWeight.Medium,
                color = if (isCurrent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onBackground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = listOf(track.artist, release?.title ?: track.album).filter { it.isNotBlank() }.joinToString(" · "),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (manageMode) {
            IconButton(
                onClick = onMoveUp,
                enabled = canMoveUp,
                modifier = Modifier.testTag("playlist_move_up_${track.id}"),
            ) {
                Icon(Icons.Rounded.ArrowUpward, contentDescription = strings.moveUp, modifier = Modifier.size(18.dp))
            }
            IconButton(
                onClick = onMoveDown,
                enabled = canMoveDown,
                modifier = Modifier.testTag("playlist_move_down_${track.id}"),
            ) {
                Icon(Icons.Rounded.ArrowDownward, contentDescription = strings.moveDown, modifier = Modifier.size(18.dp))
            }
        } else {
            IconButton(onClick = onToggleLike) {
                Icon(
                    imageVector = if (track.liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                    contentDescription = if (track.liked) strings.unlike else strings.like,
                    tint = if (track.liked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(20.dp),
                )
            }
            Box {
                IconButton(onClick = { menuExpanded = true }) {
                    Icon(
                        Icons.Rounded.MoreVert,
                        contentDescription = strings.moreActions,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                    DropdownMenuItem(
                        text = { Text(strings.removeFromPlaylist) },
                        onClick = {
                            menuExpanded = false
                            onRemove()
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun PlaylistCoverMosaic(
    playlistCoverUrl: String,
    tracks: List<MediaTrack>,
    modifier: Modifier = Modifier,
) {
    if (playlistCoverUrl.startsWith("http://") || playlistCoverUrl.startsWith("https://") || playlistCoverUrl.startsWith("content://") || playlistCoverUrl.startsWith("file://")) {
        SquareCoverArtwork(
            coverUrl = playlistCoverUrl,
            fallbackCoverKey = null,
            contentDescription = null,
            modifier = modifier,
        )
        return
    }

    val coverSources: List<Pair<String?, String?>> = tracks.mapNotNull { t ->
        val remote = t.coverUrl.takeIf { it.startsWith("http://") || it.startsWith("https://") }
        val local = t.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id }?.coverKey }
        if (remote != null || local != null) (remote to local) else null
    }.distinct()

    if (coverSources.size >= 4) {
        Column(modifier = modifier) {
            Row(modifier = Modifier.weight(1f)) {
                SquareCoverArtwork(
                    coverUrl = coverSources[0].first,
                    fallbackCoverKey = coverSources[0].second,
                    contentDescription = null,
                    modifier = Modifier.weight(1f).fillMaxSize(),
                    maxSizePx = 256,
                )
                SquareCoverArtwork(
                    coverUrl = coverSources[1].first,
                    fallbackCoverKey = coverSources[1].second,
                    contentDescription = null,
                    modifier = Modifier.weight(1f).fillMaxSize(),
                    maxSizePx = 256,
                )
            }
            Row(modifier = Modifier.weight(1f)) {
                SquareCoverArtwork(
                    coverUrl = coverSources[2].first,
                    fallbackCoverKey = coverSources[2].second,
                    contentDescription = null,
                    modifier = Modifier.weight(1f).fillMaxSize(),
                    maxSizePx = 256,
                )
                SquareCoverArtwork(
                    coverUrl = coverSources[3].first,
                    fallbackCoverKey = coverSources[3].second,
                    contentDescription = null,
                    modifier = Modifier.weight(1f).fillMaxSize(),
                    maxSizePx = 256,
                )
            }
        }
    } else {
        val first = coverSources.firstOrNull()
        SquareCoverArtwork(
            coverUrl = first?.first,
            fallbackCoverKey = first?.second,
            contentDescription = null,
            modifier = modifier,
        )
    }
}
