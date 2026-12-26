import SwiftUI
import UIKit
import WebKit

/// 合作项目 Lyrics 4U 的 iOS WKWebView 桥接组件，对齐 Android Lyrics4UCardBridge.kt 与 PC 端渲染效果。
struct Lyrics4UCardWKWebView: UIViewRepresentable {
    let stateJson: String
    let coverImage: UIImage?
    let onPreviewImage: (UIImage, CGFloat) -> Void
    let onHostReady: () -> Void
    let onHostError: () -> Void

    static func locateHtmlURL() -> URL? {
        if let u = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "YorushikaAssets/card-generator") {
            return u
        }
        return Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "card-generator")
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(onPreviewImage: onPreviewImage, onHostReady: onHostReady, onHostError: onHostError)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let contentController = WKUserContentController()
        // 注入 window.AndroidCardBridge 兼容层，让 card-generator/index.html 无需修改 JS 逻辑
        let shimJS = """
        window.AndroidCardBridge = {
            onHostReady: function() {
                window.webkit.messageHandlers.cardBridge.postMessage({ type: 'ready' });
            },
            onHostError: function(msg) {
                window.webkit.messageHandlers.cardBridge.postMessage({ type: 'error', message: String(msg || '') });
            },
            onPreviewBitmap: function(dataUrl, width, height) {
                window.webkit.messageHandlers.cardBridge.postMessage({
                    type: 'preview',
                    dataUrl: String(dataUrl || ''),
                    width: Number(width) || 0,
                    height: Number(height) || 0
                });
            },
            onExportReady: function(reqId, dataUrl) {
                window.webkit.messageHandlers.cardBridge.postMessage({
                    type: 'export',
                    requestId: String(reqId || ''),
                    dataUrl: String(dataUrl || '')
                });
            },
            onExportError: function(reqId, msg) {
                window.webkit.messageHandlers.cardBridge.postMessage({
                    type: 'exportError',
                    requestId: String(reqId || ''),
                    message: String(msg || '')
                });
            }
        };
        """
        let script = WKUserScript(source: shimJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        contentController.addUserScript(script)
        contentController.add(context.coordinator, name: "cardBridge")
        config.userContentController = contentController

        let webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 10, height: 10), configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .clear
        context.coordinator.webView = webView

        if let htmlURL = Self.locateHtmlURL() {
            // 授权读取上层 Resources 目录，以便加载 ../fonts/*.otf 共享字体
            let resourcesDir = htmlURL.deletingLastPathComponent().deletingLastPathComponent()
            webView.loadFileURL(htmlURL, allowingReadAccessTo: resourcesDir)
        } else {
            DispatchQueue.main.async { onHostError() }
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onPreviewImage = onPreviewImage
        context.coordinator.onHostReady = onHostReady
        context.coordinator.onHostError = onHostError
        context.coordinator.pendingStateJson = stateJson
        context.coordinator.pendingCover = coverImage
        if context.coordinator.isReady {
            context.coordinator.syncIfNeeded()
        }
    }

    final class Coordinator: NSObject, WKScriptMessageHandler {
        weak var webView: WKWebView?
        var isReady = false
        var pendingStateJson = ""
        var pendingCover: UIImage?
        private var lastStateJson = ""
        private var lastCoverHash: Int = 0
        var onPreviewImage: (UIImage, CGFloat) -> Void
        var onHostReady: () -> Void
        var onHostError: () -> Void

        init(
            onPreviewImage: @escaping (UIImage, CGFloat) -> Void,
            onHostReady: @escaping () -> Void,
            onHostError: @escaping () -> Void
        ) {
            self.onPreviewImage = onPreviewImage
            self.onHostReady = onHostReady
            self.onHostError = onHostError
        }

        fileprivate func syncIfNeeded() {
            guard let webView else { return }
            let coverHash = pendingCover?.hashValue ?? 0
            if coverHash != lastCoverHash {
                lastCoverHash = coverHash
                if let img = pendingCover, let jpeg = img.jpegData(compressionQuality: 0.85) {
                    let b64 = jpeg.base64EncodedString()
                    let js = "window.Lyrics4UHost && window.Lyrics4UHost.setCoverDataUrl('data:image/jpeg;base64,\(b64)');"
                    webView.evaluateJavaScript(js, completionHandler: nil)
                } else {
                    webView.evaluateJavaScript("window.Lyrics4UHost && window.Lyrics4UHost.setCoverDataUrl('');", completionHandler: nil)
                }
            }
            if pendingStateJson != lastStateJson && !pendingStateJson.isEmpty {
                lastStateJson = pendingStateJson
                let escaped = pendingStateJson
                    .replacingOccurrences(of: "\\", with: "\\\\")
                    .replacingOccurrences(of: "'", with: "\\'")
                    .replacingOccurrences(of: "\n", with: "\\n")
                    .replacingOccurrences(of: "\r", with: "")
                webView.evaluateJavaScript("window.Lyrics4UHost && window.Lyrics4UHost.renderPreview('\(escaped)');", completionHandler: nil)
            }
        }

        private func decodeDataUrl(_ raw: String) -> UIImage? {
            guard let commaIdx = raw.firstIndex(of: ",") else { return nil }
            let base64 = String(raw[raw.index(after: commaIdx)...])
            guard let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters) else { return nil }
            return UIImage(data: data)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any],
                  let type = body["type"] as? String else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                switch type {
                case "ready":
                    self.isReady = true
                    self.onHostReady()
                    self.syncIfNeeded()
                case "preview":
                    if let url = body["dataUrl"] as? String,
                       let img = self.decodeDataUrl(url) {
                        let w = (body["width"] as? NSNumber)?.doubleValue ?? 0
                        let h = (body["height"] as? NSNumber)?.doubleValue ?? 0
                        let aspect = (w > 0 && h > 0) ? CGFloat(w / h) : 0.75
                        self.onPreviewImage(img, aspect)
                    }
                case "error":
                    self.onHostError()
                default:
                    break
                }
            }
        }
    }
}
