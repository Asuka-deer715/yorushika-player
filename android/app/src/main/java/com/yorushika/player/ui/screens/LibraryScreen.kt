package com.yorushika.player.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.automirrored.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.ui.components.SquareCoverArtwork

@Composable
fun LibraryScreen(
    state: PlayerUiState,
    onQueryChange: (String) -> Unit,
    onToggleFavoritesOnly: () -> Unit,
    onImportAudio: () -> Unit,
    onPlayTrack: (String) -> Unit,
    onToggleLike: (String) -> Unit,
    onDeleteTrack: (String) -> Unit,
    onAddTrackToPlaylist: (playlistId: String, trackId: String) -> Unit,
) {
    val strings = LocalAppStrings.current
    var trackForPlaylistDialog by remember { mutableStateOf<MediaTrack?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp, vertical = 16.dp)
            .testTag("screen_library"),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(strings.libraryTitle, style = MaterialTheme.typography.titleLarge)
            Button(
                onClick = onImportAudio,
                modifier = Modifier.testTag("library_import_button"),
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null)
                Spacer(Modifier.width(4.dp))
                Text(strings.importShort)
            }
        }

        Spacer(Modifier.height(12.dp))

        OutlinedTextField(
            value = state.libraryQuery,
            onValueChange = onQueryChange,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("library_search_input"),
            placeholder = { Text(strings.librarySearchHint) },
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
        )

        Spacer(Modifier.height(10.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = !state.libraryFavoritesOnly,
                onClick = { if (state.libraryFavoritesOnly) onToggleFavoritesOnly() },
                label = { Text("${strings.all} (${state.tracks.size})") },
            )
            FilterChip(
                selected = state.libraryFavoritesOnly,
                onClick = { if (!state.libraryFavoritesOnly) onToggleFavoritesOnly() },
                label = { Text("${strings.favorites} (${state.likedTracks.size})") },
                modifier = Modifier.testTag("library_filter_favorites"),
            )
        }

        Spacer(Modifier.height(10.dp))

        val visibleTracks = state.filteredTracks
        if (visibleTracks.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = if (state.tracks.isEmpty()) strings.libraryEmptyTitle else strings.libraryNoMatchTitle,
                        style = MaterialTheme.typography.titleMedium,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (state.tracks.isEmpty()) strings.libraryEmptyHint else strings.libraryNoMatchHint,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 16.dp),
            ) {
                items(visibleTracks, key = { it.id }) { track ->
                    val isCurrent = state.currentTrackId == track.id
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onPlayTrack(track.id) }
                            .testTag("library_track_${track.id}"),
                        color = if (isCurrent) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.padding(start = 10.dp, end = 6.dp, top = 8.dp, bottom = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            val release = track.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
                            SquareCoverArtwork(
                                coverUrl = track.coverUrl,
                                fallbackCoverKey = release?.coverKey,
                                contentDescription = track.title,
                                modifier = Modifier.size(44.dp),
                                maxSizePx = 192,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = track.title,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = if (isCurrent) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = track.artist,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            IconButton(
                                onClick = { onToggleLike(track.id) },
                                modifier = Modifier.testTag("like_track_${track.id}"),
                            ) {
                                Icon(
                                    imageVector = if (track.liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                    contentDescription = if (track.liked) strings.unlike else strings.like,
                                    tint = if (track.liked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (state.playlists.isNotEmpty()) {
                                IconButton(
                                    onClick = { trackForPlaylistDialog = track },
                                    modifier = Modifier.testTag("add_playlist_track_${track.id}"),
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.PlaylistAdd, contentDescription = strings.addToPlaylist)
                                }
                            }
                            IconButton(
                                onClick = { onDeleteTrack(track.id) },
                                modifier = Modifier.testTag("delete_track_${track.id}"),
                            ) {
                                Icon(Icons.Rounded.DeleteOutline, contentDescription = strings.delete)
                            }
                        }
                    }
                }
            }
        }
    }

    trackForPlaylistDialog?.let { track ->
        AlertDialog(
            onDismissRequest = { trackForPlaylistDialog = null },
            title = { Text(strings.addToPlaylist) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    state.playlists.forEach { playlist ->
                        TextButton(
                            onClick = {
                                onAddTrackToPlaylist(playlist.id, track.id)
                                trackForPlaylistDialog = null
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("${playlist.name} (${playlist.trackIds.size})")
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { trackForPlaylistDialog = null }) { Text(strings.close) }
            },
        )
    }
}
