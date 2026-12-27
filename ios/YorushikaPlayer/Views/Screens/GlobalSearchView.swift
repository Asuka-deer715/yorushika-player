import SwiftUI
import YorushikaCore

struct GlobalSearchView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let openRelease: (YorushikaRelease) -> Void
    @State private var query = ""
    @State private var full = false
    @State private var grouped = false

    private func submit(_ text: String) {
        let term = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !term.isEmpty else { return }
        query = term
        full = true
        focused = false
        store.creative.recentSearches = GlobalSearch.history([term] + (store.creative.recentSearches ?? []))
        store.persist()
    }

    private struct SearchRequest: Equatable, Sendable {
        let query: String
        let full: Bool
    }
    @State private var hits: [LocalSearchHit] = []
    @State private var releases: [YorushikaRelease] = []
    @State private var feedback: String?
    @FocusState private var focused: Bool

    private struct SearchInput: Equatable, Sendable {
        let query: String
        let full: Bool
        let tracks: [MediaTrack]
        let missing: Set<String>
    }

    var body: some View {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let input = SearchInput(query: q, full: full, tracks: store.tracks, missing: store.missingTrackIds)
        VStack(alignment: .leading, spacing: 12) {
            // 返回按钮与大圆角胶囊搜索框并排，内置放大镜与清空按钮
            HStack(spacing: 6) {
                Button { store.secondaryDestination = nil } label: {
                    Image(systemName: "chevron.left")
                        .font(.headline)
                        .frame(width: 36, height: 40)
                }
                .accessibilityLabel(strings.searchBack)
                .buttonStyle(.plain)

                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass")
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                    TextField(strings.searchPlaceholder, text: Binding(get: { query }, set: {
                        query = $0
                        full = false
                        grouped = false
                    }))
                        .submitLabel(.search)
                        .onSubmit { submit(query) }
                        .focused($focused)
                        .autocorrectionDisabled()
                        .textInputAutocapitalization(.never)
                    if !query.isEmpty {
                        Button { query = ""; full = false; grouped = false } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.subheadline)
                                .foregroundStyle(palette.muted)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 10)
                .background(palette.surface, in: Capsule())
                .overlay(
                    Capsule()
                        .stroke(palette.outline.opacity(0.32), lineWidth: 0.6)
                )
            }
            .padding(.top, 6)
            if let feedback { Text(feedback).font(.caption).foregroundStyle(palette.muted) }
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    if q.isEmpty {
                        Text(strings.searchEmptyHint)
                        if let terms = store.creative.recentSearches, !terms.isEmpty {
                            HStack {
                                heading(strings.recentSearches)
                                Spacer()
                                Button(strings.clearSearches) {
                                    store.creative.recentSearches = []
                                    store.persist()
                                }.font(.caption)
                            }
                            ForEach(terms, id: \.self) { term in
                                Button(term) { submit(term) }.padding(.vertical, 6)
                            }
                        }
                    } else {
                        if full {
                            Toggle(strings.byAlbum, isOn: $grouped)
                        } else {
                            Button(strings.showFullResults) { submit(q) }.foregroundStyle(palette.primary)
                        }
                        if !hits.isEmpty { heading(strings.searchLocalSection) }
                        ForEach(hits) { hit in
                            let track = hit.track
                            Button {
                                store.playTrack(track.id, queue: hits.filter { !$0.missing }.map(\.id))
                            } label: {
                                let rel = CatalogData.release(for: track.releaseId)
                                row(track.title, hit.missing ? strings.searchMissingFile : track.artist,
                                    track.coverUrl.isEmpty ? (rel?.coverUrl ?? "") : track.coverUrl, rel?.coverAssetName)
                            }.disabled(hit.missing).opacity(hit.missing ? 0.6 : 1)
                        }
                        if !releases.isEmpty { heading(strings.searchCatalogSection) }
                        ForEach(releases) { release in
                            Button { openRelease(release) } label: {
                                row(release.title, release.year, release.coverUrl, release.coverAssetName)
                            }
                        }
                        heading(strings.searchOnlineSection)
                        if store.globalOnlineLoading && store.globalOnlineResults.isEmpty {
                            HStack { ProgressView(); Text(strings.searchSearching) }
                        } else if store.globalOnlineResults.isEmpty {
                            if hits.isEmpty && releases.isEmpty { Text(strings.searchNoResult) }
                            Text(strings.searchOffline).font(.caption).foregroundStyle(palette.muted)
                        } else {
                            if full && grouped {
                                let groups = Dictionary(grouping: store.globalOnlineResults) { track in
                                    [track.artist, track.album].filter { !$0.isEmpty }.joined(separator: " · ")
                                }
                                ForEach(groups.keys.sorted(), id: \.self) { name in
                                    if !name.isEmpty { heading(name) }
                                    onlineRows(groups[name] ?? [])
                                }
                            } else {
                                onlineRows(store.globalOnlineResults)
                            }
                            if full && store.globalNextPage != nil {
                                Button(store.globalOnlineLoading ? strings.searchSearching : strings.loadMoreSongs) {
                                    Task { await store.loadMoreGlobalResults() }
                                }
                                .disabled(store.globalOnlineLoading)
                                .foregroundStyle(palette.primary)
                                .frame(maxWidth: .infinity, minHeight: 44)
                            }
                        }
                    }
                }.buttonStyle(.plain)
            }.scrollDismissesKeyboard(.interactively)
        }
        .padding(.horizontal, 18).foregroundStyle(palette.text).tint(palette.primary)
        .onAppear { focused = true }
        .task(id: input) {
            hits = []
            releases = []
            let results = await Task.detached(priority: .userInitiated) {
                (GlobalSearch.local(input.tracks, query: input.query, missingIds: input.missing, full: input.full), GlobalSearch.catalog(input.query, full: input.full))
            }.value
            guard !Task.isCancelled else { return }
            (hits, releases) = results
        }
        .task(id: SearchRequest(query: q, full: full)) {
            feedback = nil
            await store.searchGlobalOnline(q, full: full)
        }
        .onDisappear { store.clearGlobalSearch() }
    }

    private func onlineRows(_ songs: [OnlineTrack]) -> some View {
        ForEach(songs) { track in
            HStack(spacing: 8) {
                Button {
                    Task {
                        await store.playGlobalOnlineTrack(track)
                        feedback = store.statusMessage
                    }
                } label: {
                    row(track.title, strings.shortLabel(for: track.platform) + " · " + track.artist, track.coverUrl, nil)
                }
                if track.platform == .netease || track.platform == .qq {
                    Button {
                        if store.saveOnlineTrackAsLink(track) {
                            feedback = store.statusMessage
                        }
                    } label: {
                        Image(systemName: "bookmark.badge.plus")
                            .foregroundStyle(palette.primary)
                            .frame(width: 36, height: 36)
                    }
                    .accessibilityLabel(strings.saveOnlineLinkAction)
                }
            }
        }
    }

    private func heading(_ title: String) -> some View {
        Text(title).font(.headline).foregroundStyle(palette.primary)
    }

    private func row(_ title: String, _ subtitle: String, _ url: String, _ asset: String?) -> some View {
        HStack(spacing: 12) {
            SquareCoverImage(assetName: asset, size: 44, coverUrl: url)
            VStack(alignment: .leading) {
                Text(title).lineLimit(1)
                Text(subtitle).font(.caption).foregroundStyle(palette.muted).lineLimit(1)
            }
            Spacer()
        }.contentShape(Rectangle())
    }
}
