import SwiftUI
import WebKit
import YorushikaCore

private let biliMobileUA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

private func biliMobileVideoURL(remoteId: String, part: Int) -> URL? {
    URL(string: "https://m.bilibili.com/video/\(remoteId)?p=\(max(1, min(9999, part)))")
}

private func biliSearchURL(_ query: String) -> URL? {
    let clean = query.trimmingCharacters(in: .whitespacesAndNewlines)
    let keyword = clean.isEmpty ? "ヨルシカ MV" : clean
    let encoded = keyword.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "yorushika"
    return URL(string: "https://m.bilibili.com/search?keyword=\(encoded)")
}

private struct BrowserView: UIViewRepresentable {
    let web: WKWebView
    func makeUIView(context: Context) -> WKWebView { web }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

private final class BiliNavigation: NSObject, WKNavigationDelegate {
    var onError: ((String) -> Void)?
    var onFinished: ((URL?) -> Void)?

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if navigationAction.targetFrame?.isMainFrame != false {
            let url = navigationAction.request.url
            let scheme = (url?.scheme ?? "").lowercased()
            let host = (url?.host ?? "").lowercased()
            // 允许 bilibili.com、*.bilibili.com 和 b23.tv，拦截拉起外部 App 的自定义协议
            let allowed = (scheme == "https" || scheme == "http") &&
                (host == "bilibili.com" || host.hasSuffix(".bilibili.com") || host == "b23.tv")
            decisionHandler(allowed ? .allow : .cancel)
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        onFinished?(webView.url)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        onError?("加载失败：\(error.localizedDescription)")
    }
}

struct BilibiliView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let store: YorushikaAppStore
    var initialUrl: String = ""
    var initialQuery: String = ""
    @State private var input = ""
    @State private var part = "1"
    @State private var videoURL: URL?
    @State private var danmaku = true
    @State private var showInputPanel = false
    @State private var title = ""
    @State private var invalid = false
    @State private var loadError: String?
    @State private var position = 0.0
    @State private var duration = 0.0
    @State private var web: WKWebView = {
        let c = WKWebViewConfiguration()
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        let w = WKWebView(frame: .zero, configuration: c)
        w.customUserAgent = biliMobileUA
        return w
    }()
    @State private var navigation = BiliNavigation()

    private var s: StudioStrings { strings.studio }
    private var danmakuScript: String {
        let css = danmaku ? "" : "[class*=danmaku][class*=container],.bilibili-player-video-danmaku,.bpx-player-dm-wrap,.mplayer-danmaku-wrap{visibility:hidden!important}"
        return "(()=>{let s=document.getElementById('yorushika-danmaku');if(!s){s=document.createElement('style');s.id='yorushika-danmaku';document.head.append(s);}s.textContent='\(css)';})()"
    }

    private func open(_ raw: String, selectedPart: Int? = nil) {
        guard case .success(let link) = OnlineLinkParser.parse(raw), link.platform == .bilibili,
              let url = biliMobileVideoURL(remoteId: link.remoteId, part: selectedPart ?? link.part)
        else { invalid = true; return }
        invalid = false
        loadError = nil
        videoURL = url
        store.pauseForVideo()
        web.load(URLRequest(url: url))
    }

    private func openSearch(_ keyword: String) {
        guard let url = biliSearchURL(keyword) else { return }
        loadError = nil
        videoURL = url
        web.load(URLRequest(url: url))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            CreativeHeader(title: s.bilibili) { dismiss() }
            HStack(spacing: 10) {
                Button(showInputPanel ? "收起链接栏" : "粘贴 BV") { showInputPanel.toggle() }
                Button("搜夜鹿") { openSearch(initialQuery) }
                Button(s.reload) {
                    loadError = nil
                    if let videoURL { web.load(URLRequest(url: videoURL)) } else { web.reload() }
                }
                Button(s.videoLogin) {
                    loadError = nil
                    if let loginURL = URL(string: "https://passport.bilibili.com/login") {
                        web.load(URLRequest(url: loginURL))
                    }
                }
            }
            .font(.caption.weight(.medium))

            if showInputPanel {
                HStack(spacing: 6) {
                    TextField(s.videoLink, text: $input).textFieldStyle(.roundedBorder).autocapitalization(.none)
                    TextField(s.videoPart, text: $part).textFieldStyle(.roundedBorder).keyboardType(.numberPad).frame(width: 56)
                    Button(s.openVideo) {
                        open(input, selectedPart: Int(part).map { max(1, min(9999, $0)) })
                        if !invalid { showInputPanel = false }
                    }.buttonStyle(.borderedProminent)
                }
                Toggle(s.danmaku, isOn: $danmaku)
                if invalid { Text(s.invalidLink).font(.caption).foregroundStyle(.red) }
            }
            if let loadError {
                Text(loadError).font(.caption).foregroundStyle(.red)
            }
            BrowserView(web: web)
            if !title.isEmpty { Text(title).font(.caption).lineLimit(1) }
            if duration > 0 && duration.isFinite {
                Slider(
                    value: Binding(
                        get: { min(max(0, position), duration) },
                        set: { value in
                            position = value
                            web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.currentTime=\(value))")
                        }
                    ),
                    in: 0...duration
                )
            }
        }
        .padding(10)
        .onAppear {
            navigation.onError = { msg in loadError = msg }
            navigation.onFinished = { url in if let url { videoURL = url } }
            web.navigationDelegate = navigation
            if !initialUrl.isEmpty {
                input = initialUrl
                if case .success(let link) = OnlineLinkParser.parse(initialUrl) { part = String(link.part) }
                open(initialUrl)
            } else {
                // 无初始链接时默认加载 B 站移动端搜索页，避免打开一片白屏
                openSearch(initialQuery)
            }
        }
        .onChange(of: store.videoCommand) {
            web.evaluateJavaScript("(()=>{let v=document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}})()")
        }
        .onChange(of: store.audioPlayGeneration) {
            web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.pause())")
        }
        .onChange(of: store.effectiveVolume) {
            web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>{v.volume=\(store.effectiveVolume);v.muted=\(store.muted)})")
        }
        .task {
            while !Task.isCancelled {
                _ = try? await web.evaluateJavaScript(danmakuScript)
                _ = try? await web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>{v.volume=\(store.effectiveVolume);v.muted=\(store.muted)})")
                if let result = try? await web.evaluateJavaScript("(()=>{const v=document.querySelector('video');return v ? {title:document.title,position:v.currentTime,duration:v.duration,playing:!v.paused} : null})()") as? [String: Any] {
                    title = result["title"] as? String ?? ""
                    position = result["position"] as? Double ?? 0
                    duration = result["duration"] as? Double ?? 0
                    let playing = result["playing"] as? Bool == true
                    if playing { store.pauseForVideo() }
                    if duration.isFinite && duration > 0 {
                        store.videoNowPlaying = YorushikaAppStore.VideoPlayback(title: title, position: position, duration: duration, playing: playing)
                    }
                }
                try? await Task.sleep(for: .seconds(1))
            }
        }
        .onDisappear {
            store.videoNowPlaying = nil
            web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.pause())")
            web.stopLoading()
        }
    }
}
