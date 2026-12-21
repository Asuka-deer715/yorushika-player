package com.yorushika.player.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.PlaylistAdd
import androidx.compose.material.icons.automirrored.rounded.ViewList
import androidx.compose.material.icons.rounded.AutoStories
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Timeline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.CatalogViewMode
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.ReleaseCategory
import com.yorushika.player.core.YorushikaRelease
import com.yorushika.player.ui.components.SquareCoverArtwork

@Composable
fun CatalogScreen(
    state: PlayerUiState,
    onSelectCategory: (ReleaseCategory) -> Unit,
    onSelectViewMode: (CatalogViewMode) -> Unit = {},
    onSelectRelease: (String?) -> Unit,
    onPlayTrack: (String) -> Unit,
    onToggleFavoriteRelease: (String) -> Unit = {},
    onToggleCatalogFavoritesOnly: () -> Unit = {},
    onPlayCatalogRelease: (YorushikaRelease, Int) -> Unit = { _, _ -> },
    onPlayCatalogTrackOnline: (YorushikaRelease, String) -> Unit = { _, _ -> },
    onAddReleaseToPlaylist: (String, String) -> Unit = { _, _ -> },
    onAssignTrackToCatalog: (String, String, String) -> Unit = { _, _, _ -> },
    onExcludeTrackFromCatalog: (String, String, String) -> Unit = { _, _, _ -> },
    onRestoreAutoMatch: (String) -> Unit = {},
    onBindCatalogTrackMv: (String, String, String?) -> Unit = { _, _, _ -> },
    onOpenMv: (String) -> Unit = {},
) {
    val strings = LocalAppStrings.current
    val selected = state.selectedReleaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
    if (selected != null) {
        ReleaseDetailView(
            release = selected,
            state = state,
            onBack = { onSelectRelease(null) },
            onPlayTrack = onPlayTrack,
            onToggleFavoriteRelease = { onToggleFavoriteRelease(selected.id) },
            onPlayAlbum = { startIdx -> onPlayCatalogRelease(selected, startIdx) },
            onListenOnline = { title -> onPlayCatalogTrackOnline(selected, title) },
            onAddReleaseToPlaylist = { plId -> onAddReleaseToPlaylist(selected.id, plId) },
            onExcludeMatch = { trackId, slot -> onExcludeTrackFromCatalog(trackId, selected.id, slot) },
            onRestoreAutoMatch = onRestoreAutoMatch,
            onBindMv = { slot, mvId -> onBindCatalogTrackMv(selected.id, slot, mvId) },
            onOpenMv = onOpenMv,
        )
        return
    }

    val baseReleases = remember(state.catalogCategory) {
        CatalogData.releasesByCategory(state.catalogCategory)
    }
    val visibleReleases = remember(baseReleases, state.catalogFavoritesOnly, state.favoriteReleaseIds) {
        if (!state.catalogFavoritesOnly) baseReleases
        else baseReleases.filter { it.id in state.favoriteReleaseIds }
    }
    val unmatchedTracks by produceState(
        initialValue = emptyList<MediaTrack>(),
        state.catalogCategory,
        state.tracks,
        state.manualCatalogAssignments,
        state.catalogExclusions,
    ) {
        value = if (state.catalogCategory == ReleaseCategory.OTHER) {
            withContext(Dispatchers.Default) {
                CatalogData.unmatchedLocalTracks(state.tracks, state.manualCatalogAssignments, state.catalogExclusions)
            }
        } else {
            emptyList()
        }
    }
    val matchedCounts by produceState(
        initialValue = emptyMap<String, Int>(),
        visibleReleases,
        state.tracks,
        state.manualCatalogAssignments,
        state.catalogExclusions,
    ) {
        value = if (state.tracks.isEmpty() || visibleReleases.isEmpty()) {
            emptyMap()
        } else {
            withContext(Dispatchers.Default) {
                visibleReleases.associate { rel ->
                    rel.id to CatalogData.matchedReleaseTrackCount(
                        state.tracks,
                        rel,
                        state.manualCatalogAssignments,
                        state.catalogExclusions,
                    )
                }
            }
        }
    }
    val shelves = remember(visibleReleases) { visibleReleases.chunked(3) }
    val chronological = remember(visibleReleases) { CatalogData.releasesChronological(visibleReleases) }
    var assigningTrack by remember { mutableStateOf<MediaTrack?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_catalog"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Column {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "${strings.catalogTitle} (${CatalogData.releases.size})",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    FilterChip(
                        selected = state.catalogFavoritesOnly,
                        onClick = onToggleCatalogFavoritesOnly,
                        label = { Text("${strings.favoriteReleasesOnly} (${state.favoriteReleaseIds.size})") },
                        leadingIcon = {
                            Icon(
                                if (state.catalogFavoritesOnly) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                        },
                        modifier = Modifier.testTag("catalog_favorites_filter"),
                    )
                }
                Spacer(Modifier.height(6.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(
                        selected = state.catalogViewMode == CatalogViewMode.LIST,
                        onClick = { onSelectViewMode(CatalogViewMode.LIST) },
                        label = { Text(strings.viewList) },
                        leadingIcon = {
                            Icon(Icons.AutoMirrored.Rounded.ViewList, contentDescription = null, modifier = Modifier.size(16.dp))
                        },
                        modifier = Modifier.testTag("catalog_view_list"),
                    )
                    FilterChip(
                        selected = state.catalogViewMode == CatalogViewMode.BOOKSHELF,
                        onClick = { onSelectViewMode(CatalogViewMode.BOOKSHELF) },
                        label = { Text(strings.viewBookshelf) },
                        leadingIcon = {
                            Icon(Icons.Rounded.AutoStories, contentDescription = null, modifier = Modifier.size(16.dp))
                        },
                        modifier = Modifier.testTag("catalog_view_bookshelf"),
                    )
                    FilterChip(
                        selected = state.catalogViewMode == CatalogViewMode.TIMELINE,
                        onClick = { onSelectViewMode(CatalogViewMode.TIMELINE) },
                        label = { Text(strings.viewTimeline) },
                        leadingIcon = {
                            Icon(Icons.Rounded.Timeline, contentDescription = null, modifier = Modifier.size(16.dp))
                        },
                        modifier = Modifier.testTag("catalog_view_timeline"),
                    )
                }
                Spacer(Modifier.height(8.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(ReleaseCategory.entries) { category ->
                        val count = when (category) {
                            ReleaseCategory.ALL -> CatalogData.releases.size
                            ReleaseCategory.OTHER -> unmatchedTracks.size
                            else -> CatalogData.releasesByCategory(category).size
                        }
                        FilterChip(
                            selected = state.catalogCategory == category,
                            onClick = { onSelectCategory(category) },
                            label = { Text("${strings.categoryLabel(category)} ($count)") },
                            modifier = Modifier.testTag("catalog_cat_${category.name}"),
                        )
                    }
                }
            }
        }

        if (state.catalogCategory == ReleaseCategory.OTHER) {
            item {
                Text(
                    text = if (unmatchedTracks.isEmpty()) strings.otherPoolEmptyHint else strings.otherPoolSubtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            items(unmatchedTracks, key = { it.id }) { track ->
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { assigningTrack = track }
                        .testTag("catalog_other_track_${track.id}"),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(track.title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(track.artist, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        OutlinedButton(onClick = { assigningTrack = track }) {
                            Text(strings.assignToCatalogAction)
                        }
                    }
                }
            }
        } else if (state.catalogViewMode == CatalogViewMode.BOOKSHELF) {
            itemsIndexed(shelves) { shelfIndex, shelfReleases ->
                BookshelfRow(
                    shelfIndex = shelfIndex,
                    releases = shelfReleases,
                    matchedCounts = matchedCounts,
                    onSelectRelease = onSelectRelease,
                )
            }
        } else if (state.catalogViewMode == CatalogViewMode.TIMELINE) {
            items(chronological, key = { "tl_${it.id}" }) { release ->
                val matchedCount = matchedCounts[release.id] ?: 0
                val isFav = release.id in state.favoriteReleaseIds
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectRelease(release.id) }
                        .testTag("catalog_timeline_item_${release.id}"),
                    verticalAlignment = Alignment.Top,
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.width(68.dp),
                    ) {
                        Text(
                            text = release.releaseDate.take(7),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.primary,
                        )
                        Spacer(Modifier.height(4.dp))
                        Box(
                            modifier = Modifier
                                .size(10.dp)
                                .background(MaterialTheme.colorScheme.primary, CircleShape),
                        )
                        Box(
                            modifier = Modifier
                                .width(2.dp)
                                .height(64.dp)
                                .background(MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                        )
                    }
                    Card(
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            SquareCoverArtwork(
                                coverUrl = release.coverUrl,
                                fallbackCoverKey = release.coverKey,
                                contentDescription = release.title,
                                modifier = Modifier.size(62.dp),
                                maxSizePx = 256,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = release.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${release.releaseDate} · ${release.tracks.size} ${strings.unitTracksShort}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                                if (matchedCount > 0) {
                                    Text(
                                        text = strings.formatMatchedLocalCount(matchedCount),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            IconButton(
                                onClick = { onToggleFavoriteRelease(release.id) },
                                modifier = Modifier.testTag("catalog_fav_${release.id}"),
                            ) {
                                Icon(
                                    if (isFav) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                    contentDescription = strings.favoriteReleasesOnly,
                                    tint = if (isFav) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }
                }
            }
        } else {
            items(visibleReleases, key = { it.id }) { release ->
                val matchedCount = matchedCounts[release.id] ?: 0
                val isFav = release.id in state.favoriteReleaseIds
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectRelease(release.id) }
                        .testTag("catalog_release_${release.id}"),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SquareCoverArtwork(
                            coverUrl = release.coverUrl,
                            fallbackCoverKey = release.coverKey,
                            contentDescription = release.title,
                            modifier = Modifier.size(72.dp),
                            maxSizePx = 256,
                        )
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = release.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "${release.releaseDate} · ${release.kind} · ${release.tracks.size} ${strings.unitTracksShort}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = if (matchedCount > 0) strings.formatMatchedLocalCount(matchedCount) else release.description,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        IconButton(
                            onClick = { onToggleFavoriteRelease(release.id) },
                            modifier = Modifier.testTag("catalog_fav_${release.id}"),
                        ) {
                            Icon(
                                if (isFav) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                contentDescription = strings.favoriteReleasesOnly,
                                tint = if (isFav) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }
    }

    // C07: Assign unmatched local track to a release & track slot
    assigningTrack?.let { targetTrack ->
        var chosenRelease by remember { mutableStateOf<YorushikaRelease?>(null) }
        AlertDialog(
            onDismissRequest = { assigningTrack = null },
            title = { Text(chosenRelease?.title ?: "${strings.assignToCatalogAction}: ${targetTrack.title}") },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 360.dp)) {
                    val activeRel = chosenRelease
                    if (activeRel == null) {
                        items(CatalogData.releases, key = { it.id }) { rel ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        if (rel.tracks.size == 1) {
                                            onAssignTrackToCatalog(targetTrack.id, rel.id, rel.tracks.first())
                                            assigningTrack = null
                                        } else {
                                            chosenRelease = rel
                                        }
                                    }
                                    .padding(vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(rel.title, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                                Text(rel.year, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            HorizontalDivider(thickness = 0.5.dp)
                        }
                    } else {
                        itemsIndexed(activeRel.tracks) { idx, slot ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        onAssignTrackToCatalog(targetTrack.id, activeRel.id, slot)
                                        assigningTrack = null
                                    }
                                    .padding(vertical = 10.dp),
                            ) {
                                Text(
                                    text = "${"%02d".format(idx + 1)}  ${CatalogData.displayCatalogTitle(slot)}",
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                            }
                            HorizontalDivider(thickness = 0.5.dp)
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = {
                if (chosenRelease != null) {
                    TextButton(onClick = { chosenRelease = null }) { Text(strings.back) }
                } else {
                    TextButton(onClick = { assigningTrack = null }) { Text(strings.cancel) }
                }
            },
        )
    }
}

@Composable
private fun BookshelfRow(
    shelfIndex: Int,
    releases: List<YorushikaRelease>,
    matchedCounts: Map<String, Int>,
    onSelectRelease: (String) -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 6.dp)
            .testTag("catalog_bookshelf_row_$shelfIndex"),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Bottom,
        ) {
            releases.forEach { release ->
                val matchedCount = matchedCounts[release.id] ?: 0
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onSelectRelease(release.id) }
                        .testTag("catalog_shelf_item_${release.id}"),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(1f)
                            .shadow(elevation = 4.dp, shape = RectangleShape),
                    ) {
                        SquareCoverArtwork(
                            coverUrl = release.coverUrl,
                            fallbackCoverKey = release.coverKey,
                            contentDescription = release.title,
                            modifier = Modifier.fillMaxSize(),
                            maxSizePx = 256,
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.horizontalGradient(
                                        0f to Color.Black.copy(alpha = 0.18f),
                                        0.06f to Color.White.copy(alpha = 0.14f),
                                        0.12f to Color.Transparent,
                                    ),
                                ),
                        )
                        if (matchedCount > 0) {
                            Surface(
                                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.90f),
                                shape = RoundedCornerShape(4.dp),
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(4.dp),
                            ) {
                                Text(
                                    text = "$matchedCount",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onPrimary,
                                    modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                )
                            }
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = release.title,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.84f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = release.year,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            repeat(3 - releases.size) {
                Spacer(Modifier.weight(1f))
            }
        }
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .background(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            MaterialTheme.colorScheme.primary.copy(alpha = 0.36f),
                            MaterialTheme.colorScheme.primary.copy(alpha = 0.18f),
                        ),
                    ),
                    shape = RoundedCornerShape(3.dp),
                ),
        )
    }
}

