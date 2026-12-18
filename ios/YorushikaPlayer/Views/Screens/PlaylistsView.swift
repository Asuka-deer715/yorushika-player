import SwiftUI
import YorushikaCore

struct PlaylistsView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    @State private var selectedPlaylistId: String?
    @State private var showCreateAlert = false
    @State private var draftName = ""
    @State private var pendingDeletePlaylist: Playlist?

    var body: some View {
        Group {
            if let playlistId = selectedPlaylistId,
               let playlist = store.playlists.first(where: { $0.id == playlistId }) {
                SpotifyPlaylistDetailView(playlist: playlist, store: store) {
                    selectedPlaylistId = nil
                }
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        HStack {
                            Text(strings.playlistsTitle)
                                .font(.system(.title3).weight(.bold))
                                .foregroundStyle(palette.text)
                            Spacer()
                            Button {
                                draftName = ""
                                showCreateAlert = true
                            } label: {
                                Label(strings.createPlaylist, systemImage: "plus")
                                    .font(.subheadline.weight(.medium))
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 8)
                                    .background(palette.primary)
                                    .foregroundStyle(palette.onPrimary)
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }

                        if store.playlists.isEmpty {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(strings.playlistsEmptyTitle)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(palette.text.opacity(0.86))
                                Text(strings.playlistsEmptyHint)
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            .padding(20)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(palette.surface)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        } else {
                            ForEach(store.playlists) { playlist in
                                let tracks = playlist.trackIds.compactMap { id in store.tracks.first { $0.id == id } }
                                Button {
                                    selectedPlaylistId = playlist.id
                                } label: {
                                    HStack(spacing: 12) {
                                        PlaylistSquareMosaic(playlistCoverUrl: playlist.coverUrl, tracks: tracks, size: 56)
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(playlist.name)
                                                .font(.system(.subheadline).weight(.medium))
                                                .foregroundStyle(palette.text.opacity(0.86))
                                                .lineLimit(1)
                                            Text("\(playlist.trackIds.count)\(strings.tracksCountSuffix)" + (playlist.description.isEmpty ? "" : " · \(playlist.description)"))
                                                .font(.caption)
                                                .foregroundStyle(palette.muted)
                                                .lineLimit(1)
                                        }
                                        Spacer()
                                        Button {
                                            pendingDeletePlaylist = playlist
                                        } label: {
                                            Image(systemName: "trash")
                                                .foregroundStyle(palette.muted)
                                        }
                                        .buttonStyle(.plain)
                                    }
                                    .padding(12)
                                    .background(palette.surface)
                                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .padding(18)
                }
                .background(palette.background.ignoresSafeArea())
            }
        }
        .alert(strings.createPlaylist, isPresented: $showCreateAlert) {
            TextField(strings.playlistNamePlaceholder, text: $draftName)
            Button(strings.cancel, role: .cancel) { draftName = "" }
            Button(strings.createAction) {
                if !draftName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    store.createPlaylist(name: draftName, description: "")
                }
                draftName = ""
            }
        }
        .alert(
            strings.deletePlaylistConfirmTitle,
            isPresented: Binding(
                get: { pendingDeletePlaylist != nil },
                set: { if !$0 { pendingDeletePlaylist = nil } }
            ),
            presenting: pendingDeletePlaylist
        ) { target in
            Button(strings.cancel, role: .cancel) { pendingDeletePlaylist = nil }
            Button(strings.confirmDelete, role: .destructive) {
                store.deletePlaylist(target.id)
                pendingDeletePlaylist = nil
            }
        } message: { target in
            Text("\(strings.deletePlaylistWarningPrefix)\(target.name)\(strings.deletePlaylistWarningSuffix)")
        }
    }
}

