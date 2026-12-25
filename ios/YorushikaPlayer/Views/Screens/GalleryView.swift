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

    /// 清洗画廊标题：去除【配信】/ Digital Single / 【Blu-ray & DVD】等冗长前缀，优先提取书名号内的干净作品名
    private func cleanGalleryCaption(_ raw: String) -> String {
        if let start = raw.firstIndex(of: "「"), let end = raw.firstIndex(of: "」"), start < end {
            let inner = raw[raw.index(after: start)..<end].trimmingCharacters(in: .whitespacesAndNewlines)
            if !inner.isEmpty { return inner }
        }
        return raw
            .replacingOccurrences(of: "^【[^】]+】\\s*", with: "", options: .regularExpression)
            .replacingOccurrences(of: "^(Digital Single|LIVE|Album|Single|EP)\\s*", with: "", options: [.regularExpression, .caseInsensitive])
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func cleanGalleryTag(_ rawTitle: String, _ rawSubtitle: String) -> String {
        let lowerTitle = rawTitle.lowercased()
        if lowerTitle.contains("blu-ray") || lowerTitle.contains("dvd") || lowerTitle.contains("live") { return "LIVE" }
        if lowerTitle.contains("digital single") || rawTitle.contains("配信") { return "Single" }
        if rawSubtitle.lowercased().contains("yorushika.com") || rawSubtitle.lowercased().contains("official artwork") { return "" }
        return rawSubtitle.trimmingCharacters(in: .whitespacesAndNewlines)
    }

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
        let items = visibleItems
        let ratios: [CGFloat] = [1.0, 0.84, 1.12, 0.94, 1.0, 0.88]
        // 拆分为左右两列营造小红书风格错落双列瀑布流
        let leftColumn = items.enumerated().filter { $0.offset % 2 == 0 }
        let rightColumn = items.enumerated().filter { $0.offset % 2 == 1 }

        VStack(spacing: 0) {
            // 顶部收口区：主标题 + 右侧紧凑「+ 添加」胶囊钮
            HStack {
                Button(action: onBack) {
                    Image(systemName: "chevron.left")
                        .font(.headline)
                        .foregroundStyle(palette.text)
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)
                Text(strings.galleryTitle)
                    .font(.system(size: 24, weight: .bold))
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
            .padding(.top, 10)
            .padding(.bottom, 4)

            // 无边框下划线分类 Tab（对齐 Android 版）
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 20) {
                    ForEach(GalleryRoom.allCases) { room in
                        let selected = activeRoom == room
                        Button {
                            withAnimation(.easeInOut(duration: 0.16)) { activeRoom = room }
                        } label: {
                            VStack(spacing: 0) {
                                Text("\(strings.label(for: room)) \(roomCount(room))")
                                    .font(.subheadline.weight(selected ? .semibold : .regular))
                                    .foregroundStyle(selected ? palette.text : palette.muted.opacity(0.8))
                                    .padding(.vertical, 10)
                                RoundedRectangle(cornerRadius: 1)
                                    .fill(selected ? palette.primary : .clear)
                                    .frame(width: selected ? 22 : 0, height: 2)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 16)
            }
            Divider()
                .overlay(palette.outline.opacity(0.35))

            ScrollView {
                if items.isEmpty {
                    Text(strings.galleryEmptyRoomHint)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(24)
                        .background(palette.surface.opacity(0.6), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .padding(14)
                } else {
                    HStack(alignment: .top, spacing: 10) {
                        LazyVStack(spacing: 12) {
                            ForEach(leftColumn, id: \.element.id) { idx, item in
                                galleryWaterfallCard(item: item, ratio: ratios[idx % ratios.count])
                            }
                        }
                        LazyVStack(spacing: 12) {
                            ForEach(rightColumn, id: \.element.id) { idx, item in
                                galleryWaterfallCard(item: item, ratio: ratios[idx % ratios.count])
                            }
                        }
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 12)
                    .padding(.bottom, 16)
                }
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

    /// 小红书风格极简无灰底框画廊卡片：圆角阴影图片 + 右上角悬浮半透明收藏圆钮 + 底部干净标题与轻量标签
    @ViewBuilder
    private func galleryWaterfallCard(item: GalleryItem, ratio: CGFloat) -> some View {
        let isUserPhoto = item.room == .fanart || item.localImagePath != nil
        let cleanTitle = cleanGalleryCaption(item.title)
        let tag = cleanGalleryTag(item.title, item.credit.isEmpty ? item.subtitle : item.credit)
        VStack(alignment: .leading, spacing: 6) {
            ZStack(alignment: .topTrailing) {
                Button {
                    lightboxItemId = item.id
                } label: {
                    Color.clear
                        .aspectRatio(ratio, contentMode: .fit)
                        .overlay {
                            SquareCoverImage(
                                assetName: item.coverAssetName,
                                size: 0,
                                coverUrl: item.remoteUrl,
                                localImagePath: item.localImagePath
                            )
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .shadow(color: .black.opacity(0.14), radius: 5, y: 2)
                }
                .buttonStyle(.plain)

                Button {
                    store.toggleGalleryFavorite(item.id)
                } label: {
                    Image(systemName: item.favorite ? "heart.fill" : "heart")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(width: 28, height: 28)
                        .background(item.favorite ? palette.primary : Color(hex: 0x182026).opacity(0.55), in: Circle())
                }
                .buttonStyle(.plain)
                .padding(8)
            }

            HStack(spacing: 4) {
                Text(cleanTitle)
                    .font(.system(size: 13.5, weight: .medium))
                    .foregroundStyle(palette.text)
                    .lineLimit(1)
                Spacer(minLength: 2)
                if !tag.isEmpty && !isUserPhoto {
                    Text(tag)
                        .font(.system(size: 10.5))
                        .foregroundStyle(palette.muted.opacity(0.72))
                        .lineLimit(1)
                }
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
                            .frame(width: 22, height: 22)
                    }
                }
            }
            .padding(.horizontal, 2)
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
