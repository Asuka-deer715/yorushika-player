import SwiftUI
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

    public static func forPreset(_ preset: ThemePreset) -> YorushikaPalette {
        switch preset {
        case .rainCappuccino:
            return YorushikaPalette(
                background: Color(hex: 0xF4EFE6),
                surface: Color(hex: 0xE3ECEB),
                surfaceVariant: Color(hex: 0xD9E4E2),
                primary: Color(hex: 0x7B4B2A),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xE7DCD3),
                text: Color(hex: 0x2C3437),
                muted: Color(hex: 0x5D6A6D),
                outline: Color(hex: 0xC5D3D1),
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
                muted: Color(hex: 0x606D77),
                outline: Color(hex: 0xDADCD5),
                colorScheme: .light
            )
        case .moonlightDark:
            return YorushikaPalette(
                background: Color(hex: 0x121A21),
                surface: Color(hex: 0x1A252F),
                surfaceVariant: Color(hex: 0x22313E),
                primary: Color(hex: 0x7FB7D4),
                onPrimary: Color(hex: 0x0E2430),
                primaryContainer: Color(hex: 0x1E3A4A),
                text: Color(hex: 0xEDF2F4),
                muted: Color(hex: 0x9AAAB6),
                outline: Color(hex: 0x304250),
                colorScheme: .dark
            )
        case .sakuraSpring:
            return YorushikaPalette(
                background: Color(hex: 0xFBF5F6),
                surface: .white,
                surfaceVariant: Color(hex: 0xF3E9EC),
                primary: Color(hex: 0xC86D84),
                onPrimary: .white,
                primaryContainer: Color(hex: 0xF7E2E7),
                text: Color(hex: 0x332429),
                muted: Color(hex: 0x7C666E),
                outline: Color(hex: 0xE7D6DC),
                colorScheme: .light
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
}

public struct SquareCoverImage: View {
    let assetName: String?
    let coverUrl: String?
    let size: CGFloat

    public init(assetName: String?, size: CGFloat, coverUrl: String? = nil) {
        self.assetName = assetName
        self.coverUrl = coverUrl
        self.size = size
    }

    private var remoteURL: URL? {
        guard let raw = coverUrl?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("http://") || raw.hasPrefix("https://")
        else { return nil }
        return URL(string: raw)
    }

    public var body: some View {
        if let url = remoteURL {
            AsyncImage(url: url) { phase in
                switch phase {
                case .success(let image):
                    image
                        .resizable()
                        .scaledToFill()
                default:
                    Image(assetName ?? "ic_elma")
                        .resizable()
                        .scaledToFill()
                }
            }
            .frame(width: size, height: size)
            .clipped()
        } else {
            Image(assetName ?? "ic_elma")
                .resizable()
                .scaledToFill()
                .frame(width: size, height: size)
                .clipped()
        }
    }
}
