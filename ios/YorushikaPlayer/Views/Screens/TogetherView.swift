import SwiftUI
import YorushikaCore

struct TogetherView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    let store: YorushikaAppStore
    @State private var invite = ""
    @State private var busy = false
    @State private var expanded = false
    @State private var showPicker = false
    private var s: StudioStrings { strings.studio }
    private var activeID: String? { store.room.playback?.songId }
    private var activeTrack: OnlineTrack? { activeID.flatMap { store.roomTracks[$0] } }
    private var lookupIDs: [String] { ([activeID].compactMap { $0 } + store.room.songs) }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            CreativeHeader(title: s.together) { store.secondaryDestination = nil }
            if busy { ProgressView().frame(maxWidth: .infinity) }
            if store.room.error { Text(s.togetherError).font(.caption).foregroundStyle(.red) }
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 14) {
                    if store.room.id.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            TextField(s.invite, text: $invite).textFieldStyle(.roundedBorder)
                            Button(s.joinRoom) { run { await store.enterRoom("join", invite: invite) } }
                                .buttonStyle(.borderedProminent).disabled(invite.isEmpty || busy)
                            Button(s.createRoom) { run { await store.enterRoom("create") } }.buttonStyle(.bordered).disabled(busy)
                            Button(s.attachRoom) { run { await store.enterRoom("attach") } }.disabled(busy)
                        }.padding(16).frame(maxWidth: .infinity, alignment: .leading).background(palette.surface)
                    } else {
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(store.room.reconnecting ? s.reconnecting : s.togetherReady)
                                    .font(.headline).foregroundStyle(palette.primary)
                                Text(s.members + " · \(store.room.members.count)").font(.caption).foregroundStyle(palette.muted)
                            }
                            Spacer()
                            if !store.room.invite.isEmpty {
                                ShareLink(item: store.room.invite) { Image(systemName: "square.and.arrow.up") }
                                    .accessibilityLabel(s.invite)
                            }
                            Button(s.leaveRoom, role: .destructive) { run { await store.leaveRoom() } }.disabled(busy)
                        }
                        Text(store.room.members.joined(separator: " · ")).font(.subheadline).foregroundStyle(palette.muted)
                        VStack(alignment: .leading, spacing: 8) {
                            Text(strings.nowPlayingTitle).font(.caption.weight(.semibold)).foregroundStyle(palette.primary)
                            RoomSongRow(title: activeTrack?.title ?? store.currentTrack?.title ?? strings.playQueueEmpty,
                                        artist: activeTrack?.artist ?? store.currentTrack?.artist ?? "",
                                        cover: activeTrack?.coverUrl ?? store.currentTrack?.coverUrl ?? "")
                            if let playback = store.room.playback {
                                let duration = activeTrack?.durationSeconds ?? store.durationSeconds
                                if duration > 0 { ProgressView(value: min(max(0, Double(playback.position) / 1000 / duration), 1)) }
                            }
                        }.padding(14).frame(maxWidth: .infinity, alignment: .leading).background(palette.surface)
                        HStack {
                            Button { expanded.toggle() } label: {
                                Label(s.roomQueue + " · \(store.room.songs.count)",
                                      systemImage: expanded ? "chevron.up" : "chevron.down")
                                    .font(.headline)
                            }.foregroundStyle(palette.text)
                            Spacer()
                            Button { showPicker = true; expanded = true } label: {
                                Image(systemName: "plus").frame(width: 44, height: 40)
                            }.accessibilityLabel(strings.createAction).disabled(busy || store.room.songs.count >= 80)
                        }
                        if store.room.songs.count >= 80 { Text(s.roomQueueFull).font(.caption).foregroundStyle(palette.muted) }
                        Button(s.syncPlaylist) { run { await store.syncRoomQueue() } }.disabled(busy)
                        if expanded {
                            if store.room.songs.isEmpty { Text(strings.playQueueEmpty).foregroundStyle(palette.muted) }
                            ForEach(store.room.songs, id: \.self) { id in
                                let track = store.roomTracks[id]
                                HStack {
                                    Button { run { await store.playRoomTrack(id) } } label: {
                                        RoomSongRow(title: track?.title ?? s.roomTrackUnavailable, artist: track?.artist ?? "",
                                                    cover: track?.coverUrl ?? "", current: id == activeID)
                                    }.buttonStyle(.plain).disabled(busy)
                                    Button { run { await store.removeRoomTrack(id) } } label: {
                                        Image(systemName: "minus.circle").foregroundStyle(palette.muted).frame(width: 44, height: 44)
                                    }.buttonStyle(.plain).accessibilityLabel(strings.removeFromPlaylist).disabled(busy)
                                }
                                Divider()
                            }
                        }
                    }
                }
            }
        }
        .padding(16).tint(palette.primary).foregroundStyle(palette.text)
        .task(id: lookupIDs) { if !store.room.id.isEmpty { await store.refreshRoomTrackDetails(lookupIDs) } }
        .onChange(of: store.room.id) { expanded = false; showPicker = false }
        .sheet(isPresented: $showPicker) {
            RoomSongPicker(store: store,
                addLocal: { id in showPicker = false; run { await store.addLocalTrackToRoom(id) } },
                addOnline: { track in showPicker = false; run { await store.addRoomTrack(track) } })
        }
    }

    @MainActor private func run(_ action: @escaping @MainActor () async -> Void) {
        guard !busy else { return }
        busy = true
        Task { await action(); busy = false }
    }
}

