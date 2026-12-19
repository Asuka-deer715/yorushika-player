import SwiftUI
import YorushikaCore

public struct ThemeAtmosphereView: View {
    let preset: ThemePreset
    let enabled: Bool

    public init(preset: ThemePreset, enabled: Bool) {
        self.preset = preset
        self.enabled = enabled
    }

    public var body: some View {
        if enabled {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let phase = CGFloat((t.truncatingRemainder(dividingBy: 12.0)) / 12.0)
                Canvas { context, size in
                    switch preset {
                    case .rainCappuccino:
                        drawRain(context: context, size: size, phase: phase, color: Color(hex: 0x86563B), intensity: 1.0)
                    case .sakuraSpring:
                        drawSakura(context: context, size: size, phase: phase, color: Color(hex: 0xE795AA), intensity: 1.0)
                    case .moonlightDark:
                        drawMoonlight(context: context, size: size, phase: phase, color: Color(hex: 0x97C8CF), intensity: 1.0)
                    case .tsuki:
                        drawMoonlight(context: context, size: size, phase: phase, color: Color(hex: 0xF3E4A2), intensity: 1.0)
                    case .charcoalDark:
                        drawMoonlight(context: context, size: size, phase: phase, color: Color(hex: 0xC9B18B), intensity: 0.9)
                    case .fire451:
                        drawMoonlight(context: context, size: size, phase: phase, color: Color(hex: 0xE64A4F), intensity: 1.1)
                    case .paperLight, .makeinu, .manuscript:
                        drawInkMotes(context: context, size: size, phase: phase, color: Color(hex: 0x356D8B))
                    }
                }
            }
            .allowsHitTesting(false)
            .ignoresSafeArea()
        }
    }
}

public struct PlaybackSceneBackdropView: View {
    let scene: PlaybackScene
    let isPlaying: Bool
    let primaryColor: Color

    public init(scene: PlaybackScene, isPlaying: Bool, primaryColor: Color) {
        self.scene = scene
        self.isPlaying = isPlaying
        self.primaryColor = primaryColor
    }

    public var body: some View {
        if scene != .minimal {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { timeline in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let cycle = scene == .spectrum ? 2.4 : 10.0
                let phase = CGFloat((t.truncatingRemainder(dividingBy: cycle)) / cycle)
                Canvas { context, size in
                    switch scene {
                    case .minimal:
                        break
                    case .rain:
                        drawRain(context: context, size: size, phase: phase, color: primaryColor, intensity: 1.35)
                    case .sakura:
                        drawSakura(context: context, size: size, phase: phase, color: Color(hex: 0xE2859C), intensity: 1.35)
                    case .moonlight:
                        drawMoonlight(context: context, size: size, phase: phase, color: Color(hex: 0x9ACCE8), intensity: 1.35)
                    case .spectrum:
                        drawSpectrum(context: context, size: size, phase: phase, color: primaryColor, isPlaying: isPlaying)
                    }
                }
            }
            .allowsHitTesting(false)
            .ignoresSafeArea()
        }
    }
}

private func drawRain(context: GraphicsContext, size: CGSize, phase: CGFloat, color: Color, intensity: Double) {
    let count = Int(22.0 * intensity)
    for i in 0..<count {
        let seed = CGFloat((i * 73 + 19) % 100) / 100.0
        let speed = 1.0 + CGFloat(i % 3) * 0.45
        let yProgress = (phase * speed + CGFloat(i) * 0.137).truncatingRemainder(dividingBy: 1.0)
        let x = seed * size.width
        let y = yProgress * (size.height + 120) - 60
        let len: CGFloat = 24 + CGFloat(i % 4) * 10
        var path = Path()
        path.move(to: CGPoint(x: x, y: y))
        path.addLine(to: CGPoint(x: x - 8, y: y + len))
        context.stroke(path, with: .color(color.opacity(0.11 + Double(i % 3) * 0.03)), lineWidth: 1.4)
    }
}

private func drawSakura(context: GraphicsContext, size: CGSize, phase: CGFloat, color: Color, intensity: Double) {
    let count = Int(16.0 * intensity)
    for i in 0..<count {
        let t = (phase + CGFloat(i) * 0.173).truncatingRemainder(dividingBy: 1.0)
        let startX = CGFloat((i * 59 + 11) % 100) / 100.0 * size.width
        let sway = sin(Double(t) * 2.0 * Double.pi + Double(i)) * 32.0
        let x = (startX + CGFloat(sway) + size.width).truncatingRemainder(dividingBy: size.width)
        let y = t * (size.height + 80) - 40
        let rect = CGRect(x: x - 5, y: y - 3, width: 10 + CGFloat(i % 3) * 3, height: 6 + CGFloat(i % 2) * 2)
        context.fill(Path(ellipseIn: rect), with: .color(color.opacity(0.28 + Double(i % 3) * 0.08)))
    }
}

private func drawMoonlight(context: GraphicsContext, size: CGSize, phase: CGFloat, color: Color, intensity: Double) {
    let count = Int(26.0 * intensity)
    for i in 0..<count {
        let x = CGFloat((i * 41 + 7) % 100) / 100.0 * size.width
        let y = CGFloat((i * 67 + 23) % 100) / 100.0 * size.height
        let twinkle = 0.5 + 0.5 * sin(Double(phase) * 4.0 * Double.pi + Double(i) * 1.1)
        let r: CGFloat = 1.6 + CGFloat(i % 3) * 1.1
        let rect = CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
        context.fill(Path(ellipseIn: rect), with: .color(color.opacity(0.12 + twinkle * 0.28)))
    }
}

private func drawInkMotes(context: GraphicsContext, size: CGSize, phase: CGFloat, color: Color) {
    for i in 0..<14 {
        let xBase = CGFloat((i * 61 + 17) % 100) / 100.0 * size.width
        let yBase = CGFloat((i * 37 + 29) % 100) / 100.0 * size.height
        let dx = CGFloat(cos(Double(phase) * 2.0 * Double.pi + Double(i)) * 12.0)
        let dy = CGFloat(sin(Double(phase) * 2.0 * Double.pi + Double(i) * 0.8) * 12.0)
        let r: CGFloat = 2.0 + CGFloat(i % 3)
        let rect = CGRect(x: xBase + dx - r, y: yBase + dy - r, width: r * 2, height: r * 2)
        context.fill(Path(ellipseIn: rect), with: .color(color.opacity(0.08 + Double(i % 3) * 0.02)))
    }
}

private func drawSpectrum(context: GraphicsContext, size: CGSize, phase: CGFloat, color: Color, isPlaying: Bool) {
    let bars = 24
    let spacing: CGFloat = 5
    let totalW = size.width * 0.84
    let startX = (size.width - totalW) / 2
    let barW = (totalW - spacing * CGFloat(bars - 1)) / CGFloat(bars)
    let baseY = size.height * 0.94
    let maxH = size.height * 0.14
    for i in 0..<bars {
        let wave: Double = isPlaying
            ? min(1.0, max(0.12, (sin(Double(phase) * 4.0 * Double.pi + Double(i) * 0.55) * 0.55 + cos(Double(phase) * 6.0 * Double.pi + Double(i) * 0.9) * 0.45) * 0.5 + 0.5))
            : 0.14
        let h = maxH * CGFloat(wave)
        let rect = CGRect(x: startX + CGFloat(i) * (barW + spacing), y: baseY - h, width: barW, height: h)
        context.fill(Path(roundedRect: rect, cornerRadius: 3), with: .color(color.opacity(0.22 + wave * 0.16)))
    }
}
