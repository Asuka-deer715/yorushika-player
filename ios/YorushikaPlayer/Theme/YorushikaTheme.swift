import CryptoKit
import ImageIO
import SwiftUI
import UIKit
import YorushikaCore

public struct YorushikaPalette: Sendable {
    public let background: Color
    public let surface: Color
    public let surfaceVariant: Color
    public let primary: Color
    public let onPrimary: Color
    public let primaryContainer: Color
    public let text: Color
    public let muted: Color
    public let outline: Color
    public let colorScheme: ColorScheme

    public func withCustomColors(_ values:[String])->YorushikaPalette {
        guard values.count==6 else{return self}
        let data=values.compactMap{UInt64($0.trimmingCharacters(in:CharacterSet(charactersIn:"#")),radix:16)}
        guard data.count==6 else{return self}
        let c=data.map{Color(hex:UInt32($0 & 0xffffff))}
        let rgb = data[4]
        // 拆分 RGB 分量计算亮度，避免 Swift 在 Intel Runner 上类型推断超时
        let r = Double((rgb >> 16) & 0xFF)
        let g = Double((rgb >> 8) & 0xFF)
        let b = Double(rgb & 0xFF)
        let luma = r * 0.299 + g * 0.587 + b * 0.114
        let bright = luma > 150.0
        return YorushikaPalette(background:c[0],surface:c[1],surfaceVariant:c[1],primary:c[4],onPrimary:bright ? .black : .white,
            primaryContainer:c[1],text:c[2],muted:c[3],outline:c[5],colorScheme:colorScheme)
    }
    public static func forPreset(_ preset: ThemePreset) -> YorushikaPalette {
        switch preset {
        case .rainCappuccino:
            return YorushikaPalette(
                background: Color(hex: 0xF7F0E5),
                surface: Color(hex: 0xE5EEED),
                surfaceVariant: Color(hex: 0xD9E4E2),
                primary: Color(hex: 0x86563B),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xE7DCD3),
                text: Color(hex: 0x3E494B),
                muted: Color(hex: 0x646F6D),
                outline: Color(hex: 0xB8C8C5),
                colorScheme: .light
            )
        case .paperLight:
            return YorushikaPalette(
                background: Color(hex: 0xF5F5F1),
                surface: .white,
                surfaceVariant: Color(hex: 0xECEEE9),
                primary: Color(hex: 0x356D8B),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xDCE9EF),
                text: Color(hex: 0x202C35),
                muted: Color(hex: 0x65717B),
                outline: Color(hex: 0xDEDFD9),
                colorScheme: .light
            )
        case .charcoalDark:
            return YorushikaPalette(
                background: Color(hex: 0x1C1D20),
                surface: Color(hex: 0x26282C),
                surfaceVariant: Color(hex: 0x313338),
                primary: Color(hex: 0xC9B18B),
                onPrimary: Color(hex: 0x221D15),
                primaryContainer: Color(hex: 0x3A342B),
                text: Color(hex: 0xEEEAE3),
                muted: Color(hex: 0xB1B0AD),
                outline: Color(hex: 0x45474C),
                colorScheme: .dark
            )
        case .sakuraSpring:
            return YorushikaPalette(
                background: Color(hex: 0xE9DED8),
                surface: Color(hex: 0xD8C5C2),
                surfaceVariant: Color(hex: 0xE1D2CE),
                primary: Color(hex: 0x873B53),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xDFCDD0),
                text: Color(hex: 0x302D34),
                muted: Color(hex: 0x5F5558),
                outline: Color(hex: 0xA8908D),
                colorScheme: .light
            )
        case .moonlightDark:
            return YorushikaPalette(
                background: Color(hex: 0x192630),
                surface: Color(hex: 0x233540),
                surfaceVariant: Color(hex: 0x2C404D),
                primary: Color(hex: 0x97C8CF),
                onPrimary: Color(hex: 0x0E232B),
                primaryContainer: Color(hex: 0x2A414E),
                text: Color(hex: 0xE5ECEB),
                muted: Color(hex: 0xA8BBC3),
                outline: Color(hex: 0x405760),
                colorScheme: .dark
            )
        case .makeinu:
            return YorushikaPalette(
                background: Color(hex: 0xF2ECE2),
                surface: Color(hex: 0xE8DFD1),
                surfaceVariant: Color(hex: 0xE0D4C3),
                primary: Color(hex: 0xA66336),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xE8D8C6),
                text: Color(hex: 0x231C17),
                muted: Color(hex: 0x6E6054),
                outline: Color(hex: 0xD6C8B6),
                colorScheme: .light
            )
        case .manuscript:
            return YorushikaPalette(
                background: Color(hex: 0xDFD7D2),
                surface: Color(hex: 0xEBE4E0),
                surfaceVariant: Color(hex: 0xE2DAD5),
                primary: Color(hex: 0x8E4C5C),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xE4D5D7),
                text: Color(hex: 0x24272C),
                muted: Color(hex: 0x665C5D),
                outline: Color(hex: 0xB7A8A4),
                colorScheme: .light
            )
        case .tsuki:
            return YorushikaPalette(
                background: Color(hex: 0x0E1D42),
                surface: Color(hex: 0x152857),
                surfaceVariant: Color(hex: 0x1E356E),
                primary: Color(hex: 0xF3E4A2),
                onPrimary: Color(hex: 0x141D35),
                primaryContainer: Color(hex: 0x223970),
                text: Color(hex: 0xF4ECD4),
                muted: Color(hex: 0x9AB2DB),
                outline: Color(hex: 0x25407D),
                colorScheme: .dark
            )
        case .fire451:
            return YorushikaPalette(
                background: Color(hex: 0x120E0F),
                surface: Color(hex: 0x1D1618),
                surfaceVariant: Color(hex: 0x2A2023),
                primary: Color(hex: 0xE64A4F),
                onPrimary: .white,
                primaryContainer: Color(hex: 0x421C1E),
                text: Color(hex: 0xECE7DF),
                muted: Color(hex: 0xA39390),
                outline: Color(hex: 0x3B2B2E),
                colorScheme: .dark
            )
        }
    }
}

