package com.yorushika.player.ui.screens

import androidx.compose.foundation.Image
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.R
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricBookmark
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.SecondaryDestination
import com.yorushika.player.core.YorushikaRelease
import com.yorushika.player.ui.components.SquareCoverArtwork
import com.yorushika.player.ui.theme.coverDrawableForKey

@Composable
fun HomeScreen(
    state: PlayerUiState,
    onImportAudio: () -> Unit,
    onOpenCatalogRelease: (YorushikaRelease) -> Unit,
    onPlayTrack: (String) -> Unit,
    onOpenFavorites: () -> Unit,
    onOpenSecondary: (SecondaryDestination) -> Unit = {},
    onPlayBookmark: (LyricBookmark) -> Unit = {},
) {
    val strings = LocalAppStrings.current
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_home"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(R.drawable.ic_elma),
                        contentDescription = "Elma",
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape),
                    )
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(
                            text = "Yorushika",
                            style = MaterialTheme.typography.titleLarge,
                        )
                        Text(
                            text = strings.homeTagline,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = strings.homeHeroTitle,
                        style = MaterialTheme.typography.headlineMedium,
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = strings.homeHeroSubtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = onImportAudio,
                            modifier = Modifier.testTag("home_import_button"),
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(strings.importAudio)
                        }
                        OutlinedButton(
                            onClick = onOpenFavorites,
                            modifier = Modifier.testTag("home_favorites_button"),
                        ) {
                            Icon(Icons.Rounded.Favorite, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("${strings.favorites} (${state.likedTracks.size})")
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                StatChip(label = strings.statTracks, value = "${state.tracks.size}", modifier = Modifier.weight(1f))
                StatChip(label = strings.statPlaylists, value = "${state.playlists.size}", modifier = Modifier.weight(1f))
                StatChip(label = strings.statReleases, value = "${CatalogData.releases.size}", modifier = Modifier.weight(1f))
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onOpenSecondary(SecondaryDestination.STORY) }
                            .testTag("home_open_story"),
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(strings.storyTimeline, style = MaterialTheme.typography.titleSmall, maxLines = 1)
                            Text(
                                "${state.unlockedChapterIds.size} ${strings.unitChapters}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onOpenSecondary(SecondaryDestination.GALLERY) }
                            .testTag("home_open_gallery"),
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(strings.galleryTitle, style = MaterialTheme.typography.titleSmall, maxLines = 1)
                            Text(
                                "${state.galleryItems.size} ${strings.unitPhotos}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onOpenSecondary(SecondaryDestination.MV) }
                            .testTag("home_open_mv"),
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(strings.mvLibrary, style = MaterialTheme.typography.titleSmall, maxLines = 1)
                            Text(
                                "${state.mvItems.size} ${strings.unitVideos}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onOpenSecondary(SecondaryDestination.ONLINE) }
                            .testTag("home_open_online"),
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(strings.onlineSources, style = MaterialTheme.typography.titleSmall, maxLines = 1)
                            Text(
                                state.sourcePriority.joinToString("·") { strings.platformShortLabel(it) },
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        item {
            val latestBookmark = state.bookmarks.firstOrNull()
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .clickable {
                        if (latestBookmark != null) onPlayBookmark(latestBookmark)
                        else onOpenSecondary(SecondaryDestination.BOOKMARKS)
                    }
                    .testTag("home_bookmark_card"),
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = strings.bookmarksTitle,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = latestBookmark?.let { "「${it.lineText}」" } ?: strings.bookmarkEmptyPrompt,
                            style = MaterialTheme.typography.bodyMedium,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (latestBookmark != null) {
                            Text(
                                text = "${latestBookmark.trackTitle} · ${strings.tapToJumpBookmark}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    OutlinedButton(
                        onClick = { onOpenSecondary(SecondaryDestination.BOOKMARKS) },
                        modifier = Modifier.testTag("home_open_bookmarks"),
                    ) {
                        Text("${strings.all} (${state.bookmarks.size})")
                    }
                }
            }
        }

        item {
            Text(
                text = strings.featuredReleases,
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
            )
            Spacer(Modifier.height(10.dp))
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(CatalogData.releases, key = { it.id }) { release ->
                    Card(
                        modifier = Modifier
                            .width(148.dp)
                            .clickable { onOpenCatalogRelease(release) }
                            .testTag("home_release_${release.id}"),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    ) {
                        Column(modifier = Modifier.padding(10.dp)) {
                            Image(
                                painter = painterResource(coverDrawableForKey(release.coverKey)),
                                contentDescription = release.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(128.dp),
                            )
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = release.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.80f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = "${release.year} · ${release.tracks.size} ${strings.unitTracksShort}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }

        item {
            val hasRecentPlayed = state.recentPlayedTracks.isNotEmpty()
            Text(
                text = when {
                    state.tracks.isEmpty() -> strings.startCollection
                    hasRecentPlayed -> strings.recentlyPlayedTitle
                    else -> strings.recentlyAdded
                },
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.testTag("home_recent_section_title"),
            )
        }

        if (state.tracks.isEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(
                            Icons.Rounded.MusicNote,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(32.dp),
                        )
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = strings.homeEmptyHint,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        } else {
            val recentList = state.recentPlayedTracks.ifEmpty { state.tracks.takeLast(6).reversed() }
            items(recentList, key = { it.id }) { track ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .clickable { onPlayTrack(track.id) }
                        .testTag("home_recent_track_${track.id}"),
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val rel = track.releaseId?.let { id -> CatalogData.releases.firstOrNull { it.id == id } }
                        SquareCoverArtwork(
                            coverUrl = track.coverUrl,
                            fallbackCoverKey = rel?.coverKey,
                            contentDescription = track.title,
                            modifier = Modifier.size(44.dp),
                            maxSizePx = 192,
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(track.title, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = if (track.playCount > 0) {
                                    "${track.artist} · ${strings.formatPlayCount(track.playCount)}"
                                } else {
                                    track.artist
                                },
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Icon(Icons.Rounded.PlayArrow, contentDescription = strings.play, tint = MaterialTheme.colorScheme.primary)
                    }
                }
            }
        }
    }
}

@Composable
private fun StatChip(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
    ) {
        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp)) {
            Text(value, style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
