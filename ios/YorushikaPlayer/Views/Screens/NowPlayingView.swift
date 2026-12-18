import SwiftUI
import YorushikaCore

/// 播放页：iPhone 竖屏支持点击歌词卡展开全屏沉浸歌词；iPad 宽屏自动分栏（左封面控播 + 右全高歌词）
struct NowPlayingView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.horizontalSizeClass) private var sizeClass
    let store: YorushikaAppStore
    let onImportLyrics: () -> Void
    @State private var fullScreenLyrics = false

    private var previewFontSize: CGFloat {
        switch store.lyricFontScale {
        case .compact: return 13
        case .standard: return 15
        case .large: return 17
        }
    }

    private var fullActiveFontSize: CGFloat {
        switch store.lyricFontScale {
        case .compact: return 20
        case .standard: return 23
        case .large: return 27
        }
    }

    private var fullIdleFontSize: CGFloat {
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
            if store.themeEffectsEnabled {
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
                            Task { await store.searchOnlineLyricsForCurrent() }
                        } label: {
                            Image(systemName: "icloud.and.arrow.down")
                                .font(.body)
                                .foregroundStyle(palette.text)
                                .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)
                        .disabled(track == nil || store.onlineLyricLoading)

                        Button(action: onImportLyrics) {
                            Image(systemName: "doc.badge.plus")
                                .font(.body)
                                .foregroundStyle(palette.text)
                                .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)
                        .disabled(track == nil)
                    }
                }

                if !store.onlineLyricResults.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(strings.onlineLyricsCandidatesTitle)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(palette.primary)
                        ForEach(store.onlineLyricResults.prefix(3)) { cand in
                            Button {
                                store.applyOnlineLyricCandidate(cand)
                            } label: {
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
                                .padding(.vertical, 4)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(10)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }

            if sizeClass == .regular {
                // iPad 宽屏分栏布局：左侧直角正方形封面 + 播放控制，右侧全高同步歌词
                HStack(spacing: 36) {
                    VStack(spacing: 18) {
                        Spacer(minLength: 0)
                        SquareCoverImage(assetName: release?.coverAssetName, size: 300, coverUrl: track?.coverUrl)
                            .shadow(color: .black.opacity(0.12), radius: 14, y: 6)
                        trackHeader(track: track)
                        transportBlock()
                        Spacer(minLength: 0)
                    }
                    .frame(maxWidth: 380)

                    fullScreenLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track)
                }
                .padding(.horizontal, 16)
            } else if fullScreenLyrics {
                fullScreenLyricsPanel(lyrics: lyrics, activeIndex: activeIndex, track: track)
                transportBlock()
            } else {
                Spacer(minLength: 4)
                SquareCoverImage(assetName: release?.coverAssetName, size: 232, coverUrl: track?.coverUrl)
                    .shadow(color: .black.opacity(0.1), radius: 10, y: 4)

                trackHeader(track: track)

                // 点击歌词预览卡展开全屏歌词栏
                VStack(spacing: 0) {
                    if let lyrics, !lyrics.lines.isEmpty {
                        HStack {
                            Text(strings.lyricsTapExpand)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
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
                            offsetButtons
                        }
                        .padding(.horizontal, 14)
                        .padding(.top, 10)

                        ScrollView {
                            VStack(spacing: 10) {
                                ForEach(Array(lyrics.lines.enumerated()), id: \.element.id) { index, line in
                                    let active = index == activeIndex
                                    let translation = LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                                    VStack(spacing: 3) {
                                        Text(line.text)
                                            .font(.system(size: previewFontSize, weight: active ? .semibold : .regular))
                                            .foregroundStyle(active ? palette.primary : palette.muted)
                                            .multilineTextAlignment(.center)
                                        if let translation, !translation.isEmpty {
                                            Text(translation)
                                                .font(.caption)
                                                .foregroundStyle(palette.muted.opacity(0.75))
                                                .multilineTextAlignment(.center)
                                        }
                                    }
                                    .frame(maxWidth: .infinity)
                                }
                            }
                            .padding(14)
                        }
                    } else {
                        VStack(spacing: 8) {
                            Text(strings.noLyrics)
                                .font(.subheadline)
                                .foregroundStyle(palette.muted)
                            if track != nil {
                                Button(strings.importLocalLrc, action: onImportLyrics)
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

                transportBlock()
            }
            }
            .padding(20)
        }
        .onAppear {
            fullScreenLyrics = store.portraitDefaultPage == .lyrics
        }
    }

    @ViewBuilder
    private func trackHeader(track: MediaTrack?) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 4) {
                Text(track?.title ?? strings.noTrackSelected)
                    .font(.system(.title3, design: .serif).weight(.semibold))
                    .foregroundStyle(palette.text)
                    .lineLimit(1)
                Text(track?.artist ?? strings.importAudioPrompt)
                    .font(.subheadline)
                    .foregroundStyle(palette.muted)
                    .lineLimit(1)
            }
            Spacer()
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

    private var offsetButtons: some View {
        HStack(spacing: 12) {
            Button("-0.5s") { store.adjustLyricsOffset(by: -0.5) }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.primary)
            Button("+0.5s") { store.adjustLyricsOffset(by: 0.5) }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.primary)
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private func fullScreenLyricsPanel(lyrics: LyricsData?, activeIndex: Int?, track: MediaTrack?) -> some View {
        if let lyrics, !lyrics.lines.isEmpty {
            VStack(spacing: 8) {
                HStack {
                    Text("\(strings.lyricsOffsetLabel) \(String(format: "%.1fs", lyrics.offsetSeconds))")
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                    Spacer()
                    offsetButtons
                }
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 20) {
                        ForEach(Array(lyrics.lines.enumerated()), id: \.element.id) { index, line in
                            let active = index == activeIndex
                            let translation = LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                            let romaji = LyricsParser.findMatchedText(in: lyrics.romajiLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: index)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(line.text)
                                    .font(.system(size: active ? fullActiveFontSize : fullIdleFontSize, weight: active ? .semibold : .regular, design: .serif))
                                    .foregroundStyle(active ? palette.primary : palette.muted.opacity(0.75))
                                if let translation, !translation.isEmpty {
                                    Text(translation)
                                        .font(.subheadline)
                                        .foregroundStyle(palette.muted)
                                }
                                if let romaji, !romaji.isEmpty {
                                    Text(romaji)
                                        .font(.caption)
                                        .foregroundStyle(palette.muted.opacity(0.75))
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                            .onTapGesture {
                                if let t = line.timeSeconds {
                                    store.seek(to: t)
                                }
                            }
                        }
                    }
                    .padding(.vertical, 24)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            VStack(spacing: 10) {
                Text(strings.noLyrics)
                    .font(.headline)
                    .foregroundStyle(palette.muted)
                if track != nil {
                    Button(strings.importLocalLrc, action: onImportLyrics)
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
            Slider(
                value: Binding(
                    get: { min(max(store.positionSeconds, 0), maxDur) },
                    set: { store.seek(to: $0) }
                ),
                in: 0...maxDur
            )
            .tint(palette.primary)

            HStack {
                Text(LyricsParser.formatTimestamp(store.positionSeconds))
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

                Spacer().frame(width: 22)
            }
            .padding(.top, 4)
        }
    }
}
