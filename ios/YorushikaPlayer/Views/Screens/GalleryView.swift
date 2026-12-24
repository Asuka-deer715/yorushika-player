import SwiftUI
import YorushikaCore

struct GalleryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onBack: () -> Void
    let onImportImages: () -> Void
    let onOpenRelease: (String) -> Void

    @State private var activeRoom: GalleryRoom = .officialCovers
    @State private var lightboxItemId: String?
    @State private var renamingItem: GalleryItem?
    @State private var renameDraft: String = ""
    @State private var deletingItem: GalleryItem?

    private var visibleItems: [GalleryItem] {
        switch activeRoom {
        case .favorites:
            return store.galleryItems.filter(\.favorite)
        case .fanart:
            return store.galleryItems.filter { $0.room == .fanart || $0.localImagePath != nil }
        default:
            return store.galleryItems.filter { $0.room == activeRoom }
        }
    }

    private func roomCount(_ room: GalleryRoom) -> Int {
        switch room {
        case .favorites: return store.galleryItems.filter(\.favorite).count
        case .fanart: return store.galleryItems.filter { $0.room == .fanart || $0.localImagePath != nil }.count
        default: return store.galleryItems.filter { $0.room == room }.count
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            // Pinned top header
            HStack {
                Button(action: onBack) {
                    Image(systemName: "chevron.left")
                        .font(.headline)
                        .foregroundStyle(palette.text)
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)
                Text(strings.galleryTitle)
                    .font(.system(.title3).weight(.bold))
                    .foregroundStyle(palette.text)
                Spacer()
                Button(action: onImportImages) {
                    Label(strings.galleryAddImage, systemImage: "plus")
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .background(palette.primary)
                        .foregroundStyle(palette.onPrimary)
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)

            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    // 5 Museum Room tabs
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(GalleryRoom.allCases) { room in
                                let selected = activeRoom == room
                                Button {
                                    activeRoom = room
                                } label: {
                                    Text("\(strings.label(for: room)) (\(roomCount(room)))")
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

                    if visibleItems.isEmpty {
                        Text(strings.galleryEmptyRoomHint)
                            .font(.subheadline)
                            .foregroundStyle(palette.muted)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(20)
                            .background(palette.surface)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    } else {
                        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                            ForEach(visibleItems) { item in
                                let isUserPhoto = item.room == .fanart || item.localImagePath != nil
                                VStack(alignment: .leading, spacing: 6) {
                                    Button {
                                        lightboxItemId = item.id
                                    } label: {
                                        SquareCoverImage(
                                            assetName: item.coverAssetName,
                                            size: 154,
                                            coverUrl: item.remoteUrl,
                                            localImagePath: item.localImagePath
                                        )
                                        .frame(maxWidth: .infinity)
                                    }
                                    .buttonStyle(.plain)

                                    HStack(alignment: .top, spacing: 4) {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(item.title)
                                                .font(.caption.weight(.semibold))
                                                .foregroundStyle(palette.text.opacity(0.88))
                                                .lineLimit(1)
                                            Text(item.subtitle)
                                                .font(.caption2)
                                                .foregroundStyle(palette.muted)
                                                .lineLimit(1)
                                        }
                                        Spacer(minLength: 2)
                                        Button {
                                            store.toggleGalleryFavorite(item.id)
                                        } label: {
                                            Image(systemName: item.favorite ? "heart.fill" : "heart")
                                                .font(.caption)
                                                .foregroundStyle(item.favorite ? palette.primary : palette.muted)
                                        }
                                        .buttonStyle(.plain)

                                        if isUserPhoto {
                                            Menu {
                                                Button(strings.galleryRenameTitle) {
                                                    renameDraft = item.title
                                                    renamingItem = item
                                                }
                                                Button(strings.galleryDeleteAction, role: .destructive) {
                                                    deletingItem = item
                                                }
                                            } label: {
                                                Image(systemName: "ellipsis")
                                                    .font(.caption)
                                                    .foregroundStyle(palette.muted)
                                                    .frame(width: 20, height: 20)
                                            }
                                        }
                                    }

                                    if let releaseId = item.releaseId {
                                        Button(strings.viewReleaseAction) {
                                            onOpenRelease(releaseId)
                                        }
                                        .font(.caption2.weight(.medium))
                                        .foregroundStyle(palette.primary)
                                        .buttonStyle(.plain)
                                    }
                                }
                                .padding(10)
                                .background(palette.surface)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            }
                        }
                    }
                }
                .padding(.horizontal, 18)
                .padding(.bottom, 24)
            }
        }
        .alert(strings.galleryRenameTitle, isPresented: Binding(
            get: { renamingItem != nil },
            set: { if !$0 { renamingItem = nil } }
        )) {
            TextField("", text: $renameDraft)
            Button(strings.cancel, role: .cancel) { renamingItem = nil }
            Button(strings.saveAction) {
                if let target = renamingItem {
                    store.renameGalleryItem(target.id, newTitle: renameDraft)
                }
                renamingItem = nil
            }
        }
        .alert(strings.galleryDeleteAction, isPresented: Binding(
            get: { deletingItem != nil },
            set: { if !$0 { deletingItem = nil } }
        )) {
            Button(strings.cancel, role: .cancel) { deletingItem = nil }
            Button(strings.confirmDelete, role: .destructive) {
                if let target = deletingItem {
                    store.deleteGalleryItem(target.id)
                }
                deletingItem = nil
            }
        } message: {
            Text(deletingItem?.title ?? "")
        }
        .fullScreenCover(isPresented: Binding(
            get: { lightboxItemId != nil },
            set: { if !$0 { lightboxItemId = nil } }
        )) {
            GazeLightboxView(
                items: visibleItems,
                currentItemId: $lightboxItemId,
                store: store,
                onOpenRelease: { releaseId in
                    lightboxItemId = nil
                    onOpenRelease(releaseId)
                }
            )
            .environment(\.yorushikaPalette, palette)
            .environment(\.yorushikaStrings, strings)
        }
    }
}

