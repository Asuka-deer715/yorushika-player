import SwiftUI
import UniformTypeIdentifiers
import YorushikaCore

struct ShiftLineMenu: View {
    @Environment(\.yorushikaStrings) private var strings
    let onShift: (Double) -> Void
    var body: some View {
        Menu(strings.shiftFollowing) {
            Button("−0.5s") { onShift(-0.5) }
            Button("+0.5s") { onShift(0.5) }
        }
    }
}

struct LrcDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.plainText] }
    let data: Data
    let name: String

    init(_ lyrics: LyricsData, title: String?) {
        data = Data(LyricTiming.lrc(lyrics.lines, offset: lyrics.offsetSeconds).utf8)
        name = (title ?? "lyrics").replacingOccurrences(of: "/", with: "_") + ".lrc"
    }

    init(configuration: ReadConfiguration) throws {
        name = configuration.file.preferredFilename ?? "lyrics.lrc"
        data = configuration.file.regularFileContents ?? Data()
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

extension View {
    func lrcExporter(document: Binding<LrcDocument?>) -> some View {
        fileExporter(isPresented: Binding(get: { document.wrappedValue != nil }, set: {
            if !$0 { document.wrappedValue = nil }
        }), document: document.wrappedValue, contentType: .plainText, defaultFilename: document.wrappedValue?.name) { _ in
            document.wrappedValue = nil
        }
    }
}
