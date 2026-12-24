import SwiftUI
import UIKit
import YorushikaCore

struct ProfileView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onPickAvatar: () -> Void
    let onPickHomeCovers: () -> Void

    @State private var editingName = false
    @State private var nameDraft = ""
    @State private var carouselExpanded = false
    @State private var bandProgress: CollectionProgress?

    private var avatarUIImage: UIImage? {
        guard !store.userAvatarPath.isEmpty else { return nil }
        return UIImage(contentsOfFile: store.userAvatarPath)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Button(action: onBack) {
                        Image(systemName: "chevron.left")
                            .font(.headline)
                            .foregroundStyle(palette.text)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    Text(strings.profileTitle)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                }

                // Avatar & display name
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 14) {
                        Button(action: onPickAvatar) {
                            Group {
                                if let img = avatarUIImage {
                                    Image(uiImage: img).resizable().scaledToFill()
                                } else {
                                    Image("ic_elma").resizable().scaledToFill()
                                }
                            }
                            .frame(width: 68, height: 68)
                            .clipShape(Circle())
                        }
                        .buttonStyle(.plain)

                        VStack(alignment: .leading, spacing: 4) {
                            HStack(spacing: 6) {
                                Text(store.userDisplayName)
                                    .font(.title3.bold())
                                    .foregroundStyle(palette.text)
                                    .lineLimit(1)
                                Button {
                                    nameDraft = store.userDisplayName
                                    editingName = true
                                } label: {
                                    Image(systemName: "pencil")
                                        .font(.caption)
                                        .foregroundStyle(palette.primary)
                                }
                                .buttonStyle(.plain)
                            }
                            Text("\(store.tracks.count) \(strings.unitTracks) · \(store.likedTracks.count) \(strings.favorites) · \(store.playlists.count) \(strings.tabPlaylists)")
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                        }
                        Spacer()
                    }
                    HStack(spacing: 10) {
                        Button(strings.changeAvatarAction, action: onPickAvatar)
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                            .buttonStyle(.plain)
                        if !store.userAvatarPath.isEmpty {
                            Button(strings.resetAvatarAction) {
                                store.resetUserAvatar()
                            }
                            .font(.caption.weight(.medium))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                            .foregroundStyle(palette.text)
                            .buttonStyle(.plain)
                        }
                    }
                    }
                    .transition(.opacity.combined(with: .move(edge: .top)))
                    }
                }
                .padding(16)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 18))

                // Personal stats & quick jumps
                VStack(spacing: 10) {
                    HStack(spacing: 10) {
                        statBox(
                            label: strings.collectionScopeBand,
                            value: bandProgress.map { "\($0.collected)/\($0.total)" } ?? "..."
                        )
                        statBox(
                            label: strings.storyTimeline,
                            value: "\(store.unlockedChapterIds.count)/10"
                        )
                        statBox(
                            label: strings.bookmarksTitle,
                            value: "\(store.bookmarks.count)"
                        )
                    }
                    HStack(spacing: 10) {
                        Button {
                            store.secondaryDestination = .bookmarks
                        } label: {
                            Text(strings.bookmarksTitle)
                                .font(.caption.weight(.medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 9)
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                        Button {
                            store.secondaryDestination = .online
                        } label: {
                            Text("\(strings.onlineLinksTitle) (\(store.savedOnlineLinks.count))")
                                .font(.caption.weight(.medium))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 9)
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(16)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 18))

                // 首页封面轮播管理（默认折叠成一行摘要，点击平滑下拉展开）
                let officialCount = HomeCarouselTools.officialFeaturedReleaseIds.filter { !store.hiddenHomeCoverIds.contains($0) }.count
                let totalCarouselCount = officialCount + store.customHomeCovers.count
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 8) {
                        Button {
                            withAnimation(.easeInOut(duration: 0.28)) {
                                carouselExpanded.toggle()
                            }
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(strings.homeCarouselTitle)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(palette.text)
                                Text("已选 \(totalCarouselCount) 张 · \(carouselExpanded ? "点击收起" : "点击管理封面")")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)

                        Toggle("", isOn: Binding(
                            get: { store.homeCoverCarouselEnabled },
                            set: { store.setHomeCoverCarouselEnabled($0) }
                        ))
                        .labelsHidden()
                        .tint(palette.primary)

                        Button {
                            withAnimation(.easeInOut(duration: 0.28)) {
                                carouselExpanded.toggle()
                            }
                        } label: {
                            Image(systemName: "chevron.down")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.muted)
                                .rotationEffect(.degrees(carouselExpanded ? 180 : 0))
                                .frame(width: 24, height: 24)
                        }
                        .buttonStyle(.plain)
                    }

                    if carouselExpanded {
                    VStack(alignment: .leading, spacing: 12) {
                    Divider().overlay(palette.outline.opacity(0.32))
                    HStack(spacing: 10) {
                        Button(action: onPickHomeCovers) {
                            Label(strings.homeCarouselAddPhoto, systemImage: "photo.badge.plus")
                                .font(.caption.weight(.semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(palette.primary)
                                .foregroundStyle(palette.onPrimary)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                        .disabled(store.customHomeCovers.count >= HomeCarouselTools.maxCustomCovers)

                        Button {
                            store.resetHomeCovers()
                        } label: {
                            Label(strings.homeCarouselReset, systemImage: "arrow.counterclockwise")
                                .font(.caption.weight(.medium))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                .foregroundStyle(palette.text)
                        }
                        .buttonStyle(.plain)
                    }

                    if !store.customHomeCovers.isEmpty {
                        Divider().overlay(palette.outline.opacity(0.4))
                        ForEach(Array(store.customHomeCovers.enumerated()), id: \.element.id) { idx, cover in
                            HStack(spacing: 10) {
                                Group {
                                    if let img = UIImage(contentsOfFile: cover.imagePath) {
                                        Image(uiImage: img).resizable().scaledToFill()
                                    } else {
                                        Rectangle().fill(palette.surfaceVariant)
                                    }
                                }
                                .frame(width: 44, height: 44)
                                .clipped()

                                Text(cover.title.isEmpty ? strings.customCoverLabel(idx + 1) : cover.title)
                                    .font(.subheadline)
                                    .foregroundStyle(palette.text)
                                    .lineLimit(1)
                                Spacer()
                                Button { store.moveCustomHomeCover(cover.id, delta: -1) } label: {
                                    Image(systemName: "arrow.up")
                                }
                                .disabled(idx == 0)
                                Button { store.moveCustomHomeCover(cover.id, delta: 1) } label: {
                                    Image(systemName: "arrow.down")
                                }
                                .disabled(idx == store.customHomeCovers.count - 1)
                                Button(role: .destructive) {
                                    store.removeCustomHomeCover(cover.id)
                                } label: {
                                    Image(systemName: "trash")
                                }
                            }
                        }
                    }

                    Divider().overlay(palette.outline.opacity(0.4))
                    ForEach(HomeCarouselTools.officialFeaturedReleaseIds, id: \.self) { releaseId in
                        if let rel = CatalogData.release(for: releaseId) {
                            let shown = !store.hiddenHomeCoverIds.contains(releaseId)
                            Button {
                                store.toggleOfficialHomeCover(releaseId)
                            } label: {
                                HStack(spacing: 10) {
                                    SquareCoverImage(assetName: rel.coverAssetName, size: 40, coverUrl: rel.coverUrl)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(rel.title)
                                            .font(.subheadline)
                                            .foregroundStyle(palette.text)
                                            .lineLimit(1)
                                        Text("\(rel.releaseDate) · \(strings.officialCoverTag)")
                                            .font(.caption2)
                                            .foregroundStyle(palette.muted)
                                    }
                                    Spacer()
                                    Image(systemName: shown ? "checkmark.square.fill" : "square")
                                        .foregroundStyle(shown ? palette.primary : palette.muted)
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    }
                    .transition(.opacity.combined(with: .move(edge: .top)))
                    }
                }
                .padding(16)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 18))
            }
            .padding(18)
        }
        .foregroundStyle(palette.text)
        .tint(palette.primary)
        .background(palette.background.ignoresSafeArea())
        .alert(strings.editNicknameTitle, isPresented: $editingName) {
            TextField(strings.editNicknameTitle, text: $nameDraft)
            Button(strings.saveAction) { store.setUserDisplayName(nameDraft) }
                .disabled(nameDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            Button(strings.cancel, role: .cancel) {}
        }
        .task(id: store.tracks.count) {
            let tracks = store.tracks
            let missing = store.missingTrackIds
            let assignments = store.manualCatalogAssignments
            let exclusions = store.catalogExclusions
            bandProgress = await Task.detached(priority: .utility) {
                LibraryTools.collectionProgress(
                    tracks,
                    scope: .band,
                    missingIds: missing,
                    manualAssignments: assignments,
                    exclusions: exclusions
                )
            }.value
        }
    }

    private func statBox(label: String, value: String) -> some View {
        VStack(spacing: 4) {
            Text(value)
                .font(.headline)
                .foregroundStyle(palette.primary)
            Text(label)
                .font(.caption2)
                .foregroundStyle(palette.muted)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 10)
        .background(palette.background.opacity(0.6))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }
}