private struct GazeLightboxView: View {
    @Environment(\.accessibilityReduceMotion) private var reducedMotion
    @Environment(\.yorushikaStrings) private var strings
    let items: [GalleryItem]
    @Binding var currentItemId: String?
    let store: YorushikaAppStore
    let onOpenRelease: (String) -> Void

    private var currentIndex: Int {
        guard let id = currentItemId else { return 0 }
        return items.firstIndex(where: { $0.id == id }) ?? 0
    }

    var body: some View {
        ZStack {
            Color(hex: 0x0B0D10).ignoresSafeArea()
            if !items.isEmpty && currentIndex < items.count {
                let item = items[currentIndex]
                let playableSong = !item.linkedTrackTitle.isEmpty
                    ? item.linkedTrackTitle
                    : (item.releaseId != nil ? item.title : "")

                VStack(spacing: 14) {
                    // Top bar
                    HStack {
                        Text("\(currentIndex + 1) / \(items.count)")
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(Color.white.opacity(0.72))
                        Spacer()
                        Button {
                            store.toggleGalleryFavorite(item.id)
                        } label: {
                            Image(systemName: item.favorite ? "heart.fill" : "heart")
                                .font(.title3)
                                .foregroundStyle(item.favorite ? Color(hex: 0xE66A73) : .white)
                                .frame(width: 36, height: 36)
                        }
                        .buttonStyle(.plain)

                        Button {
                            currentItemId = nil
                        } label: {
                            Image(systemName: "xmark")
                                .font(.title3.weight(.semibold))
                                .foregroundStyle(.white)
                                .frame(width: 36, height: 36)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)

                    // Artwork canvas with Prev / Next chevrons
                    ZStack {
                        let motion = item.room == .fanart && store.themeEffectsEnabled && !store.creative.reduceMotion && !reducedMotion
                        TimelineView(.animation(minimumInterval: 0.1, paused: !motion)) { timeline in
                            let drift = motion ? sin(timeline.date.timeIntervalSinceReferenceDate * .pi / 22) : 0
                            SquareCoverImage(
                                assetName: item.coverAssetName,
                                size: 0,
                                coverUrl: item.remoteUrl,
                                localImagePath: item.localImagePath,
                                fitMode: true
                            )
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .scaleEffect(motion ? 1.06 : 1)
                            .offset(x: 12 * drift)
                            .clipped()
                        }
                        .padding(.horizontal, 16)

                        if items.count > 1 {
                            HStack {
                                Button {
                                    let prev = (currentIndex - 1 + items.count) % items.count
                                    currentItemId = items[prev].id
                                } label: {
                                    Image(systemName: "chevron.left")
                                        .font(.title3.weight(.semibold))
                                        .foregroundStyle(.white)
                                        .frame(width: 40, height: 40)
                                        .background(Color.black.opacity(0.45))
                                        .clipShape(Circle())
                                }
                                .buttonStyle(.plain)

                                Spacer()

                                Button {
                                    let next = (currentIndex + 1) % items.count
                                    currentItemId = items[next].id
                                } label: {
                                    Image(systemName: "chevron.right")
                                        .font(.title3.weight(.semibold))
                                        .foregroundStyle(.white)
                                        .frame(width: 40, height: 40)
                                        .background(Color.black.opacity(0.45))
                                        .clipShape(Circle())
                                }
                                .buttonStyle(.plain)
                            }
                            .padding(.horizontal, 12)
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                    // Museum placard + inline music playback (L08: listen without exiting!)
                    VStack(alignment: .leading, spacing: 8) {
                        Text(item.title)
                            .font(.headline.weight(.semibold))
                            .foregroundStyle(.white)
                        Text(item.subtitle)
                            .font(.caption)
                            .foregroundStyle(Color.white.opacity(0.72))
                        if !item.credit.isEmpty {
                            Text("\(strings.galleryOfficialSource)：\(item.credit)")
                                .font(.caption2)
                                .foregroundStyle(Color.white.opacity(0.58))
                        }

                        HStack(spacing: 10) {
                            if !playableSong.isEmpty {
                                Button {
                                    store.playSongByTitle(playableSong, releaseId: item.releaseId)
                                } label: {
                                    Label(strings.galleryPlayTrackHere, systemImage: "play.fill")
                                        .font(.caption.weight(.semibold))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 7)
                                        .background(Color.white)
                                        .foregroundStyle(Color.black)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                            if let releaseId = item.releaseId {
                                Button {
                                    onOpenRelease(releaseId)
                                } label: {
                                    Text(strings.viewReleaseAction)
                                        .font(.caption.weight(.medium))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 7)
                                        .overlay(Capsule().stroke(Color.white.opacity(0.35), lineWidth: 1))
                                        .foregroundStyle(.white)
                                }
                                .buttonStyle(.plain)
                            }
                            if !item.sourceUrl.isEmpty, let url = URL(string: item.sourceUrl) {
                                Link(strings.galleryOfficialSource, destination: url)
                                    .font(.caption2)
                                    .foregroundStyle(Color.white.opacity(0.7))
                            }
                        }

                        // Compact inline playback controls so user keeps listening while gazing
                        if let current = store.currentTrack {
                            HStack(spacing: 10) {
                                Image(systemName: "waveform")
                                    .font(.caption)
                                    .foregroundStyle(Color.white.opacity(0.75))
                                Text("\(current.title) · \(current.artist)")
                                    .font(.caption)
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                                Spacer()
                                Button {
                                    store.togglePlayPause()
                                } label: {
                                    Image(systemName: store.isPlaying ? "pause.fill" : "play.fill")
                                        .font(.subheadline)
                                        .foregroundStyle(.white)
                                        .frame(width: 30, height: 30)
                                }
                                .buttonStyle(.plain)
                                Button {
                                    store.skipNext()
                                } label: {
                                    Image(systemName: "forward.end.fill")
                                        .font(.caption)
                                        .foregroundStyle(.white)
                                        .frame(width: 30, height: 30)
                                }
                                .buttonStyle(.plain)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Color.white.opacity(0.1))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(16)
                    .background(Color.white.opacity(0.06))
                }
            }
        }
        .preferredColorScheme(.dark)
    }
}
