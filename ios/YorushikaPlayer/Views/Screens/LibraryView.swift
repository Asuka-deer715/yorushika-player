import SwiftUI
import UniformTypeIdentifiers
import YorushikaCore

struct LibraryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onImportAudio: () -> Void
    var onImportFolder: () -> Void = {}
    @State private var managing = false
    @State private var editingPrefix = false
    @State private var prefixDraft = ""
    @State private var selected = Set<String>()
    @State private var pendingRemoval = Set<String>()
    @State private var pendingPlaylist: [String] = []
    @State private var renameId: String?
    @State private var title = ""
    @State private var info: MediaTrack?
    @State private var relinkId: String?
    @State private var choosingFile = false
    @State private var feedback: String?

    var body: some View {
        let visible = store.filteredTracks
        let ids = visible.map(\.id)
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                Text(strings.libraryTitle).font(.system(.title, design: .serif).weight(.medium))
                Spacer()
                Button(managing ? strings.doneAction : strings.libraryOrganize) {
                    managing.toggle()
                    selected.removeAll()
                }
                .font(.caption.weight(.medium))
                Button(strings.importFolderAction, action: onImportFolder)
                    .font(.caption.weight(.medium))
                    .padding(.horizontal, 10).padding(.vertical, 7)
                    .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                Button(strings.importAction, action: onImportAudio)
                    .font(.caption.weight(.semibold))
                    .padding(.horizontal, 12).padding(.vertical, 8)
                    .foregroundStyle(palette.onPrimary).background(palette.primary, in: Capsule())
            }
            if let report = store.folderImportReport {
                HStack(spacing: 8) {
                    if report.scanning {
                        ProgressView()
                        Text(strings.folderScanning).font(.caption).foregroundStyle(palette.muted)
                    } else {
                        Text(strings.folderScanSummary(report.importedCount, report.duplicateCount, report.failedCount))
                            .font(.caption).foregroundStyle(palette.text)
                        Spacer()
                        Button(strings.doneAction) { store.dismissFolderImportReport() }.font(.caption)
                    }
                }
                .padding(.horizontal, 12).padding(.vertical, 8)
                .background(palette.surface, in: RoundedRectangle(cornerRadius: 12))
            }
            if managing { batchActions(ids) }
            if let feedback {
                Text(feedback).font(.caption).foregroundStyle(palette.muted)
                    .task(id: feedback) {
                        do { try await Task.sleep(for: .seconds(3)) } catch { return }
                        self.feedback = nil
                    }
            }
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    filters
                    CollectionCard(store: store)
                    if visible.isEmpty {
                        Text(store.tracks.isEmpty ? strings.libraryEmptyTitle : strings.libraryNoMatchTitle).font(.headline)
                        Text(store.tracks.isEmpty ? strings.libraryEmptyHint : strings.libraryNoMatchHint)
                            .font(.subheadline).foregroundStyle(palette.muted)
                    }
                    ForEach(visible) { track in
                        trackRow(track, ids: ids)
                        Divider().overlay(palette.outline.opacity(0.6))
                    }
                }
            }.scrollDismissesKeyboard(.interactively)
        }
        .padding(18)
        .foregroundStyle(palette.text).tint(palette.primary)
        .background(palette.background.ignoresSafeArea())
        .onChange(of: ids) { selected.removeAll() }
        .alert(strings.renameTrackTitle, isPresented: Binding(
            get: { renameId != nil }, set: { if !$0 { renameId = nil } }
        ), presenting: renameId) { id in
            TextField(strings.renameTrackHint, text: $title)
            Button(strings.saveAction) { store.renameTrack(id, newTitle: title) }
                .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            Button(strings.cancel, role: .cancel) {}
        }
        .alert(strings.defaultPrefixTitle, isPresented: $editingPrefix) {
            TextField(strings.defaultPrefixHint, text: $prefixDraft)
            Button(strings.saveAction) { store.setDefaultArtistPrefix(prefixDraft) }
            Button(strings.cancel, role: .cancel) {}
        }
        .alert(strings.removeConfirmTitle, isPresented: Binding(
            get: { !pendingRemoval.isEmpty }, set: { if !$0 { pendingRemoval.removeAll() } }
        ), presenting: pendingRemoval) { ids in
            Button(strings.batchRemoveAction, role: .destructive) {
                store.removeTracks(ids)
                feedback = store.statusMessage
                selected.removeAll()
            }
            Button(strings.cancel, role: .cancel) {}
        } message: { ids in
            Text(strings.removeConfirmBody(ids.count))
        }
        .confirmationDialog(store.playlists.isEmpty ? strings.playlistsEmptyTitle : strings.addToPlaylistTitle,
            isPresented: Binding(get: { !pendingPlaylist.isEmpty }, set: { if !$0 { pendingPlaylist = [] } }),
            titleVisibility: .visible, presenting: pendingPlaylist) { ids in
            ForEach(store.playlists) { playlist in
                Button("\(playlist.name) (\(playlist.trackIds.count))") {
                    store.addTracks(ids, toPlaylist: playlist.id)
                    feedback = store.statusMessage
                    selected.removeAll()
                }
            }
            Button(strings.cancel, role: .cancel) {}
        }
        .sheet(item: $info) { track in FileDetails(store: store, track: track) }
        .fileImporter(isPresented: $choosingFile, allowedContentTypes: [.audio]) { result in
            defer { relinkId = nil }
            guard let id = relinkId, case .success(let url) = result, store.relinkTrack(id, url: url) else {
                feedback = strings.relinkFailed
                return
            }
            feedback = strings.libraryChecked
        }
    }

    private func batchActions(_ ids: [String]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
                Text(strings.batchSelectedCount(selected.count))
                let all = selected.count == ids.count && !ids.isEmpty
                Button(all ? strings.deselectAllAction : strings.selectAllAction) {
                    selected = all ? [] : Set(ids)
                }
                Button(strings.batchAddToPlaylistAction) {
                    pendingPlaylist = ids.filter { selected.contains($0) }
                }.disabled(selected.isEmpty)
                Button(strings.batchRemoveAction, role: .destructive) {
                    pendingRemoval = selected
                }.disabled(selected.isEmpty)
            }.font(.subheadline).padding(.vertical, 8)
        }
    }

    private var filters: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Image(systemName: "magnifyingglass").foregroundStyle(palette.muted)
                TextField(strings.searchLibraryPlaceholder, text: $store.libraryQuery).textFieldStyle(.plain)
            }
            .padding(12).background(palette.surface, in: RoundedRectangle(cornerRadius: 14))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    FilterPill(title: "\(strings.favorites) (\(store.likedTracks.count))", selected: store.libraryFavoritesOnly) {
                        store.libraryFavoritesOnly.toggle()
                    }
                    ForEach(LibrarySortMode.allCases, id: \.self) { mode in
                        let name = mode == .default ? strings.sortDefault : (mode == .name ? strings.sortName : strings.sortPlays)
                        FilterPill(title: name, selected: store.librarySort == mode) { store.setLibrarySort(mode) }
                    }
                }
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    FilterPill(title: "\(strings.fileFilterAll) (\(store.tracks.count))", selected: store.libraryFileState == .all) {
                        store.setLibraryFileState(.all)
                    }
                    FilterPill(title: strings.fileFilterOk, selected: store.libraryFileState == .ok) {
                        store.setLibraryFileState(.ok)
                    }
                    FilterPill(title: "\(strings.fileFilterMissing) (\(store.missingTrackIds.count))", selected: store.libraryFileState == .missing) {
                        store.setLibraryFileState(.missing)
                    }
                    Button(strings.recheckFiles) {
                        Task {
                            await store.recheckMissingFiles()
                            feedback = strings.libraryChecked
                        }
                    }.font(.caption).disabled(store.checkingFiles)
                    Button("\(strings.defaultPrefixTitle): \(store.defaultArtistPrefix)") {
                        prefixDraft = store.defaultArtistPrefix
                        editingPrefix = true
                    }.font(.caption)
                    if store.checkingFiles { ProgressView() }
                }
            }
            if !store.missingTrackIds.isEmpty {
                Text(strings.missingFilesBanner(store.missingTrackIds.count)).font(.caption).foregroundStyle(palette.primary)
            }
        }
    }

    private func trackRow(_ track: MediaTrack, ids: [String]) -> some View {
        let missing = store.missingTrackIds.contains(track.id)
        let release = CatalogData.release(for: track.releaseId)
        return HStack(spacing: 10) {
            Button {
                if managing {
                    if !selected.insert(track.id).inserted { selected.remove(track.id) }
                } else {
                    store.playTrack(track.id, queue: ids.filter { !store.missingTrackIds.contains($0) })
                }
            } label: {
                HStack(spacing: 10) {
                    if managing { Image(systemName: selected.contains(track.id) ? "checkmark.square.fill" : "square") }
                    SquareCoverImage(assetName: release?.coverAssetName, size: 46, coverUrl: track.coverUrl.isEmpty ? release?.coverUrl : track.coverUrl)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(CatalogData.localizedSongTitle(track.title,setting:store.creative.titleLanguage,language:store.appLanguage)).font(.subheadline.weight(.medium)).lineLimit(1)
                            .foregroundStyle(store.currentTrackId == track.id ? palette.primary : palette.text)
                        Text(missing ? strings.searchMissingFile : track.artist)
                            .font(.caption).foregroundStyle(palette.muted).lineLimit(1)
                    }
                    Spacer()
                }.contentShape(Rectangle())
            }.buttonStyle(.plain).disabled(missing && !managing).opacity(missing ? 0.65 : 1)
            if !managing {
                Button { store.toggleLike(track.id) } label: {
                    Image(systemName: track.liked ? "heart.fill" : "heart").frame(width: 38, height: 44)
                }
                Menu {
                    if missing {
                        Button(strings.relinkAction) { relinkId = track.id; choosingFile = true }
                    }
                    Button(strings.renameTrackTitle) { title = track.title; renameId = track.id }
                    Button(strings.fileInfoAction) { info = track }
                    Button(strings.batchAddToPlaylistAction) { pendingPlaylist = [track.id] }
                    Button(strings.batchRemoveAction, role: .destructive) { pendingRemoval = [track.id] }
                } label: {
                    Image(systemName: "ellipsis").frame(width: 38, height: 44).contentShape(Rectangle())
                }
            }
        }
    }
}

