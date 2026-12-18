package com.yorushika.player.ui.screens

import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.FilterChip
import com.yorushika.player.core.CatalogViewMode
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.ReleaseCategory
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ViewList
import androidx.compose.material.icons.rounded.AutoStories
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.YorushikaRelease
import com.yorushika.player.ui.theme.coverDrawableForKey

@Composable
fun CatalogScreen(
    state: PlayerUiState,
    onSelectCategory: (ReleaseCategory) -> Unit,
    onSelectViewMode: (CatalogViewMode) -> Unit = {},
    onSelectRelease: (String?) -> Unit,
    onPlayTrack: (String) -> Unit,
) {
    val strings = LocalAppStrings.current
    val selected = state.selectedReleaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
    if (selected != null) {
        ReleaseDetailView(
            release = selected,
            state = state,
            onBack = { onSelectRelease(null) },
            onPlayTrack = onPlayTrack,
        )
        return
    }

    val visibleReleases = CatalogData.releasesByCategory(state.catalogCategory)

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_catalog"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = strings.catalogTitle,
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(
                        selected = state.catalogViewMode == CatalogViewMode.LIST,
                        onClick = { onSelectViewMode(CatalogViewMode.LIST) },
                        label = { Text(strings.viewList) },
                        leadingIcon = {
                            Icon(
                                Icons.AutoMirrored.Rounded.ViewList,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                        },
                        modifier = Modifier.testTag("catalog_view_list"),
                    )
                    FilterChip(
                        selected = state.catalogViewMode == CatalogViewMode.BOOKSHELF,
                        onClick = { onSelectViewMode(CatalogViewMode.BOOKSHELF) },
                        label = { Text(strings.viewBookshelf) },
                        leadingIcon = {
                            Icon(
                                Icons.Rounded.AutoStories,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                        },
                        modifier = Modifier.testTag("catalog_view_bookshelf"),
                    )
                }
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = strings.catalogSubtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(10.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(ReleaseCategory.entries) { category ->
                    FilterChip(
                        selected = state.catalogCategory == category,
                        onClick = { onSelectCategory(category) },
                        label = { Text(strings.categoryLabel(category)) },
                        modifier = Modifier.testTag("catalog_cat_${category.name}"),
                    )
                }
            }
        }

        if (state.catalogViewMode == CatalogViewMode.BOOKSHELF) {
            val shelves = visibleReleases.chunked(3)
            itemsIndexed(shelves) { shelfIndex, shelfReleases ->
                BookshelfRow(
                    shelfIndex = shelfIndex,
                    releases = shelfReleases,
                    state = state,
                    onSelectRelease = onSelectRelease,
                )
            }
        } else {
            items(visibleReleases, key = { it.id }) { release ->
                val matchedCount = state.tracks.count { it.releaseId == release.id }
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
                        Image(
                            painter = painterResource(coverDrawableForKey(release.coverKey)),
                            contentDescription = release.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(72.dp),
                        )
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = release.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.84f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "${release.year} · ${release.kind} · ${release.tracks.size} ${strings.unitTracksShort}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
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
                    }
                }
            }
        }
    }
}

@Composable
private fun BookshelfRow(
    shelfIndex: Int,
    releases: List<YorushikaRelease>,
    state: PlayerUiState,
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
                val matchedCount = state.tracks.count { it.releaseId == release.id }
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
                        Image(
                            painter = painterResource(coverDrawableForKey(release.coverKey)),
                            contentDescription = release.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                        )
                        // Subtle left spine highlight for physical record/book feel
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
        // Wooden bookshelf ledge bar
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
) {
    val strings = LocalAppStrings.current
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_catalog_detail"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("catalog_detail_back")) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                }
                Text(strings.releaseDetailTitle, style = MaterialTheme.typography.titleMedium)
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Image(
                    painter = painterResource(coverDrawableForKey(release.coverKey)),
                    contentDescription = release.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(112.dp),
                )
                Spacer(Modifier.width(16.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(release.title, style = MaterialTheme.typography.titleLarge)
                    Text(
                        "${release.year} · ${release.kind}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary,
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        release.description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        itemsIndexed(release.tracks) { index, trackTitle ->
            val matchedLocal = state.tracks.firstOrNull {
                it.title.lowercase().contains(trackTitle.lowercase())
            }
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(enabled = matchedLocal != null) {
                            matchedLocal?.let { onPlayTrack(it.id) }
                        }
                        .padding(horizontal = 4.dp, vertical = 13.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "%02d".format(index + 1),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.width(30.dp),
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(trackTitle, style = MaterialTheme.typography.bodyMedium)
                        Text(
                            text = if (matchedLocal != null) strings.releaseMatchedTapPlay else strings.releaseNotInLibrary,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (matchedLocal != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    if (matchedLocal != null) {
                        Icon(Icons.Rounded.PlayArrow, contentDescription = strings.play, tint = MaterialTheme.colorScheme.primary)
                    }
                }
                HorizontalDivider(
                    thickness = 0.6.dp,
                    color = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f),
                )
            }
        }
    }
}