private struct PaletteKey: EnvironmentKey {
    static let defaultValue: YorushikaPalette = .forPreset(.rainCappuccino)
}

private struct StringsKey: EnvironmentKey {
    static let defaultValue: AppStrings = .forLanguage(.zhCN)
}

public extension EnvironmentValues {
    var yorushikaPalette: YorushikaPalette {
        get { self[PaletteKey.self] }
        set { self[PaletteKey.self] = newValue }
    }

    var yorushikaStrings: AppStrings {
        get { self[StringsKey.self] }
        set { self[StringsKey.self] = newValue }
    }
}

public extension Color {
    init(hex: UInt32, alpha: Double = 1.0) {
        let r = Double((hex >> 16) & 0xFF) / 255.0
        let g = Double((hex >> 8) & 0xFF) / 255.0
        let b = Double(hex & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: alpha)
    }

    init?(hexString: String) {
        let clean = hexString.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: "#", with: "")
        guard clean.count == 6, let val = UInt32(clean, radix: 16) else { return nil }
        self.init(hex: val)
    }
}

/// iOS 轻量化双层封面缓存（NSCache 内存 + Caches/thumbs 磁盘降采样），对齐 Android；
/// 针对日本 S3 原图（单张 1.6~4.7 MB）在缩略图场景优先走 wsrv.nl 缩放代理，失败回退直连原图。
private actor RemoteImageCache {
    static let shared = RemoteImageCache()
    private let memory = NSCache<NSString, UIImage>()

    private init() {
        memory.totalCostLimit = 48 * 1024 * 1024
    }

    private func thumbURL(for key: String, maxSizePx: Int) -> URL? {
        let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first?
            .appendingPathComponent("thumbs", isDirectory: true)
        guard let dir else { return nil }
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let digest = Insecure.MD5.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined()
        return dir.appendingPathComponent("\(digest)_\(maxSizePx).thumb.jpg")
    }

    private func optimizedThumbnailURL(for raw: URL, maxSizePx: Int) -> URL? {
        guard maxSizePx <= 600, let host = raw.host?.lowercased() else { return nil }
        if host.hasSuffix(".music.126.net"), raw.query == nil {
            return URL(string: "\(raw.absoluteString)?param=\(maxSizePx)y\(maxSizePx)")
        }
        if host == "s3-aop.plusmember.jp" || host == "aop-emtg-jp.s3-ap-northeast-1.amazonaws.com",
           let encoded = raw.absoluteString.addingPercentEncoding(withAllowedCharacters: .alphanumerics) {
            return URL(string: "https://wsrv.nl/?url=\(encoded)&w=\(maxSizePx)&q=80")
        }
        return nil
    }

    private func downsample(_ data: Data, maxSizePx: Int) -> UIImage? {
        let srcOpts: [CFString: Any] = [kCGImageSourceShouldCache: false]
        guard let src = CGImageSourceCreateWithData(data as CFData, srcOpts as CFDictionary) else { return nil }
        let opts: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSizePx,
        ]
        guard let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else {
            return UIImage(data: data)
        }
        return UIImage(cgImage: cg)
    }

    func peek(_ key: String) -> UIImage? {
        memory.object(forKey: key as NSString)
    }

    func load(url: URL, maxSizePx: Int) async -> UIImage? {
        let key = "\(url.absoluteString)#\(maxSizePx)"
        if let hit = memory.object(forKey: key as NSString) { return hit }
        if let file = thumbURL(for: url.absoluteString, maxSizePx: maxSizePx),
           let data = try? Data(contentsOf: file),
           let img = UIImage(data: data) {
            memory.setObject(img, forKey: key as NSString)
            return img
        }
        // 缩略图优先请求网易云原生缩图或代理（4.5s 超时），失败自动回退直连原图
        if let optimized = optimizedThumbnailURL(for: url, maxSizePx: maxSizePx) {
            var req = URLRequest(url: optimized, timeoutInterval: 4.5)
            req.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", forHTTPHeaderField: "User-Agent")
            if let (data, resp) = try? await URLSession.shared.data(for: req),
               let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode),
               let img = downsample(data, maxSizePx: maxSizePx) {
                memory.setObject(img, forKey: key as NSString)
                if let file = thumbURL(for: url.absoluteString, maxSizePx: maxSizePx),
                   let jpg = img.jpegData(compressionQuality: 0.82) {
                    try? jpg.write(to: file, options: .atomic)
                }
                return img
            }
        }
        let legacyPrefix = "https://cdn.jsdelivr.net/gh/Asuka-deer715/yorushika-player@main/gallery-thumbs/"
        let newPrefix = "https://cdn.jsdelivr.net/gh/Yorushika-Player/yorushika-player@main/gallery-thumbs/"
        var candidates = [url]
        if let prefix = [legacyPrefix, newPrefix].first(where: { url.absoluteString.hasPrefix($0) }) {
            let file = String(url.absoluteString.dropFirst(prefix.count))
            if file.range(of: #"^[A-Za-z0-9._-]+$"#, options: .regularExpression) != nil {
                candidates = [newPrefix, legacyPrefix].compactMap { URL(string: $0 + file) }
            }
        }
        for candidate in candidates {
            if Task.isCancelled { return nil }
            var rawReq = URLRequest(url: candidate, timeoutInterval: 10)
            rawReq.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", forHTTPHeaderField: "User-Agent")
            guard let (data, resp) = try? await URLSession.shared.data(for: rawReq),
                  let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode),
                  let img = downsample(data, maxSizePx: maxSizePx)
            else { continue }
            memory.setObject(img, forKey: key as NSString)
            if let file = thumbURL(for: url.absoluteString, maxSizePx: maxSizePx),
               let jpg = img.jpegData(compressionQuality: 0.82) {
                try? jpg.write(to: file, options: .atomic)
            }
            return img
        }
        return nil
    }
}