private struct CollectionCard: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    @State private var scope = CollectionScope.band
    @State private var expanded = false
    @State private var progress: CollectionProgress?

    private struct Input: Equatable, Sendable {
        let tracks: [MediaTrack]
        let scope: CollectionScope
        let missing: Set<String>
        let assignments: [String: String]
        let exclusions: Set<String>
    }

    var body: some View {
        let input = Input(tracks: store.tracks, scope: scope, missing: store.missingTrackIds,
                          assignments: store.manualCatalogAssignments, exclusions: store.catalogExclusions)
        VStack(alignment: .leading, spacing: 10) {
            Text(strings.collectionTitle).font(.subheadline.bold())
            Picker(strings.collectionTitle, selection: $scope) {
                Text(strings.collectionScopeBand).tag(CollectionScope.band)
                Text(strings.collectionScopeAll).tag(CollectionScope.all)
            }.pickerStyle(.segmented)
            if let p = progress {
                ProgressView(value: Double(p.collected), total: Double(max(1, p.total)))
                Text(p.remaining == 0 ? strings.collectionComplete(p.total)
                     : strings.collectionProgressLine(p.collected, p.total, p.remaining)).font(.caption)
                if p.remaining > 0 {
                    Button(expanded ? strings.collectionHideMissing : strings.collectionShowMissing) {
                        expanded.toggle()
                    }.font(.subheadline)
                }
                if expanded {
                    ForEach(p.missingByRelease, id: \.releaseId) { group in
                        Text(group.releaseTitle).font(.subheadline.bold()).foregroundStyle(palette.primary)
                        Text(group.tracks.joined(separator: " · ")).font(.caption).fixedSize(horizontal: false, vertical: true)
                    }
                }
            } else { ProgressView() }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 14))
        .task(id: input) {
            progress = nil
            let result = await Task.detached(priority: .utility) {
                LibraryTools.collectionProgress(input.tracks, scope: input.scope, missingIds: input.missing,
                    manualAssignments: input.assignments, exclusions: input.exclusions)
            }.value
            if !Task.isCancelled { progress = result }
        }
    }
}

