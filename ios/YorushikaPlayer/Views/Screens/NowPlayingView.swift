import SwiftUI
import YorushikaCore

/// 播放页：iPhone 竖屏支持点击歌词卡展开全屏沉浸歌词；iPad 宽屏自动分栏（左封面控播 + 右全高歌词）
struct NowPlayingView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.horizontalSizeClass) private var sizeClass
    let store: YorushikaAppStore
    let onImportLyrics: (LyricTrackType) -> Void
    @State private var cardInput: CardInput?
    @State private var fullScreenLyrics = false
    @State private var showQueueSheet = false
    @State private var showVolumeBar = false
    @State private var showImportTrackDialog = false
    @State private var lrcDocument: LrcDocument?
    @State private var showOnlineLyricPanel = false
    @State private var onlineLyricKeyword = ""
    @State private var isDraggingSlider = false
    @State private var dragPositionSeconds: Double = 0
    @State private var manualLyricScroll = false
    @State private var resumeAutoScrollTask: Task<Void, Never>?

    private var previewFontSize: CGFloat {
        switch store.lyricFontScale {
        case .compact: return 13
        case .standard: return 15
        case .large: return 17
        }
    }

    private var fullActiveFontSize: CGFloat {
        if let size=store.creative.lyricSizes.first {return CGFloat(size)}
        switch store.lyricFontScale {
        case .compact: return 20
        case .standard: return 23
        case .large: return 27
        }
    }

    private var fullIdleFontSize: CGFloat {
        if let size=store.creative.lyricSizes.first {return CGFloat(max(12,size-4))}
        switch store.lyricFontScale {
        case .compact: return 16
        case .standard: return 18
        case .large: return 21
        }
    }

    var body: some View {
        let track = store.currentTrack
        let release = track?.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
        let linkedMv = track.flatMap { t in store.preferredVideo(for: t.id) }
        let lyrics = store.currentLyrics
        let activeIndex = lyrics.flatMap {
            LyricsParser.activeLineIndex(in: $0.lines, positionSeconds: store.positionSeconds, offsetSeconds: $0.offsetSeconds)
        }

        ZStack {
            palette.background.ignoresSafeArea()
            if store.themeEffectsEnabled && !store.creative.reduceMotion {
                PlaybackSceneBackdropView(
                    scene: store.playbackScene,
                    isPlaying: store.isPlaying,
                    primaryColor: palette.primary
                )
            }
            VStack(spacing: 14) {
                HStack {
                    Button {
                        if sizeClass != .regular && fullScreenLyrics {
                            fullScreenLyrics = false
                        } else {
                            store.nowPlayingPresented = false
                        }
                    } label: {
                        Image(systemName: "chevron.down")
                            .font(.title3)
                            .foregroundStyle(palette.text)
                            .frame(width: 40, height: 40)
                    }
                    .buttonStyle(.plain)

                    Spacer()

                    VStack(spacing: 2) {
                        Text(fullScreenLyrics ? (track?.title ?? strings.lyricsTitle) : strings.nowPlayingTitle)
                            .font(fullScreenLyrics ? .subheadline.weight(.semibold) : .caption.weight(.medium))
                            .foregroundStyle(fullScreenLyrics ? palette.text : palette.muted)
                            .lineLimit(1)
                        if fullScreenLyrics, let track {
                            Text(track.artist)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                        }
                    }

                    Spacer()

                    if sizeClass != .regular {
                        Button { fullScreenLyrics.toggle() } label: {
                            Image(systemName: fullScreenLyrics ? "opticaldisc" : "quote.bubble")
                                .foregroundStyle(palette.primary).frame(width: 40, height: 40)
                        }.buttonStyle(.plain)
                    }
                    // 「更多」按钮统一放在右上角
                    playerToolsMenu()
                }

                if showOnlineLyricPanel {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(store.onlineLyricLoading ? "正在在线搜索歌词…" : "搜索在线歌词")
                                .font(.caption.weight(.medium))
                                .foregroundStyle(palette.muted)
                            Spacer()
                            Button(strings.cancel) {
                                showOnlineLyricPanel = false
                            }
                            .font(.caption)
                            .foregroundStyle(palette.primary)
                        }
                        HStack(spacing: 8) {
                            TextField(strings.lyricsSearchKeywordHint, text: $onlineLyricKeyword)
                                .font(.caption)
                                .padding(8)
                                .background(palette.background)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                            Button(store.onlineLyricLoading ? "搜索中" : strings.searchTitle) {
                                let q = onlineLyricKeyword.trimmingCharacters(in: .whitespacesAndNewlines)
                                Task { await store.searchOnlineLyricsForCurrent(customQuery: q.isEmpty ? nil : q) }
                            }
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(palette.primary)
                            .disabled(store.onlineLyricLoading)
                        }
                        if !store.onlineLyricResults.isEmpty {
                            Text(strings.onlineLyricsCandidatesTitle)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.primary)
                            ForEach(store.onlineLyricResults.prefix(4)) { cand in
                                VStack(alignment: .leading, spacing: 4) {
                                    HStack {
                                        Text("\(cand.title) · \(cand.artist)")
                                            .font(.caption)
                                            .foregroundStyle(palette.text)
                                            .lineLimit(1)
                                        Spacer()
                                        Text(cand.syncedLrc.isEmpty ? strings.plainTextBadge : strings.syncedLrcBadge)
                                            .font(.caption2)
                                            .foregroundStyle(palette.primary)
                                    }
                                    HStack(spacing: 8) {
                                        if !cand.syncedLrc.isEmpty || !cand.plainLyrics.isEmpty {
                                            Button(strings.applyLyricsOnlyAction) {
                                                store.applyOnlineLyricCandidate(cand, applyLyrics: true, applyCover: false)
                                                // 应用歌词后自动收起在线搜索面板
                                                showOnlineLyricPanel = false
                                            }
                                            .font(.caption2.weight(.medium))
                                            .padding(.horizontal, 8)
                                            .padding(.vertical, 4)
                                            .overlay(Capsule().stroke(palette.primary, lineWidth: 1))
                                            .foregroundStyle(palette.primary)
                                            .buttonStyle(.plain)
                                        }
                                        if !cand.coverUrl.isEmpty {
                                            Button(strings.applyCoverOnlyAction) {
                                                store.applyOnlineLyricCandidate(cand, applyLyrics: false, applyCover: true)
                                                // 应用封面后自动收起在线搜索面板
                                                showOnlineLyricPanel = false
                                            }
                                            .font(.caption2.weight(.medium))
                                            .padding(.horizontal, 8)
                                            .padding(.vertical, 4)
                                            .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                            .foregroundStyle(palette.text)
                                            .buttonStyle(.plain)
                                        }
                                    }
                                }
                                .padding(.vertical, 3)
                            }
                        }
                    }
                    .padding(10)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

                if sizeClass == .regular {
                    HStack(spacing: 36) {
                        VStack(spacing: 18) {
                            Spacer(minLength: 0)
                            SquareCoverImage(
                                assetName: release?.coverAssetName,
                                size: 300,
                                coverUrl: (track?.coverUrl.isEmpty == false) ? track?.coverUrl : release?.coverUrl
                            )
                                .shadow(color: .black.opacity(0.12), radius: 14, y: 6)
                            trackHeader(track: track)
                            volumeBarIfVisible()
                            transportBlock()
                            Spacer(minLength: 0)
                        }
                        .frame(maxWidth: 380)

                        fullScreenLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track)
                    }
                    .padding(.horizontal, 16)
                } else if fullScreenLyrics {
                    fullScreenLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track)
                    volumeBarIfVisible()
                    transportBlock()
                } else {
                    if !store.showLyrics { Spacer(minLength: 0) }
                    SquareCoverImage(
                        assetName: release?.coverAssetName,
                        size: store.showLyrics ? 176 : 292,
                        coverUrl: (track?.coverUrl.isEmpty == false) ? track?.coverUrl : release?.coverUrl
                    )
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .shadow(color: .black.opacity(0.14), radius: store.showLyrics ? 10 : 18, y: store.showLyrics ? 4 : 8)

                    if !store.showLyrics { Spacer(minLength: 0) }
                    trackHeader(track: track)

                    if store.showLyrics {
                        centeredLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track, full: false)
                    }

                    volumeBarIfVisible()
                    transportBlock()
                }
            }
            .padding(20)
        }
        .onAppear {
            fullScreenLyrics = store.portraitDefaultPage == .lyrics
        }
        .onDisappear {
            resumeAutoScrollTask?.cancel()
        }
        .lrcExporter(document: $lrcDocument)
        .confirmationDialog(strings.lyricImportDialogTitle, isPresented: $showImportTrackDialog, titleVisibility: .visible) {
            Button(strings.lyricTrackOriginal) { onImportLyrics(.original) }
            Button(strings.lyricTrackTranslation) { onImportLyrics(.translation) }
            Button(strings.lyricTrackRomaji) { onImportLyrics(.romaji) }
            Button(strings.cancel, role: .cancel) {}
        }
        .sheet(item: $cardInput) { CardStudio(input:$0) }
        .sheet(isPresented: $showQueueSheet) {
            playQueueSheet
        }
    }

    private var manualLyricDragGesture: some Gesture {
        DragGesture(minimumDistance: 4)
            .onChanged { _ in
                manualLyricScroll = true
                resumeAutoScrollTask?.cancel()
            }
            .onEnded { _ in
                resumeAutoScrollTask?.cancel()
                resumeAutoScrollTask = Task {
                    try? await Task.sleep(for: .milliseconds(1500))
                    guard !Task.isCancelled else { return }
                    await MainActor.run {
                        manualLyricScroll = false
                    }
                }
            }
    }

    private var playQueueSheet: some View {
        let trackMap = Dictionary(uniqueKeysWithValues: store.tracks.map { ($0.id, $0) })
        let queueTracks = store.queueIds.compactMap { trackMap[$0] }
        return NavigationStack {
            Group {
                if queueTracks.isEmpty {
                    Text(strings.playQueueEmpty)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    List {
                        ForEach(Array(queueTracks.enumerated()), id: \.offset) { idx, qTrack in
                            let isCurrent = qTrack.id == store.currentTrackId
                            Button {
                                store.playFromQueue(qTrack.id)
                                showQueueSheet = false
                            } label: {
                                HStack(spacing: 12) {
                                    Text(String(format: "%02d", idx + 1))
                                        .font(.caption.monospacedDigit())
                                        .foregroundStyle(isCurrent ? palette.primary : palette.muted)
                                        .frame(width: 24, alignment: .leading)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(qTrack.title)
                                            .font(.subheadline.weight(isCurrent ? .semibold : .regular))
                                            .foregroundStyle(isCurrent ? palette.primary : palette.text)
                                            .lineLimit(1)
                                        Text(qTrack.artist)
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    if isCurrent {
                                        Image(systemName: "play.fill")
                                            .font(.caption)
                                            .foregroundStyle(palette.primary)
                                    }
                                }
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .listStyle(.plain)
                }
            }
            .navigationTitle("\(strings.playQueueTitle) (\(queueTracks.count))")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(strings.doneAction) { showQueueSheet = false }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    @ViewBuilder
    private func trackHeader(track: MediaTrack?) -> some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 4) {
                Text(track.map{CatalogData.localizedSongTitle($0.title,setting:store.creative.titleLanguage,language:store.appLanguage)} ?? strings.noTrackSelected)
                    .font(.system(.title3, design: .serif).weight(.semibold))
                    .foregroundStyle(palette.text)
                    .lineLimit(1)
                Text(track?.artist ?? strings.importAudioPrompt)
                    .font(.subheadline)
                    .foregroundStyle(palette.muted)
                    .lineLimit(1)
            }
            Spacer()
            Button {
                store.toggleShowLyrics()
            } label: {
                Text(store.showLyrics ? strings.lyricToggleHide : strings.lyricToggleShow)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(palette.primary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(palette.surface)
                    .clipShape(Capsule())
            }
            .buttonStyle(.plain)

            Button {
                withAnimation(.easeInOut(duration: 0.18)) { showVolumeBar.toggle() }
            } label: {
                Image(systemName: (store.muted || store.volume <= 0.001) ? "speaker.slash" : "speaker.wave.2")
                    .font(.body)
                    .foregroundStyle(showVolumeBar ? palette.primary : palette.muted)
                    .frame(width: 30, height: 30)
            }
            .buttonStyle(.plain)

            if let track {
                Button {
                    store.toggleLike(track.id)
                } label: {
                    Image(systemName: track.liked ? "heart.fill" : "heart")
                        .font(.title3)
                        .foregroundStyle(track.liked ? palette.primary : palette.muted)
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder
    private func volumeBarIfVisible() -> some View {
        if showVolumeBar {
            HStack(spacing: 10) {
                Button {
                    store.toggleMute()
                } label: {
                    Image(systemName: (store.muted || store.volume <= 0.001) ? "speaker.slash.fill" : "speaker.wave.2.fill")
                        .font(.subheadline)
                        .foregroundStyle(palette.primary)
                }
                .buttonStyle(.plain)

                Slider(
                    value: Binding(
                        get: { Double(store.effectiveVolume) },
                        set: { store.setVolume(Float($0)) }
                    ),
                    in: 0...1
                )
                .tint(palette.primary)

                Text("\(Int(store.effectiveVolume * 100))%")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(palette.muted)
                    .frame(width: 36, alignment: .trailing)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }

    private func compactOffsetButtons(offset: Double) -> some View {
        HStack(spacing: 8) {
            Button("-0.5s") { store.adjustLyricsOffset(by: -0.5) }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.primary)
            Button(String(format: "%.1fs", offset)) { store.resetLyricsOffset() }
                .font(.caption2.monospacedDigit())
                .foregroundStyle(palette.muted)
            Button("+0.5s") { store.adjustLyricsOffset(by: 0.5) }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.primary)
        }
        .buttonStyle(.plain)
    }

    private func openCard(_ lyrics: LyricsData,index:Int){
        guard let track=store.currentTrack else{return}
        let release=CatalogData.release(for:track.releaseId)
        let slice=lyrics.lines.dropFirst(max(0,index)).prefix(5).map(\.text).joined(separator:"\n")
        cardInput=CardInput(id:track.id,title:track.title,artist:track.artist,excerpt:slice,
            fullText:lyrics.lines.map(\.text).joined(separator:"\n"),coverURL:track.coverUrl,coverAsset:release?.coverAssetName,
            progress:store.durationSeconds>0 ? store.positionSeconds/store.durationSeconds : nil,
            translatedExcerpt:lyrics.lines.dropFirst(max(0,index)).prefix(5).enumerated().map { offset,line in
                [line.text,LyricsParser.findMatchedText(in:lyrics.translationLines,targetTimeSeconds:line.timeSeconds,fallbackIndex:index+offset)].compactMap{$0}.joined(separator:"  /  ")
            }.joined(separator:"\n"),
            translatedFull:lyrics.lines.enumerated().map { idx,line in
                [line.text,LyricsParser.findMatchedText(in:lyrics.translationLines,targetTimeSeconds:line.timeSeconds,fallbackIndex:idx)].compactMap{$0}.joined(separator:"  /  ")
            }.joined(separator:"\n"))
    }

    @ViewBuilder
    private func playerToolsMenu() -> some View {
        let track = store.currentTrack
        let linked = track.flatMap { t in store.preferredVideo(for: t.id) }
        return Menu {
            if store.activeOnlinePlatform != nil {
                Button(strings.studio.switchSource) { Task { await store.switchCurrentTrackSource() } }
            }
            if let linked {
                Button(strings.studio.linkedMv) {
                    store.nowPlayingPresented = false
                    store.activeMvId = linked.id
                    store.secondaryDestination = .mv
                }
            }
            Button(strings.studio.switchScene) { store.cyclePlaybackScene() }
            Button(strings.studio.scene) {
                store.nowPlayingPresented = false
                store.secondaryDestination = .immersive
            }
            Button(strings.studio.searchLyrics) {
                showOnlineLyricPanel.toggle()
                if showOnlineLyricPanel {
                    if onlineLyricKeyword.isEmpty { onlineLyricKeyword = track?.title ?? "" }
                    if store.onlineLyricResults.isEmpty {
                        let input = onlineLyricKeyword.trimmingCharacters(in: .whitespacesAndNewlines)
                        Task { await store.searchOnlineLyricsForCurrent(customQuery: input.isEmpty ? nil : input) }
                    }
                }
            }.disabled(track == nil || store.onlineLyricLoading)
            Button(strings.importLocalLrc) { showImportTrackDialog = true }.disabled(track == nil)
            Divider()
            if let format = store.playbackFormat {
                Text(strings.playbackFormat + " · " + format)
            }
            Section(strings.qualityPreference) {
                ForEach(AudioQuality.allCases, id: \.self) { quality in
                    Button((strings.qualityNames[quality] ?? quality.label) + (store.audioQuality == quality ? " ✓" : "")) {
                        store.setAudioQuality(quality)
                    }
                }
            }
        } label: {
            Image(systemName: "ellipsis").frame(width: 40, height: 40)
                .background(palette.surface, in: Circle()).foregroundStyle(palette.primary)
        }.accessibilityLabel(strings.studio.playerTools)
    }

    private func lyricToolsMenu(_ lyrics: LyricsData, activeIndex: Int?) -> some View {
        Menu {
            Button(strings.lyricTranslationShort + (store.showTranslation ? " ✓" : "")) { store.toggleShowTranslation() }
            Button(strings.lyricRomajiShort + (store.showRomaji ? " ✓" : "")) { store.toggleShowRomaji() }
            Button(strings.exportLrc) { lrcDocument = LrcDocument(lyrics, title: store.currentTrack?.title) }
            if let index = activeIndex, lyrics.lines.indices.contains(index) {
                ShiftLineMenu { store.shiftLyricsFrom(index, by: $0) }
                Button(strings.studio.bookmarkLine) {
                    let line = lyrics.lines[index]
                    store.addLyricBookmark(lineText: line.text, timeSeconds: line.timeSeconds ?? store.positionSeconds)
                }
                Button(strings.studio.studio) { openCard(lyrics, index: index) }
            }
            Divider()
            Button("\(strings.lyricsOffsetLabel) \(String(format: "%.1fs", lyrics.offsetSeconds)) · \(strings.tapResetZero)") {
                store.resetLyricsOffset()
            }
            Button("-0.5s") { store.adjustLyricsOffset(by: -0.5) }
            Button("-0.1s") { store.adjustLyricsOffset(by: -0.1) }
            Button("+0.1s") { store.adjustLyricsOffset(by: 0.1) }
            Button("+0.5s") { store.adjustLyricsOffset(by: 0.5) }
        } label: {
            Image(systemName: "slider.horizontal.3").frame(width: 40, height: 40)
                .background(palette.surface, in: Circle()).foregroundStyle(palette.primary)
        }.accessibilityLabel(strings.studio.lyricTools)
    }

    private func fullScreenLyricsPanel(lyrics: LyricsData?, activeIndex: Int?, track: MediaTrack?) -> some View {
        centeredLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track, full: true)
    }

    private func centeredLyricsPanel(lyrics: LyricsData?, activeIndex: Int?, track: MediaTrack?, full: Bool) -> some View {
        HStack(spacing: 4) {
            if let lyrics, !lyrics.lines.isEmpty {
                GeometryReader { geometry in
                    ScrollViewReader { proxy in
                        ScrollView {
                            LazyVStack(spacing: full ? 16 : 9) {
                                ForEach(Array(lyrics.lines.enumerated()), id: \.offset) { index, line in
                                    let active = index == activeIndex
                                    let translation = store.showTranslation
                                        ? LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                        : nil
                                    let romaji = store.showRomaji
                                        ? LyricsParser.findMatchedText(in: lyrics.romajiLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                        : nil
                                    VStack(spacing: 4) {
                                        Text(store.creative.vertical ? line.text.map(String.init).joined(separator: "\n") : line.text)
                                            .font(.system(size: full ? (active ? fullActiveFontSize : fullIdleFontSize) : previewFontSize,
                                                          weight: active ? .semibold : .regular, design: full ? .serif : .default))
                                            .foregroundStyle(active ? (UInt32(store.creative.highlight.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16).map{Color(hex:$0)} ?? palette.primary) : palette.muted.opacity(0.75))
                                        if let translation, !translation.isEmpty {
                                            Text(translation).font(.system(size: CGFloat(store.creative.lyricSizes.count == 3 ? store.creative.lyricSizes[1] : 14)))
                                                .foregroundStyle(palette.muted)
                                        }
                                        if let romaji, !romaji.isEmpty {
                                            Text(romaji).font(.system(size: CGFloat(store.creative.lyricSizes.count == 3 ? store.creative.lyricSizes[2] : 12)))
                                                .foregroundStyle(palette.muted.opacity(0.75))
                                        }
                                    }
                                    .multilineTextAlignment(.center)
                                    .frame(maxWidth: .infinity).padding(.vertical, 4)
                                    .contentShape(Rectangle()).id(index)
                                    .onTapGesture {
                                        if full { if let time = line.timeSeconds { store.seek(to: time) } }
                                        else { fullScreenLyrics = true }
                                    }
                                }
                            }.padding(.vertical, geometry.size.height / 2)
                        }.scrollIndicators(.hidden)
                        .simultaneousGesture(manualLyricDragGesture)
                        .onChange(of: activeIndex, initial: true) { _, index in
                            if let index, !manualLyricScroll {
                                Task { @MainActor in
                                    await Task.yield()
                                    withAnimation(.easeInOut(duration: 0.28)) { proxy.scrollTo(index, anchor: .center) }
                                }
                            }
                        }
                        .onChange(of: manualLyricScroll) { _, manual in
                            if !manual, let activeIndex {
                                withAnimation(.easeInOut(duration: 0.28)) { proxy.scrollTo(activeIndex, anchor: .center) }
                            }
                        }
                        .onChange(of: geometry.size.height) {
                            if let activeIndex, !manualLyricScroll { proxy.scrollTo(activeIndex, anchor: .center) }
                        }
                    }
                }
                VStack(spacing: 8) {
                    lyricToolsMenu(lyrics, activeIndex: activeIndex)
                    playerToolsMenu()
                }.frame(width: 44)
            } else {
                VStack(spacing: 10) {
                    Text(strings.noLyrics).font(.subheadline).foregroundStyle(palette.muted)
                    if track != nil { Button(strings.importLocalLrc) { showImportTrackDialog = true }.foregroundStyle(palette.primary) }
                }.frame(maxWidth: .infinity, maxHeight: .infinity)
                playerToolsMenu()
            }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func transportBlock() -> some View {
        VStack(spacing: 8) {
            let maxDur = max(1, store.durationSeconds)
            let displayedPos = isDraggingSlider ? dragPositionSeconds : store.positionSeconds
            YorushikaSeekSliderView(
                value: min(max(displayedPos, 0), maxDur),
                total: maxDur,
                thumbPreset: store.seekThumbPreset,
                playedColorHex: store.seekPlayedColorHex,
                remainingColorHex: store.seekRemainingColorHex,
                onDragChanged: { sec in
                    isDraggingSlider = true
                    dragPositionSeconds = sec
                },
                onDragEnded: { sec in
                    isDraggingSlider = false
                    dragPositionSeconds = sec
                    if store.durationSeconds > 0 {
                        store.seek(to: sec)
                    }
                }
            )

            HStack {
                Text(LyricsParser.formatTimestamp(displayedPos))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(palette.muted)
                Spacer()
                Text(LyricsParser.formatTimestamp(store.durationSeconds))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(palette.muted)
            }

            HStack(spacing: 28) {
                Button { store.cyclePlaybackMode() } label: {
                    Image(systemName: store.playbackMode.systemImage)
                        .font(.title3)
                        .foregroundStyle(palette.text)
                }
                .buttonStyle(.plain)

                Button { store.skipPrevious() } label: {
                    Image(systemName: "backward.end.fill")
                        .font(.title2)
                        .foregroundStyle(palette.text)
                }
                .buttonStyle(.plain)

                Button { store.togglePlayPause() } label: {
                    Image(systemName: store.isPlaying ? "pause.fill" : "play.fill")
                        .font(.title)
                        .foregroundStyle(palette.onPrimary)
                        .frame(width: 62, height: 62)
                        .background(palette.primary)
                        .clipShape(Circle())
                }
                .buttonStyle(.plain)

                Button { store.skipNext() } label: {
                    Image(systemName: "forward.end.fill")
                        .font(.title2)
                        .foregroundStyle(palette.text)
                }
                .buttonStyle(.plain)

                Button { showQueueSheet = true } label: {
                    Image(systemName: "list.bullet")
                        .font(.title3)
                        .foregroundStyle(palette.text)
                }
                .buttonStyle(.plain)
            }
            .padding(.top, 4)
        }
    }
}
