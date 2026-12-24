import Foundation
import UIKit
import YorushikaCore

public struct ScannedAudioFile: Sendable {
    public let relativePath: String
    public let displayName: String
    public let url: URL
    public let bookmarkData: Data?
}

public struct FolderScanOutcome: Sendable {
    public let files: [ScannedAudioFile]
    public let failedFolders: [String]
}

enum FolderScanner {
    /// Wave 3B-1 (B04): Iterative recursive directory scan skipping symlinks, natural-sorted, fault-tolerant per subfolder.
    static func scanFolder(rootURL: URL) -> FolderScanOutcome {
        let scoped = rootURL.startAccessingSecurityScopedResource()
        defer { if scoped { rootURL.stopAccessingSecurityScopedResource() } }

        var stack: [(url: URL, prefix: String)] = [(rootURL, "")]
        var visited = Set<String>()
        var collected: [ScannedAudioFile] = []
        var failures: [String] = []
        let fm = FileManager.default

        while let (dir, prefix) = stack.popLast() {
            let canonical = dir.resolvingSymlinksInPath().path
            guard visited.insert(canonical).inserted else { continue }
            do {
                let items = try fm.contentsOfDirectory(
                    at: dir,
                    includingPropertiesForKeys: [.isDirectoryKey, .isSymbolicLinkKey, .isRegularFileKey],
                    options: [.skipsHiddenFiles]
                )
                for item in items {
                    let vals = try? item.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey, .isRegularFileKey])
                    if vals?.isSymbolicLink == true { continue }
                    let name = item.lastPathComponent
                    let rel = prefix.isEmpty ? name : "\(prefix)/\(name)"
                    if vals?.isDirectory == true {
                        stack.append((item, rel))
                    } else if FolderScannerTools.isSupportedAudioFile(name) {
                        let bookmark = try? item.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
                        collected.append(ScannedAudioFile(relativePath: rel, displayName: name, url: item, bookmarkData: bookmark))
                    }
                }
            } catch {
                failures.append(prefix.isEmpty ? rootURL.lastPathComponent : prefix)
            }
        }

        collected.sort { FolderScannerTools.naturalCompare($0.relativePath, $1.relativePath) == .orderedAscending }
        return FolderScanOutcome(files: collected, failedFolders: failures)
    }

    /// Wave 3B-2 (A11/A04): Center-crops a picked image to 1:1 square JPEG inside app support storage.
    static func saveCroppedSquareImage(from sourceURL: URL, directory: URL, fileName: String, maxSizePx: CGFloat = 512) -> String? {
        let scoped = sourceURL.startAccessingSecurityScopedResource()
        defer { if scoped { sourceURL.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: sourceURL), let image = UIImage(data: data) else { return nil }
        let side = min(image.size.width, image.size.height)
        guard side > 0 else { return nil }
        let targetSide = min(side, maxSizePx)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: targetSide, height: targetSide), format: format)
        let rendered = renderer.image { _ in
            let scale = targetSide / side
            let drawW = image.size.width * scale
            let drawH = image.size.height * scale
            let dx = (targetSide - drawW) / 2
            let dy = (targetSide - drawH) / 2
            image.draw(in: CGRect(x: dx, y: dy, width: drawW, height: drawH))
        }
        guard let jpeg = rendered.jpegData(compressionQuality: 0.9) else { return nil }
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let dest = directory.appendingPathComponent(fileName)
        do {
            try jpeg.write(to: dest, options: [.atomic])
            return dest.path
        } catch {
            return nil
        }
    }
}
