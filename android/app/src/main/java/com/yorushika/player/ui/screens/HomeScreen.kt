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
import androidx.compose.material.icons.rounded.GraphicEq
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.IconButton
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.window.Dialog
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.yorushika.player.core.HomeTools
import com.yorushika.player.core.GreetingSlot
import java.time.LocalDateTime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.R
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.HomeCarouselTools
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.LyricBookmark
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.SecondaryDestination
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.core.YorushikaRelease
import com.yorushika.player.ui.components.SquareCoverArtwork
import androidx.compose.ui.layout.ContentScale

@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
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
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    var now by remember { mutableStateOf(LocalDateTime.now()) }
    var quote by remember(state.bookmarks) { mutableIntStateOf(0) }
    var preview by remember { mutableStateOf<YorushikaRelease?>(null) }
    LaunchedEffect(lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (true) {
                now = LocalDateTime.now()
                withContext(Dispatchers.Default) { delay(60_000) }
            }
        }
    }
    LaunchedEffect(lifecycle, state.bookmarks.size) {
        if (state.bookmarks.size > 1) lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (true) {
                withContext(Dispatchers.Default) { delay(HomeTools.QUOTE_ROTATE_MS) }
                quote = HomeTools.nextQuoteIndex(quote, state.bookmarks.size)
            }
        }
    }
    val slides = remember(state.hiddenHomeCoverIds, state.customHomeCovers, state.appLanguage) {
        HomeCarouselTools.buildSlides(
            hiddenIds = state.hiddenHomeCoverIds,
            customCovers = state.customHomeCovers,
            officialLabel = strings.officialCoverTag,
            customLabelFormatter = strings.customCoverLabel,
        )
    }
    var slideIndex by remember(slides.size) { mutableIntStateOf(0) }
    LaunchedEffect(lifecycle, slides.size, state.homeCoverCarouselEnabled) {
        if (state.homeCoverCarouselEnabled && slides.size > 1) {
            lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
                while (true) {
                    withContext(Dispatchers.Default) { delay(HomeCarouselTools.ROTATE_INTERVAL_MS) }
                    slideIndex = (slideIndex + 1) % slides.size
                }
            }
        }
    }
    val date = remember(now, state.appLanguage) { HomeTools.formatDate(now.toLocalDate(), state.appLanguage) }
    val greeting = when (HomeTools.greetingSlot(now.hour)) {
        GreetingSlot.MORNING -> strings.greetingMorning
        GreetingSlot.NOON -> strings.greetingNoon
        GreetingSlot.AFTERNOON -> strings.greetingAfternoon
        GreetingSlot.EVENING -> strings.greetingEvening
        GreetingSlot.LATE_NIGHT -> strings.greetingLateNight
    }
    preview?.let { release ->
        Dialog(onDismissRequest = { preview = null }) {
            SquareCoverArtwork(release.coverUrl, release.coverKey, release.title,
                Modifier.fillMaxWidth().aspectRatio(1f).testTag("home_preview").clickable { preview = null }, maxSizePx = 1024)
        }
    }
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
                Row(
                    Modifier
                        .weight(1f)
                        .clickable { onOpenSecondary(SecondaryDestination.PROFILE) }
                        .testTag("home_open_profile"),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape),
                    ) {
                        if (state.userAvatarUri.isNotBlank()) {
                            SquareCoverArtwork(
                                coverUrl = state.userAvatarUri,
                                fallbackCoverKey = null,
                                contentDescription = state.userDisplayName,
                                modifier = Modifier.fillMaxSize(),
                                maxSizePx = 192,
                            )
                        } else {
                            Image(
                                painter = painterResource(R.drawable.ic_elma),
                                contentDescription = state.userDisplayName,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                        }
                    }
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(
                            text = state.userDisplayName.ifBlank { "Yorushika" },
                            style = MaterialTheme.typography.titleLarge,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = greeting + " · " + date,
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                val anyOnlineConnected = state.onlineAccounts.values.any { it.connected }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .clickable { onOpenSecondary(SecondaryDestination.ONLINE) }
                            .padding(horizontal = 8.dp, vertical = 6.dp)
                            .testTag("home_open_online"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.GraphicEq,
                            contentDescription = strings.onlineSources,
                            tint = if (anyOnlineConnected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(16.dp),
                        )
                        Text(
                            text = strings.studio.onlineShort,
                            style = MaterialTheme.typography.labelLarge,
                            color = if (anyOnlineConnected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                        )
                        if (anyOnlineConnected) {
                            Box(
                                modifier = Modifier
                                    .size(5.dp)
                                    .clip(CircleShape)
                                    .background(MaterialTheme.colorScheme.primary),
                            )
                        }
                    }
                    IconButton({ onOpenSecondary(SecondaryDestination.SEARCH) }, Modifier.testTag("home_search")) {
                        Icon(Icons.Rounded.Search, strings.homeSearchLabel)
                    }
                }
            }
        }

        item {
            if (state.themePreset == ThemePreset.TSUKI) {
                Surface(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenSecondary(SecondaryDestination.IMMERSIVE) },
                    color = MaterialTheme.colorScheme.surface,
                ) {
                    Column(Modifier.padding(18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Image(painterResource(R.drawable.scene_moon_title), strings.studio.moon,
                            Modifier.fillMaxWidth().height(72.dp), contentScale = ContentScale.Fit)
                        Image(painterResource(R.drawable.scene_moon_girl), null,
                            Modifier.fillMaxWidth().height(145.dp), contentScale = ContentScale.Fit)
                        Text(strings.studio.scene + " · ${state.creative.moonWalked.size}/15", color = MaterialTheme.colorScheme.primary)
                    }
                }
            } else {
                OutlinedButton({ onOpenSecondary(SecondaryDestination.IMMERSIVE) }, Modifier.fillMaxWidth()) {
                    Text(strings.studio.scene)
                }
            }
        }

        if (state.homeCoverCarouselEnabled && slides.isNotEmpty()) {
            item {
                val activeSlide = slides[slideIndex.coerceIn(0, slides.lastIndex)]
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("home_cover_carousel"),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                activeSlide.releaseId?.let { rid ->
                                    CatalogData.releases.firstOrNull { it.id == rid }?.let(onOpenCatalogRelease)
                                } ?: onOpenSecondary(SecondaryDestination.PROFILE)
                            }
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SquareCoverArtwork(
                            coverUrl = activeSlide.imageUri.ifBlank { activeSlide.remoteUrl },
                            fallbackCoverKey = activeSlide.coverKey,
                            contentDescription = activeSlide.title,
                            modifier = Modifier.size(88.dp),
                            maxSizePx = 384,
                        )
                        Spacer(Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = strings.homeCarouselTitle,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary,
                            )
                            Text(
                                text = activeSlide.title,
                                style = MaterialTheme.typography.titleMedium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (activeSlide.subtitle.isNotBlank()) {
                                Text(
                                    text = activeSlide.subtitle,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (slides.size > 1) {
                                    TextButton(
                                        onClick = { slideIndex = (slideIndex + 1) % slides.size },
                                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                    ) {
                                        Text("${slideIndex + 1}/${slides.size} · ${strings.homeCarouselNext}")
                                    }
                                }
                                TextButton(
                                    onClick = { onOpenSecondary(SecondaryDestination.PROFILE) },
                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 0.dp),
                                ) {
                                    Text(strings.homeCarouselManage)
                                }
                            }
                        }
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
                            .fillMaxWidth()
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
                }
            }
        }

        item {
            val bookmark = state.bookmarks.getOrNull(quote)
            val defaultRelease = remember { CatalogData.releases.first { it.id == HomeTools.DEFAULT_QUOTE_RELEASE_ID } }
            Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface, RoundedCornerShape(16.dp))
                .padding(horizontal = 16.dp).testTag("home_bookmark_card")) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(strings.bookmarksTitle, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                    TextButton({ onOpenSecondary(SecondaryDestination.BOOKMARKS) }, Modifier.testTag("home_open_bookmarks")) {
                        Text(strings.all + " (" + state.bookmarks.size + ")")
                    }
                }
                Text(bookmark?.lineText ?: HomeTools.DEFAULT_QUOTE_TEXT, maxLines = 3, overflow = TextOverflow.Ellipsis)
                Text(bookmark?.let { HomeTools.formatQuoteTime(it.timeMs) + " · " + it.artist + " - " + it.trackTitle }
                    ?: (HomeTools.DEFAULT_QUOTE_TIME + " · " + defaultRelease.artist + " - " + HomeTools.DEFAULT_QUOTE_TRACK),
                    style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton({
                        if (bookmark != null) onPlayBookmark(bookmark)
                        else onOpenCatalogRelease(defaultRelease)
                    }) { Text(if (bookmark == null) strings.quoteBrowseWorks else strings.quotePlayFromHere) }
                    if (state.bookmarks.size > 1) {
                        TextButton({ quote = HomeTools.nextQuoteIndex(quote, state.bookmarks.size) }) { Text(strings.quoteNext) }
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
                            .combinedClickable(onClick = { onOpenCatalogRelease(release) }, onLongClick = { preview = release })
                            .testTag("home_release_${release.id}"),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    ) {
                        Column(modifier = Modifier.padding(10.dp)) {
                            val active = state.currentTrack?.releaseId == release.id
                            val primary = MaterialTheme.colorScheme.primary
                            Box(Modifier.size(128.dp).then(if (active) Modifier.border(2.dp, primary) else Modifier)) {
                                SquareCoverArtwork(release.coverUrl, release.coverKey, release.title, Modifier.fillMaxSize())
                                if (active) Text(strings.nowPlayingBadge, Modifier.align(Alignment.BottomStart)
                                    .background(primary).padding(horizontal = 6.dp, vertical = 2.dp),
                                    style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onPrimary)
                            }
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
                            coverUrl = track.coverUrl.ifBlank { rel?.coverUrl.orEmpty() },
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
