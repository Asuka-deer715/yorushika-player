import SwiftUI
import YorushikaCore

struct CatalogView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    @Binding var selectedRelease: YorushikaRelease?
    @State private var assigningTrack: MediaTrack?
    @State private var syncingCatalog = false

    var body: some View {
        if let release = selectedRelease {
            FlatReleaseDetailView(
                release: release,
                store: store,
                onBack: { selectedRelease = nil }
            )
        } else {
            let _ = store.catalogSyncVersion
            let baseReleases = CatalogData.releases(for: store.catalogCategory)
            let visible = store.catalogFavoritesOnly
                ? baseReleases.filter { store.favoriteReleaseIds.contains($0.id) }
                : baseReleases
            let unmatchedPool = store.catalogCategory == .other
                ? CatalogData.unmatchedLocalTracks(
                    tracks: store.tracks,
                    manualAssignments: store.manualCatalogAssignments,
                    exclusions: store.catalogExclusions
                )
                : []

            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    // 第一行：大标题 + 数量小标，右侧紧凑「同步目录」小按钮（对齐 Android 极简顶栏）
                    HStack(alignment: .center, spacing: 8) {
                        HStack(alignment: .lastTextBaseline, spacing: 6) {
                            Text(strings.catalogTitle)
                                .font(.system(size: 24, weight: .bold))
                                .foregroundStyle(palette.text)
                                .lineLimit(1)
                            Text("\(visible.count)")
                                .font(.caption)
                                .foregroundStyle(palette.muted.opacity(0.72))
                        }
                        Spacer()
                        Button {
                            guard !syncingCatalog else { return }
                            syncingCatalog = true
                            Task {
                                let changed = await CatalogUpdatesSync.syncRemote()
                                if changed > 0 {
                                    store.catalogSyncVersion = CatalogData.remoteVersion
                                    store.statusMessage = "已同步 \(changed) 项新作品（共 \(CatalogData.releases.count) 部）"
                                } else {
                                    store.statusMessage = "作品目录已是最新（共 \(CatalogData.releases.count) 部）"
                                }
                                syncingCatalog = false
                            }
                        } label: {
                            Group {
                                if syncingCatalog {
                                    ProgressView()
                                        .controlSize(.small)
                                } else {
                                    Image(systemName: "arrow.triangle.2.circlepath")
                                        .font(.system(size: 16, weight: .medium))
                                        .foregroundStyle(palette.muted.opacity(0.85))
                                }
                            }
                            .frame(width: 32, height: 32)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("同步在线作品目录")
                        .disabled(syncingCatalog)
                    }

                    // 仅在具体子分类下展示简洁导语，默认「全部」目录页保持纯净留白
                    if store.catalogCategory != .all {
                        Text(strings.catalogSubtitle)
                            .font(.caption)
                            .foregroundStyle(palette.muted.opacity(0.8))
                    }

                    // 第二行：左侧无边框下划线分类 Tab，右侧轻量图标（视图切换与收藏筛选）
                    VStack(spacing: 0) {
                        HStack(spacing: 6) {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 18) {
                                    ForEach(ReleaseCategory.allCases) { category in
                                        let selected = store.catalogCategory == category
                                        Button {
                                            withAnimation(.easeInOut(duration: 0.16)) { store.catalogCategory = category }
                                        } label: {
                                            VStack(spacing: 0) {
                                                Text(strings.label(for: category))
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
                            }
                            Button {
                                store.toggleCatalogFavoritesOnly()
                            } label: {
                                Image(systemName: store.catalogFavoritesOnly ? "heart.fill" : "heart")
                                    .font(.system(size: 15))
                                    .foregroundStyle(store.catalogFavoritesOnly ? palette.primary : palette.muted)
                                    .frame(width: 30, height: 30)
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel(strings.favoriteReleasesOnly)

                            Menu {
                                Button(strings.viewList) { store.setCatalogViewMode(.list) }
                                Button(strings.viewBookshelf) { store.setCatalogViewMode(.bookshelf) }
                                Button(strings.viewTimeline) { store.setCatalogViewMode(.timeline) }
                            } label: {
                                Image(systemName: store.catalogViewMode == .bookshelf ? "books.vertical" : (store.catalogViewMode == .timeline ? "calendar" : "list.bullet"))
                                    .font(.system(size: 15))
                                    .foregroundStyle(palette.muted)
                                    .frame(width: 30, height: 30)
                            }
                            .accessibilityLabel("切换视图")
                        }
                        Divider()
                            .overlay(palette.outline.opacity(0.35))
                    }

                    if store.catalogCategory == .other {
                        otherUnmatchedPoolView(unmatchedPool)
                    } else if store.catalogViewMode == .bookshelf {
                        bookshelfView(visible)
                    } else if store.catalogViewMode == .timeline {
                        timelineView(CatalogData.releasesChronological(visible))
                    } else {
                        listView(visible)
                    }
                }
                .padding(18)
            }
            .sheet(item: $assigningTrack) { track in
                ManualAssignTrackSheet(track: track, store: store) {
                    assigningTrack = nil
                }
            }
        }
    }

    @ViewBuilder
    private func otherUnmatchedPoolView(_ pool: [MediaTrack]) -> some View {
        Text(strings.otherPoolSubtitle)
            .font(.caption)
            .foregroundStyle(palette.muted)
        if pool.isEmpty {
            Text(strings.otherPoolEmptyHint)
                .font(.subheadline)
                .foregroundStyle(palette.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        } else {
            LazyVStack(spacing: 10) {
                ForEach(pool) { track in
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(track.title)
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(palette.text)
                                .lineLimit(1)
                            Text(track.artist)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                                .lineLimit(1)
                        }
                        Spacer()
                        Button(strings.assignToCatalogAction) {
                            assigningTrack = track
                        }
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(palette.primary)
                        .foregroundStyle(palette.onPrimary)
                        .clipShape(Capsule())
                        .buttonStyle(.plain)
                    }
                    .padding(12)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
        }
    }

    @ViewBuilder
    private func bookshelfView(_ visible: [YorushikaRelease]) -> some View {
        let shelves = stride(from: 0, to: visible.count, by: 3).map {
            Array(visible[$0..<min($0 + 3, visible.count)])
        }
        LazyVStack(spacing: 10) {
            ForEach(Array(shelves.enumerated()), id: \.offset) { _, shelf in
                VStack(spacing: 6) {
                    HStack(alignment: .bottom, spacing: 12) {
                        ForEach(shelf) { release in
                            let matchedCount = CatalogData.matchedReleaseTrackCount(
                                tracks: store.tracks,
                                release: release,
                                manualAssignments: store.manualCatalogAssignments,
                                exclusions: store.catalogExclusions
                            )
                            let isFav = store.favoriteReleaseIds.contains(release.id)
                            Button {
                                selectedRelease = release
                            } label: {
                                VStack(spacing: 5) {
                                    ZStack(alignment: .topTrailing) {
                                        SquareCoverImage(assetName: release.coverAssetName, size: 98, coverUrl: release.coverUrl)
                                            .shadow(color: .black.opacity(0.18), radius: 4, y: 2)
                                        HStack(spacing: 3) {
                                            if isFav {
                                                Image(systemName: "heart.fill")
                                                    .font(.system(size: 9))
                                                    .padding(4)
                                                    .background(Color.black.opacity(0.55))
                                                    .foregroundStyle(Color(hex: 0xE66A73))
                                            }
                                            if matchedCount > 0 {
                                                Text("\(matchedCount)")
                                                    .font(.caption2.weight(.bold))
                                                    .padding(.horizontal, 5)
                                                    .padding(.vertical, 2)
                                                    .background(palette.primary)
                                                    .foregroundStyle(palette.onPrimary)
                                            }
                                        }
                                        .padding(4)
                                    }
                                    Text(release.title)
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(palette.text.opacity(0.84))
                                        .lineLimit(1)
                                    Text(release.year)
                                        .font(.caption2)
                                        .foregroundStyle(palette.muted)
                                }
                                .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.plain)
                        }
                        if shelf.count < 3 {
                            ForEach(0..<(3 - shelf.count), id: \.self) { _ in
                                Spacer().frame(maxWidth: .infinity)
                            }
                        }
                    }
                    RoundedRectangle(cornerRadius: 3)
                        .fill(
                            LinearGradient(
                                colors: [palette.primary.opacity(0.36), palette.primary.opacity(0.16)],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )
                        .frame(height: 8)
                }
                .padding(.top, 6)
            }
        }
    }

    @ViewBuilder
    private func timelineView(_ sorted: [YorushikaRelease]) -> some View {
        let grouped = Dictionary(grouping: sorted, by: \.year)
        let years = grouped.keys.sorted(by: >)
        LazyVStack(alignment: .leading, spacing: 14) {
            ForEach(years, id: \.self) { year in
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 8) {
                        Circle()
                            .fill(palette.primary)
                            .frame(width: 9, height: 9)
                        Text(year)
                            .font(.headline.weight(.bold))
                            .foregroundStyle(palette.primary)
                        Rectangle()
                            .fill(palette.outline.opacity(0.5))
                            .frame(height: 1)
                    }
                    ForEach(grouped[year] ?? []) { release in
                        releaseRowCard(release)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func listView(_ visible: [YorushikaRelease]) -> some View {
        LazyVStack(spacing: 12) {
            ForEach(visible) { release in
                releaseRowCard(release)
            }
        }
    }

    private func releaseRowCard(_ release: YorushikaRelease) -> some View {
        let matchedCount = CatalogData.matchedReleaseTrackCount(
            tracks: store.tracks,
            release: release,
            manualAssignments: store.manualCatalogAssignments,
            exclusions: store.catalogExclusions
        )
        let isFav = store.favoriteReleaseIds.contains(release.id)
        return Button {
            selectedRelease = release
        } label: {
            HStack(spacing: 14) {
                SquareCoverImage(assetName: release.coverAssetName, size: 72, coverUrl: release.coverUrl)
                VStack(alignment: .leading, spacing: 4) {
                    Text(release.title)
                        .font(.system(.subheadline).weight(.medium))
                        .foregroundStyle(palette.text.opacity(0.88))
                        .lineLimit(1)
                    Text("\(release.releaseDate) · \(release.kind) · \(release.tracks.count) \(strings.unitTracks)")
                        .font(.caption)
                        .foregroundStyle(palette.primary)
                        .lineLimit(1)
                    Text(matchedCount > 0 ? "\(strings.matchedLocalPrefix)\(matchedCount)/\(release.tracks.count)\(strings.matchedLocalSuffix)" : release.description)
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                        .lineLimit(2)
                }
                Spacer(minLength: 4)
                Button {
                    store.toggleFavoriteRelease(release.id)
                } label: {
                    Image(systemName: isFav ? "heart.fill" : "heart")
                        .font(.body)
                        .foregroundStyle(isFav ? palette.primary : palette.muted)
                        .frame(width: 32, height: 32)
                }
                .buttonStyle(.plain)
            }
            .padding(12)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

private struct FlatReleaseDetailView: View {
    @State private var showNotes = false
    private var chapter: AtlasChapter? { AtlasChapter.pages[release.id] }
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let release: YorushikaRelease
    let store: YorushikaAppStore
    let onBack: () -> Void

    @State private var showPlaylistPicker = false
    @State private var activeSlotForVersions: String?
    @State private var activeSlotForMvBind: String?

    var body: some View {
        let isFav = store.favoriteReleaseIds.contains(release.id)
        let matchedCount = CatalogData.matchedReleaseTrackCount(
            tracks: store.tracks,
            release: release,
            manualAssignments: store.manualCatalogAssignments,
            exclusions: store.catalogExclusions
        )

        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                // Header bar (flat, no bubble)
                HStack(spacing: 8) {
                    Button(action: onBack) {
                        Image(systemName: "chevron.left")
                            .font(.headline)
                            .foregroundStyle(palette.text)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    Text(strings.releaseDetailTitle)
                        .font(.headline)
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button {
                        store.toggleFavoriteRelease(release.id)
                    } label: {
                        Image(systemName: isFav ? "heart.fill" : "heart")
                            .font(.title3)
                            .foregroundStyle(isFav ? palette.primary : palette.muted)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                }

                // Sharp square cover + metadata (flat layout, no card bubbles)
                HStack(alignment: .top, spacing: 16) {
                    SquareCoverImage(assetName: release.coverAssetName, size: 118, coverUrl: release.coverUrl)
                    VStack(alignment: .leading, spacing: 5) {
                        Text(release.title)
                            .font(.title3.weight(.bold))
                            .foregroundStyle(palette.text)
                        if !release.romaji.isEmpty && release.romaji != release.title {
                            Text(release.romaji)
                                .font(.caption)
                                .foregroundStyle(palette.primary)
                        }
                        Text("\(release.releaseDate) · \(release.kind)")
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                        Text("\(strings.matchedLocalPrefix)\(matchedCount)/\(release.tracks.count)\(strings.matchedLocalSuffix)")
                            .font(.caption.weight(.medium))
                            .foregroundStyle(palette.primary)
                    }
                }

                if !release.credit.isEmpty {
                    Text(release.credit)
                        .font(.caption)
                        .foregroundStyle(palette.primary)
                }

                Text(release.description)
                    .font(.subheadline)
                    .foregroundStyle(palette.muted)

                if let chapter {
                    HStack {
                        Toggle(strings.trackNotes, isOn: $showNotes).fixedSize()
                        Spacer()
                        if let url = chapter.apple, url.host == "music.apple.com" {
                            Link("Apple Music ↗", destination: url)
                        }
                    }.font(.subheadline)
                    if showNotes { chapter.booksView(track: "") }
                }

                // C08 & C10: Play Album + Add Release to Playlist
                HStack(spacing: 10) {
                    Button {
                        store.playCatalogRelease(release, startIndex: 0)
                    } label: {
                        Label(strings.playAlbum, systemImage: "play.fill")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 16)
                            .padding(.vertical, 9)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)

                    if !store.playlists.isEmpty && matchedCount > 0 {
                        Button {
                            showPlaylistPicker = true
                        } label: {
                            Label(strings.addAlbumToPlaylist, systemImage: "text.badge.plus")
                                .font(.caption.weight(.semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 9)
                                .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }
                }

                Divider().overlay(palette.outline.opacity(0.6))

                // Flat track list
                VStack(spacing: 0) {
                    ForEach(Array(release.tracks.enumerated()), id: \.offset) { idx, trackName in
                        let displayTitle = CatalogData.displayCatalogTitle(trackName)
                        let matchedList = CatalogData.matchingTracks(
                            tracks: store.tracks,
                            release: release,
                            trackTitle: trackName,
                            manualAssignments: store.manualCatalogAssignments,
                            exclusions: store.catalogExclusions
                        )
                        let primaryMatch = matchedList.first
                        let hasOfficialMv = CatalogData.hasVerifiedOfficialVideo(trackName)
                        let slotKey = CatalogData.assignmentKey(releaseId: release.id, trackTitle: trackName)
                        let boundMvId = store.catalogTrackMvLinks[slotKey]
                        let linkedMv = boundMvId.flatMap { id in store.mvItems.first { $0.id == id } }
                            ?? primaryMatch.flatMap { t in store.preferredVideo(for: t.id) }

                        HStack(spacing: 10) {
                            Text(String(format: "%02d", idx + 1))
                                .font(.caption.monospacedDigit())
                                .foregroundStyle(palette.muted)
                                .frame(width: 24, alignment: .leading)

                            Button {
                                if matchedList.count > 1 {
                                    activeSlotForVersions = trackName
                                } else {
                                    store.playCatalogRelease(release, startIndex: idx)
                                }
                            } label: {
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(spacing: 6) {
                                        Text(displayTitle)
                                            .font(.subheadline)
                                            .foregroundStyle(palette.text.opacity(0.88))
                                            .lineLimit(1)
                                        if hasOfficialMv {
                                            Text(strings.officialMvBadge)
                                                .font(.system(size: 9, weight: .semibold))
                                                .padding(.horizontal, 5)
                                                .padding(.vertical, 2)
                                                .background(palette.primaryContainer)
                                                .foregroundStyle(palette.primary)
                                                .clipShape(Capsule())
                                        }
                                    }
                                    if matchedList.count > 1 {
                                        Text("\(matchedList.count)\(strings.localVersionsSuffix)")
                                            .font(.caption2)
                                            .foregroundStyle(palette.primary)
                                    } else if primaryMatch != nil {
                                        Text(strings.importedTapPlay)
                                            .font(.caption2)
                                            .foregroundStyle(palette.primary)
                                    } else {
                                        Text("\(strings.notImportedLocal) · \(strings.listenOnline)")
                                            .font(.caption2)
                                            .foregroundStyle(palette.muted)
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)

                            if let mv = linkedMv {
                                Button {
                                    store.activeMvId = mv.id
                                    store.secondaryDestination = .mv
                                } label: {
                                    Image(systemName: "film")
                                        .font(.caption)
                                        .foregroundStyle(palette.primary)
                                        .frame(width: 28, height: 28)
                                }
                                .buttonStyle(.plain)
                            }

                            Menu {
                                if matchedList.count > 1 {
                                    Button(strings.chooseLocalVersion) {
                                        activeSlotForVersions = trackName
                                    }
                                }
                                Button(strings.listenOnline) {
                                    Task { await store.playCatalogTrackOnline(release: release, trackTitle: trackName) }
                                }
                                if let first = primaryMatch {
                                    Button(strings.excludeMatchAction, role: .destructive) {
                                        store.excludeTrackFromCatalogSlot(trackId: first.id, releaseId: release.id, slotTitle: trackName)
                                    }
                                }
                                if !store.mvItems.isEmpty {
                                    Button(boundMvId != nil ? strings.unbindCustomMvAction : strings.bindCustomMvAction) {
                                        if boundMvId != nil {
                                            store.bindCatalogTrackMv(releaseId: release.id, slotTitle: trackName, mvId: nil)
                                        } else {
                                            activeSlotForMvBind = trackName
                                        }
                                    }
                                }
                            } label: {
                                Image(systemName: "ellipsis")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                                    .frame(width: 28, height: 28)
                            }
                        }
                        .padding(.vertical, 11)

                        if showNotes, let chapter {
                            chapter.details(track: trackName, language: store.appLanguage)
                        }
                        if idx < release.tracks.count - 1 {
                            Divider().overlay(palette.outline.opacity(0.35))
                        }
                    }
                }
            }
            .padding(18)
        }
        .confirmationDialog(strings.addAlbumToPlaylist, isPresented: $showPlaylistPicker, titleVisibility: .visible) {
            ForEach(store.playlists) { pl in
                Button(pl.name) {
                    store.addReleaseMatchedTracksToPlaylist(releaseId: release.id, playlistId: pl.id)
                }
            }
            Button(strings.cancel, role: .cancel) {}
        }
        .sheet(isPresented: Binding(
            get: { activeSlotForVersions != nil },
            set: { if !$0 { activeSlotForVersions = nil } }
        )) {
            if let slot = activeSlotForVersions {
                let versions = CatalogData.matchingTracks(
                    tracks: store.tracks,
                    release: release,
                    trackTitle: slot,
                    manualAssignments: store.manualCatalogAssignments,
                    exclusions: store.catalogExclusions
                )
                NavigationStack {
                    List(versions) { tr in
                        HStack {
                            Button {
                                store.playTrack(tr.id)
                                activeSlotForVersions = nil
                            } label: {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(tr.title).font(.subheadline.weight(.medium))
                                    Text("\(tr.artist) · \(tr.album)").font(.caption).foregroundStyle(.secondary)
                                }
                            }
                            Spacer()
                            Button(strings.excludeMatchAction, role: .destructive) {
                                store.excludeTrackFromCatalogSlot(trackId: tr.id, releaseId: release.id, slotTitle: slot)
                                if versions.count <= 2 { activeSlotForVersions = nil }
                            }
                            .font(.caption)
                        }
                    }
                    .navigationTitle(strings.chooseLocalVersion)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button(strings.doneAction) { activeSlotForVersions = nil }
                        }
                    }
                }
                .presentationDetents([.medium])
            }
        }
        .sheet(isPresented: Binding(
            get: { activeSlotForMvBind != nil },
            set: { if !$0 { activeSlotForMvBind = nil } }
        )) {
            if let slot = activeSlotForMvBind {
                NavigationStack {
                    List(store.mvItems) { mv in
                        Button(mv.title) {
                            store.bindCatalogTrackMv(releaseId: release.id, slotTitle: slot, mvId: mv.id)
                            activeSlotForMvBind = nil
                        }
                    }
                    .navigationTitle(strings.bindCustomMvAction)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button(strings.cancel) { activeSlotForMvBind = nil }
                        }
                    }
                }
                .presentationDetents([.medium])
            }
        }
    }
}

private struct ManualAssignTrackSheet: View {
    @Environment(\.yorushikaStrings) private var strings
    let track: MediaTrack
    let store: YorushikaAppStore
    let onDone: () -> Void
    @State private var query = ""
    @State private var chosenRelease: YorushikaRelease?

    var body: some View {
        NavigationStack {
            if let rel = chosenRelease {
                List(rel.tracks, id: \.self) { slot in
                    Button(CatalogData.displayCatalogTitle(slot)) {
                        store.assignTrackToCatalogSlot(trackId: track.id, releaseId: rel.id, slotTitle: slot)
                        onDone()
                    }
                }
                .navigationTitle(rel.title)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(strings.cancel) { chosenRelease = nil }
                    }
                }
            } else {
                let filtered = query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    ? CatalogData.releases
                    : CatalogData.releases.filter {
                        $0.title.localizedCaseInsensitiveContains(query) ||
                        $0.romaji.localizedCaseInsensitiveContains(query)
                    }
                List(filtered) { rel in
                    Button {
                        chosenRelease = rel
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(rel.title).font(.subheadline.weight(.medium))
                            Text("\(rel.year) · \(rel.kind) · \(rel.tracks.count) \(strings.unitTracks)")
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                    }
                }
                .searchable(text: $query)
                .navigationTitle(strings.assignToCatalogAction)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(strings.cancel) { onDone() }
                    }
                }
            }
        }
    }
}