public struct SquareCoverImage: View {
    let assetName: String?
    let coverUrl: String?
    let localImagePath: String?
    let size: CGFloat
    let fitMode: Bool

    public init(assetName: String?, size: CGFloat, coverUrl: String? = nil, localImagePath: String? = nil, fitMode: Bool = false) {
        self.assetName = assetName
        self.coverUrl = coverUrl
        self.localImagePath = localImagePath
        self.size = size
        self.fitMode = fitMode
    }

    private var remoteURL: URL? {
        guard let raw = coverUrl?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("http://") || raw.hasPrefix("https://")
        else { return nil }
        return URL(string: raw)
    }

    private var localImage: UIImage? {
        guard let path = localImagePath?.trimmingCharacters(in: .whitespacesAndNewlines), !path.isEmpty else { return nil }
        if path.hasPrefix("file://"), let u = URL(string: path) {
            return UIImage(contentsOfFile: u.path)
        }
        return UIImage(contentsOfFile: path)
    }

    @ViewBuilder
    private func renderImage(_ image: Image) -> some View {
        if fitMode {
            image.resizable().scaledToFit()
        } else {
            image.resizable().scaledToFill()
        }
    }

    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.colorScheme) private var colorScheme
    @State private var loadedRemote: UIImage?
    @State private var loadedUrlKey = ""

    private var maxSizePx: Int { size > 0 ? min(512, max(256, Int(size * 3))) : 1200 }

    /// 无封面或远程封面加载失败时统一回退为夜鹿 LOGO（替代默认 Elma 图标）
    @ViewBuilder
    private func fallbackArtwork() -> some View {
        let key = (assetName ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if !key.isEmpty && key != "ic_elma" {
            renderImage(Image(key))
        } else {
            let isDark = colorScheme == .dark
            ZStack {
                palette.surfaceVariant.opacity(0.72)
                Image(isDark ? "wordmark_yorushika_light" : "wordmark_yorushika_ink")
                    .resizable()
                    .scaledToFit()
                    .opacity(0.78)
                    .padding(max(6, (size > 0 ? size : 80) * 0.16))
            }
        }
    }

    public var body: some View {
        Group {
            if let uiImg = localImage {
                renderImage(Image(uiImage: uiImg))
            } else if let url = remoteURL {
                let targetKey = "\(url.absoluteString)#\(maxSizePx)"
                Group {
                    if let loadedRemote, loadedUrlKey == targetKey {
                        renderImage(Image(uiImage: loadedRemote))
                    } else if loadedUrlKey != targetKey {
                        palette.surfaceVariant.opacity(0.55)
                    } else {
                        fallbackArtwork()
                    }
                }
                .task(id: targetKey) {
                    let img = await RemoteImageCache.shared.load(url: url, maxSizePx: maxSizePx)
                    guard !Task.isCancelled else { return }
                    loadedRemote = img
                    loadedUrlKey = targetKey
                }
            } else {
                fallbackArtwork()
            }
        }
        .frame(width: size > 0 ? size : nil, height: size > 0 ? size : nil)
        .clipped()
    }
}

