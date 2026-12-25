import SwiftUI
import PhotosUI
import CoreImage.CIFilterBuiltins
import YorushikaCore
import UIKit

struct CardInput: Identifiable {
    let id: String
    let title: String
    let artist: String
    let excerpt: String
    var fullText: String? = nil
    var coverURL: String? = nil
    var coverAsset: String? = nil
    var progress: Double? = nil
    var translatedExcerpt:String? = nil
    var translatedFull:String? = nil
}

private struct CardCanvas: View {
    let title: String
    let artist: String
    let lines: [String]
    let template: Int
    let ratio: CGFloat
    let font: Int
    let style: Int
    let cover: UIImage?
    let extractColor: Bool
    let blur: Int
    let shift: Double
    let emphasis: Int
    let showDate: Bool
    let progress: Double?
    let qr: UIImage?
    let showRuby: Bool

    private var dark: Bool { style == 2 || template == 2 }
    private var tint: Color {
        if extractColor, let cover, let pixel = cover.cgImage {
            let filter = CIFilter.areaAverage()
            filter.inputImage = CIImage(cgImage: pixel)
            filter.extent = filter.inputImage!.extent
            var sample = [UInt8](repeating: 0, count: 4)
            if let out = filter.outputImage {
                CIContext().render(out, toBitmap: &sample, rowBytes: 4, bounds: CGRect(x:0,y:0,width:1,height:1), format:.RGBA8,colorSpace:CGColorSpaceCreateDeviceRGB())
                return Color(red: Double(sample[0])/255,green: Double(sample[1])/255,blue: Double(sample[2])/255)
            }
        }
        return style == 3 ? Color(red:0.57,green:0.35,blue:0.44) : Color(red:0.53,green:0.34,blue:0.23)
    }
    private var design: Font.Design { [.serif,.default,.monospaced,.rounded][font] }

    private func rubyText(_ text:String,size:CGFloat)->Text{
        let pattern=#"[｜|]《|[｜|]([^｜|《》\n]{1,20})《([^《》\n]{1,30})》|\{([^{}|\n]{1,20})\|([^{}|\n]{1,30})\}|([\p{Han}々〆ヵヶ]{1,20})《([\p{Hiragana}\p{Katakana}ー]{1,30})》"#
        guard let regex=try? NSRegularExpression(pattern:pattern)else{return Text(text)}
        let ns=text as NSString
        var offset=0,result=Text("")
        for match in regex.matches(in:text,range:NSRange(location:0,length:ns.length)){
            result=result+Text(ns.substring(with:NSRange(location:offset,length:match.range.location-offset)))
            if let index=[1,3,5].first(where:{match.range(at:$0).location != NSNotFound}){
                result=result+Text(ns.substring(with:match.range(at:index)))
                if showRuby {result=result+Text(ns.substring(with:match.range(at:index+1))).font(.system(size:size*0.58)).baselineOffset(size*0.38)}
            }else{result=result+Text("《")}
            offset=match.range.location+match.range.length
        }
        return result+Text(ns.substring(from:offset))
    }
    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let margin = w * (template == 4 ? 0.12 : 0.08)
            let coverSize = min(w * (template == 0 ? 0.16 : template == 3 ? 0.28 : 0.23),geo.size.height*0.36)
            let available = max(1,geo.size.height - 2*margin - coverSize - 45)
            let baseFont = min(w * 0.045, available / CGFloat(max(1,lines.count)) * 0.59)
            ZStack {
                (dark ? Color(red:0.08,green:0.12,blue:0.16) : Color(red:0.96,green:0.93,blue:0.88))
                tint.opacity(extractColor ? 0.23 : 0.06)
                if let cover, template == 2 || template == 3 {
                    Image(uiImage:cover).resizable().scaledToFill()
                        .frame(width:geo.size.width,height:geo.size.height)
                        .offset(x:shift*w*0.15).blur(radius:CGFloat(blur)*w*0.025)
                        .clipped().opacity(0.16)
                }
                VStack(alignment:.leading,spacing:w*0.025) {
                    HStack(alignment:.top,spacing:w*0.03) {
                        if let cover {
                            Image(uiImage:cover).resizable().scaledToFill().frame(width:coverSize,height:coverSize).clipped()
                        }
                        VStack(alignment:.leading,spacing:6) {
                            Text(title).font(.system(size:w*0.038,weight:.bold,design:design))
                            Text(artist).font(.system(size:w*0.026,design:design)).opacity(0.8)
                        }
                        Spacer(minLength:0)
                    }
                    VStack(alignment:.leading,spacing:baseFont*0.30) {
                        ForEach(Array(lines.enumerated()),id:\.offset) { index,line in
                            rubyText(line,size:baseFont).font(.system(size:max(2,baseFont),weight:index == emphasis ? .bold : .regular,design:design))
                                .foregroundStyle(index == emphasis ? tint : dark ? Color.white : Color.black)
                        }
                    }.minimumScaleFactor(0.2).frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.topLeading).clipped()
                    HStack(alignment:.bottom) {
                        VStack(alignment:.leading,spacing:8) {
                            if let progress { ProgressView(value:min(1,max(0,progress))).tint(tint) }
                            Text(showDate ? Date().formatted(date:.numeric,time:.omitted)+" · Yorushika Player" : "Yorushika Player")
                                .font(.system(size:w*0.022,design:design))
                        }
                        if let qr { Image(uiImage:qr).interpolation(.none).resizable().frame(width:w*0.10,height:w*0.10).padding(3).background(.white) }
                    }
                }.padding(margin).foregroundStyle(dark ? Color.white : Color.black)
            }
        }.aspectRatio(ratio,contentMode:.fit).clipped()
    }
}