@Composable
private fun ReleaseDetailView(
    release: YorushikaRelease,
    state: PlayerUiState,
    onBack: () -> Unit,
    onPlayTrack: (String) -> Unit,
    onToggleFavoriteRelease: () -> Unit,
    onPlayAlbum: (Int) -> Unit,
    onListenOnline: (String) -> Unit,
    onAddReleaseToPlaylist: (String) -> Unit,
    onExcludeMatch: (String, String) -> Unit,
    onRestoreAutoMatch: (String) -> Unit,
    onBindMv: (String, String?) -> Unit,
    onOpenMv: (String) -> Unit,
) {
    val strings = LocalAppStrings.current
    val isFav = release.id in state.favoriteReleaseIds
    var showAddToPlaylistDialog by remember { mutableStateOf(false) }
    var versionPickerSlot by remember { mutableStateOf<Pair<String, List<MediaTrack>>?>(null) }
    var mvBindSlot by remember { mutableStateOf<String?>(null) }

    // Flat editorial detail layout (no bubble cards) + sharp square cover per user preference
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_catalog_detail"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("catalog_detail_back")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                    }
                    Text(strings.releaseDetailTitle, style = MaterialTheme.typography.titleMedium)
                }
                IconButton(
                    onClick = onToggleFavoriteRelease,
                    modifier = Modifier.testTag("catalog_detail_fav"),
                ) {
                    Icon(
                        if (isFav) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                        contentDescription = strings.favoriteReleasesOnly,
                        tint = if (isFav) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SquareCoverArtwork(
                    coverUrl = release.coverUrl,
                    fallbackCoverKey = release.coverKey,
                    contentDescription = release.title,
                    modifier = Modifier.size(112.dp),
                    maxSizePx = 512,
                )
                Spacer(Modifier.width(16.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(release.title, style = MaterialTheme.typography.titleLarge)
                    if (release.romaji != release.title) {
                        Text(
                            text = release.romaji,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "${release.releaseDate} · ${release.kind}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary,
                    )
                    if (release.credit.isNotBlank()) {
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = release.credit,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                text = release.description,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Button(
                    onClick = { onPlayAlbum(0) },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("catalog_play_album"),
                ) {
                    Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.playAlbum)
                }
                OutlinedButton(
                    onClick = { showAddToPlaylistDialog = true },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("catalog_add_album_to_playlist"),
                ) {
                    Icon(Icons.AutoMirrored.Rounded.PlaylistAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(strings.addAlbumToPlaylist, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            Spacer(Modifier.height(8.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
        }

        itemsIndexed(release.tracks) { index, rawTrackTitle ->
            val displayTitle = CatalogData.displayCatalogTitle(rawTrackTitle)
            val matches = CatalogData.matchingTracks(
                tracks = state.tracks,
                release = release,
                trackTitle = rawTrackTitle,
                manualAssignments = state.manualCatalogAssignments,
                exclusions = state.catalogExclusions,
            )
            val hasOfficialMv = CatalogData.hasVerifiedOfficialVideo(rawTrackTitle)
            val customMvId = state.catalogTrackMvLinks[CatalogData.assignmentKey(release.id, rawTrackTitle)]
            val customMv = customMvId?.let { id -> state.mvItems.firstOrNull { it.id == id } }
            var rowMenuExpanded by remember { mutableStateOf(false) }

            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            when {
                                matches.size == 1 -> onPlayTrack(matches.first().id)
                                matches.size > 1 -> versionPickerSlot = displayTitle to matches
                                else -> onListenOnline(rawTrackTitle)
                            }
                        }
                        .padding(vertical = 10.dp)
                        .testTag("catalog_track_row_$index"),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "%02d".format(index + 1),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.width(30.dp),
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Text(
                                text = displayTitle,
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = if (matches.isNotEmpty()) FontWeight.Medium else FontWeight.Normal,
                                color = if (matches.isNotEmpty()) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false),
                            )
                            if (hasOfficialMv) {
                                Surface(
                                    color = MaterialTheme.colorScheme.primaryContainer,
                                    shape = RoundedCornerShape(4.dp),
                                    modifier = Modifier.testTag("official_mv_badge_$index"),
                                ) {
                                    Text(
                                        text = "MV",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp),
                                    )
                                }
                            }
                        }
                        Text(
                            text = when {
                                matches.size > 1 -> strings.formatVersionsCount(matches.size)
                                matches.size == 1 -> strings.releaseMatchedTapPlay
                                else -> strings.releaseNotInLibrary
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = if (matches.isNotEmpty()) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    if (customMv != null) {
                        IconButton(
                            onClick = { onOpenMv(customMv.id) },
                            modifier = Modifier.testTag("catalog_open_custom_mv_$index"),
                        ) {
                            Icon(Icons.Rounded.Movie, contentDescription = strings.playLinkedMv, tint = MaterialTheme.colorScheme.primary)
                        }
                    }
                    if (matches.isEmpty()) {
                        TextButton(
                            onClick = { onListenOnline(rawTrackTitle) },
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier.testTag("catalog_listen_online_$index"),
                        ) {
                            Icon(Icons.Rounded.Public, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(strings.listenOnline, style = MaterialTheme.typography.labelMedium)
                        }
                    } else {
                        Icon(
                            Icons.Rounded.PlayArrow,
                            contentDescription = strings.play,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Box {
                        IconButton(onClick = { rowMenuExpanded = true }) {
                            Icon(Icons.Rounded.MoreVert, contentDescription = strings.moreActions, modifier = Modifier.size(18.dp))
                        }
                        DropdownMenu(expanded = rowMenuExpanded, onDismissRequest = { rowMenuExpanded = false }) {
                            if (matches.size > 1) {
                                DropdownMenuItem(
                                    text = { Text(strings.chooseLocalVersion) },
                                    onClick = {
                                        rowMenuExpanded = false
                                        versionPickerSlot = displayTitle to matches
                                    },
                                )
                            }
                            if (matches.isNotEmpty()) {
                                DropdownMenuItem(
                                    text = { Text(strings.excludeMatchAction) },
                                    onClick = {
                                        rowMenuExpanded = false
                                        onExcludeMatch(matches.first().id, rawTrackTitle)
                                    },
                                )
                                DropdownMenuItem(
                                    text = { Text(strings.restoreAutoMatchAction) },
                                    onClick = {
                                        rowMenuExpanded = false
                                        onRestoreAutoMatch(matches.first().id)
                                    },
                                )
                            }
                            DropdownMenuItem(
                                text = { Text(strings.listenOnline) },
                                onClick = {
                                    rowMenuExpanded = false
                                    onListenOnline(rawTrackTitle)
                                },
                            )
                            DropdownMenuItem(
                                text = { Text(if (customMv != null) strings.unbindCustomMvAction else strings.bindCustomMvAction) },
                                onClick = {
                                    rowMenuExpanded = false
                                    if (customMv != null) onBindMv(rawTrackTitle, null) else mvBindSlot = rawTrackTitle
                                },
                            )
                        }
                    }
                }
                HorizontalDivider(thickness = 0.5.dp, color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
            }
        }
    }

    // C06: Multi-version local file selector
    versionPickerSlot?.let { (slotTitle, candidates) ->
        AlertDialog(
            onDismissRequest = { versionPickerSlot = null },
            title = { Text("${strings.chooseLocalVersion} · $slotTitle") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    candidates.forEach { candidate ->
                        OutlinedButton(
                            onClick = {
                                versionPickerSlot = null
                                onPlayTrack(candidate.id)
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("${candidate.title} · ${candidate.artist}", maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { versionPickerSlot = null }) { Text(strings.cancel) } },
        )
    }

    // C10: Add entire release's matched local tracks to playlist
    if (showAddToPlaylistDialog) {
        AlertDialog(
            onDismissRequest = { showAddToPlaylistDialog = false },
            title = { Text(strings.addAlbumToPlaylist) },
            text = {
                if (state.playlists.isEmpty()) {
                    Text(strings.playlistsEmptyTitle)
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        state.playlists.forEach { pl ->
                            OutlinedButton(
                                onClick = {
                                    showAddToPlaylistDialog = false
                                    onAddReleaseToPlaylist(pl.id)
                                },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("${pl.name} (${pl.trackIds.size})")
                            }
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { showAddToPlaylistDialog = false }) { Text(strings.cancel) } },
        )
    }

    // C12: Bind custom local MV to catalog track
    mvBindSlot?.let { slot ->
        AlertDialog(
            onDismissRequest = { mvBindSlot = null },
            title = { Text("${strings.bindCustomMvAction} · ${CatalogData.displayCatalogTitle(slot)}") },
            text = {
                if (state.mvItems.isEmpty()) {
                    Text(strings.mvEmptyTitle)
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        state.mvItems.forEach { mv ->
                            OutlinedButton(
                                onClick = {
                                    mvBindSlot = null
                                    onBindMv(slot, mv.id)
                                },
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(mv.title, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { mvBindSlot = null }) { Text(strings.cancel) } },
        )
    }
}
