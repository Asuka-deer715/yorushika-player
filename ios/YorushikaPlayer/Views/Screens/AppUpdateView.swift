import SwiftUI
import YorushikaCore

struct AppUpdateView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    @State private var pending: ReleaseInfo?
    @State private var showConfirmation = false
    @State private var status = ""
    @State private var package: URL?
    @State private var work: Task<Void, Never>?
    private var labels: StudioStrings { strings.studio }
    private var current: String { Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "" }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Button(labels.checkUpdate) { check() }.disabled(work != nil)
            Text("v\(current)  ·  \(status.isEmpty ? "iOS / iPadOS" : status)")
                .font(.caption).foregroundStyle(palette.muted)
            if let package {
                ShareLink(item: package) { Label(labels.shareUpdate, systemImage: "square.and.arrow.up") }
                Text(labels.ipaNotice).font(.caption)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .confirmationDialog(labels.latest + " · " + (pending?.version ?? ""), isPresented: $showConfirmation,
                            titleVisibility: .visible, presenting: pending) { release in
            Button(labels.downloadUpdate) { download(release) }
            Button(strings.cancel, role: .cancel) {}
        } message: { release in
            Text("\(release.name) · \(ByteCountFormatter.string(fromByteCount: release.size, countStyle: .file))\n\(release.publishedAt)\n\(labels.ipaNotice)")
        }
        .onDisappear { work?.cancel() }
    }

    private func check() {
        guard work == nil else { return }
        status = labels.checkingUpdate
        work = Task { @MainActor in
            defer { work = nil }
            do {
                let info = try await ReleaseChecker.latestRelease()
                try Task.checkCancellation()
                guard ReleaseChecker.isNewer(info.version, than: current) else {
                    status = labels.upToDate
                    return
                }
                status = labels.latest + " · " + info.version
                pending = info
                showConfirmation = true
            } catch ReleaseChecker.Failure.noPackage { status = labels.noPackage }
            catch { status = Task.isCancelled ? "" : labels.updateFailed }
        }
    }

    private func download(_ release: ReleaseInfo) {
        guard work == nil else { return }
        status = labels.downloadingUpdate
        work = Task { @MainActor in
            defer { work = nil }
            do {
                let url = try await ReleaseChecker.download(release)
                if let package { try? FileManager.default.removeItem(at: package) }
                package = url
                status = release.name
            } catch { status = Task.isCancelled ? "" : labels.downloadFailed }
        }
    }
}