private struct FileDetails: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let store: YorushikaAppStore
    let track: MediaTrack
    @State private var data: FileInfo?

    private func number(_ value: Int, _ unit: String = "") -> String {
        value > 0 ? "\(value)\(unit)" : strings.infoUnavailable
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text(strings.fileInfoTitle).font(.title2.bold())
                    Spacer()
                    Button(strings.doneAction) { dismiss() }.tint(palette.primary)
                }
                Text(track.title).font(.headline)
                if let data {
                    LabeledContent(strings.infoCodec, value: data.codec.isEmpty ? strings.infoUnavailable : data.codec)
                    LabeledContent(strings.infoSampleRate, value: number(data.sampleRateHz, " Hz"))
                    LabeledContent(strings.infoBitDepth, value: number(data.bitDepth, " bit"))
                    LabeledContent(strings.infoChannels, value: number(data.channelCount))
                    LabeledContent(strings.infoBitrate, value: number(data.bitrateKbps, " kbps"))
                    LabeledContent(strings.infoDuration, value: data.durationSeconds > 0
                        ? HomeTools.formatQuoteTime(Int(data.durationSeconds * 1000)) : strings.infoUnavailable)
                    LabeledContent(strings.infoSize, value: data.sizeBytes > 0
                        ? ByteCountFormatter.string(fromByteCount: data.sizeBytes, countStyle: .file) : strings.infoUnavailable)
                    Text(strings.infoPath).font(.caption).foregroundStyle(palette.muted)
                    Text(data.path).font(.footnote).textSelection(.enabled)
                } else { ProgressView() }
            }.padding(20)
        }
        .foregroundStyle(palette.text).background(palette.background.ignoresSafeArea())
        .task { data = await store.fileInfo(for: track) }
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
