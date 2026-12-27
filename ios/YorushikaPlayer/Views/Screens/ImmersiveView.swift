import SwiftUI
import PhotosUI
import AVFoundation
import UIKit
import YorushikaCore

struct ImmersiveView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduced
    let store:YorushikaAppStore
    @State private var scene=0
    @State private var windowVideo=false
    private var linked:MvItem?{store.currentTrackId.flatMap { store.preferredVideo(for: $0) }}
    @State private var picture=0
    @State private var fireworks=0
    @State private var picks:[PhotosPickerItem]=[]
    @State private var showChapters=false
    @State private var hanabiAssets: HanabiBundleAssets?
    @State private var showHud = true
    private var chapter:String?{MoonChapters.titles.first{CatalogData.sameSongTitle(store.currentTrack?.title ?? "",$0)}}
    private var photos:[String]{store.creative.filmPhotos ?? []}
    private var walked:Set<String>{store.creative.moonWalked ?? []}
    private var s:StudioStrings{strings.studio}
    private var progress:Double{store.durationSeconds>0 ? max(0,min(1,store.positionSeconds/store.durationSeconds)):0}
    private var line:String {
        guard let lyrics=store.currentLyrics,let index=LyricsParser.activeLineIndex(in:lyrics.lines,positionSeconds:store.positionSeconds,offsetSeconds:lyrics.offsetSeconds),lyrics.lines.indices.contains(index)else{return store.currentTrack?.title ?? ""}
        return lyrics.lines[index].text
    }
    var body:some View{
        VStack(alignment:.leading,spacing:12){
            CreativeHeader(title:s.scene){store.secondaryDestination=nil}
            ScrollView(.horizontal,showsIndicators:false){HStack{
                ForEach(Array(([s.window,s.film,s.ink,s.moon]+(store.theme451Unlocked ? [s.fire]:[])).enumerated()),id:\.offset){index,title in
                    Button(title){scene=index}.buttonStyle(.bordered).tint(scene==index ? palette.primary : palette.muted)
                }
            }}
            if scene==0 && linked != nil {Toggle(s.onlineMv,isOn:$windowVideo)}
            if scene==1 {
                HStack {
                    PhotosPicker(selection:$picks,maxSelectionCount:18,matching:.images){Text(s.illustration+" · \(photos.count)/18")}
                    if !photos.isEmpty {Button(strings.confirmDelete,role:.destructive){store.creative.filmPhotos=photos.filter{$0 != photos[picture%photos.count]};store.persist()}}
                }
            }
            if scene==3 {Button((chapter ?? s.moon)+" · \(walked.count)/15"){showChapters=true}}
            TimelineView(.animation(paused:reduced || store.creative.reduceMotion || !store.themeEffectsEnabled)){timeline in
                let phase=timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy:16)/16
                ZStack {
                    Canvas{ctx,size in
                        let w=size.width,h=size.height
                        func rect(_ color:Color,_ x:CGFloat,_ y:CGFloat,_ width:CGFloat,_ height:CGFloat){ctx.fill(Path(CGRect(x:x,y:y,width:width,height:height)),with:.color(color))}
                        func circle(_ color:Color,_ x:CGFloat,_ y:CGFloat,_ radius:CGFloat){ctx.fill(Path(ellipseIn:CGRect(x:x-radius,y:y-radius,width:radius*2,height:radius*2)),with:.color(color))}
                        switch scene {
                        case 0:
                            ctx.fill(Path(CGRect(origin:.zero,size:size)),with:.linearGradient(Gradient(colors:[Color(hex:0x132D49),Color(hex:0x486A81),Color(hex:0x101F35)]),startPoint:.zero,endPoint:CGPoint(x:0,y:h)))
                            for j in 0...12 {
                                let x=(Double(j)*0.19-phase*0.7).truncatingRemainder(dividingBy:1)
                                let left=(x<0 ? x+1:x)*w
                                let height=h*(0.12+Double(j%4)*0.06)
                                rect(Color(hex:0x14272E),left,h*0.69-height,w*0.13,height)
                                for k in 0...2{rect(Color(hex:0xD3B882),left+w*0.01,h*0.69-height+Double(k)*height/4,w*0.018,height*0.1)}
                            }
                            rect(Color(hex:0x12181F),0,h*0.68,w,h*0.045);rect(Color(hex:0x12181F),w*0.48,0,w*0.045,h*0.72)
                            for j in 0..<min(8,fireworks){for k in 0..<12{
                                let angle=Double(k)*Double.pi/6,r=w*(0.03+0.13*phase)
                                circle(Color(hex:0xFFD08B),w*(0.2+Double(j%3)*0.27)+cos(angle)*r,h*(0.2+Double(j%2)*0.17)+sin(angle)*r,2)
                            }}
                        case 1:
                            rect(Color(hex:0x25201A),0,0,w,h)
                            for j in 0...16 {rect(Color(hex:0xE9D7B8),w*0.03,Double(j)*h/16,w*0.055,h*0.027);rect(Color(hex:0xE9D7B8),w*0.91,Double(j)*h/16,w*0.055,h*0.027)}
                        case 2:
                            rect(Color(hex:0xE5DED1),0,0,w,h)
                            for j in 1...10 {rect(Color(hex:0x9A8D80).opacity(0.3),Double(j)*w/11,0,1,h)}
                            circle(Color(hex:0x81656A).opacity(0.14),w*0.76,h*0.22,w*(0.16+0.4*phase))
                        case 3:
                            ctx.fill(Path(CGRect(origin:.zero,size:size)),with:.linearGradient(Gradient(colors:[Color(hex:0x07142F),Color(hex:0x315070),Color(hex:0x15223F)]),startPoint:.zero,endPoint:CGPoint(x:0,y:h)))
                            circle(Color(hex:0xF7E5A2),w*0.7,h*0.21,w*0.14)
                            for j in 0...36{circle(.white.opacity(0.4),Double(j*71%101)*w/101,Double(j*43%58)*h/100,1.3)}
                            rect(Color(hex:0xCFB978),0,h*0.79,w,2)
                            for j in 0...12{circle(Color(hex:0xE4D18A).opacity(Double(j)/12<=progress ? 0.8:0.12),Double(j)*w/14+w*0.02,h*0.78+Double(j%2)*7,w*0.012)}
                        default:
                            rect(Color(hex:0x160A0B),0,0,w,h)
                            for j in 0...21{
                                let x=Double(j*43%101)*w/101,t=h*(0.42+0.3*sin(Double(j)+phase*6.28))
                                var path=Path();path.move(to:CGPoint(x:x,y:h));path.addQuadCurve(to:CGPoint(x:x+w*0.04,y:t),control:CGPoint(x:x-w*0.05,y:t+h*0.18));path.addQuadCurve(to:CGPoint(x:x+w*0.09,y:h),control:CGPoint(x:x+w*0.10,y:t+h*0.25));path.closeSubpath()
                                ctx.fill(path,with:.linearGradient(Gradient(colors:[Color(hex:0xFFC666),Color(hex:0x9F1D1F)]),startPoint:CGPoint(x:0,y:t),endPoint:CGPoint(x:0,y:h)))
                            }
                        }
                    }
                    if scene==0{
                        // 深夜电车：叠加真实夜云滚动、8x6 烟花帧图集与轻微晃动的车厢/吊环（对齐 Android / PC）
                        let swayX = (reduced || store.creative.reduceMotion) ? 0.0 : sin(phase * .pi * 4.0) * 3.5
                        let swayY = (reduced || store.creative.reduceMotion) ? 0.0 : cos(phase * .pi * 6.0) * 2.2
                        let gripSway = (reduced || store.creative.reduceMotion) ? 0.0 : sin(phase * .pi * 4.0 + 0.5) * 4.5
                        ZStack{
                            if windowVideo,let linked{
                                TrainWindowPlayer(item:linked,store:store)
                            } else if let assets = hanabiAssets {
                                HanabiWindowScene(assets: assets, phase: phase, extraBursts: fireworks)
                            }
                            Image("scene_train").resizable().scaledToFill()
                                .offset(x: swayX, y: swayY)
                            Image("scene_train_grips").resizable().scaledToFill()
                                .offset(x: swayX + gripSway, y: swayY * 0.6)
                        }.aspectRatio(1.6,contentMode:.fit).clipped()
                    }
                    if scene==2{
                        // 原稿墨流：1:1 复刻 PC / Android 离线 WKWebView 渗墨长卷
                        if InkflowWKWebView.locateHtmlURL() != nil {
                            InkflowWKWebView(
                                trackId: store.currentTrackId ?? "",
                                title: store.currentTrack?.title ?? "",
                                artist: store.currentTrack?.artist ?? "",
                                durationMs: Int64(store.durationSeconds * 1000.0),
                                positionMs: Int64(store.positionSeconds * 1000.0),
                                isPlaying: store.isPlaying,
                                showTranslation: store.showTranslation,
                                lyrics: store.currentLyrics,
                                accentHex: "#8E4C5C",
                                onSeekTo: { ms in store.seek(to: Double(ms) / 1000.0) },
                                onToggleHud: { showHud.toggle() }
                            )
                        }
                    }
                    if scene==3{
                        Image("scene_moon_girl").resizable().scaledToFit().frame(maxWidth:150,maxHeight:180)
                            .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.bottomTrailing).opacity(0.8)
                    }
                    if scene==0,CatalogData.sameSongTitle(store.currentTrack?.title ?? "","春泥棒"),progress>0.8{
                        Canvas{context,size in
                            for j in 0..<24{
                                let x=(Double(j)*0.17+phase*0.3).truncatingRemainder(dividingBy:1)*size.width
                                let y=(Double(j)*0.13+phase).truncatingRemainder(dividingBy:1)*size.height
                                context.fill(Path(ellipseIn:CGRect(x:x,y:y,width:10,height:6)),with:.color(Color(hex:0xF2C0C9).opacity(0.68)))
                            }
                        }
                    }
                    if scene==1 {
                        if !photos.isEmpty {
                            let item=photos[picture%photos.count]
                            VStack{SquareCoverImage(assetName:nil,size:200,localImagePath:item);Button(s.next){picture+=1}}.foregroundStyle(.white)
                        }
                    }else if scene==3 && (walked.count>=5 || chapter==MoonChapters.titles.last){
                        VStack{Text("🐸").font(.largeTitle);Text(line).foregroundStyle(.white)}
                    }else if scene==4{
                        let reveal=reduced || store.creative.reduceMotion ? 1.0:min(1,phase*1.8)
                        Text(String(line.prefix(Int(Double(line.count)*reveal)))).font(.title2).foregroundStyle(Color(hex:0xFFCC99))
                    }else if scene != 0 && !(scene == 2 && InkflowWKWebView.locateHtmlURL() != nil){
                        Text(scene==2 ? line.map(String.init).joined(separator:"\n"):line)
                            .foregroundStyle(scene==2 ? Color.black:.white).font(.title3).multilineTextAlignment(.center).padding(20)
                    }
                }.clipped().onTapGesture{fireworks+=1}
            }
            if scene==0 && !line.isEmpty{Text(line).font(.caption)}
            Text(store.currentTrack?.title ?? "").font(.headline)
            ProgressView(value:progress)
            // 沉浸模式切歌控制：上一曲 / 播放暂停 / 下一曲
            HStack(spacing: 24) {
                Button {
                    store.skipPrevious()
                } label: {
                    Image(systemName: "backward.end.fill")
                        .font(.title3)
                        .foregroundStyle(.white.opacity(0.9))
                }
                .accessibilityLabel("上一曲")

                Button(store.isPlaying ? s.pause : s.play) {
                    store.togglePlayPause()
                }
                .buttonStyle(.borderedProminent)

                Button {
                    store.skipNext()
                } label: {
                    Image(systemName: "forward.end.fill")
                        .font(.title3)
                        .foregroundStyle(.white.opacity(0.9))
                }
                .accessibilityLabel("下一曲")
            }
            .frame(maxWidth: .infinity)
        }.padding(16)
        // 沉浸场景铺满整个屏幕（含刘海/灵动岛区域），适配各种屏幕比例避免侧边黑边
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: 0x0E131B).ignoresSafeArea())
        .onAppear{
            if hanabiAssets == nil {
                hanabiAssets = HanabiBundleAssets.load()
            }
            switch store.themePreset{
            case .makeinu:scene=1
            case .manuscript:scene=2
            case .tsuki:scene=3
            case .fire451:scene=store.theme451Unlocked ? 4:0
            default:scene=0
            }
        }
        .task(id:chapter){if let chapter,store.isPlaying,scene==3 {store.creative.moonWalked=walked.union([chapter]);store.persist()}}
        .onChange(of:scene){if let chapter,scene==3,store.isPlaying {store.creative.moonWalked=walked.union([chapter]);store.persist()}}
        // 对齐 PC 端 tsuki-scene.ts：说明《月を歩いている》(2016) 15 章绘本足迹与彩蛋解锁规则
        .sheet(isPresented:$showChapters){
            NavigationStack{
                List{
                    Section{
                        Text("《月を歩いている》(2016) 绘本足迹：播放对应曲目即可点亮章节，集齐 15 章解锁初回限定彩蛋『花の咲いたカエル（帰る）』。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    Section{
                        ForEach(Array(MoonChapters.titles.enumerated()),id:\.offset){index,title in
                            let isWalked = walked.contains(title)
                            HStack{
                                Text(String(format:"%02d · %@",index+1,title))
                                    .foregroundStyle(isWalked ? palette.primary : .secondary)
                                Spacer()
                                Text(isWalked ? "● 已点亮" : "○")
                                    .font(.caption)
                                    .foregroundStyle(isWalked ? palette.primary : .secondary.opacity(0.6))
                            }
                        }
                    }
                }
                .navigationTitle("\(s.moon) · \(walked.count)/15")
                .toolbar{Button(strings.cancel){showChapters=false}}
            }
        }
        .task(id:picks){
            let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("film-photos",isDirectory:true)
            try? FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
            var saved=photos
            for pick in picks.prefix(max(0,18-photos.count)){
                if let data=try? await pick.loadTransferable(type:Data.self),let image=UIImage(data:data),let jpeg=image.jpegData(compressionQuality:0.8){
                    let url=folder.appendingPathComponent(UUID().uuidString+".jpg")
                    if (try? jpeg.write(to:url,options:.atomic)) != nil{saved.append(url.path)}
                }
            }
            if saved != photos{store.creative.filmPhotos=saved;store.persist()}
        }
    }
}

