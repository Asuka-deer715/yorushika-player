import SwiftUI
import WebKit
import YorushikaCore

/// iOS 原稿墨流 WKWebView 桥接视图：
/// 加载与 Android / PC 完全一致的 scenes/inkflow.html + inkflow.bundle.js + inkflow-theme.css。
struct InkflowWKWebView: UIViewRepresentable {
    let trackId: String
    let title: String
    let artist: String
    let durationMs: Int64
    let positionMs: Int64
    let isPlaying: Bool
    let showTranslation: Bool
    let lyrics: LyricsData?
    let accentHex: String
    let onSeekTo: (Int64) -> Void
    let onToggleHud: () -> Void

    static func locateHtmlURL() -> URL? {
        if let u = Bundle.main.url(forResource: "inkflow", withExtension: "html", subdirectory: "YorushikaAssets/scenes") {
            return u
        }
        return Bundle.main.url(forResource: "inkflow", withExtension: "html", subdirectory: "scenes")
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(onSeekTo: onSeekTo, onToggleHud: onToggleHud)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let contentController = WKUserContentController()
        // 注入 window.AndroidBridge 兼容层，让 inkflow.html 无需改动即可回传事件至 Swift
        let shimJS = """
        window.AndroidBridge = {
            toggleHud: function() {
                window.webkit.messageHandlers.inkflowBridge.postMessage({ type: 'toggleHud' });
            },
            seekTo: function(ms) {
                window.webkit.messageHandlers.inkflowBridge.postMessage({ type: 'seekTo', ms: Number(ms) || 0 });
            }
        };
        """
        let script = WKUserScript(source: shimJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        contentController.addUserScript(script)
        contentController.add(context.coordinator, name: "inkflowBridge")
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0xDF / 255.0, green: 0xD7 / 255.0, blue: 0xD2 / 255.0, alpha: 1.0)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false

        if let htmlURL = Self.locateHtmlURL() {
            // 授权读取上层 Resources 目录，以便加载 ../fonts/*.otf 共享字体
            let resourcesDir = htmlURL.deletingLastPathComponent().deletingLastPathComponent()
            webView.loadFileURL(htmlURL, allowingReadAccessTo: resourcesDir)
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onSeekTo = onSeekTo
        context.coordinator.onToggleHud = onToggleHud
        guard context.coordinator.pageLoaded else {
            context.coordinator.pendingUpdate = self
            return
        }
        pushPayload(to: webView, coordinator: context.coordinator)
    }

    fileprivate func pushPayload(to webView: WKWebView, coordinator: Coordinator) {
        let payloadKey = "\(trackId)|\(title)|\(lyrics?.lines.count ?? 0)|\(accentHex)"
        if coordinator.lastPayloadKey != payloadKey || coordinator.lastLyrics != lyrics {
            coordinator.lastLyrics = lyrics
            coordinator.lastPosition = nil
            coordinator.lastPayloadKey = payloadKey
            if let json = buildPayloadJson() {
                webView.evaluateJavaScript("if (localStorage.getItem('lyrics-translation') === null) localStorage.setItem('lyrics-translation', '\(showTranslation)'); window.YorushikaScene && window.YorushikaScene.update(\(json));", completionHandler: nil)
            }
        }
        let pos = max(0, positionMs)
        guard coordinator.lastPosition != pos || coordinator.lastPlaying != isPlaying else { return }
        coordinator.lastPosition = pos
        coordinator.lastPlaying = isPlaying
        let playingStr = isPlaying ? "true" : "false"
        webView.evaluateJavaScript("window.YorushikaScene && window.YorushikaScene.setPosition(\(pos), \(playingStr));", completionHandler: nil)
    }

    private func encodeLines(_ lines: [LyricLine]) -> [[String: Any]] {
        var out: [[String: Any]] = []
        for line in lines {
            let trimmed = line.text.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty { continue }
            var item: [String: Any] = ["text": trimmed]
            if let words = line.words {
                item["words"] = words.map { ["start": $0.start, "duration": $0.duration, "text": $0.text] as [String: Any] }
            }
            if let t = line.timeSeconds {
                item["time"] = t
            } else {
                item["time"] = NSNull()
            }
            out.append(item)
        }
        return out
    }

    private func buildPayloadJson() -> String? {
        let orig = encodeLines(lyrics?.lines ?? [])
        let aligned = (lyrics?.lines ?? []).enumerated().compactMap { index, line -> LyricLine? in
            guard let text = LyricsParser.findMatchedText(in: lyrics?.translationLines ?? [],
                targetTimeSeconds: line.timeSeconds, fallbackIndex: index) else { return nil }
            return LyricLine(id: line.id, timeSeconds: line.timeSeconds, text: text)
        }
        let trans = encodeLines(aligned)
        let romaji = encodeLines(lyrics?.romajiLines ?? [])
        let tracks: [String: Any] = [
            "original": orig,
            "translation": trans,
            "romaji": romaji,
        ]
        let lyricsObj: [String: Any] = [
            "offset": Int64((lyrics?.offsetSeconds ?? 0) * 1000.0),
            "tracks": tracks,
        ]
        let dict: [String: Any] = [
            "trackId": trackId.isEmpty ? "track" : trackId,
            "title": title.isEmpty ? "Yorushika" : title,
            "artist": artist,
            "album": "",
            "durationMs": max(0, durationMs),
            "positionMs": max(0, positionMs),
            "isPlaying": isPlaying,
            "lyrics": lyricsObj,
            "bg": "#DFD7D2",
            "surface": "#EBE4E0",
            "text": "#24272C",
            "muted": "#665C5D",
            "accent": accentHex,
            "line": "#B7A8A4",
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: dict) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        var onSeekTo: (Int64) -> Void
        var onToggleHud: () -> Void
        var pageLoaded = false
        var lastPayloadKey = ""
        var lastLyrics: LyricsData?
        var lastPosition: Int64?
        var lastPlaying: Bool?
        var pendingUpdate: InkflowWKWebView?

        init(onSeekTo: @escaping (Int64) -> Void, onToggleHud: @escaping () -> Void) {
            self.onSeekTo = onSeekTo
            self.onToggleHud = onToggleHud
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            pageLoaded = true
            if let pending = pendingUpdate {
                pendingUpdate = nil
                pending.pushPayload(to: webView, coordinator: self)
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any],
                  let type = body["type"] as? String else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                if type == "toggleHud" {
                    self.onToggleHud()
                } else if type == "seekTo", let ms = body["ms"] as? NSNumber {
                    self.onSeekTo(max(0, ms.int64Value))
                }
            }
        }
    }
}
