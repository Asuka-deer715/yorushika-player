package com.yorushika.player.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.*
import androidx.compose.ui.graphics.Color
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.*
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.components.SquareCoverArtwork
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun GlobalSearchScreen(state: PlayerUiState, controller: PlayerController, runNetwork: (() -> Unit) -> Unit) {
    val s = LocalAppStrings.current
    var query by rememberSaveable { mutableStateOf("") }
    var full by rememberSaveable { mutableStateOf(false) }
    var grouped by rememberSaveable { mutableStateOf(false) }
    val manager = LocalFocusManager.current
    val scope = rememberCoroutineScope()
    fun submit(text: String) {
        if (text.isBlank()) return
        query = text.trim()
        full = true
        manager.clearFocus()
        controller.updateCreative { it.copy(recentSearches = GlobalSearch.history(listOf(query) + it.recentSearches)) }
    }
    val focus = remember { FocusRequester() }
    val local by produceState<List<LocalSearchHit>>(emptyList(), query, full, state.tracks, state.missingTrackIds) {
        value = emptyList()
        value = withContext(Dispatchers.Default) { GlobalSearch.local(state.tracks, query, state.missingTrackIds, full) }
    }
    val releases by produceState<List<YorushikaRelease>>(emptyList(), query, full) {
        value = emptyList()
        value = withContext(Dispatchers.Default) { GlobalSearch.catalog(query, full) }
    }
    var waiting by remember(query, full) { mutableStateOf(query.isNotBlank()) }
    LaunchedEffect(Unit) { focus.requestFocus() }
    DisposableEffect(controller) { onDispose { controller.clearGlobalSearch() } }
    LaunchedEffect(query, full) {
        controller.clearGlobalSearch()
        if (query.isNotBlank()) {
            if (!full) delay(GlobalSearch.DEBOUNCE_MS)
            controller.searchGlobalOnline(query, full)
            waiting = false
        }
    }
    Column(Modifier.fillMaxSize().imePadding().padding(horizontal = 14.dp, vertical = 8.dp)) {
        // 退出按钮与大圆角胶囊搜索框并排，清爽利落
        Row(
            modifier = Modifier.fillMaxWidth().padding(bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            IconButton(
                onClick = { controller.openSecondary(null) },
                modifier = Modifier.size(40.dp),
            ) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = s.back)
            }
            TextField(
                value = query,
                onValueChange = { query = it; full = false; grouped = false },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { submit(query) }),
                modifier = Modifier
                    .weight(1f)
                    .focusRequester(focus)
                    .testTag("global_query"),
                singleLine = true,
                shape = RoundedCornerShape(28.dp),
                leadingIcon = {
                    Icon(
                        Icons.Rounded.Search,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                },
                trailingIcon = if (query.isNotEmpty()) {
                    {
                        IconButton(onClick = { query = ""; full = false; grouped = false }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Rounded.Close, contentDescription = s.close, modifier = Modifier.size(18.dp))
                        }
                    }
                } else null,
                placeholder = { Text(s.searchPlaceholder, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surface,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.85f),
                    focusedIndicatorColor = Color.Transparent,
                    unfocusedIndicatorColor = Color.Transparent,
                ),
            )
        }
        LazyColumn(Modifier.fillMaxWidth().testTag("global_results"), contentPadding = PaddingValues(vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (query.isBlank()) {
                item { Text(s.searchEmptyHint) }
                if (state.creative.recentSearches.isNotEmpty()) {
                    item {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            SearchHeading(s.recentSearches)
                            Spacer(Modifier.weight(1f))
                            TextButton(onClick = { controller.updateCreative { it.copy(recentSearches = emptyList()) } }) {
                                Text(s.clearSearches)
                            }
                        }
                    }
                    items(state.creative.recentSearches) { term ->
                        Text(term, Modifier.fillMaxWidth().clickable { submit(term) }.padding(vertical = 8.dp))
                    }
                }
                return@LazyColumn
            }
            item {
                if (!full) TextButton(onClick = { submit(query) }, Modifier.testTag("global_submit")) {
                    Text(s.showFullResults)
                } else FilterChip(selected = grouped, onClick = { grouped = !grouped }, label = { Text(s.byAlbum) })
            }
            if (local.isNotEmpty()) item { SearchHeading(s.searchLocalSection) }
            items(local) { hit ->
                val t = hit.track
                val rel = CatalogData.releases.find { it.id == t.releaseId }
                SearchRow(t.title, if (hit.missing) s.searchMissingFile else t.artist, t.coverUrl.ifBlank { rel?.coverUrl.orEmpty() },
                    rel?.coverKey, !hit.missing) {
                    val queue = local.filterNot { it.missing }.map { it.track.id }
                    runNetwork { controller.playTrack(t.id, queue) }
                }
            }
            if (releases.isNotEmpty()) item { SearchHeading(s.searchCatalogSection) }
            items(releases) { release ->
                SearchRow(release.title, release.year, release.coverUrl, release.coverKey) {
                    controller.selectTab(AppTab.CATALOG)
                    controller.selectRelease(release.id)
                }
            }
            item { SearchHeading(s.searchOnlineSection) }
            if (waiting || (state.globalOnlineLoading && state.globalOnlineResults.isEmpty())) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        CircularProgressIndicator(Modifier.size(20.dp))
                        Text(s.searchSearching)
                    }
                }
            } else if (state.globalOnlineResults.isEmpty()) {
                if (local.isEmpty() && releases.isEmpty()) item { Text(s.searchNoResult) }
                item { Text(s.searchOffline, style = MaterialTheme.typography.bodySmall) }
            } else {
                val groups = if (full && grouped) state.globalOnlineResults.groupBy {
                    listOf(it.artist, it.album).filter(String::isNotBlank).joinToString(" · ")
                } else mapOf("" to state.globalOnlineResults)
                groups.forEach { (label, songs) ->
                    if (label.isNotEmpty()) item { SearchHeading(label) }
                    items(songs) { t ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(modifier = Modifier.weight(1f)) {
                                SearchRow(t.title, s.platformShortLabel(t.platform) + " · " + t.artist, t.coverUrl, null) {
                                    runNetwork { controller.playGlobalOnlineTrack(t) }
                                }
                            }
                            if (t.platform == OnlinePlatform.NETEASE || t.platform == OnlinePlatform.QQ) {
                                IconButton(
                                    onClick = { controller.saveOnlineTrackAsLink(t) },
                                    modifier = Modifier.testTag("global_save_link_${t.id}"),
                                ) {
                                    Icon(Icons.Rounded.BookmarkAdd, contentDescription = s.saveOnlineLinkAction)
                                }
                            }
                        }
                    }
                }
                if (full && state.globalNextPage != null) item {
                    TextButton(
                        onClick = { scope.launch { controller.loadMoreGlobalResults() } },
                        enabled = !state.globalOnlineLoading,
                        modifier = Modifier.fillMaxWidth().testTag("global_load_more"),
                    ) { Text(if (state.globalOnlineLoading) s.searchSearching else s.loadMoreSongs) }
                }
            }
        }
    }
}

@Composable
private fun SearchHeading(label: String) {
    Text(label, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
}

@Composable
private fun SearchRow(title: String, subtitle: String, url: String, key: String?, enabled: Boolean = true, play: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(enabled = enabled, onClick = play).padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        SquareCoverArtwork(url, key, null, Modifier.size(44.dp), maxSizePx = 192)
        Column {
            Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelMedium)
        }
    }
}
