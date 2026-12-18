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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.layout.ContentScale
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
import com.yorushika.player.ui.components.SquareCoverArtwork

@Composable
fun PlaylistsScreen(
    state: PlayerUiState,
    onSelectPlaylist: (String?) -> Unit,
    onCreatePlaylist: (name: String, description: String) -> Unit,
    onDeletePlaylist: (String) -> Unit,
    onPlayTrack: (trackId: String, queue: List<String>) -> Unit,
    onToggleLike: (String) -> Unit,
    onAddTrackToPlaylist: (playlistId: String, trackId: String) -> Unit,
    onRemoveFromPlaylist: (playlistId: String, trackId: String) -> Unit,
) {
    val strings = LocalAppStrings.current
    var showCreateDialog by remember { mutableStateOf(false) }
    var pendingDeletePlaylist by remember { mutableStateOf<Playlist?>(null) }
    val selected = state.selectedPlaylistId?.let { id -> state.playlists.firstOrNull { it.id == id } }

    Box(modifier = Modifier.fillMaxSize()) {
        if (selected != null) {
            SpotifyPlaylistDetailView(
                playlist = selected,
                state = state,
                onBack = { onSelectPlaylist(null) },
                onDelete = { pendingDeletePlaylist = selected },
                onPlayTrack = onPlayTrack,
                onToggleLike = onToggleLike,
                onAddTrack = { trackId -> onAddTrackToPlaylist(selected.id, trackId) },
                onRemoveFromPlaylist = { trackId -> onRemoveFromPlaylist(selected.id, trackId) },
            )
        } else {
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

                Spacer(Modifier.height(14.dp))

                if (state.playlists.isEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(20.dp)) {
                            Text(
                                strings.playlistsEmptyTitle,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.85f),
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = strings.playlistsEmptyHint,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                } else {
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        contentPadding = PaddingValues(bottom = 16.dp),
                    ) {
                        items(state.playlists, key = { it.id }) { playlist ->
                            val strings = LocalAppStrings.current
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
    onDelete: () -> Unit,
    onPlayTrack: (trackId: String, queue: List<String>) -> Unit,
    onToggleLike: (String) -> Unit,
    onAddTrack: (String) -> Unit,
    onRemoveFromPlaylist: (String) -> Unit,
) {
    val strings = LocalAppStrings.current
    val tracks = playlist.trackIds.mapNotNull { id -> state.tracks.firstOrNull { it.id == id } }
    val totalMinutes = (tracks.sumOf { it.durationMs.coerceAtLeast(180_000L) } / 60_000L).coerceAtLeast(0L)
    var showAddPicker by remember { mutableStateOf(false) }
    val isPlaylistPlaying = state.isPlaying && state.currentTrackId in playlist.trackIds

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
                    IconButton(onClick = onDelete) {
                        Icon(Icons.Rounded.DeleteOutline, contentDescription = strings.delete)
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
                        text = strings.formatPlaylistDuration(tracks.size, totalMinutes),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Spotify-style action bar: add tracks on left, shuffle + large circular play FAB on right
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
            items(tracks, key = { it.id }) { track ->
                SpotifyTrackRow(
                    track = track,
                    isCurrent = state.currentTrackId == track.id,
                    onClick = { onPlayTrack(track.id, tracks.map { it.id }) },
                    onToggleLike = { onToggleLike(track.id) },
                    onRemove = { onRemoveFromPlaylist(track.id) },
                )
            }
        }
    }
}

@Composable
private fun SpotifyTrackRow(
    track: MediaTrack,
    isCurrent: Boolean,
    onClick: () -> Unit,
    onToggleLike: () -> Unit,
    onRemove: () -> Unit,
) {
    val strings = LocalAppStrings.current
    val release = track.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
    var menuExpanded by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(start = 18.dp, end = 6.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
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

@Composable
private fun PlaylistCoverMosaic(
    playlistCoverUrl: String,
    tracks: List<MediaTrack>,
    modifier: Modifier = Modifier,
) {
    if (playlistCoverUrl.startsWith("http://") || playlistCoverUrl.startsWith("https://")) {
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
