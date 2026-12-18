import AVKit
import SwiftUI
import YorushikaCore

struct MvView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onImportMv: () -> Void
    @State private var avPlayer: AVPlayer?

    var body: some View {
        let activeMv = store.activeMvId.flatMap { id in store.mvItems.first { $0.id == id } } ?? store.mvItems.first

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
                    ZStack(alignment: .bottom) {
                        VideoPlayer(player: avPlayer)
                            .aspectRatio(16.0 / 9.0, contentMode: .fit)
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .onAppear { loadVideo(activeMv) }
                            .onChange(of: activeMv.id) { _, _ in loadVideo(activeMv) }
                            .onDisappear { avPlayer?.pause() }

                        if let linkedId = activeMv.linkedTrackId,
                           let lyrics = store.lyricsByTrackId[linkedId],
                           let firstLine = lyrics.lines.first?.text {
                            Text(firstLine)
                                .font(.caption)
                                .foregroundStyle(.white)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 4)
                                .background(.black.opacity(0.5))
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                .padding(.bottom, 10)
                        }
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

    private func loadVideo(_ mv: MvItem) {
        var stale = false
        let resolvedURL: URL? = mv.bookmarkData.flatMap {
            try? URL(resolvingBookmarkData: $0, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
        } ?? URL(string: mv.filePath)
        guard let url = resolvedURL else { return }
        _ = url.startAccessingSecurityScopedResource()
        avPlayer = AVPlayer(url: url)
    }
}
