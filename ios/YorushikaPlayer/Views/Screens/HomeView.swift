import SwiftUI
import YorushikaCore

struct HomeView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onImportAudio: () -> Void
    let onOpenRelease: (YorushikaRelease) -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack(spacing: 12) {
                    Image("ic_elma")
                        .resizable()
                        .scaledToFill()
                        .frame(width: 40, height: 40)
                        .clipShape(Circle())
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Yorushika")
                            .font(.system(.title3).weight(.bold))
                            .foregroundStyle(palette.text)
                        Text(strings.homeTagline)
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    }
                    Spacer()
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text(strings.homeHeroTitle)
                        .font(.system(size: 24, weight: .medium, design: .serif))
                        .foregroundStyle(palette.text)
                    Text(strings.homeHeroSubtitle)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                    HStack(spacing: 10) {
                        Button(action: onImportAudio) {
                            Label(strings.importAudio, systemImage: "plus")
                                .font(.subheadline.weight(.medium))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .background(palette.primary)
                                .foregroundStyle(palette.onPrimary)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)

                        Button {
                            store.libraryFavoritesOnly = true
                            store.activeTab = .library
                        } label: {
                            Label("\(strings.favorites) (\(store.likedTracks.count))", systemImage: "heart.fill")
                                .font(.subheadline.weight(.medium))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(.top, 4)
                }
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))

                // 2x2 Quick Access Grid (Story / Gallery / Local MV / Online 3-Platform)
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                    quickCard(title: strings.storyTimeline, subtitle: "\(store.unlockedChapterIds.count)/\(StoryData.chapters.count) \(strings.unitChapters)", icon: "book") {
                        store.secondaryDestination = .story
                    }
                    quickCard(title: strings.galleryTitle, subtitle: "\(store.galleryItems.count) \(strings.unitImages)", icon: "photo.on.rectangle") {
                        store.secondaryDestination = .gallery
                    }
                    quickCard(title: strings.mvLibrary, subtitle: "\(store.mvItems.count) \(strings.unitVideos)", icon: "film") {
                        store.secondaryDestination = .mv
                    }
                    quickCard(title: strings.onlineSources, subtitle: store.sourcePriority.map { strings.shortLabel(for: $0) }.joined(separator: "·"), icon: "waveform") {
                        store.secondaryDestination = .online
                    }
                }

                // Saved Line Bookmark card
                Button {
                    if let latest = store.bookmarks.first {
                        store.playFromBookmark(latest)
                    } else {
                        store.secondaryDestination = .bookmarks
                    }
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(strings.bookmarksTitle)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.primary)
                            Text(store.bookmarks.first.map { "「\($0.lineText)」" } ?? strings.bookmarksPlaceholder)
                                .font(.subheadline)
                                .foregroundStyle(palette.text.opacity(0.84))
                                .lineLimit(2)
                        }
                        Spacer()
                        Button("\(strings.allLabel) (\(store.bookmarks.count))") {
                            store.secondaryDestination = .bookmarks
                        }
                        .font(.caption.weight(.medium))
                        .foregroundStyle(palette.primary)
                    }
                    .padding(14)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)

                // Featured releases with 3-tier hierarchy
                VStack(alignment: .leading, spacing: 10) {
                    Text(strings.featuredReleases)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 12) {
                            ForEach(CatalogData.releases.prefix(15)) { release in
                                Button {
                                    onOpenRelease(release)
                                } label: {
                                    VStack(alignment: .leading, spacing: 6) {
                                        SquareCoverImage(assetName: release.coverAssetName, size: 128, coverUrl: release.coverUrl)
                                        Text(release.title)
                                            .font(.system(.subheadline).weight(.medium))
                                            .foregroundStyle(palette.text.opacity(0.80))
                                            .lineLimit(1)
                                        Text("\(release.year) · \(release.tracks.count) \(strings.unitTracks)")
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                    }
                                    .frame(width: 128, alignment: .leading)
                                    .padding(10)
                                    .background(palette.surface)
                                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }

                if !store.tracks.isEmpty {
                    let recentPlayed = store.recentPlayedTracks
                    let recentList = recentPlayed.isEmpty ? Array(store.tracks.suffix(6).reversed()) : recentPlayed
                    VStack(alignment: .leading, spacing: 10) {
                        Text(recentPlayed.isEmpty ? strings.recentlyAdded : strings.recentlyPlayedTitle)
                            .font(.system(.title3).weight(.bold))
                            .foregroundStyle(palette.text)
                        ForEach(recentList) { track in
                            Button {
                                store.playTrack(track.id)
                            } label: {
                                HStack(spacing: 12) {
                                    let rel = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
                                    SquareCoverImage(
                                        assetName: rel?.coverAssetName,
                                        size: 44,
                                        coverUrl: track.coverUrl.isEmpty ? rel?.coverUrl : track.coverUrl
                                    )
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(track.title)
                                            .font(.system(.subheadline).weight(.medium))
                                            .foregroundStyle(palette.text.opacity(0.84))
                                            .lineLimit(1)
                                        Text(track.playCount > 0 ? "\(track.artist) · \(track.playCount)\(strings.playCountSuffix)" : track.artist)
                                            .font(.caption)
                                            .foregroundStyle(palette.muted)
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    Image(systemName: "play.fill")
                                        .foregroundStyle(palette.primary)
                                }
                                .padding(.horizontal, 14)
                                .padding(.vertical, 12)
                                .background(palette.surface)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
            .padding(18)
        }
    }

    private func quickCard(title: String, subtitle: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: icon)
                    .foregroundStyle(palette.primary)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(palette.text.opacity(0.86))
                        .lineLimit(1)
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(palette.primary)
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
            }
            .padding(12)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}
