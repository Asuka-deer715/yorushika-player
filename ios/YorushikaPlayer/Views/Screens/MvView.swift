import AVFoundation
import AVKit
import SwiftUI
import YorushikaCore

struct MvView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onImportMv: () -> Void
    let onImportMvLyrics: (String) -> Void
    @State private var category=0
    @State private var filter=""
    @State private var remote:MvItem?
    @State private var online=false
    @State private var bili=false
    @State private var coverOnly=false
    @State private var editing:MvItem?
    @State private var rename=""
    @State private var fullscreen=false
    @State private var avPlayer: AVPlayer?
    @State private var timeObserver: Any?
    @State private var mvPositionSeconds: Double = 0

    var body: some View {
        let activeMv = remote ?? store.activeMvId.flatMap { id in store.mvItems.first { $0.id == id } } ?? store.mvItems.first
        let activeLyrics = activeMv.flatMap { store.loadLyricsForMv($0) }
        let activeLineIdx: Int? = activeLyrics.flatMap { lyrics in
            LyricsParser.activeLineIndex(in: lyrics.lines, positionSeconds: mvPositionSeconds, offsetSeconds: activeMv?.lyricsOffsetSeconds ?? 0)
        }
        let activeLine: LyricLine? = {
            guard let lyrics = activeLyrics, let idx = activeLineIdx, idx >= 0, idx < lyrics.lines.count else { return nil }
            return lyrics.lines[idx]
        }()
        let activeTranslation: String? = {
            guard store.showTranslation, let lyrics = activeLyrics, let idx = activeLineIdx, let line = activeLine else { return nil }
            return LyricsParser.findMatchedText(in: lyrics.translationLines, targetTimeSeconds: line.timeSeconds, fallbackIndex: idx)
        }()

        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Button(action: onBack) {
                        Image(systemName: "chevron.left")
                            .font(.headline)
                            .foregroundStyle(palette.text)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    Text(strings.mvLibrary)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button(action: onImportMv) {
                        Label(strings.importVideo, systemImage: "plus")
                            .font(.caption.weight(.medium))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }

                HStack{
                    Button(strings.studio.onlineMv){online=true}
                    Button(strings.studio.bilibili){bili=true}
                }.buttonStyle(.bordered)
                Picker(strings.studio.category,selection:$category){
                    Text(strings.allLabel).tag(0)
                    Text(strings.studio.officialMv).tag(1)
                    Text(strings.studio.live).tag(2)
                    Text(strings.studio.unclassified).tag(3)
                }.pickerStyle(.segmented)
                TextField(strings.studio.rename,text:$filter).textFieldStyle(.roundedBorder)
                if let activeMv {
                    VStack(spacing: 8) {
                        ZStack(alignment: .bottom) {
                            VideoPlayer(player: avPlayer)
                                .aspectRatio(16.0 / 9.0, contentMode: .fit)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                .onAppear { loadVideo(activeMv) }
                                .onChange(of: activeMv.id) { _, _ in loadVideo(activeMv) }
                                .onChange(of: store.audioPlayGeneration) { _, _ in
                                    // D01: immediately pause MV if main audio starts playing
                                    avPlayer?.pause()
                                }
                                .onChange(of: store.effectiveVolume) { _, newVol in
                                    avPlayer?.volume = newVol
                                }
                                .onDisappear { tearDownPlayer() }

                            if coverOnly {
                                Rectangle().fill(palette.background).overlay{
                                    Text(activeMv.title).foregroundStyle(palette.text)
                                }
                            }
                            if let line = activeLine, !line.text.isEmpty {
                                VStack(spacing: 2) {
                                    Text(line.text)
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(.white)
                                        .multilineTextAlignment(.center)
                                    if let trans = activeTranslation, !trans.isEmpty {
                                        Text(trans)
                                            .font(.caption2)
                                            .foregroundStyle(.white.opacity(0.82))
                                            .multilineTextAlignment(.center)
                                    }
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 5)
                                .background(.black.opacity(0.55))
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                                .padding(.bottom, 12)
                            }
                        }

                        HStack{
                            Button(strings.studio.coverOnly){coverOnly.toggle()}
                            Button(strings.studio.fullscreen){fullscreen=true}
                        }.buttonStyle(.bordered)
                        // G05 & G11: independent MV lyrics timing offset + MV-specific LRC import
                        HStack(spacing: 10) {
                            if activeLyrics != nil {
                                Button("-0.5s") { store.adjustMvLyricsOffset(mvId: activeMv.id, by: -0.5) }
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                                Button("\(String(format: "%.1fs", activeMv.lyricsOffsetSeconds)) · \(strings.tapResetZero)") {
                                    store.resetMvLyricsOffset(mvId: activeMv.id)
                                }
                                .font(.caption)
                                .foregroundStyle(palette.muted)
                                Button("+0.5s") { store.adjustMvLyricsOffset(mvId: activeMv.id, by: 0.5) }
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                            }
                            Spacer()
                            Button {
                                onImportMvLyrics(activeMv.id)
                            } label: {
                                Label(strings.mvImportLyrics, systemImage: "doc.badge.plus")
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.primary)
                            }
                        }
                        .buttonStyle(.plain)
                        .padding(.horizontal, 4)
                    }
                }

                if store.mvItems.isEmpty {
                    Text(strings.mvEmptyHint)
                        .font(.subheadline)
                        .foregroundStyle(palette.muted)
                        .padding(20)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                } else {
                    ForEach(store.mvItems.filter{mv in
                        (category==0 || (store.creative.videoCategories[mv.id] ?? 2)==category-1) &&
                        (filter.isEmpty || (store.creative.videoTitles[mv.id] ?? mv.title).localizedCaseInsensitiveContains(filter))
                    }) { mv in
                        let linkedTrack = mv.linkedTrackId.flatMap { id in store.tracks.first { $0.id == id } }
                        HStack(spacing: 10) {
                            Button {
                                remote=nil;store.activeMvId = mv.id
                            } label: {
                                VStack(alignment: .leading, spacing: 3) {
                                    VideoThumbnailView(mv:mv)
                                    Text(store.creative.videoTitles[mv.id] ?? mv.title)
                                        .font(.subheadline.weight(.medium))
                                        .foregroundStyle(palette.text.opacity(0.88))
                                        .lineLimit(1)
                                    Text(linkedTrack.map { "\(strings.mvLinkedPrefix)\($0.title)" } ?? strings.mvUnlinked)
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .buttonStyle(.plain)

                            Menu {
                                Button(strings.studio.rename){rename=store.creative.videoTitles[mv.id] ?? mv.title;editing=mv}
                                ForEach(Array([strings.studio.officialMv,strings.studio.live,strings.studio.unclassified].enumerated()),id:\.offset){index,label in
                                    Button(label){store.creative.videoCategories[mv.id]=index;store.persist()}
                                }
                                if let linkedTrack {
                                    Menu(strings.addToPlaylistTitle) {
                                        ForEach(store.playlists) { playlist in
                                            Button(playlist.name) { store.addTrack(linkedTrack.id, to: playlist.id) }
                                        }
                                    }.disabled(store.playlists.isEmpty)
                                }
                                Button(strings.mvUnlinkAction) { store.linkMv(mv.id, to: nil) }
                                ForEach(store.tracks) { track in
                                    Button(track.title) { store.linkMv(mv.id, to: track.id) }
                                }
                            } label: {
                                Image(systemName: "link")
                                    .foregroundStyle(palette.primary)
                            }

                            Button {
                                store.deleteMvItem(mv.id)
                            } label: {
                                Image(systemName: "trash")
                                    .foregroundStyle(palette.muted)
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(12)
                        .background(activeMv?.id == mv.id ? palette.primaryContainer : palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                }
            }
            .padding(18)
        }
        .onChange(of:store.videoCommand){
            if !bili, let player=avPlayer{
                if player.timeControlStatus == .playing{player.pause()}else{store.pauseForVideo();player.play()}
            }
        }
        .sheet(isPresented:$online){OnlineVideoView(store:store){video,url in remote=MvItem(title:video.title,filePath:url);online=false}}
        .onChange(of: bili) { if bili { avPlayer?.pause(); store.videoNowPlaying = nil } }
        .sheet(isPresented:$bili){BilibiliView(store:store)}
        .fullScreenCover(isPresented:$fullscreen){
            ZStack(alignment:.topTrailing){
                Color.black.ignoresSafeArea()
                VideoPlayer(player:avPlayer).ignoresSafeArea()
                Button(strings.cancel){fullscreen=false}.padding(20).foregroundStyle(.white)
            }
        }
        .alert(strings.studio.rename,isPresented:Binding(get:{editing != nil},set:{if !$0{editing=nil}}),presenting:editing){mv in
            TextField(strings.studio.rename,text:$rename)
            Button(strings.saveAction){if !rename.trimmingCharacters(in:.whitespaces).isEmpty{store.creative.videoTitles[mv.id]=rename;store.persist()}}
            Button(strings.cancel,role:.cancel){}
        }
    }

    private func tearDownPlayer() {
        if let token = timeObserver, let player = avPlayer {
            player.removeTimeObserver(token)
        }
        timeObserver = nil
        store.videoNowPlaying=nil
        avPlayer?.pause()
    }

    private func loadVideo(_ mv: MvItem) {
        tearDownPlayer()
        mvPositionSeconds = 0
        var stale = false
        let resolvedURL: URL? = mv.bookmarkData.flatMap {
            try? URL(resolvingBookmarkData: $0, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
        } ?? URL(string: mv.filePath)
        guard let url = resolvedURL else { return }
        _ = url.startAccessingSecurityScopedResource()
        let player = AVPlayer(url: url)
        player.volume = store.effectiveVolume
        let interval = CMTime(seconds: 0.25, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { time in
            MainActor.assumeIsolated {
            let s = time.seconds
            if s.isFinite && s >= 0 {
                mvPositionSeconds = s
            }
            let duration=player.currentItem?.duration.seconds ?? 0
            if !bili { store.videoNowPlaying=YorushikaAppStore.VideoPlayback(title:mv.title,position:max(0,s),duration:duration.isFinite ? duration : 0,playing:player.timeControlStatus == .playing) }
            if player.timeControlStatus == .playing && store.isPlaying {
                // D01: pause main audio whenever MV starts playing
                store.pauseForVideo()
            }
            }
        }
        avPlayer = player
    }
}

private struct OnlineVideoView:View{
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let store:YorushikaAppStore
    let selected:(OnlineVideo,String)->Void
    @State private var platform=OnlinePlatform.netease
    @State private var query=""
    @State private var results:[OnlineVideo]=[]
    @State private var busy=false
    @State private var failed=false
    var body:some View{
        VStack(alignment:.leading){
            CreativeHeader(title:strings.studio.onlineMv){dismiss()}
            Picker("",selection:$platform){ForEach(OnlinePlatform.allCases){p in Text(strings.shortLabel(for:p)).tag(p)}}.pickerStyle(.segmented)
            TextField(strings.searchPlaceholder,text:$query).textFieldStyle(.roundedBorder)
            Button(strings.searchTitle){
                busy=true;failed=false
                Task{results=await store.searchVideos(platform,query:query);busy=false;failed=results.isEmpty}
            }.disabled(query.isEmpty||busy)
            List(results){video in
                Button {
                    busy=true
                    Task {
                        if let url=await store.resolveVideo(video){store.pauseForVideo();selected(video,url)}
                        else{failed=true}
                        busy=false
                    }
                } label:{VStack(alignment:.leading){Text(video.title);Text(video.artist).font(.caption)}}
                .disabled(busy)
            }
            if busy{ProgressView()}
            if failed{Text(strings.searchNoResult)}
        }.padding(16)
    }
}

private struct VideoThumbnailView:View {
    let mv:MvItem
    @State private var image:UIImage?
    private static let cache=NSCache<NSString,UIImage>()
    var body:some View{
        Group{if let image{Image(uiImage:image).resizable().scaledToFill().frame(width:90,height:50).clipped()}}
            .task(id:mv.id){
                if let hit=Self.cache.object(forKey:mv.id as NSString){image=hit;return}
                var stale=false
                let url=mv.bookmarkData.flatMap{try? URL(resolvingBookmarkData:$0,options:[],relativeTo:nil,bookmarkDataIsStale:&stale)} ?? URL(string:mv.filePath)
                guard let url,url.isFileURL else{return}
                let scoped=url.startAccessingSecurityScopedResource()
                defer{if scoped{url.stopAccessingSecurityScopedResource()}}
                let gen=AVAssetImageGenerator(asset:AVURLAsset(url:url))
                gen.appliesPreferredTrackTransform=true;gen.maximumSize=CGSize(width:180,height:100)
                if let result=try? await gen.image(at:CMTime(seconds:0.5,preferredTimescale:600)){
                    let thumb=UIImage(cgImage:result.image);Self.cache.setObject(thumb,forKey:mv.id as NSString);image=thumb
                }
            }
    }
}
