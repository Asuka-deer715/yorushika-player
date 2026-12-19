import AVFoundation
import AVKit
import SwiftUI
import YorushikaCore

struct MvView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onImportMv: () -> Void
    let onImportMvLyrics: (String) -> Void
    @State private var avPlayer: AVPlayer?
    @State private var timeObserver: Any?
    @State private var mvPositionSeconds: Double = 0

    var body: some View {
        let activeMv = store.activeMvId.flatMap { id in store.mvItems.first { $0.id == id } } ?? store.mvItems.first
        let activeLyrics = activeMv.flatMap { store.loadLyricsForMv($0) }
        let activeLineIdx: Int? = activeLyrics.flatMap { lyrics in
            LyricsParser.activeLineIndex(in: lyrics.lines, positionSeconds: mvPositionSeconds, offsetSeconds: activeMv?.lyricsOffsetSeconds ?? 0)
        }
        let activeLine: LyricLine? = {
            guard let lyrics = activeLyrics, let idx = activeLineIdx, idx >= 0, idx < lyrics.lines.count else { return nil }
            return lyrics.lines[idx]
        }()
        let activeTranslation: String? = {
            guard store.showTranslation, let lyrics = activeLyrics, let idx = activeLineIdx, let line = activeLine else { return nil }
            return LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: idx)
        }()

        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Button(action: onBack) {
                        Image(systemName: "chevron.left")
                            .font(.headline)
                            .foregroundStyle(palette.text)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    Text(strings.mvLibrary)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button(action: onImportMv) {
                        Label(strings.importVideo, systemImage: "plus")
                            .font(.caption.weight(.medium))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }

                if let activeMv {
                    VStack(spacing: 8) {
                        ZStack(alignment: .bottom) {
                            VideoPlayer(player: avPlayer)
                                .aspectRatio(16.0 / 9.0, contentMode: .fit)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .onAppear { loadVideo(activeMv) }
                                .onChange(of: activeMv.id) { _, _ in loadVideo(activeMv) }
                                .onChange(of: store.audioPlayGeneration) { _, _ in
                                    // D01: immediately pause MV if main audio starts playing
                                    avPlayer?.pause()
                                }
                                .onChange(of: store.effectiveVolume) { _, newVol in
                                    avPlayer?.volume = newVol
                                }
                                .onDisappear { tearDownPlayer() }

                            if let line = activeLine, !line.text.isEmpty {
                                VStack(spacing: 2) {
                                    Text(line.text)
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(.white)
                                        .multilineTextAlignment(.center)
                                    if let trans = activeTranslation, !trans.isEmpty {
                                        Text(trans)
                                            .font(.caption2)
                                            .foregroundStyle(.white.opacity(0.82))
                                            .multilineTextAlignment(.center)
                                    }
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 5)
                                .background(.black.opacity(0.55))
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                                .padding(.bottom, 12)
                            }
                        }

                        // G05 & G11: independent MV lyrics timing offset + MV-specific LRC import
                        HStack(spacing: 10) {
                            if activeLyrics != nil {
                                Button("-0.5s") { store.adjustMvLyricsOffset(mvId: activeMv.id, by: -0.5) }
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                                Button("\(String(format: "%.1fs", activeMv.lyricsOffsetSeconds)) · \(strings.tapResetZero)") {
                                    store.resetMvLyricsOffset(mvId: activeMv.id)
                                }
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                                Button("+0.5s") { store.adjustMvLyricsOffset(mvId: activeMv.id, by: 0.5) }
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                            }
                            Spacer()
                            Button {
                                onImportMvLyrics(activeMv.id)
                            } label: {
                                Label(strings.mvImportLyrics, systemImage: "doc.badge.plus")
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                            }
                        }
                        .buttonStyle(.plain)
                        .padding(.horizontal, 4)
                    }
                }

                if store.mvItems.isEmpty {
                    Text(strings.mvEmptyHint)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .padding(20)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                } else {
                    ForEach(store.mvItems) { mv in
                        let linkedTrack = mv.linkedTrackId.flatMap { id in store.tracks.first { $0.id == id } }
                        HStack(spacing: 10) {
                            Button {
                                store.activeMvId = mv.id
                            } label: {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(mv.title)
                                        .font(.subheadline.weight(.medium))
                                        .foregroundStyle(palette.text.opacity(0.88))
                                        .lineLimit(1)
                                    Text(linkedTrack.map { "\(strings.mvLinkedPrefix)\($0.title)" } ?? strings.mvUnlinked)
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .buttonStyle(.plain)

                            Menu {
                                Button(strings.mvUnlinkAction) { store.linkMv(mv.id, to: nil) }
                                ForEach(store.tracks) { track in
                                    Button(track.title) { store.linkMv(mv.id, to: track.id) }
                                }
                            } label: {
                                Image(systemName: "link")
                                    .foregroundStyle(palette.primary)
                            }

                            Button {
                                store.deleteMvItem(mv.id)
                            } label: {
                                Image(systemName: "trash")
                                    .foregroundStyle(palette.muted)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(12)
                        .background(activeMv?.id == mv.id ? palette.primaryContainer : palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                }
            }
            .padding(18)
        }
    }

    private func tearDownPlayer() {
        if let token = timeObserver, let player = avPlayer {
            player.removeTimeObserver(token)
        }
        timeObserver = nil
        avPlayer?.pause()
    }

    private func loadVideo(_ mv: MvItem) {
        tearDownPlayer()
        mvPositionSeconds = 0
        var stale = false
        let resolvedURL: URL? = mv.bookmarkData.flatMap {
            try? URL(resolvingBookmarkData: $0, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
        } ?? URL(string: mv.filePath)
        guard let url = resolvedURL else { return }
        _ = url.startAccessingSecurityScopedResource()
        let player = AVPlayer(url: url)
        player.volume = store.effectiveVolume
        let interval = CMTime(seconds: 0.25, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { time in
            let s = time.seconds
            if s.isFinite && s >= 0 {
                mvPositionSeconds = s
            }
            if player.timeControlStatus == .playing && store.isPlaying {
                // D01: pause main audio whenever MV starts playing
                store.pauseForVideo()
            }
        }
        avPlayer = player
    }
}
