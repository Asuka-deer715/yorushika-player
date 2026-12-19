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
        let linkedMv = track.flatMap { t in store.mvItems.first { $0.linkedTrackId == t.id } }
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
                        Text(fullScreenLyrics ? (track?.title ?? strings.lyricsTitle) : (release?.title ?? strings.nowPlayingTitle))
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(palette.text)
                            .lineLimit(1)
                        if fullScreenLyrics, let track {
                            Text(track.artist)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                        }
                    }

                    Spacer()

                    HStack(spacing: 4) {
                        Button {
                            store.nowPlayingPresented=false
                            store.secondaryDestination = .immersive
                        } label:{Image(systemName:"sparkles").foregroundStyle(palette.primary)}
                        .accessibilityLabel(strings.studio.scene)
                        if store.activeOnlinePlatform != nil {
                            Button {
                                Task { await store.switchCurrentTrackSource() }
                            } label: {
                                Image(systemName: "arrow.left.arrow.right")
                                    .font(.body)
                                    .foregroundStyle(palette.primary)
                                    .frame(width: 32, height: 32)
                            }
                            .buttonStyle(.plain)
                        }
                        if let linkedMv {
                            Button {
                                store.nowPlayingPresented = false
                                store.activeMvId = linkedMv.id
                                store.secondaryDestination = .mv
                            } label: {
                                Image(systemName: "film")
                                    .font(.body)
                                    .foregroundStyle(palette.primary)
                                    .frame(width: 32, height: 32)
                            }
                            .buttonStyle(.plain)
                        }
                        Button {
                            store.cyclePlaybackScene()
                        } label: {
                            Image(systemName: "sparkles")
                                .font(.body)
                                .foregroundStyle(palette.primary)
                                .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)

                        if sizeClass != .regular {
                            Button {
                                fullScreenLyrics.toggle()
                            } label: {
                                Image(systemName: fullScreenLyrics ? "opticaldisc" : "quote.bubble")
                                    .font(.body)
                                    .foregroundStyle(fullScreenLyrics ? palette.primary : palette.text)
                                    .frame(width: 32, height: 32)
                            }
                            .buttonStyle(.plain)
                        }

                        Button {
                            showOnlineLyricPanel.toggle()
                            if showOnlineLyricPanel {
                                if onlineLyricKeyword.isEmpty { onlineLyricKeyword = track?.title ?? "" }
                                if store.onlineLyricResults.isEmpty {
                                    let q = onlineLyricKeyword.trimmingCharacters(in: .whitespacesAndNewlines)
                                    Task { await store.searchOnlineLyricsForCurrent(customQuery: q.isEmpty ? nil : q) }
                                }
                            }
                        } label: {
                            Image(systemName: "icloud.and.arrow.down")
                                .font(.body)
                                .foregroundStyle(palette.text)
                                .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)
                        .disabled(track == nil || store.onlineLyricLoading)

                        Button {
                            showImportTrackDialog = true
                        } label: {
                            Image(systemName: "doc.badge.plus")
                                .font(.body)
                                .foregroundStyle(palette.text)
                                .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)
                        .disabled(track == nil)
                    }
                }

                if showOnlineLyricPanel || !store.onlineLyricResults.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(spacing: 8) {
                            TextField(strings.lyricsSearchKeywordHint, text: $onlineLyricKeyword)
                                .font(.caption)
                                .padding(8)
                                .background(palette.background)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                            Button(strings.searchTitle) {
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
                    Spacer(minLength: 4)
                    SquareCoverImage(
                        assetName: release?.coverAssetName,
                        size: 232,
                        coverUrl: (track?.coverUrl.isEmpty == false) ? track?.coverUrl : release?.coverUrl
                    )
                        .shadow(color: .black.opacity(0.1), radius: 10, y: 4)

                    trackHeader(track: track)

                    if !store.showLyrics {
                        Spacer()
                    } else {
                        VStack(spacing: 0) {
                            if let lyrics, !lyrics.lines.isEmpty {
                                HStack(spacing: 8) {
                                    Text(strings.lyricsTapExpand)
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                        .lineLimit(1)
                                    Spacer()
                                    if let activeIdx = activeIndex, activeIdx < lyrics.lines.count {
                                        Button {
                                            let activeLine = lyrics.lines[activeIdx]
                                            store.addLyricBookmark(lineText: activeLine.text, timeSeconds: activeLine.timeSeconds ?? store.positionSeconds)
                                        } label: {
                                            Image(systemName: "bookmark")
                                                .font(.caption)
                                                .foregroundStyle(palette.primary)
                                        }
                                        .buttonStyle(.plain)
                                    }
                                    Button {
                                        openCard(lyrics, index: activeIndex ?? 0)
                                    } label: {
                                        Image(systemName: "square.and.arrow.up")
                                    } .accessibilityLabel(strings.studio.studio)
                                    compactOffsetButtons(offset: lyrics.offsetSeconds)
                                }
                                .padding(.horizontal, 14)
                                .padding(.top, 10)

                                ScrollViewReader { proxy in
                                    ScrollView {
                                        VStack(spacing: 10) {
                                            ForEach(Array(lyrics.lines.enumerated()), id: \.offset) { index, line in
                                                let active = index == activeIndex
                                                let translation = store.showTranslation
                                                    ? LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                                    : nil
                                                let romaji = store.showRomaji
                                                    ? LyricsParser.findMatchedText(in: lyrics.romajiLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                                    : nil
                                                VStack(spacing: 3) {
                                                    Text(store.creative.vertical ? line.text.map(String.init).joined(separator:"\n") : line.text)
                                                        .font(.system(size: previewFontSize, weight: active ? .semibold : .regular))
                                                        .foregroundStyle(active ? (UInt32(store.creative.highlight.trimmingCharacters(in:CharacterSet(charactersIn:"#")),radix:16).map{Color(hex:$0)} ?? palette.primary) : palette.muted)
                                                        .multilineTextAlignment(.center)
                                                    if let translation, !translation.isEmpty {
                                                        Text(translation)
                                                            .font(.system(size:CGFloat(store.creative.lyricSizes.count==3 ? store.creative.lyricSizes[1]:14)))
                                                            .foregroundStyle(palette.muted.opacity(0.75))
                                                            .multilineTextAlignment(.center)
                                                    }
                                                    if let romaji, !romaji.isEmpty {
                                                        Text(romaji)
                                                            .font(.system(size:CGFloat(store.creative.lyricSizes.count==3 ? store.creative.lyricSizes[2]:12)))
                                                            .foregroundStyle(palette.muted.opacity(0.65))
                                                            .multilineTextAlignment(.center)
                                                    }
                                                }
                                                .frame(maxWidth: .infinity)
                                                .id(index)
                                            }
                                        }
                                        .padding(14)
                                    }
                                    .simultaneousGesture(manualLyricDragGesture)
                                    .onChange(of: activeIndex) { _, newIdx in
                                        if let idx = newIdx, !manualLyricScroll {
                                            withAnimation(.easeInOut(duration: 0.28)) {
                                                proxy.scrollTo(idx, anchor: .center)
                                            }
                                        }
                                    }
                                    .onChange(of: manualLyricScroll) { _, isManual in
                                        if !isManual, let idx = activeIndex {
                                            withAnimation(.easeInOut(duration: 0.28)) {
                                                proxy.scrollTo(idx, anchor: .center)
                                            }
                                        }
                                    }
                                }
                            } else {
                                VStack(spacing: 8) {
                                    Text(strings.noLyrics)
                                        .font(.subheadline)
                                        .foregroundStyle(palette.muted)
                                    if track != nil {
                                        Button(strings.importLocalLrc) { showImportTrackDialog = true }
                                            .font(.caption.weight(.medium))
                                            .foregroundStyle(palette.primary)
                                    }
                                }
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .frame(maxHeight: .infinity)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .contentShape(Rectangle())
                        .onTapGesture {
                            fullScreenLyrics = true
                        }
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
    private func fullScreenLyricsPanel(lyrics: LyricsData?, activeIndex: Int?, track: MediaTrack?) -> some View {
        if let lyrics, !lyrics.lines.isEmpty {
            VStack(spacing: 6) {
                HStack(spacing: 8) {
                    Button {
                        store.toggleShowTranslation()
                    } label: {
                        Text(strings.lyricTranslationShort)
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .background(store.showTranslation ? palette.primary : palette.surface)
                            .foregroundStyle(store.showTranslation ? palette.onPrimary : palette.muted)
                            .clipShape(Capsule())
                    }
                    Button {
                        store.toggleShowRomaji()
                    } label: {
                        Text(strings.lyricRomajiShort)
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .background(store.showRomaji ? palette.primary : palette.surface)
                            .foregroundStyle(store.showRomaji ? palette.onPrimary : palette.muted)
                            .clipShape(Capsule())
                    }
                    Spacer()
                    Button {openCard(lyrics,index:activeIndex ?? 0)} label:{Image(systemName:"square.and.arrow.up")}
                        .accessibilityLabel(strings.studio.studio)
                    if let activeIdx = activeIndex, activeIdx < lyrics.lines.count {
                        Button {
                            let activeLine = lyrics.lines[activeIdx]
                            store.addLyricBookmark(lineText: activeLine.text, timeSeconds: activeLine.timeSeconds ?? store.positionSeconds)
                        } label: {
                            Image(systemName: "bookmark")
                                .font(.subheadline)
                                .foregroundStyle(palette.primary)
                        }
                    }
                }
                .buttonStyle(.plain)

                HStack(spacing: 8) {
                    Button {
                        store.resetLyricsOffset()
                    } label: {
                        Text("\(strings.lyricsOffsetLabel) \(String(format: "%.1fs", lyrics.offsetSeconds)) · \(strings.tapResetZero)")
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    }
                    Spacer()
                    Button("-0.5s") { store.adjustLyricsOffset(by: -0.5) }
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.primary)
                    Button("-0.1s") { store.adjustLyricsOffset(by: -0.1) }
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.primary)
                    Button("+0.1s") { store.adjustLyricsOffset(by: 0.1) }
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.primary)
                    Button("+0.5s") { store.adjustLyricsOffset(by: 0.5) }
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.primary)
                }
                .buttonStyle(.plain)

                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 20) {
                            ForEach(Array(lyrics.lines.enumerated()), id: \.offset) { index, line in
                                let active = index == activeIndex
                                let translation = store.showTranslation
                                    ? LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                    : nil
                                let romaji = store.showRomaji
                                    ? LyricsParser.findMatchedText(in: lyrics.romajiLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                    : nil
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(store.creative.vertical ? line.text.map(String.init).joined(separator:"\n") : line.text)
                                        .font(.system(size: active ? fullActiveFontSize : fullIdleFontSize, weight: active ? .semibold : .regular, design: .serif))
                                        .foregroundStyle(active ? (UInt32(store.creative.highlight.trimmingCharacters(in:CharacterSet(charactersIn:"#")),radix:16).map{Color(hex:$0)} ?? palette.primary) : palette.muted.opacity(0.75))
                                    if let translation, !translation.isEmpty {
                                        Text(translation)
                                            .font(.system(size:CGFloat(store.creative.lyricSizes.count==3 ? store.creative.lyricSizes[1]:14)))
                                            .foregroundStyle(palette.muted)
                                    }
                                    if let romaji, !romaji.isEmpty {
                                        Text(romaji)
                                            .font(.system(size:CGFloat(store.creative.lyricSizes.count==3 ? store.creative.lyricSizes[2]:12)))
                                            .foregroundStyle(palette.muted.opacity(0.75))
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .contentShape(Rectangle())
                                .id(index)
                                .onTapGesture {
                                    if let t = line.timeSeconds {
                                        store.seek(to: t)
                                    }
                                }
                            }
                        }
                        .padding(.vertical, 24)
                    }
                    .simultaneousGesture(manualLyricDragGesture)
                    .onChange(of: activeIndex) { _, newIdx in
                        if let idx = newIdx, !manualLyricScroll {
                            withAnimation(.easeInOut(duration: 0.3)) {
                                proxy.scrollTo(idx, anchor: .center)
                            }
                        }
                    }
                    .onChange(of: manualLyricScroll) { _, isManual in
                        if !isManual, let idx = activeIndex {
                            withAnimation(.easeInOut(duration: 0.3)) {
                                proxy.scrollTo(idx, anchor: .center)
                            }
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            VStack(spacing: 10) {
                Text(strings.noLyrics)
                    .font(.headline)
                    .foregroundStyle(palette.muted)
                if track != nil {
                    Button(strings.importLocalLrc) { showImportTrackDialog = true }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 8)
                        .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                        .foregroundStyle(palette.primary)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    @ViewBuilder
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