public struct SeekThumbGlyphView: View {
    let preset: SeekThumbPreset
    let activeColor: Color
    let markTint: Color
    let size: CGFloat

    public init(preset: SeekThumbPreset, activeColor: Color, markTint: Color, size: CGFloat = 22) {
        self.preset = preset
        self.activeColor = activeColor
        self.markTint = markTint
        self.size = size
    }

    public var body: some View {
        Canvas { context, canvasSize in
            let cx = canvasSize.width / 2
            let cy = canvasSize.height / 2
            let r = min(canvasSize.width, canvasSize.height) * 0.44
            switch preset {
            case .defaultDot:
                context.fill(Path(ellipseIn: CGRect(x: cx - r * 0.8, y: cy - r * 0.8, width: r * 1.6, height: r * 1.6)), with: .color(activeColor))
            case .yorushikaMark:
                let w = canvasSize.width * 0.92
                let h = canvasSize.height * 0.62
                var eye = Path()
                eye.move(to: CGPoint(x: cx - w / 2, y: cy))
                eye.addQuadCurve(to: CGPoint(x: cx + w / 2, y: cy), control: CGPoint(x: cx, y: cy - h * 0.88))
                eye.addQuadCurve(to: CGPoint(x: cx - w / 2, y: cy), control: CGPoint(x: cx, y: cy + h * 0.88))
                eye.closeSubpath()
                context.stroke(eye, with: .color(markTint), lineWidth: 1.8)
                context.stroke(Path(ellipseIn: CGRect(x: cx - r * 0.54, y: cy - r * 0.54, width: r * 1.08, height: r * 1.08)), with: .color(markTint), lineWidth: 1.4)
                context.fill(Path(ellipseIn: CGRect(x: cx - r * 0.14, y: cy - r * 0.5, width: r * 0.28, height: r)), with: .color(markTint))
            case .sakuraPetal:
                var petal = Path()
                petal.move(to: CGPoint(x: cx, y: canvasSize.height * 0.08))
                petal.addCurve(to: CGPoint(x: cx, y: canvasSize.height * 0.92), control1: CGPoint(x: canvasSize.width * 0.92, y: canvasSize.height * 0.30), control2: CGPoint(x: canvasSize.width * 0.82, y: canvasSize.height * 0.84))
                petal.addCurve(to: CGPoint(x: cx, y: canvasSize.height * 0.08), control1: CGPoint(x: canvasSize.width * 0.18, y: canvasSize.height * 0.84), control2: CGPoint(x: canvasSize.width * 0.08, y: canvasSize.height * 0.30))
                petal.closeSubpath()
                context.fill(petal, with: .color(Color(hex: 0xE7A6B4)))
                context.stroke(petal, with: .color(Color(hex: 0xB86B7D)), lineWidth: 1.2)
            case .crescentMoon:
                context.fill(Path(ellipseIn: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)), with: .color(Color(hex: 0xE9CF89)))
                context.stroke(Path(ellipseIn: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)), with: .color(Color(hex: 0x8A6D3B)), lineWidth: 1.2)
                context.fill(Path(ellipseIn: CGRect(x: cx - r * 0.38, y: cy - r * 0.94, width: r * 1.5, height: r * 1.5)), with: .color(Color(hex: 0x192630).opacity(0.78)))
            case .vinyl:
                context.fill(Path(ellipseIn: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)), with: .color(Color(hex: 0x232220)))
                context.stroke(Path(ellipseIn: CGRect(x: cx - r * 0.72, y: cy - r * 0.72, width: r * 1.44, height: r * 1.44)), with: .color(Color(hex: 0x4C4842)), lineWidth: 1.0)
                context.fill(Path(ellipseIn: CGRect(x: cx - r * 0.36, y: cy - r * 0.36, width: r * 0.72, height: r * 0.72)), with: .color(Color(hex: 0xC95B54)))
                context.fill(Path(ellipseIn: CGRect(x: cx - r * 0.11, y: cy - r * 0.11, width: r * 0.22, height: r * 0.22)), with: .color(Color(hex: 0xF7F4EF)))
            }
        }
        .frame(width: size, height: size)
    }
}