private final class TrainVideoLayer:UIView {
    override class var layerClass:AnyClass{AVPlayerLayer.self}
    var playerLayer:AVPlayerLayer{layer as! AVPlayerLayer}
}
private struct TrainVideoSurface:UIViewRepresentable {
    let player:AVPlayer
    func makeUIView(context:Context)->TrainVideoLayer{
        let view=TrainVideoLayer();view.playerLayer.player=player;view.playerLayer.videoGravity = .resizeAspectFill;return view
    }
    func updateUIView(_ view:TrainVideoLayer,context:Context){view.playerLayer.player=player}
}
private struct TrainWindowPlayer:View {
    let item:MvItem
    let store:YorushikaAppStore
    @State private var player=AVPlayer()
    @State private var scoped:URL?
    var body:some View{
        TrainVideoSurface(player:player)
            .task(id:item.id){
                scoped?.stopAccessingSecurityScopedResource();scoped=nil
                var stale=false
                let url=item.bookmarkData.flatMap{try? URL(resolvingBookmarkData:$0,options:[],relativeTo:nil,bookmarkDataIsStale:&stale)} ?? URL(string:item.filePath)
                guard let url else{return}
                if url.startAccessingSecurityScopedResource(){scoped=url}
                player.isMuted=true;player.replaceCurrentItem(with:AVPlayerItem(url:url));sync()
            }
            .onChange(of:store.positionSeconds){sync()}
            .onChange(of:store.isPlaying){sync()}
            .onDisappear{player.pause();player.replaceCurrentItem(with:nil);scoped?.stopAccessingSecurityScopedResource()}
    }
    private func sync(){
        let time=player.currentTime().seconds
        if !time.isFinite || abs(time-store.positionSeconds)>1 {player.seek(to:CMTime(seconds:store.positionSeconds,preferredTimescale:600))}
        if store.isPlaying{player.play()}else{player.pause()}
    }
}

