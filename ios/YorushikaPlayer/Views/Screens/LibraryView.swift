import SwiftUI
import YorushikaCore

struct LibraryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Bindable var store: YorushikaAppStore
    let onImportAudio: () -> Void
    @State private var trackForPlaylist: MediaTrack?

    var body: some View {
        VStack(spacing: 12) {
            HStack {
                Text("本地曲库")
                    .font(.system(.title, design: .serif).weight(.medium))
                    .foregroundStyle(palette.text)
                Spacer()
                Button(action: onImportAudio) {
                    Label("导入", systemImage: "plus")
                        .font(.subheadline.weight(.medium))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 8)
                        .background(palette.primary)
                        .foregroundStyle(palette.onPrimary)
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }

            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass")
                    .foregroundStyle(palette.muted)
                TextField("搜索曲名、歌手或专辑", text: $store.libraryQuery)
                    .textFieldStyle(.plain)
                    .foregroundStyle(palette.text)
            }
            .padding(12)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))

            HStack(spacing: 8) {
                FilterPill(title: "全部 (\(store.tracks.count))", selected: !store.libraryFavoritesOnly) {
                    store.libraryFavoritesOnly = false
                }
                FilterPill(title: "我喜欢 (\(store.likedTracks.count))", selected: store.libraryFavoritesOnly) {
                    store.libraryFavoritesOnly = true
                }
                Spacer()
            }

            let visible = store.filteredTracks
            if visible.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text(store.tracks.isEmpty ? "曲库为空" : "没有匹配的歌曲")
                        .font(.headline)
                        .foregroundStyle(palette.text)
                    Text(store.tracks.isEmpty ? "点击右上角「导入」从文件 App 选择本地音频。" : "试试调整搜索关键词或筛选条件。")
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                Spacer()
            } else {
                ScrollView {
                    LazyVStack(spacing: 0) {
                        ForEach(visible) { track in
                            let isCurrent = store.currentTrackId == track.id
                            let release = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
                            VStack(spacing: 0) {
                                HStack(spacing: 12) {
                                    SquareCoverImage(assetName: release?.coverAssetName, size: 46)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(track.title)
                                            .font(.subheadline.weight(isCurrent ? .semibold : .medium))
                                            .foregroundStyle(isCurrent ? palette.primary : palette.text)
                                            .lineLimit(1)
                                        Text(track.artist)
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

                                    if !store.playlists.isEmpty {
                                        Button {
                                            trackForPlaylist = track
                                        } label: {
                                            Image(systemName: "text.badge.plus")
                                                .foregroundStyle(palette.muted)
                                        }
                                        .buttonStyle(.plain)
                                    }

                                    Button {
                                        store.deleteTrack(track.id)
                                    } label: {
                                        Image(systemName: "trash")
                                            .foregroundStyle(palette.muted)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(.vertical, 10)
                                .contentShape(Rectangle())
                                .onTapGesture {
                                    store.playTrack(track.id)
                                }

                                Divider().overlay(palette.outline.opacity(0.6))
                            }
                        }
                    }
                }
            }
        }
        .padding(18)
        .background(palette.background.ignoresSafeArea())
        .confirmationDialog("加入歌单", isPresented: Binding(
            get: { trackForPlaylist != nil },
            set: { if !$0 { trackForPlaylist = nil } }
        )) {
            if let track = trackForPlaylist {
                ForEach(store.playlists) { playlist in
                    Button("\(playlist.name) (\(playlist.trackIds.count))") {
                        store.addTrack(track.id, to: playlist.id)
                        trackForPlaylist = nil
                    }
                }
            }
            Button("取消", role: .cancel) { trackForPlaylist = nil }
        }
    }
}

private struct FilterPill: View {
    @Environment(\.yorushikaPalette) private var palette
    let title: String
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.caption.weight(.medium))
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(selected ? palette.primaryContainer : palette.surface)
                .foregroundStyle(selected ? palette.primary : palette.muted)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}
