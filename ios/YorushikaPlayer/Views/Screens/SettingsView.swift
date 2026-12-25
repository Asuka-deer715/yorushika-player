import SwiftUI
import YorushikaCore

struct SettingsView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.openURL) private var openURL
    @Bindable var store: YorushikaAppStore
    @State private var themeExpanded = false
    @State private var seekExpanded = false
    @State private var languageExpanded = false
    @State private var editingPrefix = false
    @State private var prefixDraft = ""
    @State private var checkingAppUpdate = false
    @State private var appUpdateStatus = "点击检查最新版本（支持国内加速源）"
    @State private var pendingRelease: ReleaseInfo?
    @State private var showUpdateDialog = false
    @State private var syncingCatalog = false
    @State private var catalogSyncStatus = "当前已收录 \(CatalogData.releases.count) 部作品（CDN + iTunes 实时源）"

    private let playedColorSwatches = ["#86563B", "#356D8B", "#873B53", "#97C8CF", "#A66336", "#F3E4A2", "#E64A4F", "#2D6A4F"]
    private let remainingColorSwatches = ["#D9E4E2", "#DCE9EF", "#DFCDD0", "#2C404D", "#E0D4C3", "#223970", "#3B2B2E", "#CCCCCC"]

    var body: some View {
        let visibleThemes = ThemePreset.allCases.filter { !$0.isHiddenUntilUnlocked || store.theme451Unlocked }

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text(strings.settingsTitle)
                    .font(.system(.title3).weight(.bold))
                    .foregroundStyle(palette.text)
                    .padding(.horizontal, 4)

                HStack {
                    Button(strings.studio.advanced){store.secondaryDestination = .advanced}
                    Button(strings.studio.together){store.secondaryDestination = .together}
                    Button(strings.studio.scene){store.secondaryDestination = .immersive}
                }.buttonStyle(.bordered)
                settingsGroup(title: strings.groupPlayback) {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(strings.rememberProgress)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(palette.text.opacity(0.88))
                            Text(strings.rememberProgressSubtitle)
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
                        title: strings.sleepTimer,
                        subtitle: strings.sleepTimerValue(store.sleepTimerMinutes)
                    ) { store.cycleSleepTimer() }

                    rowDivider
                    navRow(
                        title: strings.defaultPlaybackMode,
                        subtitle: strings.label(for: store.playbackMode)
                    ) { store.cyclePlaybackMode() }
                }

                settingsGroup(title: strings.groupLyricsDisplay) {
                    navRow(title: strings.portraitDefaultPage, subtitle: strings.label(for: store.portraitDefaultPage)) {
                        store.cyclePortraitDefaultPage()
                    }
                    rowDivider
                    navRow(title: strings.lyricFontSize, subtitle: strings.label(for: store.lyricFontScale)) {
                        store.cycleLyricFontScale()
                    }
                }

                settingsGroup(title: strings.groupLocalLibrary) {
                    navRow(title: strings.refreshFlacMetadata, subtitle: strings.refreshFlacSubtitle) {
                        store.refreshLocalMetadata()
                    }
                    rowDivider
                    navRow(title: strings.defaultPrefixTitle, subtitle: store.defaultArtistPrefix) {
                        prefixDraft = store.defaultArtistPrefix
                        editingPrefix = true
                    }
                    rowDivider
                    let cacheText = ByteCountFormatter.string(fromByteCount: store.audioCacheBytes, countStyle: .file)
                    navRow(title: strings.audioCacheTitle, subtitle: "\(cacheText) · \(strings.clearCacheAction)") {
                        store.clearAudioCache()
                    }
                }

                settingsGroup(title: strings.groupAppearance) {
                    // 8+1 Themes with 4-dot swatches & hidden 451 gating
                    navRow(title: strings.themeTitle, subtitle: strings.label(for: store.themePreset)) {
                        withAnimation(.easeInOut(duration: 0.2)) { themeExpanded.toggle() }
                    }
                    if themeExpanded {
                        ForEach(visibleThemes) { preset in
                            rowDivider
                            Button {
                                store.setThemePreset(preset)
                                themeExpanded = false
                            } label: {
                                HStack(spacing: 12) {
                                    // 4-dot theme color palette preview
                                    HStack(spacing: 4) {
                                        ForEach(Array(preset.previewHexColors.enumerated()), id: \.offset) { _, hex in
                                            Circle()
                                                .fill(Color(hex: hex))
                                                .frame(width: 11, height: 11)
                                                .overlay(Circle().stroke(palette.outline.opacity(0.6), lineWidth: 0.6))
                                        }
                                    }
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(strings.label(for: preset))
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(store.themePreset == preset ? palette.primary : palette.text)
                                        Text(strings.subtitle(for: preset))
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                    }
                                    Spacer()
                                    if store.themePreset == preset {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(palette.primary)
                                    }
                                }
                                .padding(.horizontal, 20)
                                .padding(.vertical, 12)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    // M06 & M08: Seek Thumb Presets + Custom Dual Colors with Live Preview
                    rowDivider
                    navRow(
                        title: strings.seekThumbTitle,
                        subtitle: strings.label(for: store.seekThumbPreset)
                    ) {
                        withAnimation(.easeInOut(duration: 0.2)) { seekExpanded.toggle() }
                    }
                    if seekExpanded {
                        VStack(alignment: .leading, spacing: 12) {
                            // Live seek slider preview
                            YorushikaSeekSliderView(
                                value: 0.42,
                                total: 1.0,
                                thumbPreset: store.seekThumbPreset,
                                playedColorHex: store.seekPlayedColorHex,
                                remainingColorHex: store.seekRemainingColorHex,
                                onDragChanged: { _ in },
                                onDragEnded: { _ in }
                            )
                            .allowsHitTesting(false)

                            // 5 Thumb Presets
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 8) {
                                    ForEach(SeekThumbPreset.allCases) { thumb in
                                        let active = store.seekThumbPreset == thumb
                                        Button {
                                            store.setSeekThumbPreset(thumb)
                                        } label: {
                                            HStack(spacing: 6) {
                                                SeekThumbGlyphView(
                                                    preset: thumb,
                                                    activeColor: Color(hexString: store.seekPlayedColorHex) ?? palette.primary,
                                                    markTint: palette.text,
                                                    size: 16
                                                )
                                                Text(strings.label(for: thumb))
                                                    .font(.caption.weight(.medium))
                                            }
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 7)
                                            .background(active ? palette.primaryContainer : palette.background)
                                            .foregroundStyle(active ? palette.primary : palette.text)
                                            .overlay(
                                                Capsule().stroke(active ? palette.primary : palette.outline.opacity(0.6), lineWidth: active ? 1.5 : 1)
                                            )
                                            .clipShape(Capsule())
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                            }

                            // Custom Played / Remaining Dual Colors
                            HStack {
                                Text(strings.seekColorTitle)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(palette.muted)
                                Spacer()
                                Button(strings.followThemeColor) {
                                    store.resetSeekCustomColors()
                                }
                                .font(.caption.weight(.medium))
                                .foregroundStyle(palette.primary)
                                .buttonStyle(.plain)
                            }

                            VStack(alignment: .leading, spacing: 6) {
                                Text(strings.seekPlayedColorLabel)
                                    .font(.caption2)
                                    .foregroundStyle(palette.muted)
                                HStack(spacing: 10) {
                                    ForEach(playedColorSwatches, id: \.self) { hex in
                                        let selected = store.seekPlayedColorHex.caseInsensitiveCompare(hex) == .orderedSame
                                        Button {
                                            store.setSeekCustomColors(playedHex: hex, remainingHex: store.seekRemainingColorHex)
                                        } label: {
                                            Circle()
                                                .fill(Color(hexString: hex) ?? palette.primary)
                                                .frame(width: 22, height: 22)
                                                .overlay(
                                                    Circle().stroke(selected ? palette.text : palette.outline, lineWidth: selected ? 2.5 : 0.8)
                                                )
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                            }

                            VStack(alignment: .leading, spacing: 6) {
                                Text(strings.seekRemainingColorLabel)
                                    .font(.caption2)
                                    .foregroundStyle(palette.muted)
                                HStack(spacing: 10) {
                                    ForEach(remainingColorSwatches, id: \.self) { hex in
                                        let selected = store.seekRemainingColorHex.caseInsensitiveCompare(hex) == .orderedSame
                                        Button {
                                            store.setSeekCustomColors(playedHex: store.seekPlayedColorHex, remainingHex: hex)
                                        } label: {
                                            Circle()
                                                .fill(Color(hexString: hex) ?? palette.surfaceVariant)
                                                .frame(width: 22, height: 22)
                                                .overlay(
                                                    Circle().stroke(selected ? palette.text : palette.outline, lineWidth: selected ? 2.5 : 0.8)
                                                )
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                            }
                        }
                        .padding(.horizontal, 18)
                        .padding(.vertical, 12)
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
                    navRow(title: strings.playbackScene, subtitle: strings.label(for: store.playbackScene)) {
                        store.cyclePlaybackScene()
                    }

                    rowDivider
                    navRow(title: strings.homeCarouselTitle, subtitle: strings.homeCarouselManage) {
                        store.secondaryDestination = .profile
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
                    rowDivider
                    navRow(
                        title: "检查应用更新",
                        subtitle: checkingAppUpdate ? "正在检查最新版本（官方 API + 国内代理）…" : appUpdateStatus
                    ) {
                        guard !checkingAppUpdate else { return }
                        checkingAppUpdate = true
                        let current = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.1.7"
                        Task {
                            if let release = await ReleaseChecker.latestRelease(assetSuffix: ".ipa") {
                                if ReleaseChecker.isNewer(release.tagName, than: current) {
                                    appUpdateStatus = "发现新版本 \(release.tagName)（点击选择国内加速源下载）"
                                    pendingRelease = release
                                    showUpdateDialog = true
                                } else {
                                    appUpdateStatus = "已是最新版本 v\(current)"
                                }
                            } else {
                                appUpdateStatus = "检查失败，请检查网络连接"
                            }
                            checkingAppUpdate = false
                        }
                    }

                    rowDivider
                    navRow(
                        title: "同步在线作品目录",
                        subtitle: syncingCatalog ? "正在通过国内 CDN 与 Apple Music 实时同步…" : catalogSyncStatus
                    ) {
                        guard !syncingCatalog else { return }
                        syncingCatalog = true
                        Task {
                            let changed = await CatalogUpdatesSync.syncRemote()
                            if changed > 0 {
                                store.catalogSyncVersion = CatalogData.remoteVersion
                                catalogSyncStatus = "已同步 \(changed) 项更新（共 \(CatalogData.releases.count) 部作品）"
                            } else {
                                catalogSyncStatus = "目录已是最新（共 \(CatalogData.releases.count) 部作品）"
                            }
                            syncingCatalog = false
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 14)
            .padding(.bottom, 64)
        }
        .alert(strings.defaultPrefixTitle, isPresented: $editingPrefix) {
            TextField(strings.defaultPrefixHint, text: $prefixDraft)
            Button(strings.saveAction) { store.setDefaultArtistPrefix(prefixDraft) }
            Button(strings.cancel, role: .cancel) {}
        }
        .confirmationDialog(
            "发现新版本 \(pendingRelease?.tagName ?? "")",
            isPresented: $showUpdateDialog,
            titleVisibility: .visible
        ) {
            if let release = pendingRelease {
                Button("国内加速下载（首选 gh-proxy）") {
                    if let url = URL(string: release.chinaMirrorUrl) { openURL(url) }
                }
                Button("国内备用源（ghproxy.net）") {
                    if let url = URL(string: release.backupMirrorUrl) { openURL(url) }
                }
                Button("GitHub 原链") {
                    if let url = URL(string: release.downloadUrl) { openURL(url) }
                }
            }
            Button(strings.cancel, role: .cancel) {}
        } message: {
            if let release = pendingRelease {
                Text(
                    release.downloadUrl != release.releasePageUrl
                        ? "已自动匹配未签名 IPA 安装包，国内用户建议优先选择免 VPN 加速源下载。"
                        : "暂未找到直链 IPA 附件，将跳转至发布页。"
                )
            }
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