/// 从 Bundle 加载与 Android / PC 一致的烟花精灵图集（8x6 = 48 帧，每格 128x128）与远近夜云贴图。
private struct HanabiBundleAssets {
    let sprites: [CGImage]
    let cloudFar: UIImage?
    let cloudNear: UIImage?

    static func locate(_ name: String) -> URL? {
        if let u = Bundle.main.url(forResource: name, withExtension: "webp", subdirectory: "YorushikaAssets/hanabi") {
            return u
        }
        return Bundle.main.url(forResource: name, withExtension: "webp", subdirectory: "hanabi")
    }

    static func load() -> HanabiBundleAssets {
        let names = ["hanabi-kamuro", "hanabi-sakura", "hanabi-cyan", "hanabi-rainbow", "hanabi-emerald"]
        var loadedSprites: [CGImage] = []
        for name in names {
            if let url = locate(name),
               let img = UIImage(contentsOfFile: url.path),
               let cg = img.cgImage {
                loadedSprites.append(cg)
            }
        }
        let farImg = locate("night-clouds-far").flatMap { UIImage(contentsOfFile: $0.path) }
        let nearImg = locate("night-clouds-near").flatMap { UIImage(contentsOfFile: $0.path) }
        return HanabiBundleAssets(sprites: loadedSprites, cloudFar: farImg, cloudNear: nearImg)
    }
}

