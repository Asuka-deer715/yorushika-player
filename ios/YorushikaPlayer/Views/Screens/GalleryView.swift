import SwiftUI
import YorushikaCore

struct GalleryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onBack: () -> Void
    let onOpenRelease: (String) -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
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
                }

                LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                    ForEach(store.galleryItems) { item in
                        VStack(alignment: .leading, spacing: 6) {
                            SquareCoverImage(assetName: item.coverAssetName, size: 156)
                                .frame(maxWidth: .infinity)
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(item.title)
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(palette.text.opacity(0.86))
                                        .lineLimit(1)
                                    Text(item.subtitle)
                                        .font(.caption2)
                                        .foregroundStyle(palette.muted)
                                        .lineLimit(1)
                                }
                                Spacer()
                                Button {
                                    store.toggleGalleryFavorite(item.id)
                                } label: {
                                    Image(systemName: item.favorite ? "heart.fill" : "heart")
                                        .font(.caption)
                                        .foregroundStyle(item.favorite ? palette.primary : palette.muted)
                                }
                                .buttonStyle(.plain)
                            }
                            if let releaseId = item.releaseId {
                                Button(strings.viewReleaseAction) {
                                    onOpenRelease(releaseId)
                                }
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(palette.primary)
                            }
                        }
                        .padding(10)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                }
            }
            .padding(18)
        }
    }
}
