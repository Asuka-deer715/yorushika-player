package com.yorushika.player.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.ThemePreset

@Composable
fun SettingsScreen(
    state: PlayerUiState,
    onToggleRememberProgress: (Boolean) -> Unit,
    onCycleSleepTimer: () -> Unit,
    onCyclePlaybackMode: () -> Unit,
    onCyclePortraitDefaultPage: () -> Unit,
    onCycleLyricFontScale: () -> Unit,
    onRefreshMetadata: () -> Unit,
    onSelectTheme: (ThemePreset) -> Unit,
    onToggleThemeEffects: (Boolean) -> Unit = {},
    onCyclePlaybackScene: () -> Unit = {},
    onSelectLanguage: (AppLanguage) -> Unit = {},
) {
    val strings = LocalAppStrings.current
    var themeExpanded by remember { mutableStateOf(false) }
    var languageExpanded by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .testTag("screen_settings"),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 84.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        item {
            Text(
                text = strings.settingsTitle,
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp),
            )
        }

        item {
            SettingsGroup(title = strings.groupPlayback) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = strings.rememberProgressTitle,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = strings.rememberProgressSubtitle,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Switch(
                        checked = state.rememberProgress,
                        onCheckedChange = onToggleRememberProgress,
                        modifier = Modifier.testTag("settings_remember_progress"),
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = MaterialTheme.colorScheme.primary,
                            uncheckedThumbColor = Color.White,
                            uncheckedTrackColor = MaterialTheme.colorScheme.outline,
                            uncheckedBorderColor = Color.Transparent,
                        ),
                    )
                }
                SettingsDivider()
                SettingsNavRow(
                    title = strings.sleepTimerTitle,
                    subtitle = if (state.sleepTimerMinutes == 0) strings.sleepTimerOff else strings.formatSleepTimerMins(state.sleepTimerMinutes),
                    tag = "settings_sleep_timer",
                    onClick = onCycleSleepTimer,
                )
                SettingsDivider()
                SettingsNavRow(
                    title = strings.defaultPlaybackModeTitle,
                    subtitle = strings.playbackModeLabel(state.playbackMode),
                    tag = "settings_cycle_mode",
                    onClick = onCyclePlaybackMode,
                )
            }
        }

        item {
            SettingsGroup(title = strings.groupLyricsDisplay) {
                SettingsNavRow(
                    title = strings.portraitDefaultPageTitle,
                    subtitle = strings.portraitPageLabel(state.portraitDefaultPage),
                    tag = "settings_portrait_page",
                    onClick = onCyclePortraitDefaultPage,
                )
                SettingsDivider()
                SettingsNavRow(
                    title = strings.lyricFontSizeTitle,
                    subtitle = strings.lyricScaleLabel(state.lyricFontScale),
                    tag = "settings_lyric_size",
                    onClick = onCycleLyricFontScale,
                )
            }
        }

        item {
            SettingsGroup(title = strings.groupLocalLibrary) {
                SettingsNavRow(
                    title = strings.refreshFlacTitle,
                    subtitle = strings.refreshFlacSubtitle,
                    tag = "settings_refresh_metadata",
                    onClick = onRefreshMetadata,
                )
            }
        }

        item {
            SettingsGroup(title = strings.groupAppearance) {
                SettingsNavRow(
                    title = strings.themeTitle,
                    subtitle = state.themePreset.label,
                    tag = "settings_theme_entry",
                    onClick = { themeExpanded = !themeExpanded },
                )
                if (themeExpanded) {
                    ThemePreset.entries.forEach { preset ->
                        SettingsDivider()
                        val selected = state.themePreset == preset
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onSelectTheme(preset)
                                    themeExpanded = false
                                }
                                .padding(horizontal = 22.dp, vertical = 13.dp)
                                .testTag("theme_option_${preset.name}"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Column {
                                Text(
                                    text = preset.label,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                                )
                                Text(
                                    text = preset.subtitle,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (selected) {
                                Icon(
                                    imageVector = Icons.Rounded.Check,
                                    contentDescription = strings.selected,
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                    }
                }
                SettingsDivider()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = strings.themeEffects,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = strings.themeEffectsSubtitle,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Switch(
                        checked = state.themeEffectsEnabled,
                        onCheckedChange = onToggleThemeEffects,
                        modifier = Modifier.testTag("settings_theme_effects"),
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = MaterialTheme.colorScheme.primary,
                            uncheckedThumbColor = Color.White,
                            uncheckedTrackColor = MaterialTheme.colorScheme.outline,
                            uncheckedBorderColor = Color.Transparent,
                        ),
                    )
                }
                SettingsDivider()
                SettingsNavRow(
                    title = strings.playbackScene,
                    subtitle = strings.playbackSceneLabel(state.playbackScene),
                    tag = "settings_playback_scene",
                    onClick = onCyclePlaybackScene,
                )
                SettingsDivider()
                SettingsNavRow(
                    title = strings.languageTitle,
                    subtitle = state.appLanguage.label,
                    tag = "settings_language_entry",
                    onClick = { languageExpanded = !languageExpanded },
                )
                if (languageExpanded) {
                    AppLanguage.entries.forEach { lang ->
                        SettingsDivider()
                        val selected = state.appLanguage == lang
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onSelectLanguage(lang)
                                    languageExpanded = false
                                }
                                .padding(horizontal = 22.dp, vertical = 13.dp)
                                .testTag("language_option_${lang.name}"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = lang.label,
                                style = MaterialTheme.typography.titleSmall,
                                color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
                            )
                            if (selected) {
                                Icon(
                                    imageVector = Icons.Rounded.Check,
                                    contentDescription = strings.selected,
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                            }
                        }
                    }
                }
            }
        }

        item {
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun SettingsGroup(
    title: String,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(start = 6.dp),
        )
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(18.dp),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp,
        ) {
            Column(content = content)
        }
    }
}

@Composable
private fun SettingsDivider() {
    HorizontalDivider(
        modifier = Modifier.padding(horizontal = 18.dp),
        thickness = 0.8.dp,
        color = MaterialTheme.colorScheme.outline.copy(alpha = 0.7f),
    )
}

@Composable
private fun SettingsNavRow(
    title: String,
    subtitle: String,
    tag: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 18.dp, vertical = 15.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.88f),
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Icon(
            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
