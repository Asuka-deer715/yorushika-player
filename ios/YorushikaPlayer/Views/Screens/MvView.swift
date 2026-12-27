import AVFoundation
import AVKit
import SwiftUI
import UIKit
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
    @State private var remote: MvItem?
    @State private var online = false
    @State private var coverOnly = false
    @State private var editing:MvItem?
    @State private var rename=""
    @State private var fullscreen=false
    @State private var fullscreenPresentationActive = false
    @State private var previousOrientation: UIInterfaceOrientation?
    @State private var loadedMvId: String?
    @State private var avPlayer: AVPlayer?
    @State private var timeObserver: Any?
    @State private var mvPositionSeconds: Double = 0
    @State private var lrcDocument: LrcDocument?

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

                HStack {
                    Button(strings.studio.onlineMv) { online = true }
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
                            // Only one AVKit surface owns the existing player at a time.
                            if fullscreenPresentationActive {
                                Color.black.aspectRatio(16.0 / 9.0, contentMode: .fit)
                            } else {
                                VideoPlayer(player: avPlayer)
                                    .aspectRatio(16.0 / 9.0, contentMode: .fit)
                                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            }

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
                            if let lyrics = activeLyrics {
                                Menu {
                                    if let index = activeLineIdx {
                                        ShiftLineMenu { store.shiftLyricsFrom(index, by: $0, mv: activeMv) }
                                    }
                                    Button(strings.exportLrc) { lrcDocument = LrcDocument(lyrics, title: activeMv.title) }
                                } label: { Image(systemName: "text.badge.checkmark") }
                            }
                            Button(strings.studio.coverOnly){coverOnly.toggle()}
                            Button(strings.studio.fullscreen){
                                previousOrientation = activeWindowScene()?.interfaceOrientation
                                fullscreenPresentationActive = true
                                fullscreen = true
                            }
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
                                    let selected = store.creative.preferredVideos?[linkedTrack.id] == mv.id
                                    Button(strings.preferredMv + (selected ? " ✓" : "")) {
                                        var prefs = store.creative.preferredVideos ?? [:]
                                        prefs[linkedTrack.id] = selected ? nil : mv.id
                                        store.creative.preferredVideos = prefs
                                        store.persist()
                                    }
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
        .onAppear { synchronizeVideo(activeMv) }
        .onChange(of: activeMv?.id) { _, _ in synchronizeVideo(activeMv) }
        .onChange(of: store.audioPlayGeneration) { _, _ in avPlayer?.pause() }
        .onChange(of: store.effectiveVolume) { _, newVol in avPlayer?.volume = newVol }
        .lrcExporter(document: $lrcDocument)
        .onDisappear {
            // Presenting a fullscreen cover must not tear down its player or reset progress.
            if !fullscreenPresentationActive { tearDownPlayer() }
        }
        .onChange(of: store.videoCommand) {
            if let player = avPlayer {
                if player.timeControlStatus == .playing { player.pause() } else { store.pauseForVideo(); player.play() }
            }
        }
        .sheet(isPresented: $online) {
            OnlineVideoView(
                store: store,
                selected: { video, url in
                    remote = MvItem(title: video.title, filePath: url)
                    online = false
                }
            )
        }
        .fullScreenCover(isPresented: $fullscreen, onDismiss: {
            restoreVideoOrientation()
            fullscreenPresentationActive = false
        }) {
            ZStack(alignment:.topTrailing){
                Color.black.ignoresSafeArea()
                VideoPlayer(player:avPlayer).ignoresSafeArea()
                Button(strings.cancel){fullscreen=false}.padding(20).foregroundStyle(.white)
            }
            .onAppear { requestVideoOrientation(.landscape) }
        }
        .alert(strings.studio.rename,isPresented:Binding(get:{editing != nil},set:{if !$0{editing=nil}}),presenting:editing){mv in
            TextField(strings.studio.rename,text:$rename)
            Button(strings.saveAction){if !rename.trimmingCharacters(in:.whitespaces).isEmpty{store.creative.videoTitles[mv.id]=rename;store.persist()}}
            Button(strings.cancel,role:.cancel){}
        }
    }

    private func synchronizeVideo(_ mv: MvItem?) {
        guard let mv else { tearDownPlayer(); return }
        if loadedMvId != mv.id || avPlayer == nil { loadVideo(mv) }
    }

    private func tearDownPlayer() {
        if let token = timeObserver, let player = avPlayer {
            player.removeTimeObserver(token)
        }
        timeObserver = nil
        store.videoNowPlaying=nil
        avPlayer?.pause()
        avPlayer = nil
        loadedMvId = nil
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
        let isRemote = ["http", "https"].contains(url.scheme?.lowercased() ?? "")
        let player: AVPlayer
        if isRemote {
            // 按视频域名注入 Referer，避免网易云 vod.126.net 等 CDN 返回 HTTP 403
            let host = (url.host ?? "").lowercased()
            let referer: String = {
                if host.hasSuffix("126.net") || host.hasSuffix("163.com") { return "https://music.163.com/" }
                if host.hasSuffix("qq.com") || host.hasSuffix("tencentmusic.com") || host.hasSuffix("gtimg.cn") { return "https://y.qq.com/" }
                if host.hasSuffix("kugou.com") { return "https://www.kugou.com/" }
                return ""
            }()
            var headers: [String: String] = [
                "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15"
            ]
            if !referer.isEmpty { headers["Referer"] = referer }
            let asset = AVURLAsset(url: url, options: ["AVURLAssetHTTPHeaderFieldsKey": headers])
            player = AVPlayer(playerItem: AVPlayerItem(asset: asset))
        } else {
            player = AVPlayer(url: url)
        }
        player.volume = store.effectiveVolume
        if isRemote {
            store.pauseForVideo()
            player.play()
        }
        let interval = CMTime(seconds: 0.25, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { time in
            MainActor.assumeIsolated {
            let s = time.seconds
            if s.isFinite && s >= 0 {
                mvPositionSeconds = s
            }
            let duration=player.currentItem?.duration.seconds ?? 0
            store.videoNowPlaying = YorushikaAppStore.VideoPlayback(title: mv.title, position: max(0, s), duration: duration.isFinite ? duration : 0, playing: player.timeControlStatus == .playing)
            if player.timeControlStatus == .playing && store.isPlaying {
                // D01: pause main audio whenever MV starts playing
                store.pauseForVideo()
            }
            }
        }
        avPlayer = player
        loadedMvId = mv.id
    }

    private func activeWindowScene() -> UIWindowScene? {
        UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene
    }

    private func requestVideoOrientation(_ mask: UIInterfaceOrientationMask) {
        guard let scene = activeWindowScene() else { return }
        scene.windows.first(where: \.isKeyWindow)?.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
    }

    private func restoreVideoOrientation() {
        let mask: UIInterfaceOrientationMask
        switch previousOrientation {
        case .landscapeLeft: mask = .landscapeLeft
        case .landscapeRight: mask = .landscapeRight
        case .portraitUpsideDown: mask = .portraitUpsideDown
        default: mask = .portrait
        }
        previousOrientation = nil
        requestVideoOrientation(mask)
    }
}

