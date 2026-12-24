import UIKit
import YorushikaCore

public enum LyricCardRenderer {
    public static func renderCard(
        trackTitle: String,
        artist: String,
        lines: [String],
        preset: ThemePreset,
        coverImage: UIImage? = nil,
        footerTag: String = "YORUSHIKA PLAYER"
    ) -> UIImage {
        let size = CGSize(width: 1080, height: 1440)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let renderer = UIGraphicsImageRenderer(size: size, format: format)

        let bgColor: UIColor
        let textColor: UIColor
        let accentColor: UIColor
        switch preset {
        case .rainCappuccino:
            bgColor = UIColor(red: 0.969, green: 0.941, blue: 0.898, alpha: 1)
            textColor = UIColor(red: 0.243, green: 0.286, blue: 0.294, alpha: 1)
            accentColor = UIColor(red: 0.525, green: 0.337, blue: 0.231, alpha: 1)
        case .paperLight:
            bgColor = UIColor(red: 0.961, green: 0.961, blue: 0.945, alpha: 1)
            textColor = UIColor(red: 0.125, green: 0.173, blue: 0.208, alpha: 1)
            accentColor = UIColor(red: 0.208, green: 0.427, blue: 0.545, alpha: 1)
        case .charcoalDark:
            bgColor = UIColor(red: 0.110, green: 0.114, blue: 0.125, alpha: 1)
            textColor = UIColor(red: 0.933, green: 0.918, blue: 0.890, alpha: 1)
            accentColor = UIColor(red: 0.788, green: 0.694, blue: 0.545, alpha: 1)
        case .sakuraSpring:
            bgColor = UIColor(red: 0.914, green: 0.871, blue: 0.847, alpha: 1)
            textColor = UIColor(red: 0.188, green: 0.176, blue: 0.204, alpha: 1)
            accentColor = UIColor(red: 0.529, green: 0.231, blue: 0.325, alpha: 1)
        case .moonlightDark:
            bgColor = UIColor(red: 0.098, green: 0.149, blue: 0.188, alpha: 1)
            textColor = UIColor(red: 0.898, green: 0.925, blue: 0.922, alpha: 1)
            accentColor = UIColor(red: 0.592, green: 0.784, blue: 0.812, alpha: 1)
        case .makeinu:
            bgColor = UIColor(red: 0.949, green: 0.925, blue: 0.886, alpha: 1)
            textColor = UIColor(red: 0.137, green: 0.110, blue: 0.090, alpha: 1)
            accentColor = UIColor(red: 0.651, green: 0.388, blue: 0.212, alpha: 1)
        case .manuscript:
            bgColor = UIColor(red: 0.875, green: 0.843, blue: 0.824, alpha: 1)
            textColor = UIColor(red: 0.141, green: 0.153, blue: 0.173, alpha: 1)
            accentColor = UIColor(red: 0.557, green: 0.298, blue: 0.361, alpha: 1)
        case .tsuki:
            bgColor = UIColor(red: 0.055, green: 0.114, blue: 0.259, alpha: 1)
            textColor = UIColor(red: 0.957, green: 0.925, blue: 0.831, alpha: 1)
            accentColor = UIColor(red: 0.953, green: 0.894, blue: 0.635, alpha: 1)
        case .fire451:
            bgColor = UIColor(red: 0.071, green: 0.055, blue: 0.059, alpha: 1)
            textColor = UIColor(red: 0.925, green: 0.906, blue: 0.875, alpha: 1)
            accentColor = UIColor(red: 0.902, green: 0.290, blue: 0.310, alpha: 1)
        }

        return renderer.image { ctx in
            bgColor.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))

            // Sharp square cover (no rounded corners)
            let coverRect = CGRect(x: 96, y: 110, width: 320, height: 320)
            if let cover = coverImage {
                cover.draw(in: coverRect)
            } else {
                accentColor.withAlphaComponent(0.18).setFill()
                ctx.fill(coverRect)
            }

            let titleAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 44, weight: .bold),
                .foregroundColor: textColor
            ]
            let artistAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 30, weight: .regular),
                .foregroundColor: textColor.withAlphaComponent(0.68)
            ]
            NSString(string: trackTitle).draw(in: CGRect(x: 452, y: 185, width: 530, height: 110), withAttributes: titleAttrs)
            NSString(string: artist).draw(in: CGRect(x: 452, y: 295, width: 530, height: 60), withAttributes: artistAttrs)

            let lyricAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont(name: "Georgia", size: 46) ?? UIFont.systemFont(ofSize: 44, weight: .medium),
                .foregroundColor: textColor
            ]
            var y: CGFloat = 530
            for line in lines.prefix(6) {
                let rect = CGRect(x: 96, y: y, width: 888, height: 110)
                NSString(string: line).draw(in: rect, withAttributes: lyricAttrs)
                y += 116
            }

            let footerAttrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: 26, weight: .medium),
                .foregroundColor: accentColor
            ]
            NSString(string: footerTag).draw(at: CGPoint(x: 96, y: 1320), withAttributes: footerAttrs)
        }
    }
}