/// 深夜电车窗外真实夜云 + 8x6 烟花图集渲染层（与 Android ImmersiveScreen 保持一致）。
private struct HanabiWindowScene: View {
    let assets: HanabiBundleAssets
    let phase: Double
    let extraBursts: Int

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                if let far = assets.cloudFar {
                    let farShift = -CGFloat((phase * 0.5).truncatingRemainder(dividingBy: 1.0)) * w
                    Image(uiImage: far).resizable().scaledToFill()
                        .frame(width: w, height: h).offset(x: farShift).opacity(0.45)
                    Image(uiImage: far).resizable().scaledToFill()
                        .frame(width: w, height: h).offset(x: farShift + w).opacity(0.45)
                }
                if let near = assets.cloudNear {
                    let nearShift = -CGFloat((phase * 1.1).truncatingRemainder(dividingBy: 1.0)) * w
                    Image(uiImage: near).resizable().scaledToFill()
                        .frame(width: w, height: h).offset(x: nearShift).opacity(0.55)
                    Image(uiImage: near).resizable().scaledToFill()
                        .frame(width: w, height: h).offset(x: nearShift + w).opacity(0.55)
                }
                if !assets.sprites.isEmpty {
                    let shotCount = min(3, 1 + (extraBursts % 3))
                    ForEach(0..<shotCount, id: \.self) { idx in
                        let offsetPhase = (phase * 4.0 + Double(idx) * 0.37).truncatingRemainder(dividingBy: 1.0)
                        let spriteIdx = (idx + extraBursts) % assets.sprites.count
                        let sprite = assets.sprites[spriteIdx]
                        let frameIdx = min(47, max(0, Int(offsetPhase * 48.0)))
                        let col = frameIdx % 8
                        let row = frameIdx / 8
                        let cellRect = CGRect(x: col * 128, y: row * 128, width: 128, height: 128)
                        if let frameCG = sprite.cropping(to: cellRect) {
                            let fx = CGFloat(0.24 + Double(idx) * 0.28) * w
                            let fy = CGFloat(0.26 + Double(idx % 2) * 0.14) * h
                            let drawSize = h * 0.42
                            Image(decorative: frameCG, scale: 1.0)
                                .resizable()
                                .frame(width: drawSize, height: drawSize)
                                .blendMode(.screen)
                                .position(x: fx, y: fy)
                        }
                    }
                }
            }
            .frame(width: w, height: h)
            .clipped()
        }
    }
}
