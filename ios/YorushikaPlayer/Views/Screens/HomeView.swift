import SwiftUI
import UIKit
import YorushikaCore

struct HomeView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onImportAudio: () -> Void
    let onOpenRelease: (YorushikaRelease) -> Void

    @Environment(\.scenePhase) private var phase
    @State private var quote = 0
    @State private var slideIndex = 0
    @State private var preview: YorushikaRelease?

    private func greeting(_ date: Date) -> String {
        switch HomeTools.greetingSlot(Calendar.current.component(.hour, from: date)) {
        case .lateNight: return strings.greetingLateNight
        case .morning: return strings.greetingMorning
        case .noon: return strings.greetingNoon
        case .afternoon: return strings.greetingAfternoon
        case .evening: return strings.greetingEvening
        }
    }

    private var quoteCard: some View {
        let count = store.bookmarks.count
        let bookmark = store.bookmarks.indices.contains(quote) ? store.bookmarks[quote] : store.bookmarks.first
        return VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(strings.bookmarksTitle).font(.subheadline.weight(.semibold))
                Spacer()
                Button("\(strings.allLabel) (\(count))") { store.secondaryDestination = .bookmarks }
            }
            Text(bookmark?.lineText ?? HomeTools.defaultQuoteText).font(.body).lineLimit(3)
            Text(bookmark.map { HomeTools.formatQuoteTime(Int($0.timeSeconds * 1000)) + " · " + $0.artist + " - " + $0.trackTitle }
                ?? (HomeTools.defaultQuoteTime + " · ヨルシカ - " + HomeTools.defaultQuoteTrack))
                .foregroundStyle(palette.muted)
            HStack {
                if let bookmark {
                    Button(strings.quotePlayFromHere) { store.playFromBookmark(bookmark) }
                    if count > 1 {
                        Spacer()
                        Button(strings.quoteNext) { quote = HomeTools.nextQuoteIndex(quote, count: count) }
                    }
                } else if let release = CatalogData.release(for: HomeTools.defaultQuoteReleaseId) {
                    Button(strings.quoteBrowseWorks) { onOpenRelease(release) }
                }
            }
        }
        .foregroundStyle(palette.text)
        .tint(palette.primary)
        .font(.caption)
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 16))
        .onChange(of: store.bookmarks) { quote = 0 }
        .task(id: phase == .active && count > 1 ? bookmark?.id : nil) {
            guard count > 1, phase == .active else { return }
            do { try await Task.sleep(for: .milliseconds(HomeTools.quoteRotateMs)) } catch { return }
            quote = HomeTools.nextQuoteIndex(quote, count: count)
        }
    }

    private func releaseTile(_ release: YorushikaRelease) -> some View {
        let active = store.currentTrack?.releaseId == release.id
        return VStack(alignment: .leading, spacing: 6) {
            SquareCoverImage(assetName: release.coverAssetName, size: 128, coverUrl: release.coverUrl)
                .overlay {
                    if active { Rectangle().strokeBorder(palette.primary, lineWidth: 2) }
                }
                .overlay(alignment: .bottomLeading) {
                    if active {
                        Text(strings.nowPlayingBadge).font(.caption2.bold()).padding(4)
                            .foregroundStyle(palette.onPrimary).background(palette.primary)
                    }
                }
            Text(release.title).font(.subheadline.weight(.medium)).foregroundStyle(palette.text).lineLimit(1)
            Text("\(release.year) · \(release.tracks.count) \(strings.unitTracks)").font(.caption).foregroundStyle(palette.muted)
        }
        .frame(width: 128, alignment: .leading).padding(10)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 16))
        .contentShape(Rectangle())
        .onLongPressGesture { preview = release }
        .onTapGesture { onOpenRelease(release) }
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onOpenRelease(release) }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack(spacing: 12) {
                    Button { store.secondaryDestination = .profile } label: {
                        HStack(spacing: 12) {
                            Group {
                                if !store.userAvatarPath.isEmpty, let img = UIImage(contentsOfFile: store.userAvatarPath) {
                                    Image(uiImage: img).resizable().scaledToFill()
                                } else {
                                    Image("ic_elma").resizable().scaledToFill()
                                }
                            }
                            .frame(width: 40, height: 40)
                            .clipShape(Circle())
                            VStack(alignment: .leading, spacing: 2) {
                                Text(store.userDisplayName.isEmpty ? "Yorushika" : store.userDisplayName)
                                    .font(.system(.title3).weight(.bold))
                                    .foregroundStyle(palette.text)
                                    .lineLimit(1)
                                TimelineView(.everyMinute) { context in
                                    Text(greeting(context.date) + " · " + HomeTools.formatDate(context.date, language: store.appLanguage))
                                        .font(.caption).foregroundStyle(palette.muted)
                                }
                            }
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    Spacer()
                    Button { store.secondaryDestination = .search } label: {
                        Image(systemName: "magnifyingglass").frame(width: 44, height: 44)
                    }
                    .accessibilityLabel(strings.homeSearchLabel).tint(palette.primary)
                }

                Button { store.secondaryDestination = .immersive } label: {
                    if store.themePreset == .tsuki {
                        VStack(spacing: 8) {
                            Image("scene_moon_title").resizable().scaledToFit().frame(maxHeight: 72)
                                .accessibilityLabel(strings.studio.moon)
                            Image("scene_moon_girl").resizable().scaledToFit().frame(maxHeight: 145)
                                .accessibilityHidden(true)
                            Text(strings.studio.scene + " · \((store.creative.moonWalked ?? []).count)/15")
                        }.padding(18).frame(maxWidth: .infinity).background(palette.surface)
                    } else {
                        Label(strings.studio.scene, systemImage: "sparkles")
                            .frame(maxWidth: .infinity).padding(10)
                            .overlay(Rectangle().strokeBorder(palette.outline, lineWidth: 1))
                    }
                }.buttonStyle(.plain).foregroundStyle(palette.primary)

                // Wave 3B-2: Custom / Official Home Cover Carousel
                let slides = HomeCarouselTools.buildSlides(
                    hiddenIds: store.hiddenHomeCoverIds,
                    customCovers: store.customHomeCovers,
                    officialLabel: strings.officialCoverTag,
                    customLabel: strings.customCoverLabel
                )
                if store.homeCoverCarouselEnabled, !slides.isEmpty {
                    let safeIdx = min(max(0, slideIndex), slides.count - 1)
                    let slide = slides[safeIdx]
                    HStack(spacing: 14) {
                        Button {
                            if let rid = slide.releaseId, let rel = CatalogData.release(for: rid) {
                                onOpenRelease(rel)
                            } else {
                                store.secondaryDestination = .profile
                            }
                        } label: {
                            Group {
                                if !slide.localImagePath.isEmpty, let img = UIImage(contentsOfFile: slide.localImagePath) {
                                    Image(uiImage: img).resizable().scaledToFill()
                                } else {
                                    SquareCoverImage(assetName: slide.coverAssetName, size: 88, coverUrl: slide.remoteUrl)
                                }
                            }
                            .frame(width: 88, height: 88)
                            .clipped()
                        }
                        .buttonStyle(.plain)

                        VStack(alignment: .leading, spacing: 4) {
                            Text(strings.homeCarouselTitle)
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(palette.primary)
                            Text(slide.title)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(palette.text)
                                .lineLimit(1)
                            if !slide.subtitle.isEmpty {
                                Text(slide.subtitle)
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                                    .lineLimit(1)
                            }
                            HStack(spacing: 12) {
                                if slides.count > 1 {
                                    Button("\(safeIdx + 1)/\(slides.count) · \(strings.homeCarouselNext)") {
                                        slideIndex = (safeIdx + 1) % slides.count
                                    }
                                    .font(.caption)
                                    .foregroundStyle(palette.primary)
                                }
                                Button(strings.homeCarouselManage) {
                                    store.secondaryDestination = .profile
                                }
                                .font(.caption)
                                .foregroundStyle(palette.primary)
                            }
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(14)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .task(id: phase == .active && slides.count > 1 ? safeIdx : -1) {
                        guard phase == .active, slides.count > 1 else { return }
                        do { try await Task.sleep(for: .milliseconds(HomeCarouselTools.rotateIntervalMs)) } catch { return }
                        slideIndex = (safeIdx + 1) % slides.count
                    }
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

                quoteCard

                // Featured releases with 3-tier hierarchy
                VStack(alignment: .leading, spacing: 10) {
                    Text(strings.featuredReleases)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)

                    ScrollView(.horizontal, showsIndicators: false) {
                        LazyHStack(spacing: 12) {
                            ForEach(CatalogData.releases) { release in releaseTile(release) }
                        }
                    }
                }
                .sheet(item: $preview) { release in
                    GeometryReader { proxy in
                        VStack(spacing: 14) {
                            SquareCoverImage(assetName: release.coverAssetName,
                                size: min(proxy.size.width - 32, max(1, proxy.size.height - 130)), coverUrl: release.coverUrl)
                            Text(release.title).lineLimit(2).foregroundStyle(palette.text)
                            Button(strings.doneAction) { preview = nil }.tint(palette.primary)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(palette.background.ignoresSafeArea())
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
