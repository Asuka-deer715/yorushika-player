import SwiftUI
import YorushikaCore

struct SettingsView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    @State private var themeExpanded = false
    @State private var languageExpanded = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text(strings.settingsTitle)
                    .font(.system(.title3).weight(.bold))
                    .foregroundStyle(palette.text)
                    .padding(.horizontal, 4)

                settingsGroup(title: strings.groupPlayback) {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("记住播放进度")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(palette.text.opacity(0.88))
                            Text("下次打开时从原位置待播，不会自动播放。")
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                        }
                        Spacer()
                        Toggle("", isOn: Binding(
                            get: { store.rememberProgress },
                            set: { store.setRememberProgress($0) }
                        ))
                        .labelsHidden()
                        .tint(palette.primary)
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)

                    rowDivider
                    navRow(
                        title: "睡眠定时",
                        subtitle: store.sleepTimerMinutes == 0 ? "未开启" : "\(store.sleepTimerMinutes) 分钟后停止"
                    ) { store.cycleSleepTimer() }

                    rowDivider
                    navRow(
                        title: "默认播放模式",
                        subtitle: store.playbackMode.label
                    ) { store.cyclePlaybackMode() }
                }

                settingsGroup(title: strings.groupLyricsDisplay) {
                    navRow(title: "竖屏默认页", subtitle: store.portraitDefaultPage.rawValue) {
                        store.cyclePortraitDefaultPage()
                    }
                    rowDivider
                    navRow(title: "普通歌词字号", subtitle: store.lyricFontScale.rawValue) {
                        store.cycleLyricFontScale()
                    }
                }

                settingsGroup(title: strings.groupLocalLibrary) {
                    navRow(title: "刷新 FLAC 标签与封面", subtitle: "只读已导入副本，不修改音频或歌单。") {
                        store.refreshLocalMetadata()
                    }
                }

                settingsGroup(title: strings.groupAppearance) {
                    navRow(title: "主题", subtitle: store.themePreset.label) {
                        withAnimation(.easeInOut(duration: 0.2)) { themeExpanded.toggle() }
                    }
                    if themeExpanded {
                        ForEach(ThemePreset.allCases) { preset in
                            rowDivider
                            Button {
                                store.setThemePreset(preset)
                                themeExpanded = false
                            } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(preset.label)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(store.themePreset == preset ? palette.primary : palette.text)
                                        Text(preset.subtitle)
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                    }
                                    Spacer()
                                    if store.themePreset == preset {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(palette.primary)
                                    }
                                }
                                .padding(.horizontal, 22)
                                .padding(.vertical, 12)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    rowDivider
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(strings.themeEffects)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(palette.text.opacity(0.88))
                            Text(strings.themeEffectsSubtitle)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                        }
                        Spacer()
                        Toggle("", isOn: Binding(
                            get: { store.themeEffectsEnabled },
                            set: { store.setThemeEffectsEnabled($0) }
                        ))
                        .labelsHidden()
                        .tint(palette.primary)
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)

                    rowDivider
                    navRow(title: strings.playbackScene, subtitle: store.playbackScene.label) {
                        store.cyclePlaybackScene()
                    }

                    rowDivider
                    navRow(title: strings.languageTitle, subtitle: store.appLanguage.label) {
                        withAnimation(.easeInOut(duration: 0.2)) { languageExpanded.toggle() }
                    }
                    if languageExpanded {
                        ForEach(AppLanguage.allCases) { lang in
                            rowDivider
                            Button {
                                store.setAppLanguage(lang)
                                languageExpanded = false
                            } label: {
                                HStack {
                                    Text(lang.label)
                                        .font(.subheadline.weight(.medium))
                                        .foregroundStyle(store.appLanguage == lang ? palette.primary : palette.text)
                                    Spacer()
                                    if store.appLanguage == lang {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(palette.primary)
                                    }
                                }
                                .padding(.horizontal, 22)
                                .padding(.vertical, 12)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 14)
            .padding(.bottom, 64)
        }
    }

    private func settingsGroup<Content: View>(title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.caption)
                .foregroundStyle(palette.muted)
                .padding(.leading, 6)
            VStack(spacing: 0, content: content)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
    }

    private func navRow(title: String, subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(palette.text.opacity(0.88))
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption)
                    .foregroundStyle(palette.muted)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private var rowDivider: some View {
        Divider()
            .overlay(palette.outline.opacity(0.65))
            .padding(.horizontal, 18)
    }
}
