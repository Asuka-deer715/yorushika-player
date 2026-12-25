import CoreText
import SwiftUI

@main
struct YorushikaPlayerApp: App {
    @State private var store = YorushikaAppStore()

    init() {
        // 启动时显式注册内嵌源流明朝/源云明朝字体（兼容 folder reference 子目录结构）
        for name in ["gen_ryu_min_bold", "gen_wan_min_regular"] {
            let url = Bundle.main.url(forResource: name, withExtension: "otf", subdirectory: "Resources/fonts")
                ?? Bundle.main.url(forResource: name, withExtension: "otf", subdirectory: "fonts")
            if let url {
                CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
            }
        }
    }

    var body: some Scene {
        WindowGroup {
            RootShellView(store: store)
        }
    }
}
