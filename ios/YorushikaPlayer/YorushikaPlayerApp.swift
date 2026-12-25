import CoreText
import SwiftUI
import UIKit

@main
struct YorushikaPlayerApp: App {
    @State private var store = YorushikaAppStore()

    var body: some Scene {
        WindowGroup {
            RootShellView(store: store)
                // 首帧呈现后再低优先级按需注册内嵌明朝字体，避免 LiveContainer 共享进程启动瞬间映射 39MB 字体触发 OOM/闪退
                .task(priority: .utility) {
                    await registerBundledFontsIfNeeded()
                }
        }
    }

    @MainActor
    private func registerBundledFontsIfNeeded() async {
        // 仅在宿主进程尚未注册对应字体时才执行，避免重复注册
        let fontMap: [(resource: String, postScript: String)] = [
            ("gen_ryu_min_bold", "GenRyuMin2TW-B"),
            ("gen_wan_min_regular", "GenWanMin2TW-R"),
        ]
        for entry in fontMap where UIFont(name: entry.postScript, size: 12) == nil {
            guard let url = Bundle.main.url(forResource: entry.resource, withExtension: "otf", subdirectory: "YorushikaAssets/fonts")
                ?? Bundle.main.url(forResource: entry.resource, withExtension: "otf", subdirectory: "fonts")
            else { continue }
            await Task.detached(priority: .background) {
                var cfError: Unmanaged<CFError>?
                _ = CTFontManagerRegisterFontsForURL(url as CFURL, .process, &cfError)
            }.value
        }
    }
}