private struct OnlineVideoView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.dismiss) private var dismiss
    let store: YorushikaAppStore
    let selected: (OnlineVideo, String) -> Void
    // 0 = 全平台并发检索，1..3 对应网易云 / QQ / 酷狗
    @State private var platformTab = 0
    @State private var query = ""
    @State private var results: [OnlineVideo] = []
    @State private var busy = false
    @State private var failed = false
    @State private var resolveError: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            CreativeHeader(title: strings.studio.onlineMv) { dismiss() }
            Picker("", selection: $platformTab) {
                Text(strings.studio.allPlatforms).tag(0)
                ForEach(Array(OnlinePlatform.allCases.enumerated()), id: \.offset) { idx, p in
                    Text(strings.shortLabel(for: p)).tag(idx + 1)
                }
            }.pickerStyle(.segmented)
            TextField(strings.searchPlaceholder, text: $query).textFieldStyle(.roundedBorder)
            HStack {
                Button(strings.searchTitle) {
                    let clean = query.trimmingCharacters(in: .whitespacesAndNewlines)
                    busy = true; failed = false; resolveError = nil
                    Task {
                        if platformTab == 0 {
                            let all = await withTaskGroup(of: [OnlineVideo].self) { group in
                                for p in OnlinePlatform.allCases {
                                    group.addTask { await store.searchVideos(p, query: clean) }
                                }
                                var merged: [OnlineVideo] = []
                                for await items in group { merged.append(contentsOf: items) }
                                return merged
                            }
                            results = all
                        } else {
                            results = await store.searchVideos(OnlinePlatform.allCases[platformTab - 1], query: clean)
                        }
                        busy = false
                        failed = results.isEmpty
                    }
                }.disabled(query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || busy)
                let cleanedCurrent = cleanTitleForMvSearch(store.currentTrack?.title ?? "")
                if !cleanedCurrent.isEmpty && cleanedCurrent != query {
                    Button("当前曲目") { query = cleanedCurrent }
                }
            }
            List(results) { video in
                Button {
                    busy = true; resolveError = nil
                    Task {
                        let res = await store.resolveVideoDetailed(video)
                        if let url = res.url {
                            store.pauseForVideo()
                            selected(video, url)
                        } else {
                            resolveError = "「\(video.title)」(\(strings.shortLabel(for: video.platform)))：" + (res.errorMessage ?? "暂无可用直链")
                        }
                        busy = false
                    }
                } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("[\(strings.shortLabel(for: video.platform))] \(video.title)")
                        Text(video.durationSeconds > 0 ? "\(video.artist) · \(video.durationSeconds / 60):\(String(format: "%02d", video.durationSeconds % 60))" : video.artist)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        if let reason = video.unavailableReason {
                            Text(reason).font(.caption2).foregroundStyle(.red)
                        }
                    }
                }
                .disabled(busy)
            }
            if busy { ProgressView(strings.studio.searchingMv) }
            if let resolveError {
                Text(resolveError).font(.caption).foregroundStyle(.red)
            }
            if failed { Text(strings.searchNoResult) }
        }
        .padding(16)
        .onAppear {
            let cleanedCurrent = cleanTitleForMvSearch(store.currentTrack?.title ?? "")
            if query.isEmpty && !cleanedCurrent.isEmpty {
                query = cleanedCurrent
            }
        }
    }

    private func cleanTitleForMvSearch(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let stripped = try? trimmed.replacingOccurrences(
            of: #"\s*[（(【\[][^）)】\]]*[）)】\]]\s*$"#,
            with: "",
            options: .regularExpression
        ).trimmingCharacters(in: .whitespacesAndNewlines), !stripped.isEmpty else {
            return trimmed
        }
        return stripped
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
