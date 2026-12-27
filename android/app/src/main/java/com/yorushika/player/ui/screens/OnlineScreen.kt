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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material3.Button
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import android.content.Intent
import android.net.Uri
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.VerifiedUser
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.MemberStatus
import com.yorushika.player.core.OnlineLinkPlatform
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaylistCategory
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.QrLoginMode
import com.yorushika.player.core.QrLoginStatus
import com.yorushika.player.core.SavedOnlineLink
import com.yorushika.player.ui.components.QrCodeRenderer
import com.yorushika.player.ui.components.SquareCoverArtwork
import kotlinx.coroutines.delay

@Composable
fun OnlineScreen(
    state: PlayerUiState,
    onBack: () -> Unit,
    onSelectPlatform: (OnlinePlatform) -> Unit,
    onQueryChange: (String) -> Unit,
    onSearch: () -> Unit,
    onFetchPlaylist: (String) -> Unit,
    onImportPlaylistToLocal: (OnlinePlaylistSummary) -> Unit,
    onPlayTrackWithFailover: (OnlineTrack) -> Unit,
    onMovePriority: (OnlinePlatform, Int) -> Unit,
    onToggleRespectOrder: (Boolean) -> Unit,
    onSaveCredential: (OnlinePlatform, String, String, String) -> Unit,
    onClearCredential: (OnlinePlatform) -> Unit,
    onStartQrLogin: (OnlinePlatform, QrLoginMode) -> Unit = { _, _ -> },
    onPollQrLogin: () -> Unit = {},
    onCancelQrLogin: () -> Unit = {},
    onNotifyStatus: (String) -> Unit = {},
    onCheckAllStatus: () -> Unit = {},
    onRefreshAccountPlaylists: (OnlinePlatform) -> Unit = {},
    onAddOnlineLink: (String, String) -> Boolean = { _, _ -> false },
    onRemoveOnlineLink: (String) -> Unit = {},
    onRenameOnlineLink: (String, String) -> Boolean = { _, _ -> false },
    onPlayOnlineLink: (SavedOnlineLink) -> Unit = {},
    onApplyLyricsFromLink: (SavedOnlineLink) -> Unit = {},
    onPauseForVideo: () -> Unit = {},
    onVideoUpdate: (com.yorushika.player.core.VideoNowPlaying?) -> Unit = {},
) {
    val strings = LocalAppStrings.current
    val context = LocalContext.current
    var playlistIdInput by remember { mutableStateOf("") }
    var onlineLinkInput by remember { mutableStateOf("") }
    var onlineLinkTitleInput by remember { mutableStateOf("") }
    var renamingLink by remember { mutableStateOf<SavedOnlineLink?>(null) }
    var renameInput by remember { mutableStateOf("") }
    var showRoutingPanel by remember { mutableStateOf(false) }
    var editingCredentialPlatform by remember { mutableStateOf<OnlinePlatform?>(null) }
    var showNeteaseWebLogin by remember { mutableStateOf(false) }
    if (showNeteaseWebLogin) {
        NeteaseWebLoginDialog(
            onCookieCaptured = { cookie ->
                showNeteaseWebLogin = false
                val existingBase = state.onlineAccounts[OnlinePlatform.NETEASE]?.customApiBaseUrl.orEmpty()
                onSaveCredential(OnlinePlatform.NETEASE, cookie, "", existingBase)
            },
            onDismiss = { showNeteaseWebLogin = false },
        )
    }
    renamingLink?.let { link ->
        AlertDialog(
            onDismissRequest = { renamingLink = null },
            title = { Text(strings.studio.rename) },
            text = {
                OutlinedTextField(
                    value = renameInput,
                    onValueChange = { renameInput = it.take(200) },
                    label = { Text(strings.onlineLinkTitleHint) },
                    singleLine = true,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    if (onRenameOnlineLink(link.key, renameInput)) renamingLink = null
                }) { Text(strings.confirm) }
            },
            dismissButton = {
                TextButton(onClick = { renamingLink = null }) { Text(strings.cancel) }
            },
        )
    }

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .testTag("screen_online"),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onBack, modifier = Modifier.testTag("online_back")) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = strings.back)
                        }
                        Text(
                            text = strings.onlineSources,
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground,
                        )
                    }
                    OutlinedButton(
                        onClick = { showRoutingPanel = !showRoutingPanel },
                        modifier = Modifier.testTag("online_toggle_routing"),
                    ) {
                        Icon(Icons.Rounded.SwapHoriz, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(strings.onlineRoutingButton)
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OnlinePlatform.entries.forEach { platform ->
                        val connected = state.onlineAccounts[platform]?.connected == true
                        FilterChip(
                            selected = state.onlineActivePlatform == platform,
                            onClick = { onSelectPlatform(platform) },
                            label = {
                                val shortName = strings.platformShortLabel(platform)
                                Text(if (connected) "$shortName · ${strings.onlineConnectedShort}" else shortName)
                            },
                            modifier = Modifier.testTag("online_platform_${platform.name}"),
                        )
                    }
                }
            }

            item {
                val activePlat = state.onlineActivePlatform
                val activeAcc = state.onlineAccounts[activePlat]
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(
                                    text = strings.platformLabel(activePlat),
                                    style = MaterialTheme.typography.titleSmall,
                                    color = MaterialTheme.colorScheme.onSurface,
                                )
                                if (activeAcc?.connected == true) {
                                    val vipLabel = when (activeAcc.memberStatus) {
                                        MemberStatus.YES -> strings.vipBadgeYes
                                        MemberStatus.NO -> strings.vipBadgeNo
                                        MemberStatus.UNKNOWN -> strings.vipBadgeUnknown
                                    }
                                    Text(
                                        text = vipLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (activeAcc.memberStatus == MemberStatus.YES) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            Text(
                                text = if (activeAcc?.connected == true) activeAcc.nickname.ifEmpty { strings.onlineConnected } else strings.onlineGuest,
                                style = MaterialTheme.typography.labelMedium,
                                color = if (activeAcc?.connected == true) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (!activeAcc?.statusError.isNullOrBlank()) {
                                Text(
                                    text = activeAcc?.statusError.orEmpty(),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.error,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = onCheckAllStatus,
                                enabled = !state.checkingOnlineStatus,
                                modifier = Modifier.testTag("online_check_all_status"),
                            ) {
                                Icon(Icons.Rounded.VerifiedUser, contentDescription = strings.checkAllStatusAction, modifier = Modifier.size(18.dp))
                            }
                            Button(
                                onClick = { onStartQrLogin(activePlat, QrLoginMode.DEFAULT) },
                                modifier = Modifier.testTag("online_qr_login_button"),
                            ) {
                                Icon(Icons.Rounded.QrCode2, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(strings.qrLoginAction)
                            }
                            IconButton(
                                onClick = { editingCredentialPlatform = activePlat },
                                modifier = Modifier.testTag("online_active_cred_button"),
                            ) {
                                Icon(Icons.Rounded.Key, contentDescription = strings.configureCredential, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }
            }

            if (showRoutingPanel) {
                item {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("online_routing_panel"),
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Text(
                                text = strings.onlineRoutingTitle,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                            )
                            Text(
                                text = strings.formatCurrentPriority(
                                    state.sourcePriority.joinToString(" → ") { strings.platformShortLabel(it) },
                                ) + strings.onlineRoutingHintSuffix,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(strings.onlineRespectOrder, style = MaterialTheme.typography.bodyMedium)
                                Switch(
                                    checked = state.respectUserSourceOrder,
                                    onCheckedChange = onToggleRespectOrder,
                                    modifier = Modifier.testTag("online_respect_order"),
                                )
                            }
                            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
                            state.sourcePriority.forEachIndexed { index, platform ->
                                val acc = state.onlineAccounts[platform]
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = "${index + 1}. ${strings.platformLabel(platform)}",
                                        style = MaterialTheme.typography.titleSmall,
                                        modifier = Modifier.weight(1f),
                                    )
                                    Text(
                                        text = if (acc?.connected == true) acc.nickname.ifEmpty { strings.onlineConnected } else strings.onlineGuest,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (acc?.connected == true) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    IconButton(
                                        onClick = { onStartQrLogin(platform, QrLoginMode.DEFAULT) },
                                        modifier = Modifier.testTag("online_qr_${platform.name}"),
                                    ) {
                                        Icon(Icons.Rounded.QrCode2, contentDescription = strings.qrLoginAction, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(
                                        onClick = { editingCredentialPlatform = platform },
                                        modifier = Modifier.testTag("online_cred_${platform.name}"),
                                    ) {
                                        Icon(Icons.Rounded.Key, contentDescription = strings.configureCredential, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(
                                        onClick = { onMovePriority(platform, -1) },
                                        enabled = index > 0,
                                        modifier = Modifier.testTag("online_move_up_${platform.name}"),
                                    ) {
                                        Icon(Icons.Rounded.ArrowUpward, contentDescription = strings.moveUp, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(
                                        onClick = { onMovePriority(platform, 1) },
                                        enabled = index < state.sourcePriority.lastIndex,
                                        modifier = Modifier.testTag("online_move_down_${platform.name}"),
                                    ) {
                                        Icon(Icons.Rounded.ArrowDownward, contentDescription = strings.moveDown, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = state.onlineQuery,
                        onValueChange = onQueryChange,
                        label = { Text(strings.formatSearchOnPlatform(strings.platformShortLabel(state.onlineActivePlatform))) },
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("online_search_input"),
                    )
                    Button(
                        onClick = onSearch,
                        enabled = !state.onlineLoading,
                        modifier = Modifier.testTag("online_search_button"),
                    ) {
                        Icon(Icons.Rounded.Search, contentDescription = strings.search)
                    }
                }
            }

            if (state.onlineSearchResults.isNotEmpty()) {
                item {
                    Text(
                        text = "${strings.onlineSearchResultsTitle} (${state.onlineSearchResults.size})",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onBackground,
                    )
                }
                items(state.onlineSearchResults, key = { it.id }) { track ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onPlayTrackWithFailover(track) }
                            .testTag("online_track_${track.remoteId}"),
                        color = MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            SquareCoverArtwork(
                                coverUrl = track.coverUrl,
                                fallbackCoverKey = null,
                                contentDescription = track.title,
                                modifier = Modifier.size(48.dp),
                                maxSizePx = 192,
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = track.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.86f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false),
                                    )
                                    if (track.feeLimited) {
                                        Spacer(Modifier.width(6.dp))
                                        Text(
                                            text = strings.onlineFeeLimitedTag,
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.primary,
                                        )
                                    }
                                }
                                Text(
                                    text = "${track.artist} · ${strings.platformShortLabel(track.platform)}" + if (track.album.isNotBlank()) " · ${track.album}" else "",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Icon(
                                Icons.Rounded.PlayArrow,
                                contentDescription = strings.play,
                                tint = MaterialTheme.colorScheme.primary,
                            )
                        }
                    }
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = strings.onlinePlaylistImportTitle,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                            )
                            TextButton(
                                onClick = { onRefreshAccountPlaylists(state.onlineActivePlatform) },
                                enabled = !state.onlineLoading,
                                modifier = Modifier.testTag("online_refresh_account_playlists"),
                            ) {
                                Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(strings.refreshPlaylistsAction)
                            }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            OutlinedTextField(
                                value = playlistIdInput,
                                onValueChange = { playlistIdInput = it },
                                label = { Text(strings.formatEnterPlaylistId(strings.platformShortLabel(state.onlineActivePlatform)) + " / URL") },
                                singleLine = true,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("online_playlist_id_input"),
                            )
                            Button(
                                onClick = { onFetchPlaylist(playlistIdInput) },
                                enabled = playlistIdInput.isNotBlank() && !state.onlineLoading,
                                modifier = Modifier.testTag("online_playlist_fetch_button"),
                            ) {
                                Text(strings.onlineLoadButton)
                            }
                        }
                        state.onlinePlaylists.forEach { pl ->
                            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                SquareCoverArtwork(
                                    coverUrl = pl.coverUrl,
                                    fallbackCoverKey = null,
                                    contentDescription = pl.name,
                                    modifier = Modifier.size(48.dp),
                                    maxSizePx = 192,
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = pl.name + " (" + (if (pl.id.startsWith("external:")) pl.creator else strings.platformShortLabel(pl.platform)) + ")",
                                        style = MaterialTheme.typography.titleSmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    val catLabel = when (pl.category) {
                                        OnlinePlaylistCategory.LIKED -> strings.playlistCatLiked
                                        OnlinePlaylistCategory.CREATED -> strings.playlistCatCreated
                                        OnlinePlaylistCategory.COLLECTED -> strings.playlistCatCollected
                                    }
                                    Text(
                                        text = "$catLabel · " + strings.formatTracksCount(pl.tracks.size.takeIf { it > 0 } ?: pl.trackCount) +
                                            if (pl.creator.isNotBlank()) " · ${pl.creator}" else "",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                OutlinedButton(
                                    onClick = { onImportPlaylistToLocal(pl) },
                                    modifier = Modifier.testTag("online_import_pl_${pl.remoteId}"),
                                ) {
                                    Icon(Icons.Rounded.CloudDownload, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text(strings.onlineImportLocalButton)
                                }
                            }
                        }
                    }
                }
            }

            // Wave 3B-5: Saved Online Links Library (NetEase / QQ songmid / Bilibili BV + part)
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("online_links_section"),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Rounded.Link, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                            Text(
                                text = "${strings.onlineLinksTitle} (${state.savedOnlineLinks.size})",
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                            )
                        }
                        OutlinedTextField(
                            value = onlineLinkInput,
                            onValueChange = { onlineLinkInput = it },
                            label = { Text(strings.onlineLinkPlaceholder) },
                            singleLine = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("online_link_input"),
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            OutlinedTextField(
                                value = onlineLinkTitleInput,
                                onValueChange = { onlineLinkTitleInput = it },
                                label = { Text(strings.onlineLinkTitleHint) },
                                singleLine = true,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("online_link_title_input"),
                            )
                            Button(
                                onClick = {
                                    if (onAddOnlineLink(onlineLinkInput, onlineLinkTitleInput)) {
                                        onlineLinkInput = ""
                                        onlineLinkTitleInput = ""
                                    }
                                },
                                enabled = onlineLinkInput.isNotBlank(),
                                modifier = Modifier.testTag("online_link_save_button"),
                            ) {
                                Text(strings.saveOnlineLinkAction)
                            }
                        }
                        if (state.savedOnlineLinks.isEmpty()) {
                            Text(
                                text = strings.onlineLinksEmptyHint,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        } else {
                            state.savedOnlineLinks.forEach { link ->
                                HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f))
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 4.dp)
                                        .testTag("online_link_row_${link.key}"),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = link.title,
                                            style = MaterialTheme.typography.titleSmall,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "${link.platform.raw.uppercase()} · ${link.remoteId}" + if (link.part > 1) " · P${link.part}" else "",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    if (link.platform == OnlineLinkPlatform.BILIBILI) {
                                        IconButton(
                                            onClick = {
                                                // B 站内嵌播放已取消，保留的历史 B 站链接直接交由系统浏览器或 B 站 App 打开
                                                runCatching {
                                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link.url)))
                                                }
                                            },
                                        ) {
                                            Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = strings.studio.openVideo, modifier = Modifier.size(18.dp))
                                        }
                                    } else {
                                        IconButton(
                                            onClick = { onPlayOnlineLink(link) },
                                            modifier = Modifier.testTag("online_link_play_${link.key}"),
                                        ) {
                                            Icon(Icons.Rounded.PlayArrow, contentDescription = strings.play, tint = MaterialTheme.colorScheme.primary)
                                        }
                                        if (state.currentTrack != null) {
                                            IconButton(
                                                onClick = { onApplyLyricsFromLink(link) },
                                                modifier = Modifier.testTag("online_link_lyrics_${link.key}"),
                                            ) {
                                                Icon(Icons.Rounded.Lyrics, contentDescription = strings.applyLyricsToCurrentAction, modifier = Modifier.size(18.dp))
                                            }
                                        }
                                    }
                                    IconButton(
                                        onClick = {
                                            renamingLink = link
                                            renameInput = link.title
                                        },
                                        modifier = Modifier.testTag("online_link_rename_${link.key}"),
                                    ) {
                                        Icon(Icons.Rounded.Edit, contentDescription = strings.studio.rename, modifier = Modifier.size(18.dp))
                                    }
                                    IconButton(
                                        onClick = { onRemoveOnlineLink(link.key) },
                                        modifier = Modifier.testTag("online_link_delete_${link.key}"),
                                    ) {
                                        Icon(Icons.Rounded.Delete, contentDescription = strings.delete, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        val credPlatform = editingCredentialPlatform
        AnimatedVisibility(
            visible = credPlatform != null,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut() + scaleOut(targetScale = 0.94f),
        ) {
            if (credPlatform != null) {
                val existing = state.onlineAccounts[credPlatform]
                var nickname by remember(credPlatform) { mutableStateOf(existing?.nickname.orEmpty()) }
                var cookie by remember(credPlatform) { mutableStateOf("") }
                var apiUrl by remember(credPlatform) { mutableStateOf(existing?.customApiBaseUrl.orEmpty()) }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.42f))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) { editingCredentialPlatform = null }
                        .testTag("online_cred_dialog"),
                    contentAlignment = Alignment.Center,
                ) {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.background,
                        tonalElevation = 6.dp,
                        shadowElevation = 10.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {},
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Text(
                                text = "${strings.platformLabel(credPlatform)}${strings.onlineCredTitleSuffix}",
                                style = MaterialTheme.typography.titleLarge,
                            )
                            Text(
                                text = strings.onlineCredKeystoreHint,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                            OutlinedTextField(
                                value = nickname,
                                onValueChange = { nickname = it },
                                label = { Text(strings.onlineCredNicknameHint) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                            OutlinedTextField(
                                value = cookie,
                                onValueChange = { cookie = it },
                                label = { Text(strings.onlineCredCookieHint) },
                                singleLine = true,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("online_cred_cookie_input"),
                            )
                            OutlinedTextField(
                                value = apiUrl,
                                onValueChange = { apiUrl = it },
                                label = { Text(strings.onlineCredApiUrlHint) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                TextButton(
                                    onClick = {
                                        onClearCredential(credPlatform)
                                        editingCredentialPlatform = null
                                    },
                                ) {
                                    Text(strings.onlineCredClear)
                                }
                                Row {
                                    TextButton(onClick = { editingCredentialPlatform = null }) { Text(strings.cancel) }
                                    Spacer(Modifier.width(6.dp))
                                    Button(
                                        onClick = {
                                            onSaveCredential(credPlatform, cookie, nickname, apiUrl)
                                            editingCredentialPlatform = null
                                        },
                                        modifier = Modifier.testTag("online_cred_save"),
                                    ) {
                                        Text(strings.onlineCredSave)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        val qrSession = state.qrLoginSession
        LaunchedEffect(qrSession?.sessionKey, qrSession?.status) {
            if (qrSession != null &&
                qrSession.sessionKey.isNotBlank() &&
                (qrSession.status == QrLoginStatus.WAITING_SCAN || qrSession.status == QrLoginStatus.SCANNED_CONFIRM)
            ) {
                while (true) {
                    delay(2000L)
                    onPollQrLogin()
                }
            }
        }

        AnimatedVisibility(
            visible = qrSession != null,
            enter = fadeIn() + scaleIn(initialScale = 0.94f),
            exit = fadeOut() + scaleOut(targetScale = 0.94f),
        ) {
            if (qrSession != null) {
                val qrBitmap = remember(qrSession.qrImageBase64, qrSession.qrUrl) {
                    QrCodeRenderer.decodeOrGenerateBitmap(qrSession.qrImageBase64, qrSession.qrUrl, 512)
                }
                val statusHint = when (qrSession.status) {
                    QrLoginStatus.LOADING -> strings.qrLoading
                    QrLoginStatus.WAITING_SCAN -> if (qrSession.mode == QrLoginMode.WECHAT) {
                        strings.qrWaitScanWechat
                    } else {
                        when (qrSession.platform) {
                            OnlinePlatform.NETEASE -> strings.qrWaitScanNetease
                            OnlinePlatform.QQ -> strings.qrWaitScanQq
                            OnlinePlatform.KUGOU -> strings.qrWaitScanKugou
                        }
                    }
                    QrLoginStatus.SCANNED_CONFIRM -> if (qrSession.nickname.isNotBlank()) {
                        "${qrSession.nickname} · ${strings.qrScannedConfirm}"
                    } else {
                        strings.qrScannedConfirm
                    }
                    QrLoginStatus.EXPIRED -> strings.qrExpiredHint
                    QrLoginStatus.ERROR -> strings.qrErrorHint
                    QrLoginStatus.CONFIRMED -> strings.onlineConnected
                }

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.45f))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) { onCancelQrLogin() }
                        .testTag("online_qr_dialog"),
                    contentAlignment = Alignment.Center,
                ) {
                    Surface(
                        shape = RoundedCornerShape(22.dp),
                        color = MaterialTheme.colorScheme.background,
                        tonalElevation = 6.dp,
                        shadowElevation = 10.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {},
                    ) {
                        Column(
                            modifier = Modifier
                                .verticalScroll(rememberScrollState())
                                .padding(20.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            Text(
                                text = "${strings.platformLabel(qrSession.platform)}${strings.qrLoginTitleSuffix}",
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onBackground,
                            )

                            if (qrSession.platform == OnlinePlatform.QQ || qrSession.platform == OnlinePlatform.KUGOU) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FilterChip(
                                        selected = qrSession.mode == QrLoginMode.DEFAULT,
                                        onClick = { onStartQrLogin(qrSession.platform, QrLoginMode.DEFAULT) },
                                        label = { Text(strings.qrModeNative) },
                                        modifier = Modifier.testTag("online_qr_mode_native"),
                                    )
                                    FilterChip(
                                        selected = qrSession.mode == QrLoginMode.WECHAT,
                                        onClick = { onStartQrLogin(qrSession.platform, QrLoginMode.WECHAT) },
                                        label = { Text(strings.qrModeWechat) },
                                        modifier = Modifier.testTag("online_qr_mode_wechat"),
                                    )
                                }
                            }

                            Box(
                                modifier = Modifier
                                    .size(220.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color.White)
                                    .padding(10.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (qrSession.status == QrLoginStatus.LOADING) {
                                    CircularProgressIndicator(modifier = Modifier.size(36.dp))
                                } else if (qrBitmap != null) {
                                    Image(
                                        bitmap = qrBitmap.asImageBitmap(),
                                        contentDescription = strings.qrLoginAction,
                                        contentScale = ContentScale.Fit,
                                        filterQuality = FilterQuality.None,
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                } else {
                                    Icon(
                                        Icons.Rounded.QrCode2,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(64.dp),
                                    )
                                }
                            }

                            Text(
                                text = statusHint,
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (qrSession.status == QrLoginStatus.SCANNED_CONFIRM) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                textAlign = TextAlign.Center,
                            )

                            Text(
                                text = strings.qrSinglePhoneTip,
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center,
                            )

                            if (qrBitmap != null) {
                                Button(
                                    onClick = {
                                        val res = QrCodeRenderer.saveQrAndOpenOfficialApp(context, qrBitmap, qrSession.platform)
                                        if (!res.launchedApp) {
                                            onNotifyStatus(if (res.saved) strings.qrSavedAppNotFound else strings.qrErrorHint)
                                        } else if (res.saved) {
                                            onNotifyStatus(strings.qrSavedToGallery)
                                        }
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("online_qr_save_and_open"),
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("${strings.qrSaveAndOpenApp} ${strings.platformShortLabel(qrSession.platform)}")
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
                            ) {
                                if (qrBitmap != null) {
                                    OutlinedButton(
                                        onClick = {
                                            val ok = QrCodeRenderer.saveQrBitmapToGallery(context, qrBitmap, qrSession.platform.name.lowercase())
                                            if (ok) onNotifyStatus(strings.qrSavedToGallery)
                                        },
                                        modifier = Modifier.testTag("online_qr_save_image"),
                                    ) {
                                        Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(strings.qrSaveImage)
                                    }
                                }
                                if (qrSession.platform == OnlinePlatform.NETEASE) {
                                    OutlinedButton(
                                        onClick = {
                                            onCancelQrLogin()
                                            showNeteaseWebLogin = true
                                        },
                                        modifier = Modifier.testTag("online_netease_web_login"),
                                    ) {
                                        Text(strings.studio.neteaseWebLogin)
                                    }
                                }
                                OutlinedButton(
                                    onClick = { onStartQrLogin(qrSession.platform, qrSession.mode) },
                                    modifier = Modifier.testTag("online_qr_refresh"),
                                ) {
                                    Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text(strings.qrRefresh)
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                TextButton(
                                    onClick = {
                                        val p = qrSession.platform
                                        onCancelQrLogin()
                                        editingCredentialPlatform = p
                                    },
                                ) {
                                    Text(strings.qrUseCookieFallback)
                                }
                                TextButton(
                                    onClick = onCancelQrLogin,
                                    modifier = Modifier.testTag("online_qr_cancel"),
                                ) {
                                    Text(strings.cancel)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
