import SwiftUI
import YorushikaCore

struct BookmarksView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onBack: () -> Void
    @State private var cardInput: CardInput?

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
                    Text(strings.bookmarksTitle)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                }

                if store.bookmarks.isEmpty {
                    Text(strings.bookmarksEmptyHint)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .padding(20)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                } else {
                    ForEach(store.bookmarks) { bookmark in
                        HStack(alignment: .top, spacing: 10) {
                            Button {
                                store.playFromBookmark(bookmark)
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text("「\(bookmark.lineText)」")
                                        .font(.system(.subheadline, design: .serif))
                                        .foregroundStyle(palette.text)
                                    Text("\(bookmark.trackTitle) · \(bookmark.artist)")
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .buttonStyle(.plain)

                            Button {
                                let track=store.tracks.first{$0.id==bookmark.trackId}
                                let release=CatalogData.release(for:track?.releaseId)
                                cardInput=CardInput(id:bookmark.trackId,title:bookmark.trackTitle,artist:bookmark.artist,
                                    excerpt:bookmark.lineText,fullText:track.flatMap{store.loadLyrics(for:$0)}?.lines.map(\.text).joined(separator:"\n"),
                                    coverURL:track?.coverUrl,coverAsset:release?.coverAssetName)
                            } label:{Image(systemName:"square.and.arrow.up").foregroundStyle(palette.primary)}
                            .accessibilityLabel(strings.studio.studio)
                            Button {
                                store.deleteBookmark(bookmark.id)
                            } label: {
                                Image(systemName: "trash")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(14)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                }
            }
            .padding(18)
        }.sheet(item:$cardInput){CardStudio(input:$0)}
    }
}
