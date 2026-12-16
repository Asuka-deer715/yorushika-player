import SwiftUI

@main
struct YorushikaPlayerApp: App {
    @State private var store = YorushikaAppStore()

    var body: some Scene {
        WindowGroup {
            RootShellView(store: store)
        }
    }
}