struct CardStudio: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let input: CardInput
    @State private var title = ""
    @State private var artist = ""
    @State private var text = ""
    @State private var whole = false
    @State private var bilingual=false
    @State private var showRuby=true
    @State private var template = 1
    @State private var aspect = 0
    @State private var font = 0
    @State private var style = 0
    @State private var blur = 0
    @State private var shift = 0.0
    @State private var emphasis = -1
    @State private var extractColor = false
    @State private var date = false
    @State private var progress = true
    @State private var showQr = false
    @State private var resolution = 0
    @State private var cover: UIImage?
    @State private var picker: PhotosPickerItem?
    @State private var exported: URL?
    @State private var error = false
    @State private var l4uPreviewImage: UIImage?
    @State private var l4uAspect: CGFloat = 0.75
    @State private var l4uReady = false
    @State private var l4uFailed = false

    private var s: StudioStrings { strings.studio }
    private var ratio: CGFloat { [3/4.0,1,9/16.0,16/9.0][aspect] }
    private var neteaseID: String? {
        guard input.id.hasPrefix("netease:") else {return nil}
        let id=String(input.id.dropFirst(8))
        return id.allSatisfy(\.isNumber) && !id.isEmpty ? id : nil
    }
    private var qr: UIImage? {
        guard showQr,let id=neteaseID else {return nil}
        let filter = CIFilter.qrCodeGenerator()
        filter.message=Data("https://music.163.com/song?id=\(id)".utf8)
        guard let out=filter.outputImage,let cg=CIContext().createCGImage(out,from:out.extent) else {return nil}
        return UIImage(cgImage:cg)
    }
    private var canvas: CardCanvas {
        CardCanvas(title:title,artist:artist,lines:text.components(separatedBy:.newlines).filter{!$0.isEmpty},template:template,ratio:ratio,font:font,style:style,cover:cover,extractColor:extractColor,blur:blur,shift:shift,emphasis:emphasis,showDate:date,progress:progress ? input.progress : nil,qr:qr,showRuby:showRuby)
    }
    private var lyrics4UStateJson: String {
        let layoutNames = ["compact", "classic", "immersive", "depth", "space"]
        let ratioNames = ["3:4", "1:1", "9:16", "16:9"]
        let fontNames = ["serif", "sans", "mono", "hand"]
        let styleNames = ["natural", "light", "dark", "colorful"]
        let lines = text.components(separatedBy: .newlines).filter { !$0.isEmpty }
        let dict: [String: Any] = [
            "layout": layoutNames[max(0, min(layoutNames.count - 1, template))],
            "aspect": ratioNames[max(0, min(ratioNames.count - 1, aspect))],
            "font": fontNames[max(0, min(fontNames.count - 1, font))],
            "style": styleNames[max(0, min(styleNames.count - 1, style))],
            "blur": blur,
            "shift": shift,
            "title": title,
            "artist": artist,
            "lines": lines,
            "focusIndex": emphasis,
            "useCoverColor": extractColor,
            "showDate": date,
            "showProgress": progress && input.progress != nil,
            "progress": input.progress ?? 0,
            "showRuby": showRuby,
            "seed": "#8E4C5C",
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let raw = String(data: data, encoding: .utf8) else { return "{}" }
        return raw
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment:.leading,spacing:12) {
                    ZStack {
                        // 优先展示与 Android / PC 一致的 Lyrics 4U WKWebView 渲染预览，异常时自动回退原生 CardCanvas
                        if let img = l4uPreviewImage, !l4uFailed {
                            Image(uiImage: img)
                                .resizable()
                                .aspectRatio(l4uAspect, contentMode: .fit)
                                .frame(maxWidth: 440)
                        } else {
                            canvas.frame(maxWidth: 440)
                        }
                        if !l4uFailed && Lyrics4UCardWKWebView.locateHtmlURL() != nil {
                            Lyrics4UCardWKWebView(
                                stateJson: lyrics4UStateJson,
                                coverImage: cover,
                                onPreviewImage: { img, asp in
                                    l4uPreviewImage = img
                                    l4uAspect = asp
                                },
                                onHostReady: { l4uReady = true },
                                onHostError: { l4uFailed = true }
                            )
                            .frame(width: 2, height: 2)
                            .opacity(0.01)
                            .allowsHitTesting(false)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    choices(s.layout,[s.compact,s.classic,s.immersive,s.depth,s.space],$template)
                    choices(s.aspect,["3:4","1:1","9:16","16:9"],$aspect)
                    choices(s.font,[s.serif,s.sans,s.mono,s.hand],$font)
                    choices(s.style,[s.natural,s.light,s.dark,s.colorful],$style)
                    choices(s.blur,["0","1","2","3"],$blur)
                    if template == 3 { Slider(value:$shift,in:-1...1) }
                    Toggle(s.wholeSong,isOn:$whole).onChange(of:whole){ _,all in text=all ? (bilingual ? input.translatedFull ?? input.fullText ?? input.excerpt : input.fullText ?? input.excerpt) : (bilingual ? input.translatedExcerpt ?? input.excerpt:input.excerpt) }
                    TextField(s.trackInfo,text:$title).textFieldStyle(.roundedBorder)
                    TextField("",text:$artist).textFieldStyle(.roundedBorder)
                    Text(s.lyricsEdit).font(.caption)
                    TextEditor(text:$text).frame(minHeight:110).onChange(of:text){ _,value in
                        if !whole {let bounded=value.components(separatedBy:.newlines).prefix(5).joined(separator:"\n");if bounded != value{text=bounded}}
                    }
                    Text(s.focus).font(.caption)
                    ScrollView(.horizontal) { HStack {
                        ForEach(Array(text.components(separatedBy:.newlines).prefix(100).enumerated()),id:\.offset){ index,line in
                            Button(String(line.prefix(20))) {emphasis=emphasis == index ? -1 : index}
                                .buttonStyle(.bordered).tint(emphasis==index ? palette.primary : palette.muted)
                        }
                    }}
                    PhotosPicker(selection:$picker,matching:.images){Text(s.cover)}
                    if input.translatedExcerpt != nil {Toggle(s.bilingual,isOn:$bilingual).onChange(of:bilingual){_,value in text=whole ? (value ? input.translatedFull ?? input.fullText ?? input.excerpt:input.fullText ?? input.excerpt):(value ? input.translatedExcerpt ?? input.excerpt:input.excerpt)}}
                    Toggle(s.ruby,isOn:$showRuby)
                    Toggle(s.coverColor,isOn:$extractColor)
                    Toggle(s.date,isOn:$date)
                    if input.progress != nil {Toggle(s.progress,isOn:$progress)}
                    if neteaseID != nil {Toggle(s.qr,isOn:$showQr)}
                    choices("",["1080","2160"],$resolution)
                    Button(s.export) {exportCard()}.buttonStyle(.borderedProminent)
                    if let exported { ShareLink(item:exported){Label(s.share,systemImage:"square.and.arrow.up")} }
                    if error {Text(s.exportFailed)}
                }.padding(16)
            }
            .navigationTitle(s.studio).navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement:.cancellationAction){Button(strings.cancel){dismiss()}} }
        }.tint(palette.primary)
        .task {
            title=input.title;artist=input.artist;text=input.excerpt
            if let asset=input.coverAsset {cover=UIImage(named:asset)}
            if let raw=input.coverURL,let url=URL(string:raw),["https","http"].contains(url.scheme ?? ""),
               let (data,_)=try? await URLSession.shared.data(from:url),let image=UIImage(data:data){cover=image}
        }
        .task(id:picker) {
            if let data=try? await picker?.loadTransferable(type:Data.self),let image=UIImage(data:data){cover=image}
        }
    }

    private func choices(_ name:String,_ values:[String],_ selection:Binding<Int>) -> some View {
        VStack(alignment:.leading,spacing:4) {
            if !name.isEmpty {Text(name).font(.caption)}
            ScrollView(.horizontal,showsIndicators:false){HStack{
                ForEach(values.indices,id:\.self){index in
                    Button(values[index]){selection.wrappedValue=index}
                        .buttonStyle(.bordered).tint(selection.wrappedValue==index ? palette.primary : palette.muted)
                }
            }}
        }
    }
    @MainActor private func exportCard() {
        // 优先导出 Lyrics 4U 渲染结果，未就绪时回退原生 ImageRenderer
        if let preview = l4uPreviewImage, !l4uFailed, let data = preview.pngData() {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("yorushika-\(UUID().uuidString).png")
            do { try data.write(to: url, options: .atomic); exported = url; error = false; return } catch {}
        }
        let width:CGFloat=resolution == 0 ? 1080 : 2160
        let renderer=ImageRenderer(content:canvas.frame(width:width,height:width/ratio))
        renderer.scale=1
        guard let data=renderer.uiImage?.pngData() else {error=true;return}
        let url=FileManager.default.temporaryDirectory.appendingPathComponent("yorushika-\(UUID().uuidString).png")
        do {try data.write(to:url,options:.atomic);exported=url;error=false} catch {self.error=true}
    }
}