public struct YorushikaSeekSliderView: View {
    let value: Double
    let total: Double
    let thumbPreset: SeekThumbPreset
    let playedColorHex: String
    let remainingColorHex: String
    let onDragChanged: (Double) -> Void
    let onDragEnded: (Double) -> Void

    @Environment(\.yorushikaPalette) private var palette

    public init(
        value: Double,
        total: Double,
        thumbPreset: SeekThumbPreset,
        playedColorHex: String,
        remainingColorHex: String,
        onDragChanged: @escaping (Double) -> Void,
        onDragEnded: @escaping (Double) -> Void
    ) {
        self.value = value
        self.total = total
        self.thumbPreset = thumbPreset
        self.playedColorHex = playedColorHex
        self.remainingColorHex = remainingColorHex
        self.onDragChanged = onDragChanged
        self.onDragEnded = onDragEnded
    }

    public var body: some View {
        let safeTotal = max(total, 1.0)
        let ratio = min(max(value / safeTotal, 0.0), 1.0)
        let activeColor = Color(hexString: playedColorHex) ?? palette.primary
        let inactiveColor = Color(hexString: remainingColorHex) ?? palette.outline.opacity(0.6)
        let thumbDim: CGFloat = thumbPreset == .defaultDot ? 16 : 22

        GeometryReader { geo in
            let w = max(geo.size.width, 1)
            let x = CGFloat(ratio) * w
            ZStack(alignment: .leading) {
                Capsule()
                    .fill(inactiveColor)
                    .frame(height: 4)
                Capsule()
                    .fill(activeColor)
                    .frame(width: max(0, x), height: 4)
                SeekThumbGlyphView(preset: thumbPreset, activeColor: activeColor, markTint: palette.text, size: thumbDim)
                    .offset(x: min(max(0, x - thumbDim / 2), max(0, w - thumbDim)))
            }
            .frame(height: 30)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { g in
                        let pct = min(max(Double(g.location.x / w), 0.0), 1.0)
                        onDragChanged(pct * safeTotal)
                    }
                    .onEnded { g in
                        let pct = min(max(Double(g.location.x / w), 0.0), 1.0)
                        onDragEnded(pct * safeTotal)
                    }
            )
        }
        .frame(height: 30)
    }
}