/// Spotify 风格歌单详情页：渐变头图 + 居中正方形四宫格封面 + 随机/大圆形播放栏 + 紧凑封面曲目行
private struct SpotifyPlaylistDetailView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let playlist: Playlist
    let store: YorushikaAppStore
    let onBack: () -> Void
    @State private var showAddPicker = false

    var body: some View {
        let tracks = playlist.trackIds.compactMap { id in store.tracks.first { $0.id == id } }
        let totalMinutes = Int(tracks.reduce(0.0) { $0 + max($1.durationSeconds, 180) } / 60.0)
        let isPlaylistPlaying = store.isPlaying && (store.currentTrackId.map { playlist.trackIds.contains($0) } ?? false)

        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 14) {
                    HStack {
                        Button(action: onBack) {
                            Image(systemName: "arrow.left")
                                .font(.title3)
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                        Spacer()
                        Button {
                            store.deletePlaylist(playlist.id)
                            onBack()
                        } label: {
                            Image(systemName: "trash")
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }

                    HStack {
                        Spacer()
                        PlaylistSquareMosaic(playlistCoverUrl: playlist.coverUrl, tracks: tracks, size: 204)
                            .shadow(color: .black.opacity(0.14), radius: 14, y: 6)
                        Spacer()
                    }
                    .padding(.vertical, 6)

                    Text(playlist.name)
                        .font(.system(.title, design: .serif).weight(.semibold))
                        .foregroundStyle(palette.text)

                    if !playlist.description.isEmpty {
                        Text(playlist.description)
                            .font(.subheadline)
                            .foregroundStyle(palette.muted)
                    }

                    HStack(spacing: 8) {
                        Image("ic_elma")
                            .resizable()
                            .scaledToFill()
                            .frame(width: 22, height: 22)
                            .clipShape(Circle())
                        Text("Yorushika · \(tracks.count)\(strings.tracksCountSuffix)" + (tracks.isEmpty ? "" : "\(strings.approxMinutesPrefix)\(totalMinutes)\(strings.approxMinutesSuffix)"))
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    }

                    HStack {
                        Button {
                            showAddPicker.toggle()
                        } label: {
                            Image(systemName: "text.badge.plus")
                                .font(.title3)
                                .foregroundStyle(palette.text)
                                .frame(width: 40, height: 40)
                        }
                        .buttonStyle(.plain)

                        Spacer()

                        Button {
                            let shuffled = tracks.map(\.id).shuffled()
                            if let first = shuffled.first {
                                store.playTrack(first, queue: shuffled)
                            }
                        } label: {
                            Image(systemName: "shuffle")
                                .font(.title3)
                                .foregroundStyle(palette.primary)
                                .frame(width: 40, height: 40)
                        }
                        .buttonStyle(.plain)
                        .disabled(tracks.isEmpty)

                        Button {
                            if let first = tracks.first {
                                store.playTrack(first.id, queue: tracks.map(\.id))
                            }
                        } label: {
                            Image(systemName: isPlaylistPlaying ? "pause.fill" : "play.fill")
                                .font(.title2)
                                .foregroundStyle(palette.onPrimary)
                                .frame(width: 54, height: 54)
                                .background(palette.primary)
                                .clipShape(Circle())
                        }
                        .buttonStyle(.plain)
                        .disabled(tracks.isEmpty)
                    }
                }
                .padding(18)
                .background(
                    LinearGradient(
                        colors: [palette.primaryContainer.opacity(0.85), palette.background],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )

                if showAddPicker {
                    let candidates = store.tracks.filter { !playlist.trackIds.contains($0.id) }
                    VStack(alignment: .leading, spacing: 8) {
                        Text(strings.addFromLocalLibrary)
                            .font(.headline)
                            .foregroundStyle(palette.text)
                        if candidates.isEmpty {
                            Text(strings.allTracksInPlaylist)
                                .font(.subheadline)
                                .foregroundStyle(palette.muted)
                        } else {
                            ForEach(candidates) { candidate in
                                Button {
                                    store.addTrack(candidate.id, to: playlist.id)
                                } label: {
                                    HStack {
                                        Text(candidate.title)
                                            .font(.subheadline)
                                            .foregroundStyle(palette.text)
                                        Spacer()
                                        Image(systemName: "plus")
                                            .foregroundStyle(palette.primary)
                                    }
                                    .padding(.vertical, 6)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .padding(14)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .padding(.horizontal, 18)
                    .padding(.bottom, 10)
                }

                if tracks.isEmpty {
                    Text(strings.playlistEmptyTracksHint)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .padding(18)
                } else {
                    LazyVStack(spacing: 0) {
                        ForEach(tracks) { track in
                            let release = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
                            let isCurrent = store.currentTrackId == track.id
                            HStack(spacing: 12) {
                                SquareCoverImage(assetName: release?.coverAssetName, size: 48, coverUrl: track.coverUrl)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(track.title)
                                        .font(.subheadline.weight(isCurrent ? .semibold : .medium))
                                        .foregroundStyle(isCurrent ? palette.primary : palette.text)
                                        .lineLimit(1)
                                    Text([track.artist, release?.title ?? track.album].filter { !$0.isEmpty }.joined(separator: " · "))
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                        .lineLimit(1)
                                }
                                Spacer()
                                Button {
                                    store.toggleLike(track.id)
                                } label: {
                                    Image(systemName: track.liked ? "heart.fill" : "heart")
                                        .foregroundStyle(track.liked ? palette.primary : palette.muted)
                                }
                                .buttonStyle(.plain)

                                Menu {
                                    Button(strings.removeFromPlaylist, role: .destructive) {
                                        store.removeTrack(track.id, from: playlist.id)
                                    }
                                } label: {
                                    Image(systemName: "ellipsis")
                                        .foregroundStyle(palette.muted)
                                        .frame(width: 28, height: 28)
                                }
                            }
                            .padding(.horizontal, 18)
                            .padding(.vertical, 9)
                            .contentShape(Rectangle())
                            .onTapGesture {
                                store.playTrack(track.id, queue: tracks.map(\.id))
                            }
                        }
                    }
                }
            }
        }
        .background(palette.background.ignoresSafeArea())
    }
}

private struct PlaylistSquareMosaic: View {
    let playlistCoverUrl: String
    let tracks: [MediaTrack]
    let size: CGFloat

    var body: some View {
        if playlistCoverUrl.hasPrefix("http://") || playlistCoverUrl.hasPrefix("https://") {
            SquareCoverImage(assetName: nil, size: size, coverUrl: playlistCoverUrl)
        } else {
            let sources: [(asset: String?, remote: String?)] = {
                var seen = Set<String>()
                var list: [(String?, String?)] = []
                for track in tracks {
                    let remote = (track.coverUrl.hasPrefix("http://") || track.coverUrl.hasPrefix("https://")) ? track.coverUrl : nil
                    let asset = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id }?.coverAssetName }
                    let key = remote ?? asset ?? ""
                    if !key.isEmpty && seen.insert(key).inserted {
                        list.append((asset, remote))
                    }
                }
                return list
            }()

            if sources.count >= 4 {
                let half = size / 2
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        SquareCoverImage(assetName: sources[0].asset, size: half, coverUrl: sources[0].remote)
                        SquareCoverImage(assetName: sources[1].asset, size: half, coverUrl: sources[1].remote)
                    }
                    HStack(spacing: 0) {
                        SquareCoverImage(assetName: sources[2].asset, size: half, coverUrl: sources[2].remote)
                        SquareCoverImage(assetName: sources[3].asset, size: half, coverUrl: sources[3].remote)
                    }
                }
                .frame(width: size, height: size)
            } else {
                SquareCoverImage(assetName: sources.first?.asset, size: size, coverUrl: sources.first?.remote)
            }
        }
    }
}
