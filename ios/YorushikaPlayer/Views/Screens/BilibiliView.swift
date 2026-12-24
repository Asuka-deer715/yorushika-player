import SwiftUI
import WebKit
import YorushikaCore

private struct BrowserView:UIViewRepresentable {
    let web:WKWebView
    func makeUIView(context:Context)->WKWebView{web}
    func updateUIView(_ uiView:WKWebView,context:Context){}
}
private final class BiliNavigation:NSObject,WKNavigationDelegate {
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        if navigationAction.targetFrame?.isMainFrame != false {
            let url=navigationAction.request.url
            let host=url?.host ?? ""
            decisionHandler(url?.scheme=="https" && (host=="bilibili.com" || host.hasSuffix(".bilibili.com")) ? .allow:.cancel)
        }else{decisionHandler(.allow)}
    }
}
struct BilibiliView:View{
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let store:YorushikaAppStore
    var initialUrl:String=""
    @State private var input=""
    @State private var part="1"
    @State private var videoURL:URL?
    @State private var danmaku=true
    @State private var title=""
    @State private var invalid=false
    @State private var position=0.0
    @State private var duration=0.0
    @State private var web=WKWebView(frame:.zero,configuration:{
        let c=WKWebViewConfiguration();c.allowsInlineMediaPlayback=true;c.mediaTypesRequiringUserActionForPlayback=[.video,.audio];return c
    }())
    @State private var navigation=BiliNavigation()
    private var s:StudioStrings{strings.studio}
    private var danmakuScript:String{
        let css=danmaku ? "" : "[class*=danmaku][class*=container],.bilibili-player-video-danmaku,.bpx-player-dm-wrap{visibility:hidden!important}"
        return "(()=>{let s=document.getElementById('yorushika-danmaku');if(!s){s=document.createElement('style');s.id='yorushika-danmaku';document.head.append(s);}s.textContent='"+css+"';})()"
    }
    private func open(_ raw:String,selectedPart:Int?=nil){
        guard case .success(let link)=OnlineLinkParser.parse(raw),link.platform == .bilibili,
              let url=URL(string:"https://www.bilibili.com/video/"+link.remoteId+"?p="+String(selectedPart ?? link.part))else{invalid=true;return}
        invalid=false;videoURL=url;store.pauseForVideo();web.load(URLRequest(url:url))
    }
    var body:some View{
        VStack(alignment:.leading,spacing:8){
            CreativeHeader(title:s.bilibili){dismiss()}
            TextField(s.videoLink,text:$input).textFieldStyle(.roundedBorder).autocapitalization(.none)
            TextField(s.videoPart,text:$part).textFieldStyle(.roundedBorder).keyboardType(.numberPad)
            HStack{
                Button(s.openVideo){
                    open(input,selectedPart:Int(part).map{max(1,min(9999,$0))})
                }.buttonStyle(.borderedProminent)
                Button(s.reload){if let videoURL{web.load(URLRequest(url:videoURL))}else{web.reload()}}
                Button(s.videoLogin){web.load(URLRequest(url:URL(string:"https://passport.bilibili.com/login")!))}
            }
            Toggle(s.danmaku,isOn:$danmaku)
            if invalid{Text(s.invalidLink)}
            BrowserView(web:web)
            if !title.isEmpty{Text(title).lineLimit(1)}
            if duration>0 && duration.isFinite{
                Slider(value:Binding(get:{min(max(0,position),duration)},set:{value in position=value;web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.currentTime=\(value))")}),in:0...duration)
            }
        }.padding(12)
        .onAppear{
            web.navigationDelegate=navigation
            if !initialUrl.isEmpty{input=initialUrl;if case .success(let link)=OnlineLinkParser.parse(initialUrl){part=String(link.part)};open(initialUrl)}
        }
        .onChange(of:store.videoCommand){web.evaluateJavaScript("(()=>{let v=document.querySelector('video');if(v){if(v.paused)v.play();else v.pause();}})()")}
        .onChange(of:store.audioPlayGeneration){web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.pause())")}
        .onChange(of:store.effectiveVolume){web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>{v.volume=\(store.effectiveVolume);v.muted=\(store.muted)})")}
        .task{
            while !Task.isCancelled{
                _=try? await web.evaluateJavaScript(danmakuScript)
                _=try? await web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>{v.volume=\(store.effectiveVolume);v.muted=\(store.muted)})")
                if let result=try? await web.evaluateJavaScript("(()=>{const v=document.querySelector('video');return v ? {title:document.title,position:v.currentTime,duration:v.duration,playing:!v.paused} : null})()") as? [String:Any]{
                    title=result["title"] as? String ?? "";position=result["position"] as? Double ?? 0;duration=result["duration"] as? Double ?? 0
                    let playing=result["playing"] as? Bool == true
                    if playing{store.pauseForVideo()}
                    if duration.isFinite && duration>0{store.videoNowPlaying=YorushikaAppStore.VideoPlayback(title:title,position:position,duration:duration,playing:playing)}
                }
                try? await Task.sleep(for:.seconds(1))
            }
        }.onDisappear{store.videoNowPlaying=nil;web.evaluateJavaScript("document.querySelectorAll('video').forEach(v=>v.pause())");web.stopLoading()}
    }
}
