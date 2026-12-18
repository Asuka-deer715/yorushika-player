import SwiftUI
import YorushikaCore

struct CatalogView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    @Binding var selectedRelease: YorushikaRelease?

    var body: some View {
        if let release = selectedRelease {
            FlatReleaseDetailView(
                release: release,
                store: store,
                onBack: { selectedRelease = nil }
            )
        } else {
            let visible = CatalogData.releases(for: store.catalogCategory)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    HStack {
                        Text(strings.catalogTitle)
                            .font(.system(.title3).weight(.bold))
                            .foregroundStyle(palette.text)
                        Spacer()
                        Picker("", selection: Binding(
                            get: { store.catalogViewMode },
                            set: { store.setCatalogViewMode($0) }
                        )) {
                            Text(strings.viewList).tag(CatalogViewMode.list)
                            Text(strings.viewBookshelf).tag(CatalogViewMode.bookshelf)
                        }
                        .pickerStyle(.segmented)
                        .frame(width: 136)
                    }

                    Text(strings.catalogSubtitle)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(ReleaseCategory.allCases) { category in
                                let selected = store.catalogCategory == category
                                Button {
                                    store.catalogCategory = category
                                } label: {
                                    Text(strings.label(for: category))
                                        .font(.caption.weight(.medium))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 6)
                                        .background(selected ? palette.primary : palette.surface)
                                        .foregroundStyle(selected ? palette.onPrimary : palette.text)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if store.catalogViewMode == .bookshelf {
                        let shelves = stride(from: 0, to: visible.count, by: 3).map {
                            Array(visible[$0..<min($0 + 3, visible.count)])
                        }
                        ForEach(Array(shelves.enumerated()), id: \.offset) { _, shelf in
                            VStack(spacing: 6) {
                                HStack(alignment: .bottom, spacing: 12) {
                                    ForEach(shelf) { release in
                                        let matchedCount = store.tracks.filter { $0.releaseId == release.id }.count
                                        Button {
                                            selectedRelease = release
                                        } label: {
                                            VStack(spacing: 5) {
                                                ZStack(alignment: .topTrailing) {
                                                    SquareCoverImage(assetName: release.coverAssetName, size: 98)
                                                        .shadow(color: .black.opacity(0.18), radius: 4, y: 2)
                                                    if matchedCount > 0 {
                                                        Text("\(matchedCount)")
                                                            .font(.caption2.weight(.bold))
                                                            .padding(.horizontal, 5)
                                                            .padding(.vertical, 2)
                                                            .background(palette.primary)
                                                            .foregroundStyle(palette.onPrimary)
                                                            .padding(4)
                                                    }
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
                                // Wooden shelf ledge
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
                    } else {
                        ForEach(visible) { release in
                            let matchedCount = store.tracks.filter { $0.releaseId == release.id }.count
                            Button {
                                selectedRelease = release
                            } label: {
                                HStack(spacing: 14) {
                                    SquareCoverImage(assetName: release.coverAssetName, size: 72)
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(release.title)
                                            .font(.system(.subheadline).weight(.medium))
                                            .foregroundStyle(palette.text.opacity(0.84))
                                            .lineLimit(1)
                                        Text("\(release.year) · \(release.kind) · \(release.tracks.count) \(strings.unitTracks)")
                                            .font(.caption)
                                            .foregroundStyle(palette.primary)
                                        Text(matchedCount > 0 ? "\(strings.matchedLocalPrefix)\(matchedCount)\(strings.matchedLocalSuffix)" : release.description)
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                            .lineLimit(2)
                                    }
                                    Spacer(minLength: 0)
                                }
                                .padding(12)
                                .background(palette.surface)
                                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(18)
            }
        }
    }
}

private struct FlatReleaseDetailView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let release: YorushikaRelease
    let store: YorushikaAppStore
    let onBack: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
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
                }

                HStack(alignment: .top, spacing: 16) {
                    SquareCoverImage(assetName: release.coverAssetName, size: 112)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(release.title)
                            .font(.title3.weight(.bold))
                            .foregroundStyle(palette.text)
                        Text(release.romaji)
                            .font(.caption)
                            .foregroundStyle(palette.primary)
                        Text("\(release.year) · \(release.kind)")
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    }
                }

                Text(release.description)
                    .font(.subheadline)
                    .foregroundStyle(palette.muted)

                Divider().overlay(palette.outline.opacity(0.6))

                VStack(spacing: 0) {
                    ForEach(Array(release.tracks.enumerated()), id: \.offset) { idx, trackName in
                        let matched = store.tracks.first { $0.title.lowercased().contains(trackName.lowercased()) }
                        Button {
                            if let matched { store.playTrack(matched.id) }
                        } label: {
                            HStack(spacing: 12) {
                                Text(String(format: "%02d", idx + 1))
                                    .font(.caption.monospacedDigit())
                                    .foregroundStyle(palette.muted)
                                    .frame(width: 24, alignment: .leading)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(trackName)
                                        .font(.subheadline)
                                        .foregroundStyle(palette.text.opacity(0.86))
                                    Text(matched != nil ? strings.importedTapPlay : strings.notImportedLocal)
                                        .font(.caption2)
                                        .foregroundStyle(matched != nil ? palette.primary : palette.muted)
                                }
                                Spacer()
                                if matched != nil {
                                    Image(systemName: "play.fill")
                                        .font(.caption)
                                        .foregroundStyle(palette.primary)
                                }
                            }
                            .padding(.vertical, 12)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .disabled(matched == nil)

                        if idx < release.tracks.count - 1 {
                            Divider().overlay(palette.outline.opacity(0.35))
                        }
                    }
                }
            }
            .padding(18)
        }
    }
}
