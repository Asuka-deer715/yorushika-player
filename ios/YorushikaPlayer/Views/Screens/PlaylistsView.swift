import SwiftUI
import PhotosUI
import YorushikaCore

struct PlaylistsView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    @State private var selectedPlaylistId: String?
    @State private var showCreateAlert = false
    @State private var ordering = false
    @State private var draftName = ""
    @State private var editingPlaylist: Playlist?
    @State private var editName = ""
    @State private var editDesc = ""
    @State private var selectedCover:PhotosPickerItem?
    @State private var pendingDeletePlaylist: Playlist?

    private func movePlaylist(_ id: String, by delta: Int) {
        guard let index = store.playlists.firstIndex(where: { $0.id == id }),
              store.playlists.indices.contains(index + delta) else { return }
        store.playlists.swapAt(index, index + delta)
        store.persist()
    }

    var body: some View {
        Group {
            if let playlistId = selectedPlaylistId,
               let playlist = store.playlists.first(where: { $0.id == playlistId }) {
                SpotifyPlaylistDetailView(
                    playlist: playlist,
                    store: store,
                    onBack: { selectedPlaylistId = nil },
                    onEdit: {
                        editName = playlist.name
                        editDesc = playlist.description
                        editingPlaylist = playlist
                    },
                    onRequestDelete: {
                        pendingDeletePlaylist = playlist
                    }
                )
            } else {
                let visiblePlaylists = store.filteredPlaylists
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        // 主标题独占一行
                        Text(strings.playlistsTitle)
                            .font(.system(size: 24, weight: .bold))
                            .foregroundStyle(palette.text)

                        // 独立工具行：左侧无边框下划线 Tab（列表/书册/书脊），右侧紧凑「+ 新建歌单」胶囊钮
                        VStack(spacing: 0) {
                            HStack(alignment: .center) {
                                HStack(spacing: 20) {
                                    let viewTabs: [(Int, String)] = [(0, strings.studio.list), (1, strings.studio.books), (2, strings.studio.spines)]
                                    ForEach(viewTabs, id: \.0) { idx, label in
                                        let selected = store.creative.playlistView == idx
                                        Button {
                                            withAnimation(.easeInOut(duration: 0.16)) {
                                                store.creative.playlistView = idx
                                                store.persist()
                                            }
                                        } label: {
                                            VStack(spacing: 0) {
                                                Text(label)
                                                    .font(.subheadline.weight(selected ? .semibold : .regular))
                                                    .foregroundStyle(selected ? palette.text : palette.muted.opacity(0.8))
                                                    .padding(.vertical, 8)
                                                RoundedRectangle(cornerRadius: 1)
                                                    .fill(selected ? palette.primary : .clear)
                                                    .frame(width: selected ? 20 : 0, height: 2)
                                            }
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                                Spacer()
                                Button {
                                    draftName = ""
                                    showCreateAlert = true
                                } label: {
                                    Label(strings.createPlaylist, systemImage: "plus")
                                        .font(.caption.weight(.semibold))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 7)
                                        .background(palette.primary)
                                        .foregroundStyle(palette.onPrimary)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                            Divider()
                                .overlay(palette.outline.opacity(0.35))
                        }

                        if !store.playlists.isEmpty {
                            HStack(spacing: 8) {
                                Image(systemName: "magnifyingglass")
                                    .foregroundStyle(palette.muted)
                                TextField(strings.playlistSearchPlaceholder, text: $store.playlistQuery)
                                    .textFieldStyle(.plain)
                                    .foregroundStyle(palette.text)
                            }
                            .padding(10)
                            .background(palette.surface.opacity(0.75))
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }

                        if store.playlists.count > 1 {
                            Button(ordering ? strings.doneAction : strings.sortCustom) { ordering.toggle() }
                                .font(.caption.weight(.medium))
                                .foregroundStyle(palette.primary)
                        }
                        if ordering {
                            ForEach(visiblePlaylists) { playlist in
                                HStack {
                                    Text(playlist.name)
                                    Spacer()
                                    Button { movePlaylist(playlist.id, by: -1) } label: { Image(systemName: "arrow.up") }
                                    Button { movePlaylist(playlist.id, by: 1) } label: { Image(systemName: "arrow.down") }
                                }.foregroundStyle(palette.text)
                            }
                        } else if visiblePlaylists.isEmpty {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(store.playlists.isEmpty ? strings.playlistsEmptyTitle : strings.libraryNoMatchTitle)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(palette.text.opacity(0.86))
                                Text(store.playlists.isEmpty ? strings.playlistsEmptyHint : strings.libraryNoMatchHint)
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            .padding(20)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(palette.surface)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        } else if store.creative.playlistView == 1 {
                            // 书册视图：对齐 Android 双列精装书封面（书脊折痕阴影 + 右上小方图贴画 + 左下书名）
                            LazyVGrid(columns: [GridItem(.flexible(), spacing: 16), GridItem(.flexible(), spacing: 16)], spacing: 18) {
                                ForEach(visiblePlaylists) { playlist in
                                    let tracks = playlist.trackIds.compactMap { id in store.tracks.first { $0.id == id } }
                                    Button {
                                        selectedPlaylistId = playlist.id
                                    } label: {
                                        GeometryReader { geo in
                                            let bookW = geo.size.width
                                            let bookH = geo.size.height
                                            ZStack(alignment: .leading) {
                                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                                    .fill(
                                                        LinearGradient(
                                                            colors: [palette.surfaceVariant.opacity(0.35), palette.surface],
                                                            startPoint: .top,
                                                            endPoint: .bottom
                                                        )
                                                    )
                                                // 右上角小正方形封面贴画
                                                VStack {
                                                    HStack {
                                                        Spacer()
                                                        PlaylistSquareMosaic(playlistCoverUrl: playlist.coverUrl, tracks: tracks, size: max(56, bookW * 0.46))
                                                            .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                                                            .shadow(color: .black.opacity(0.14), radius: 3, y: 1)
                                                    }
                                                    Spacer()
                                                }
                                                .padding(14)

                                                // 左下留白直接印书名（即歌单名）与曲目数
                                                VStack {
                                                    Spacer()
                                                    HStack(alignment: .bottom) {
                                                        VStack(alignment: .leading, spacing: 3) {
                                                            Text(playlist.name)
                                                                .font(.subheadline.weight(.bold))
                                                                .foregroundStyle(palette.text)
                                                                .lineLimit(2)
                                                                .multilineTextAlignment(.leading)
                                                            Text("\(playlist.trackIds.count)\(strings.tracksCountSuffix)")
                                                                .font(.caption2)
                                                                .foregroundStyle(palette.muted)
                                                        }
                                                        Spacer(minLength: 0)
                                                    }
                                                }
                                                .padding(.leading, 20)
                                                .padding(.trailing, 12)
                                                .padding(.bottom, 16)

                                                // 左侧精装书书脊折痕阴影
                                                LinearGradient(
                                                    stops: [
                                                        .init(color: .black.opacity(0.24), location: 0.0),
                                                        .init(color: .white.opacity(0.14), location: 0.45),
                                                        .init(color: .clear, location: 1.0),
                                                    ],
                                                    startPoint: .leading,
                                                    endPoint: .trailing
                                                )
                                                .frame(width: 12, height: bookH)
                                            }
                                            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                            .shadow(color: .black.opacity(0.16), radius: 6, y: 3)
                                        }
                                        .aspectRatio(0.76, contentMode: .fit)
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        } else if store.creative.playlistView == 2 {
                            // 书脊视图：对齐 Android 横向排排站实体书脊 + 木质搁板阴影
                            let spinePalette: [Color] = [
                                Color(hex: 0x6B5B53), Color(hex: 0x4F6670), Color(hex: 0x7B545E),
                                Color(hex: 0x566B5E), Color(hex: 0x696178), Color(hex: 0x8C684C),
                            ]
                            VStack(spacing: 0) {
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(alignment: .bottom, spacing: 10) {
                                        ForEach(Array(visiblePlaylists.enumerated()), id: \.element.id) { idx, playlist in
                                            let spineColor = spinePalette[abs(playlist.name.hashValue) % spinePalette.count]
                                            let spineHeight: CGFloat = 220 + CGFloat(idx % 3) * 26
                                            Button {
                                                selectedPlaylistId = playlist.id
                                            } label: {
                                                ZStack(alignment: .leading) {
                                                    RoundedRectangle(cornerRadius: 4, style: .continuous)
                                                        .fill(spineColor)
                                                    VStack(spacing: 0) {
                                                        Rectangle()
                                                            .fill(Color(hex: 0xF5EDE0).opacity(0.45))
                                                            .frame(height: 1)
                                                            .padding(.horizontal, 8)
                                                            .padding(.top, 18)
                                                        Text(String(format: "%02d", idx + 1))
                                                            .font(.caption2.monospacedDigit())
                                                            .foregroundStyle(Color(hex: 0xF5EDE0).opacity(0.72))
                                                            .padding(.top, 10)
                                                        Spacer(minLength: 6)
                                                        Text(Array(playlist.name.prefix(9)).map(String.init).joined(separator: "\n"))
                                                            .font(.system(size: 13, weight: .medium))
                                                            .foregroundStyle(Color(hex: 0xFAF6F0))
                                                            .multilineTextAlignment(.center)
                                                            .lineSpacing(2)
                                                        Spacer(minLength: 6)
                                                        Text("\(playlist.trackIds.count)曲")
                                                            .font(.caption2)
                                                            .foregroundStyle(Color(hex: 0xF5EDE0).opacity(0.78))
                                                            .padding(.bottom, 14)
                                                    }
                                                    LinearGradient(
                                                        colors: [.white.opacity(0.18), .clear],
                                                        startPoint: .leading,
                                                        endPoint: .trailing
                                                    )
                                                    .frame(width: 8)
                                                }
                                                .frame(width: 56, height: spineHeight)
                                                .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                                                .shadow(color: .black.opacity(0.22), radius: 4, y: 2)
                                            }
                                            .buttonStyle(.plain)
                                        }
                                    }
                                    .padding(.horizontal, 6)
                                }
                                // 搁板底边线条
                                RoundedRectangle(cornerRadius: 2)
                                    .fill(palette.outline.opacity(0.55))
                                    .frame(height: 6)
                                    .shadow(color: .black.opacity(0.15), radius: 3, y: 2)
                            }
                            .padding(.top, 8)
                        } else {
                            ForEach(visiblePlaylists) { playlist in
                                let tracks = playlist.trackIds.compactMap { id in store.tracks.first { $0.id == id } }
                                Button {
                                    selectedPlaylistId = playlist.id
                                } label: {
                                    HStack(spacing: 12) {
                                        PlaylistSquareMosaic(playlistCoverUrl: playlist.coverUrl, tracks: tracks, size: 56)
                                            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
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
                                            editName = playlist.name
                                            editDesc = playlist.description
                                            editingPlaylist = playlist
                                        } label: {
                                            Image(systemName: "pencil")
                                                .foregroundStyle(palette.muted)
                                        }
                                        .buttonStyle(.plain)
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
        .sheet(item: $editingPlaylist) { target in
            NavigationStack {
                Form {
                    Section {
                        TextField(strings.playlistNamePlaceholder, text: $editName)
                        TextField(strings.playlistDescPlaceholder, text: $editDesc)
                        PhotosPicker(selection:$selectedCover,matching:.images){Text(strings.studio.cover)}
                            .task(id:selectedCover){
                                guard let data=try? await selectedCover?.loadTransferable(type:Data.self),let image=UIImage(data:data),let cg=image.cgImage else{return}
                                let side=min(cg.width,cg.height)
                                guard let cropped=cg.cropping(to:CGRect(x:(cg.width-side)/2,y:(cg.height-side)/2,width:side,height:side)),
                                      let png=UIImage(cgImage:cropped).jpegData(compressionQuality:0.85) else{return}
                                let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("playlist-covers",isDirectory:true)
                                let url=folder.appendingPathComponent(UUID().uuidString+".jpg")
                                do {try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true);try png.write(to:url,options:.atomic)
                                    if let index=store.playlists.firstIndex(where:{$0.id==target.id}){store.playlists[index].coverUrl=url.path;store.persist()}
                                }catch{}
                            }
                    }
                }
                .navigationTitle(strings.editPlaylistTitle)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(strings.cancel) { editingPlaylist = nil }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button(strings.saveAction) {
                            store.updatePlaylistMetadata(target.id, name: editName, description: editDesc)
                            editingPlaylist = nil
                        }
                        .disabled(editName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
            }
            .presentationDetents([.medium])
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
                if selectedPlaylistId == target.id { selectedPlaylistId = nil }
                store.deletePlaylist(target.id)
                pendingDeletePlaylist = nil
            }
        } message: { target in
            Text("\(strings.deletePlaylistWarningPrefix)\(target.name)\(strings.deletePlaylistWarningSuffix)")
        }
    }
}

/// Spotify 风格歌单详情页：渐变头图 + 居中正方形四宫格封面 + 排序/批量管理 + 随机/大圆形播放栏 + 紧凑封面曲目行
private struct SpotifyPlaylistDetailView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let playlist: Playlist
    let store: YorushikaAppStore
    let onBack: () -> Void
    let onEdit: () -> Void
    let onRequestDelete: () -> Void
    @State private var showAddPicker = false
    @State private var manageMode = false
    @State private var selectedTrackIds: Set<String> = []
    @State private var activeSort: PlaylistSortMode = .custom

    private static let dateFormatter: DateFormatter = {
        let df = DateFormatter()
        df.dateFormat = "yyyy-MM-dd"
        return df
    }()

    var body: some View {
        let tracks = playlist.trackIds.compactMap { id in store.tracks.first { $0.id == id } }
        let totalMinutes = Int(tracks.reduce(0.0) { $0 + max($1.durationSeconds, 180) } / 60.0)
        let isPlaylistPlaying = store.isPlaying && (store.currentTrackId.map { playlist.trackIds.contains($0) } ?? false)
        let createdDateStr = Self.dateFormatter.string(from: playlist.createdAt)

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
                        HStack(spacing: 16) {
                            Button(action: onEdit) {
                                Image(systemName: "pencil")
                                    .foregroundStyle(palette.text)
                            }
                            .buttonStyle(.plain)
                            Button(action: onRequestDelete) {
                                Image(systemName: "trash")
                                    .foregroundStyle(palette.text)
                            }
                            .buttonStyle(.plain)
                        }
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
                        Text("Yorushika · \(tracks.count)\(strings.tracksCountSuffix)" + (tracks.isEmpty ? "" : "\(strings.approxMinutesPrefix)\(totalMinutes)\(strings.approxMinutesSuffix)") + " · \(createdDateStr)")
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

                        if !tracks.isEmpty {
                            Button {
                                manageMode.toggle()
                                if !manageMode { selectedTrackIds.removeAll() }
                            } label: {
                                Label(manageMode ? strings.doneAction : strings.manageAction, systemImage: "checklist")
                                    .font(.caption.weight(.medium))
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 6)
                                    .background(manageMode ? palette.primary : palette.surface)
                                    .foregroundStyle(manageMode ? palette.onPrimary : palette.text)
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }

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

                    if tracks.count > 1 {
                        HStack(spacing: 8) {
                            ForEach(PlaylistSortMode.allCases) { mode in
                                let selected = activeSort == mode
                                Button {
                                    activeSort = mode
                                    store.sortPlaylistTracks(playlist.id, by: mode)
                                } label: {
                                    Text(strings.label(for: mode))
                                        .font(.caption2.weight(.medium))
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 5)
                                        .background(selected ? palette.primary : palette.surface)
                                        .foregroundStyle(selected ? palette.onPrimary : palette.text)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if manageMode && !tracks.isEmpty {
                        HStack {
                            let allSelected = selectedTrackIds.count == tracks.count
                            Button(allSelected ? strings.deselectAllAction : strings.selectAllAction) {
                                if allSelected {
                                    selectedTrackIds.removeAll()
                                } else {
                                    selectedTrackIds = Set(tracks.map(\.id))
                                }
                            }
                            .font(.caption.weight(.medium))
                            .foregroundStyle(palette.primary)

                            Spacer()

                            Button("\(strings.batchRemovePrefix) (\(selectedTrackIds.count))") {
                                store.removeTracks(selectedTrackIds, from: playlist.id)
                                selectedTrackIds.removeAll()
                                manageMode = false
                            }
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(selectedTrackIds.isEmpty ? palette.outline : palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                            .disabled(selectedTrackIds.isEmpty)
                        }
                        .buttonStyle(.plain)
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
                        ForEach(Array(tracks.enumerated()), id: \.element.id) { index, track in
                            let release = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
                            let isCurrent = store.currentTrackId == track.id
                            let isChecked = selectedTrackIds.contains(track.id)
                            HStack(spacing: 12) {
                                if manageMode {
                                    Image(systemName: isChecked ? "checkmark.circle.fill" : "circle")
                                        .foregroundStyle(isChecked ? palette.primary : palette.muted)
                                }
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
                                if manageMode {
                                    Button {
                                        activeSort = .custom
                                        store.moveTrack(track.id, in: playlist.id, delta: -1)
                                    } label: {
                                        Image(systemName: "arrow.up")
                                            .foregroundStyle(index > 0 ? palette.primary : palette.muted.opacity(0.4))
                                    }
                                    .buttonStyle(.plain)
                                    .disabled(index == 0)

                                    Button {
                                        activeSort = .custom
                                        store.moveTrack(track.id, in: playlist.id, delta: 1)
                                    } label: {
                                        Image(systemName: "arrow.down")
                                            .foregroundStyle(index < tracks.count - 1 ? palette.primary : palette.muted.opacity(0.4))
                                    }
                                    .buttonStyle(.plain)
                                    .disabled(index == tracks.count - 1)
                                } else {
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
                            }
                            .padding(.horizontal, 18)
                            .padding(.vertical, 9)
                            .contentShape(Rectangle())
                            .onTapGesture {
                                if manageMode {
                                    if isChecked { selectedTrackIds.remove(track.id) }
                                    else { selectedTrackIds.insert(track.id) }
                                } else {
                                    store.playTrack(track.id, queue: tracks.map(\.id))
                                }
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
        if playlistCoverUrl.hasPrefix("/") || playlistCoverUrl.hasPrefix("file://"){
            SquareCoverImage(assetName:nil,size:size,localImagePath:playlistCoverUrl)
        }else if playlistCoverUrl.hasPrefix("http://") || playlistCoverUrl.hasPrefix("https://") {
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
