import SwiftUI
import UniformTypeIdentifiers
import YorushikaCore

private struct BackupDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    let data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let bytes = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        data = bytes
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: data) }
}

struct BackupPanel: View {
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    @State private var document: BackupDocument?
    @State private var exporting = false
    @State private var importing = false
    @State private var applyTheme = false
    @State private var feedback = ""
    @State private var preview: MobileBackup.Plan?

    private var issue: URL? {
        var components = URLComponents(string: "https://github.com/Asuka-deer715/yorushika-player/issues/new")
        let body = "Yorushika Player 0.1.8 · iOS \(UIDevice.current.systemVersion)\nTheme \(store.themePreset.rawValue)\nScene \(store.playbackScene.rawValue)\n\n"
        components?.queryItems = [URLQueryItem(name: "body", value: body)]
        return components?.url
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(strings.portableBackup).font(.headline)
            Text(strings.backupHint).font(.caption)
            HStack {
                Button(strings.exportBackup) {
                    let backup = MobileBackup(tracks: store.tracks, playlists: store.playlists, bookmarks: store.bookmarks,
                        favorites: store.favoriteReleaseIds, theme: store.themePreset, lyrics: store.lyricsByTrackId)
                    guard let data = try? JSONEncoder().encode(backup), data.count <= MobileBackup.maxBytes else {
                        feedback = strings.exportBackup + " ×"
                        return
                    }
                    document = BackupDocument(data: data)
                    exporting = true
                }
                Button(strings.importBackup) { importing = true }
            }.buttonStyle(.bordered)
            if !feedback.isEmpty { Text(feedback).font(.caption) }
            if let plan = preview {
                Text(strings.backupMatches + " \(plan.matched)/\(plan.total)")
                Text(strings.tabPlaylists + " \(plan.lists.count) · " + strings.bookmarksTitle + " \(plan.marks.count)")
                if plan.theme != nil { Toggle(strings.applyAppearance, isOn: $applyTheme) }
                HStack {
                    Button(strings.importBackup) {
                        store.mergeBackup(plan, applyTheme: applyTheme)
                        preview = nil
                        feedback = strings.importBackup + " ✓"
                    }
                    Button(strings.cancel) { preview = nil }
                }.buttonStyle(.bordered)
            }
            if let issue { Link(strings.reportIssue + " ↗", destination: issue) }
        }
        .fileExporter(isPresented: $exporting, document: document, contentType: .json, defaultFilename: "yorushika-mobile.json") { result in
            switch result {
            case .success: feedback = strings.exportBackup + " ✓"
            case .failure: feedback = strings.exportBackup + " ×"
            }
            document = nil
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in
            preview = nil
            applyTheme = false
            feedback = ""
            do {
                let url = try result.get()
                let access = url.startAccessingSecurityScopedResource()
                defer { if access { url.stopAccessingSecurityScopedResource() } }
                let file = try FileHandle(forReadingFrom: url)
                defer { try? file.close() }
                let data = try file.read(upToCount: MobileBackup.maxBytes + 1) ?? Data()
                preview = try MobileBackup.preview(data, library: store.tracks, playlists: store.playlists, bookmarks: store.bookmarks)
            } catch { feedback = strings.invalidBackup }
        }
    }
}
