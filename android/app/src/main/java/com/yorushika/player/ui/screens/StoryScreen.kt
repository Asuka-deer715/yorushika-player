package com.yorushika.player.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.AutoStories
import androidx.compose.material.icons.rounded.LocalFireDepartment
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.BookshelfCategory
import com.yorushika.player.core.BookshelfEntry
import com.yorushika.player.core.BookshelfViewMode
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.StoryData
import com.yorushika.player.ui.components.SquareCoverArtwork

@Composable
fun StoryScreen(
    state: PlayerUiState,
    onBack: () -> Unit,
    onToggleSkipLock: () -> Unit,
    onResetProgress: () -> Unit = {},
    onPersonalStories: () -> Unit = {},
    onInterviews: () -> Unit = {},
    onOpenRelease: (String) -> Unit,
    onPlaySong: (String, String?) -> Unit = { _, _ -> },
) {
    val strings = LocalAppStrings.current
    var activeSection by remember { mutableStateOf(0) } // 0 = 10-chapter Timeline, 1 = n-buna Bookshelf
    var showResetConfirm by remember { mutableStateOf(false) }

    // Bookshelf filters
    var shelfCategory by remember { mutableStateOf(BookshelfCategory.ALL) }
    var shelfViewMode by remember { mutableStateOf(BookshelfViewMode.CARDS) }
    var shelfQuery by remember { mutableStateOf("") }
    var activeBook by remember { mutableStateOf<BookshelfEntry?>(null) }

    val filteredBooks = remember(shelfCategory, shelfQuery) {
        val q = shelfQuery.trim().lowercase()
        StoryData.bookshelfEntries.filter { entry ->
            (shelfCategory == BookshelfCategory.ALL || entry.category == shelfCategory) &&
                (q.isEmpty() ||
                    entry.bookTitle.lowercase().contains(q) ||
                    entry.originalTitle.lowercase().contains(q) ||
                    entry.author.lowercase().contains(q) ||
                    entry.songTitle.lowercase().contains(q) ||
                    entry.albumTitle.lowercase().contains(q) ||
                    entry.synopsis.lowercase().contains(q))
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_story"),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("story_back")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                    }
                    Text(
                        text = if (activeSection == 0) strings.storyTabTimeline else strings.storyTabBookshelf,
                        style = MaterialTheme.typography.titleLarge,
                    )
                }
                if (activeSection == 0) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                        FilterChip(
                            selected = state.skipStoryLock,
                            onClick = onToggleSkipLock,
                            label = { Text(if (state.skipStoryLock) strings.storyAllShown else strings.storySkipLock) },
                            modifier = Modifier.testTag("story_skip_lock"),
                        )
                        IconButton(
                            onClick = { showResetConfirm = true },
                            enabled = state.unlockedChapterIds.isNotEmpty(),
                            modifier = Modifier.testTag("story_reset_progress"),
                        ) {
                            Icon(Icons.Rounded.Refresh, contentDescription = strings.storyResetProgress)
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = activeSection == 0,
                    onClick = { activeSection = 0 },
                    label = { Text("${strings.storyTabTimeline} (${StoryData.chapters.size})") },
                    leadingIcon = { Icon(Icons.Rounded.AutoStories, contentDescription = null, modifier = Modifier.size(16.dp)) },
                    modifier = Modifier.testTag("story_tab_timeline"),
                )
                FilterChip(
                    selected = activeSection == 1,
                    onClick = { activeSection = 1 },
                    label = { Text("${strings.storyTabBookshelf} (${StoryData.bookshelfEntries.size})") },
                    leadingIcon = { Icon(Icons.AutoMirrored.Rounded.MenuBook, contentDescription = null, modifier = Modifier.size(16.dp)) },
                    modifier = Modifier.testTag("story_tab_bookshelf"),
                )
            }
            Row {
                TextButton(onPersonalStories) { Text(strings.studio.story) }
                TextButton(onInterviews) { Text(strings.studio.interviews) }
            }
            Spacer(Modifier.height(8.dp))
            if (activeSection == 0) {
                Text(
                    text = strings.formatStoryProgress(state.unlockedChapterIds.size, StoryData.chapters.size),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(6.dp))
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = if (state.theme451Unlocked) Color(0xFF421C1E) else MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("story_451_banner"),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            Icons.Rounded.LocalFireDepartment,
                            contentDescription = null,
                            tint = if (state.theme451Unlocked) Color(0xFFE64A4F) else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = if (state.theme451Unlocked) strings.storyTheme451UnlockedBadge else strings.storyTheme451LockedHint,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (state.theme451Unlocked) Color(0xFFFFDAD9) else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            } else {
                Text(
                    text = strings.bookshelfSubtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = shelfViewMode == BookshelfViewMode.CARDS,
                        onClick = { shelfViewMode = BookshelfViewMode.CARDS },
                        label = { Text(strings.bookshelfViewCards) },
                        modifier = Modifier.testTag("bookshelf_view_cards"),
                    )
                    FilterChip(
                        selected = shelfViewMode == BookshelfViewMode.SPINES,
                        onClick = { shelfViewMode = BookshelfViewMode.SPINES },
                        label = { Text(strings.bookshelfViewSpines) },
                        modifier = Modifier.testTag("bookshelf_view_spines"),
                    )
                }
                Spacer(Modifier.height(6.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(BookshelfCategory.entries) { cat ->
                        FilterChip(
                            selected = shelfCategory == cat,
                            onClick = { shelfCategory = cat },
                            label = { Text(strings.bookshelfCategoryLabel(cat)) },
                            modifier = Modifier.testTag("bookshelf_cat_${cat.name}"),
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = shelfQuery,
                    onValueChange = { shelfQuery = it },
                    placeholder = { Text(strings.bookshelfSearchHint) },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("bookshelf_search_input"),
                )
            }
        }

        if (activeSection == 0) {
            items(StoryData.chapters, key = { it.id }) { chapter ->
                val unlocked = state.skipStoryLock || chapter.id in state.unlockedChapterIds
                val stamp = state.storyUnlockRecords[chapter.id]
                val release = CatalogData.releases.firstOrNull { it.id == chapter.releaseId }
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenRelease(chapter.releaseId) }
                        .testTag("story_chapter_${chapter.id}"),
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = chapter.era,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                            )
                            Icon(
                                imageVector = if (unlocked) Icons.Rounded.LockOpen else Icons.Rounded.Lock,
                                contentDescription = if (unlocked) strings.storyUnlocked else strings.storyLocked,
                                tint = if (unlocked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        Row(verticalAlignment = Alignment.Top) {
                            SquareCoverArtwork(
                                coverUrl = release?.coverUrl,
                                fallbackCoverKey = release?.coverKey,
                                contentDescription = chapter.title,
                                modifier = Modifier.size(64.dp),
                                maxSizePx = 256,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(chapter.title, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    chapter.subtitle,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                if (stamp != null) {
                                    Text(
                                        text = "${strings.storyUnlockedByPrefix}《${stamp.triggerSongTitle}》 · ${stamp.unlockedAt}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.primary,
                                    )
                                }
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        if (unlocked) {
                            Text(
                                text = chapter.summary,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                            if (chapter.additionalNote.isNotBlank()) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = chapter.additionalNote,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (chapter.cautionNote.isNotBlank()) {
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = chapter.cautionNote,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = chapter.letterExcerpt,
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontFamily = FontFamily.Serif,
                                    fontStyle = FontStyle.Italic,
                                ),
                                color = MaterialTheme.colorScheme.primary,
                            )
                        } else {
                            Text(
                                text = "${strings.storyUnlockHintPrefix}${chapter.keyTracks.take(2).joinToString(" / ")}${strings.storyUnlockHintSuffix}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        } else if (shelfViewMode == BookshelfViewMode.SPINES) {
            items(filteredBooks, key = { "spine_${it.id}" }) { entry ->
                val spineColor = Color(entry.spineColorHex)
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = spineColor,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { activeBook = entry }
                        .testTag("bookshelf_spine_${entry.id}"),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${entry.no} · ${entry.bookTitle}",
                                style = MaterialTheme.typography.titleSmall,
                                color = Color(0xFFFAF6F0),
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = "${entry.author}  ·  ♫ ${entry.songTitle}",
                                style = MaterialTheme.typography.labelMedium,
                                color = Color(0xFFEAE2D6),
                            )
                        }
                        Text(
                            text = entry.albumTitle,
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFFDCD3C6),
                        )
                    }
                }
            }
        } else {
            items(filteredBooks, key = { "card_${it.id}" }) { entry ->
                val release = CatalogData.releases.firstOrNull { it.id == entry.releaseId }
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { activeBook = entry }
                        .testTag("bookshelf_card_${entry.id}"),
                ) {
                    Row(modifier = Modifier.fillMaxWidth()) {
                        Box(
                            modifier = Modifier
                                .width(6.dp)
                                .height(132.dp)
                                .background(Color(entry.spineColorHex)),
                        )
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .padding(14.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            SquareCoverArtwork(
                                coverUrl = entry.coverUrl.ifBlank { release?.coverUrl },
                                fallbackCoverKey = release?.coverKey,
                                contentDescription = entry.bookTitle,
                                modifier = Modifier.size(68.dp),
                                maxSizePx = 256,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${entry.no} · ${strings.bookshelfCategoryLabel(entry.category)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                                Text(
                                    text = entry.bookTitle,
                                    style = MaterialTheme.typography.titleMedium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = "${entry.author} · ${entry.originalTitle}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = entry.lyricExcerpt,
                                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Serif),
                                    color = MaterialTheme.colorScheme.onSurface,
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

    // K04: Reset confirmation dialog (preserves permanent 451 theme!)
    if (showResetConfirm) {
        AlertDialog(
            onDismissRequest = { showResetConfirm = false },
            title = { Text(strings.storyResetConfirmTitle) },
            text = { Text(strings.storyResetConfirmBody) },
            confirmButton = {
                TextButton(
                    onClick = {
                        showResetConfirm = false
                        onResetProgress()
                    },
                    modifier = Modifier.testTag("story_confirm_reset"),
                ) {
                    Text(strings.confirm)
                }
            },
            dismissButton = {
                TextButton(onClick = { showResetConfirm = false }) { Text(strings.cancel) }
            },
        )
    }

    // K11: Book Spread Detail Dialog
    activeBook?.let { entry ->
        val release = CatalogData.releases.firstOrNull { it.id == entry.releaseId }
        AlertDialog(
            onDismissRequest = { activeBook = null },
            title = {
                Column {
                    Text(entry.no, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                    Text(entry.bookTitle, style = MaterialTheme.typography.titleLarge)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        SquareCoverArtwork(
                            coverUrl = entry.coverUrl.ifBlank { release?.coverUrl },
                            fallbackCoverKey = release?.coverKey,
                            contentDescription = entry.bookTitle,
                            modifier = Modifier.size(72.dp),
                            maxSizePx = 256,
                        )
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(entry.author, style = MaterialTheme.typography.titleSmall)
                            Text(entry.originalTitle, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("♫ ${entry.songTitle} · ${entry.albumTitle}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                    Text(
                        text = entry.lyricExcerpt,
                        style = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Serif, fontStyle = FontStyle.Italic),
                        color = MaterialTheme.colorScheme.primary,
                    )
                    Text(strings.bookshelfSynopsisTitle, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(entry.synopsis, style = MaterialTheme.typography.bodyMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Button(
                            onClick = {
                                activeBook = null
                                onPlaySong(entry.songTitle, entry.releaseId)
                            },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("bookshelf_listen_song"),
                        ) {
                            Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(strings.bookshelfListenSong, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = {
                                activeBook = null
                                onOpenRelease(entry.releaseId)
                            },
                            modifier = Modifier.weight(1f),
                        ) {
                            Text(strings.bookshelfOpenRelease, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = {
                TextButton(onClick = { activeBook = null }) { Text(strings.close) }
            },
            modifier = Modifier.testTag("bookshelf_spread_dialog"),
        )
    }
}
