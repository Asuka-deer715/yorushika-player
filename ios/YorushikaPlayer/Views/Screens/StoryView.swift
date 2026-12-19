import SwiftUI
import YorushikaCore

private enum StorySubTab: String, CaseIterable {
    case timeline
    case bookshelf
}

struct StoryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onOpenRelease: (String) -> Void

    @State private var subTab: StorySubTab = .timeline
    @State private var showResetConfirm = false
    @State private var bookshelfCategory: BookshelfCategory = .all
    @State private var bookshelfViewMode: BookshelfViewMode = .cards
    @State private var bookshelfQuery = ""
    @State private var selectedBook: BookshelfEntry?

    var body: some View {
        VStack(spacing: 0) {
            // Pinned top header
            HStack(spacing: 8) {
                Button(action: onBack) {
                    Image(systemName: "chevron.left")
                        .font(.headline)
                        .foregroundStyle(palette.text)
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)

                Picker("", selection: $subTab) {
                    Text(strings.storyTabTimeline).tag(StorySubTab.timeline)
                    Text(strings.storyTabBookshelf).tag(StorySubTab.bookshelf)
                }
                .pickerStyle(.segmented)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)

            HStack {
                Button(strings.studio.story){store.secondaryDestination = .personalStories}
                Button(strings.studio.interviews){store.secondaryDestination = .interviews}
            }.buttonStyle(.bordered).tint(palette.primary)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if subTab == .timeline {
                        timelineSection
                    } else {
                        bookshelfSection
                    }
                }
                .padding(.horizontal, 18)
                .padding(.bottom, 28)
            }
        }
        .alert(strings.storyResetConfirmTitle, isPresented: $showResetConfirm) {
            Button(strings.cancel, role: .cancel) {}
            Button(strings.storyResetProgress, role: .destructive) {
                store.resetStoryProgress()
            }
        } message: {
            Text(strings.storyResetConfirmBody)
        }
        .sheet(item: $selectedBook) { book in
            BookSpreadSheet(
                book: book,
                store: store,
                onOpenRelease: { releaseId in
                    selectedBook = nil
                    onOpenRelease(releaseId)
                },
                onClose: { selectedBook = nil }
            )
            .environment(\.yorushikaPalette, palette)
            .environment(\.yorushikaStrings, strings)
        }
    }

    @ViewBuilder
    private var timelineSection: some View {
        let unlockedCount = store.unlockedChapterIds.count
        let totalCount = StoryData.chapters.count

        // Progress + 451 Hidden Theme Banner + Controls
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text("\(unlockedCount) / \(totalCount) \(strings.unitChapters)")
                        .font(.headline.weight(.bold))
                        .foregroundStyle(palette.text)
                    Text(store.theme451Unlocked ? strings.storyTheme451UnlockedBadge : strings.storyTheme451LockedHint)
                        .font(.caption)
                        .foregroundStyle(store.theme451Unlocked ? palette.primary : palette.muted)
                }
                Spacer()
                if store.theme451Unlocked {
                    Image(systemName: "flame.fill")
                        .font(.title3)
                        .foregroundStyle(Color(hex: 0xE64A4F))
                }
            }

            HStack(spacing: 10) {
                Button {
                    store.skipStoryLock.toggle()
                } label: {
                    Text(store.skipStoryLock ? strings.storyAllUnlocked : strings.storyReadDirectly)
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(store.skipStoryLock ? palette.primary : palette.background)
                        .foregroundStyle(store.skipStoryLock ? palette.onPrimary : palette.primary)
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)

                if !store.unlockedChapterIds.isEmpty {
                    Button {
                        showResetConfirm = true
                    } label: {
                        Text(strings.storyResetProgress)
                            .font(.caption.weight(.medium))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                            .foregroundStyle(palette.muted)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(14)
        .background(palette.surface)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

        ForEach(StoryData.chapters) { chapter in
            let trulyUnlocked = store.unlockedChapterIds.contains(chapter.id)
            let visible = store.skipStoryLock || trulyUnlocked
            let stamp = store.storyUnlockRecords[chapter.id]

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(chapter.era)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(palette.primary)
                    Spacer()
                    Text(trulyUnlocked ? strings.storyUnlocked : (store.skipStoryLock ? strings.storyAllUnlocked : strings.storyLockedHint))
                        .font(.caption2)
                        .foregroundStyle(visible ? palette.primary : palette.muted)
                }
                Text(chapter.title)
                    .font(.system(.headline).weight(.semibold))
                    .foregroundStyle(palette.text)
                Text(chapter.subtitle)
                    .font(.caption)
                    .foregroundStyle(palette.muted)

                if let stamp {
                    Text("\(strings.storyUnlockedByPrefix)\(stamp.triggerSongTitle) · \(stamp.unlockedAt)")
                        .font(.caption2)
                        .foregroundStyle(palette.primary.opacity(0.9))
                }

                if visible {
                    Text(chapter.summary)
                        .font(.subheadline)
                        .foregroundStyle(palette.text.opacity(0.86))
                    if !chapter.additionalNote.isEmpty {
                        Text(chapter.additionalNote)
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    }
                    if !chapter.cautionNote.isEmpty {
                        Text(chapter.cautionNote)
                            .font(.caption2)
                            .foregroundStyle(palette.muted.opacity(0.85))
                            .padding(.vertical, 2)
                    }
                    Text(chapter.letterExcerpt)
                        .font(.system(.subheadline, design: .serif))
                        .foregroundStyle(palette.primary)
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.background)
                        .clipShape(RoundedRectangle(cornerRadius: 10))

                    // Trigger songs quick-play strip
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(chapter.keyTracks.prefix(4), id: \.self) { song in
                                Button {
                                    store.playSongByTitle(song, releaseId: chapter.releaseId)
                                } label: {
                                    Label(song, systemImage: "play.fill")
                                        .font(.caption2.weight(.medium))
                                        .padding(.horizontal, 9)
                                        .padding(.vertical, 5)
                                        .background(palette.background)
                                        .foregroundStyle(palette.text)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    HStack(spacing: 12) {
                        Button(strings.openReleaseAction) {
                            onOpenRelease(chapter.releaseId)
                        }
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(palette.primary)

                        Spacer()

                        ForEach(chapter.sourceLinks, id: \.url) { link in
                            if let url = URL(string: link.url) {
                                Link(link.label, destination: url)
                                    .font(.caption2)
                                    .foregroundStyle(palette.muted)
                            }
                        }
                    }
                } else {
                    Text(chapter.keyTracks.prefix(3).joined(separator: " / "))
                        .font(.caption)
                        .foregroundStyle(palette.muted)
                }
            }
            .padding(14)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
    }

    @ViewBuilder
    private var bookshelfSection: some View {
        let q = bookshelfQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let filtered = StoryData.bookshelfEntries.filter { entry in
            (bookshelfCategory == .all || entry.category == bookshelfCategory) &&
            (q.isEmpty ||
                entry.bookTitle.lowercased().contains(q) ||
                entry.originalTitle.lowercased().contains(q) ||
                entry.author.lowercased().contains(q) ||
                entry.songTitle.lowercased().contains(q))
        }

        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(strings.bookshelfSubtitle)
                    .font(.caption)
                    .foregroundStyle(palette.muted)
                Spacer()
                Picker("", selection: $bookshelfViewMode) {
                    Text(strings.bookshelfViewCards).tag(BookshelfViewMode.cards)
                    Text(strings.bookshelfViewSpines).tag(BookshelfViewMode.spines)
                }
                .pickerStyle(.segmented)
                .frame(width: 152)
            }

            HStack {
                Image(systemName: "magnifyingglass")
                    .foregroundStyle(palette.muted)
                TextField(strings.bookshelfSearchHint, text: $bookshelfQuery)
                    .textFieldStyle(.plain)
                    .font(.subheadline)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)
            .background(palette.surface)
            .clipShape(RoundedRectangle(cornerRadius: 12))

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(BookshelfCategory.allCases) { cat in
                        let sel = bookshelfCategory == cat
                        Button {
                            bookshelfCategory = cat
                        } label: {
                            Text(strings.label(for: cat))
                                .font(.caption.weight(.medium))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(sel ? palette.primary : palette.surface)
                                .foregroundStyle(sel ? palette.onPrimary : palette.text)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }

        if bookshelfViewMode == .spines {
            // Vertical book spines shelf (K10)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .bottom, spacing: 8) {
                    ForEach(filtered) { book in
                        let spineColor = Color(hexString: book.spineColorHex) ?? palette.primary
                        Button {
                            selectedBook = book
                        } label: {
                            VStack(spacing: 6) {
                                Text(book.no)
                                    .font(.system(size: 8, weight: .bold))
                                    .foregroundStyle(Color.white.opacity(0.8))
                                Spacer(minLength: 4)
                                Text(book.bookTitle)
                                    .font(.system(size: 12, weight: .semibold, design: .serif))
                                    .foregroundStyle(.white)
                                    .multilineTextAlignment(.center)
                                    .lineLimit(5)
                                Spacer(minLength: 4)
                                Text(book.songTitle)
                                    .font(.system(size: 9))
                                    .foregroundStyle(Color.white.opacity(0.88))
                                    .lineLimit(2)
                            }
                            .padding(.vertical, 12)
                            .padding(.horizontal, 6)
                            .frame(width: 68, height: 224)
                            .background(spineColor)
                            .clipShape(RoundedRectangle(cornerRadius: 6))
                            .shadow(color: .black.opacity(0.2), radius: 3, y: 2)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.vertical, 8)
            }
            RoundedRectangle(cornerRadius: 3)
                .fill(palette.primary.opacity(0.32))
                .frame(height: 8)
        } else {
            // Library cards view
            LazyVStack(spacing: 12) {
                ForEach(filtered) { book in
                    let spineColor = Color(hexString: book.spineColorHex) ?? palette.primary
                    Button {
                        selectedBook = book
                    } label: {
                        HStack(spacing: 12) {
                            Rectangle()
                                .fill(spineColor)
                                .frame(width: 6)
                                .clipShape(Capsule())
                            SquareCoverImage(assetName: "cover_magic_lantern", size: 68, coverUrl: book.coverUrl)
                            VStack(alignment: .leading, spacing: 4) {
                                Text("\(book.no) · \(book.author)")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(palette.primary)
                                Text(book.bookTitle)
                                    .font(.system(.subheadline, design: .serif).weight(.semibold))
                                    .foregroundStyle(palette.text)
                                    .lineLimit(1)
                                Text("\(book.songTitle) · 《\(book.albumTitle)》")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                                    .lineLimit(1)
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
    }
}

private struct BookSpreadSheet: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let book: BookshelfEntry
    let store: YorushikaAppStore
    let onOpenRelease: (String) -> Void
    let onClose: () -> Void

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack(alignment: .top, spacing: 14) {
                        SquareCoverImage(assetName: "cover_magic_lantern", size: 108, coverUrl: book.coverUrl)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(book.no)
                                .font(.caption.weight(.bold))
                                .foregroundStyle(palette.primary)
                            Text(book.bookTitle)
                                .font(.system(.title3, design: .serif).weight(.bold))
                                .foregroundStyle(palette.text)
                            Text(book.originalTitle)
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                            Text(book.author)
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(palette.text.opacity(0.85))
                            Text("\(book.songTitle) · 《\(book.albumTitle)》")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.primary)
                        }
                    }

                    Text(book.lyricExcerpt)
                        .font(.system(.subheadline, design: .serif))
                        .foregroundStyle(palette.primary)
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 12))

                    VStack(alignment: .leading, spacing: 6) {
                        Text(strings.bookshelfSynopsisTitle)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(palette.muted)
                        Text(book.synopsis)
                            .font(.subheadline)
                            .foregroundStyle(palette.text.opacity(0.88))
                            .lineSpacing(4)
                    }

                    HStack(spacing: 12) {
                        Button {
                            store.playSongByTitle(book.songTitle, releaseId: book.releaseId)
                            onClose()
                        } label: {
                            Label(strings.bookshelfListenSong, systemImage: "play.fill")
                                .font(.subheadline.weight(.semibold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .background(palette.primary)
                                .foregroundStyle(palette.onPrimary)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)

                        Button {
                            onOpenRelease(book.releaseId)
                        } label: {
                            Text(strings.bookshelfOpenRelease)
                                .font(.subheadline.weight(.semibold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 11)
                                .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(20)
            }
            .background(palette.background)
            .navigationTitle(book.bookTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(strings.doneAction) { onClose() }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}
