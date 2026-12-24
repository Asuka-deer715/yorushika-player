import SwiftUI

// 复用 PC 端 official-mark.ts / index.html 同源官方眼睛时钟矢量路径 (viewBox: 0 0 206.27 138.26)
private let iosMarkW: CGFloat = 206.27
private let iosMarkH: CGFloat = 138.26
private let iosMarkSplitY: CGFloat = 80.0

private struct YorushikaRingShape: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / iosMarkW
        let sy = rect.height / iosMarkH
        var p = Path()
        // 外圆环
        p.addEllipse(in: CGRect(x: 37.44 * sx, y: 0, width: 131.4 * sx, height: 138.26 * sy))
        p.addEllipse(in: CGRect(x: 41.0 * sx, y: 3.61 * sy, width: 124.28 * sx, height: 131.05 * sy))
        return p
    }
}

private struct YorushikaEyeHandShape: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / iosMarkW
        let sy = rect.height / iosMarkH
        let w = 10.5 * sx
        let cx = 103.14 * sx
        var p = Path()
        // 纤细纺锤形指针，狭腰汇合于 y = 80
        p.move(to: CGPoint(x: cx, y: 4.5 * sy))
        p.addQuadCurve(
            to: CGPoint(x: cx, y: iosMarkSplitY * sy),
            control: CGPoint(x: cx + w, y: 42 * sy)
        )
        p.addQuadCurve(
            to: CGPoint(x: cx, y: 133.5 * sy),
            control: CGPoint(x: cx + w * 0.72, y: 108 * sy)
        )
        p.addQuadCurve(
            to: CGPoint(x: cx, y: iosMarkSplitY * sy),
            control: CGPoint(x: cx - w * 0.72, y: 108 * sy)
        )
        p.addQuadCurve(
            to: CGPoint(x: cx, y: 4.5 * sy),
            control: CGPoint(x: cx - w, y: 42 * sy)
        )
        p.closeSubpath()
        return p
    }
}

private struct YorushikaEyesShape: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / iosMarkW
        let sy = rect.height / iosMarkH
        var p = Path()
        // 左眼睑
        p.move(to: CGPoint(x: 0, y: 68.57 * sy))
        p.addQuadCurve(to: CGPoint(x: 41.77 * sx, y: 24.21 * sy), control: CGPoint(x: 16 * sx, y: 39 * sy))
        p.addQuadCurve(to: CGPoint(x: 41.77 * sx, y: 112.92 * sy), control: CGPoint(x: 26 * sx, y: 68.5 * sy))
        p.addQuadCurve(to: CGPoint(x: 0, y: 68.57 * sy), control: CGPoint(x: 16 * sx, y: 98 * sy))
        p.closeSubpath()
        // 右眼睑
        p.move(to: CGPoint(x: 206.27 * sx, y: 68.57 * sy))
        p.addQuadCurve(to: CGPoint(x: 164.5 * sx, y: 24.58 * sy), control: CGPoint(x: 190 * sx, y: 39 * sy))
        p.addQuadCurve(to: CGPoint(x: 164.5 * sx, y: 112.58 * sy), control: CGPoint(x: 180 * sx, y: 68.5 * sy))
        p.addQuadCurve(to: CGPoint(x: 206.27 * sx, y: 68.57 * sy), control: CGPoint(x: 190 * sx, y: 98 * sy))
        p.closeSubpath()
        return p
    }
}

/// 复刻 PC 端 `intro.ts` 开场动画（与 Android `YorushikaIntroOverlay.kt` 视觉对齐）：
/// 官方眼睛时钟标志（分针/时针 12:1 角速度比例顺时针转动）+ 手写体 Yorushika 艺术字淡入 + 轻触跳过。
struct YorushikaIntroOverlay: View {
    @Environment(\.yorushikaPalette) private var palette
    let onFinished: () -> Void

    @State private var clockProgress: CGFloat = 0
    @State private var markAlpha: CGFloat = 0
    @State private var wordmarkAlpha: CGFloat = 0
    @State private var wordmarkShift: CGFloat = 14
    @State private var exitAlpha: CGFloat = 1
    @State private var exitScale: CGFloat = 1
    @State private var dismissed = false

    private var isDark: Bool {
        palette.colorScheme == .dark
    }

    var body: some View {
        ZStack {
            palette.background.ignoresSafeArea()

            RadialGradient(
                colors: [palette.primary.opacity(isDark ? 0.14 : 0.07), .clear],
                center: UnitPoint(x: 0.5, y: 0.46),
                startRadius: 0,
                endRadius: 280
            )
            .ignoresSafeArea()

            VStack(spacing: 22) {
                GeometryReader { geo in
                    let w = geo.size.width
                    let h = geo.size.height
                    let pivot = UnitPoint(x: 0.5, y: iosMarkSplitY / iosMarkH)
                    ZStack {
                        YorushikaRingShape()
                            .fill(palette.text, style: FillStyle(eoFill: true))
                        YorushikaEyesShape()
                            .fill(palette.text)

                        // 分针（上半部分，旋转 360°）
                        YorushikaEyeHandShape()
                            .fill(palette.text)
                            .mask(alignment: .top) {
                                Rectangle().frame(height: h * (iosMarkSplitY / iosMarkH))
                            }
                            .rotationEffect(.degrees(-360.0 * Double(1.0 - clockProgress)), anchor: pivot)

                        // 时针（下半部分，旋转 30°，保持 12:1 比例）
                        YorushikaEyeHandShape()
                            .fill(palette.text)
                            .mask(alignment: .bottom) {
                                Rectangle().frame(height: h * (1.0 - iosMarkSplitY / iosMarkH))
                            }
                            .rotationEffect(.degrees(-30.0 * Double(1.0 - clockProgress)), anchor: pivot)
                    }
                    .frame(width: w, height: h)
                }
                .frame(width: 142, height: 142 * iosMarkH / iosMarkW)
                .opacity(markAlpha)

                Image(isDark ? "wordmark_yorushika_light" : "wordmark_yorushika_ink")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 168, height: 52)
                    .opacity(wordmarkAlpha)
                    .offset(y: wordmarkShift)
            }

            VStack {
                Spacer()
                HStack {
                    Spacer()
                    Text("跳过")
                        .font(.caption.weight(.medium))
                        .tracking(2)
                        .foregroundStyle(palette.text.opacity(0.45))
                        .padding(.trailing, 28)
                        .padding(.bottom, 32)
                }
            }
        }
        .opacity(exitAlpha)
        .scaleEffect(exitScale)
        .contentShape(Rectangle())
        .onTapGesture {
            dismissNow()
        }
        .task {
            withAnimation(.easeOut(duration: 0.38)) {
                markAlpha = 1
            }
            withAnimation(.timingCurve(0.28, 0.08, 0.22, 1.0, duration: 1.45)) {
                clockProgress = 1
            }
            try? await Task.sleep(for: .milliseconds(300))
            guard !dismissed else { return }
            withAnimation(.easeOut(duration: 0.65)) {
                wordmarkAlpha = 1
                wordmarkShift = 0
            }
            try? await Task.sleep(for: .milliseconds(1450))
            guard !dismissed else { return }
            withAnimation(.easeInOut(duration: 0.38)) {
                exitAlpha = 0
                exitScale = 1.06
            }
            try? await Task.sleep(for: .milliseconds(380))
            dismissNow()
        }
    }

    private func dismissNow() {
        guard !dismissed else { return }
        dismissed = true
        onFinished()
    }
}