private struct RoomSongRow: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let title: String
    let artist: String
    let cover: String
    var current = false
    var body: some View {
        HStack(spacing: 12) {
            SquareCoverImage(assetName: nil, size: 54, coverUrl: cover)
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.subheadline.weight(.semibold)).lineLimit(1)
                    .foregroundStyle(current ? palette.primary : palette.text)
                Text(artist).font(.caption).lineLimit(1).foregroundStyle(palette.muted)
                if current { Text(strings.nowPlayingBadge).font(.caption2).foregroundStyle(palette.primary) }
            }
            Spacer(minLength: 0)
        }.contentShape(Rectangle())
    }
}

private struct RoomSongPicker: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    let store: YorushikaAppStore
    let addLocal: (String) -> Void
    let addOnline: (OnlineTrack) -> Void
    @State private var query = ""
    @State private var online = false
    @State private var searching = false
    @State private var results: [OnlineTrack] = []
    private var local: [MediaTrack] {
        if query.isEmpty { return Array(store.tracks.filter { !store.missingTrackIds.contains($0.id) }.prefix(60)) }
        return GlobalSearch.local(store.tracks, query: query, missingIds: store.missingTrackIds).filter { !$0.missing }.map(\.track)
    }
    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker("", selection: $online) {
                    Text(strings.searchLocalSection).tag(false)
                    Text(strings.searchOnlineSection).tag(true)
                }.pickerStyle(.segmented)
                TextField(strings.searchPlaceholder, text: $query).textFieldStyle(.roundedBorder)
                    .onChange(of: query) { results = [] }
                if online {
                    Button(strings.searchTitle) {
                        let input = query
                        searching = true
                        Task {
                            let found = await store.searchRoomTracks(input)
                            if input == query { results = found }
                            searching = false
                        }
                    }.disabled(searching || query.isEmpty)
                }
                if searching { ProgressView() }
                ScrollView {
                    LazyVStack(spacing: 12) {
                        if online {
                            ForEach(results) { song in
                                Button { addOnline(song) } label: {
                                    RoomSongRow(title: song.title, artist: song.artist, cover: song.coverUrl)
                                }.buttonStyle(.plain).disabled(store.room.songs.contains(song.remoteId))
                            }
                            if results.isEmpty, !searching { Text(strings.searchNoResult).foregroundStyle(palette.muted) }
                        } else {
                            ForEach(local) { song in
                                Button { addLocal(song.id) } label: {
                                    RoomSongRow(title: song.title, artist: song.artist, cover: song.coverUrl)
                                }.buttonStyle(.plain)
                            }
                            if local.isEmpty { Text(strings.searchNoResult).foregroundStyle(palette.muted) }
                        }
                    }
                }
            }.padding(16).navigationTitle(strings.studio.roomQueue).navigationBarTitleDisplayMode(.inline)
                .toolbar { Button(strings.cancel) { dismiss() } }
        }.tint(palette.primary)
    }
}
