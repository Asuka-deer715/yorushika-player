import SwiftUI
import YorushikaCore

struct AtlasChapter: Decodable {
    struct Book: Decodable {
        let book, author, track, synopsis: String
    }
    let notes: [String: [String]]
    let books: [Book]
    let apple: URL?

    static let pages: [String: AtlasChapter] = {
        guard let url = Bundle.main.url(forResource: "song-atlas", withExtension: "json", subdirectory: "YorushikaAssets"),
              let data = try? Data(contentsOf: url) else { return [:] }
        return (try? JSONDecoder().decode([String: AtlasChapter].self, from: data)) ?? [:]
    }()

    func booksView(track: String) -> some View {
        ForEach(books.filter { $0.track == track }, id: \.book) { book in
            VStack(alignment: .leading, spacing: 5) {
                Text(book.book + " · " + book.author).font(.caption.bold())
                Text(book.synopsis).font(.caption).foregroundStyle(.secondary)
            }.padding(.vertical, 6)
        }
    }

    func details(track: String, language: AppLanguage) -> some View {
        let index = language == .ja ? 1 : language == .en ? 2 : 0
        return VStack(alignment: .leading, spacing: 4) {
            if let translations = notes[track], translations.indices.contains(index) {
                Text(translations[index]).font(.subheadline)
            }
            booksView(track: track)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(.bottom, 10)
    }
}
