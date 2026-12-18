import SwiftUI
import YorushikaCore

struct BookmarksView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    let onBack: () -> Void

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
        }
    }
}
