import SwiftUI
import YorushikaCore

struct MiniPlayerBar: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore

    var body: some View {
        let track = store.currentTrack
        let release = track?.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
        let progress = store.durationSeconds > 0 ? min(max(store.positionSeconds / store.durationSeconds, 0), 1) : 0

        VStack(spacing: 0) {
            HStack(spacing: 12) {
                SquareCoverImage(
                    assetName: release?.coverAssetName,
                    size: 44,
                    coverUrl: (track?.coverUrl.isEmpty == false) ? track?.coverUrl : release?.coverUrl
                )

                VStack(alignment: .leading, spacing: 2) {
                    Text(track?.title ?? strings.miniPlayerEmptyTitle)
                        .font(.system(.subheadline).weight(.medium))
                        .foregroundStyle(palette.text.opacity(0.88))
                        .lineLimit(1)
                    Text(track?.artist ?? strings.miniPlayerEmptySubtitle)
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                        .lineLimit(1)
                }
                Spacer(minLength: 8)

                Button {
                    store.togglePlayPause()
                } label: {
                    Image(systemName: store.isPlaying ? "pause.fill" : "play.fill")
                        .font(.title3)
                        .foregroundStyle(palette.primary)
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)

                Button {
                    store.skipNext()
                } label: {
                    Image(systemName: "forward.end.fill")
                        .font(.body)
                        .foregroundStyle(palette.text)
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)

            // Progress bar along the bottom edge (honors custom played/remaining colors)
            let playedColor = Color(hexString: store.seekPlayedColorHex) ?? palette.primary
            let remainingColor = Color(hexString: store.seekRemainingColorHex) ?? palette.surfaceVariant
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Rectangle().fill(remainingColor)
                    Rectangle()
                        .fill(playedColor)
                        .frame(width: geo.size.width * progress)
                }
            }
            .frame(height: 2.5)
        }
        .background(palette.surface)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: .black.opacity(0.06), radius: 6, y: 2)
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .contentShape(Rectangle())
        .onTapGesture {
            store.nowPlayingPresented = true
        }
    }
}
