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
            bgColor = UIColor(red: 0.957, green: 0.937, blue: 0.902, alpha: 1)
            textColor = UIColor(red: 0.173, green: 0.204, blue: 0.216, alpha: 1)
            accentColor = UIColor(red: 0.482, green: 0.294, blue: 0.165, alpha: 1)
        case .moonlightDark:
            bgColor = UIColor(red: 0.071, green: 0.102, blue: 0.129, alpha: 1)
            textColor = UIColor(red: 0.929, green: 0.949, blue: 0.957, alpha: 1)
            accentColor = UIColor(red: 0.498, green: 0.718, blue: 0.831, alpha: 1)
        case .sakuraSpring:
            bgColor = UIColor(red: 0.984, green: 0.961, blue: 0.965, alpha: 1)
            textColor = UIColor(red: 0.200, green: 0.141, blue: 0.161, alpha: 1)
            accentColor = UIColor(red: 0.784, green: 0.427, blue: 0.518, alpha: 1)
        case .paperLight:
            bgColor = UIColor(red: 0.961, green: 0.961, blue: 0.945, alpha: 1)
            textColor = UIColor(red: 0.125, green: 0.173, blue: 0.208, alpha: 1)
            accentColor = UIColor(red: 0.208, green: 0.427, blue: 0.545, alpha: 1)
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
