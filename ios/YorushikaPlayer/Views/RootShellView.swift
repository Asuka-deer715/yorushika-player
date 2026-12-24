import SwiftUI
import UniformTypeIdentifiers
import YorushikaCore

struct RootShellView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Bindable var store: YorushikaAppStore
    @State private var selectedRelease: YorushikaRelease?
    @State private var importingAudio = false
    @State private var importingFolder = false
    @State private var pickingAvatar = false
    @State private var pickingHomeCovers = false
    @State private var importingLyrics = false
    @State private var pendingLyricTrackType: LyricTrackType = .original
    @State private var pendingMvLyricsId: String?
    @State private var importingMv = false
    @State private var importingGalleryImages = false
    @State private var latestRelease:String?
    @State private var showIntro = true

    private var palette: YorushikaPalette {
        .forPreset(store.themePreset).withCustomColors(store.creative.colors)
    }

    private var strings: AppStrings {
        .forLanguage(store.appLanguage)
    }

    private func labelForTab(_ tab: AppTab) -> String {
        switch tab {
        case .home: return strings.tabHome
        case .library: return strings.tabLibrary
        case .catalog: return strings.tabCatalog
        case .playlists: return strings.tabPlaylists
        case .settings: return strings.tabSettings
        }
    }

    var body: some View {
        ZStack {
            palette.background.ignoresSafeArea()
            ThemeAtmosphereView(preset: store.themePreset, enabled: store.themeEffectsEnabled && !store.creative.reduceMotion)

            Group {
                if sizeClass == .regular {
                    // iPadOS 原生侧边栏分栏壳层
                    NavigationSplitView {
                        List(AppTab.allCases, selection: Binding(
                            get: { store.activeTab },
                            set: {
                                if let tab = $0 {
                                    store.secondaryDestination = nil
                                    store.activeTab = tab
                                }
                            }
                        )) { tab in
                            Label(labelForTab(tab), systemImage: tab.systemImage)
                                .tag(tab)
                        }
                        .navigationTitle("Yorushika")
                    } detail: {
                        VStack(spacing: 0) {
                            activePageView
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                                .animation(.easeInOut(duration: 0.2), value: store.activeTab)
                                .animation(.easeInOut(duration: 0.2), value: store.secondaryDestination)
                            MiniPlayerBar(store: store)
                        }
                        .background(Color.clear)
                    }
                } else {
                    // iOS 竖屏底部 5 Tab + 悬浮迷你播放条
                    VStack(spacing: 0) {
                        activePageView
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .animation(.easeInOut(duration: 0.2), value: store.activeTab)
                            .animation(.easeInOut(duration: 0.2), value: store.secondaryDestination)
                        MiniPlayerBar(store: store)
                        HStack {
                            ForEach(AppTab.allCases) { tab in
                                let selected = store.activeTab == tab && store.secondaryDestination == nil
                                Button {
                                    withAnimation(.easeInOut(duration: 0.18)) {
                                        store.secondaryDestination = nil
                                        store.activeTab = tab
                                    }
                                } label: {
                                    VStack(spacing: 4) {
                                        Image(systemName: tab.systemImage)
                                            .font(.system(size: 18))
                                        Text(labelForTab(tab))
                                            .font(.caption2)
                                    }
                                    .foregroundStyle(selected ? palette.primary : palette.muted)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 8)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 6)
                        .background(palette.background.opacity(0.76))
                        .overlay(alignment: .top) {
                            Rectangle()
                                .fill(palette.outline.opacity(0.28))
                                .frame(height: 0.5)
                        }
                    }
                }
            }

            // 冷启动时播放 PC 同款官方眼睛时钟 + 手写体 Yorushika 开场动画（轻触可跳过）
            if showIntro && !store.creative.reduceMotion {
                YorushikaIntroOverlay {
                    showIntro = false
                }
                .environment(\.yorushikaPalette, palette)
                .zIndex(99)
            }
        }
        .environment(\.yorushikaPalette, palette)
        .environment(\.yorushikaStrings, strings)
        .preferredColorScheme(palette.colorScheme)
        .overlay(alignment:.top){
            if let latestRelease{
                HStack{
                    Text(strings.studio.latest+" · "+latestRelease).font(.caption)
                    Spacer()
                    Button(strings.cancel){self.latestRelease=nil}.font(.caption)
                }.padding(12).background(palette.surface,in:RoundedRectangle(cornerRadius:12)).padding()
            }
        }
        .task{
            // 启动时先加载缓存的远程作品目录，再静默联网同步 catalog-updates.json（无需重新打包即可更新新歌）
            let cachedCount = CatalogUpdatesSync.loadCached()
            let remoteCount = await CatalogUpdatesSync.syncRemote()
            if cachedCount + remoteCount > 0 {
                store.catalogSyncVersion = CatalogData.remoteVersion
            }
            let key="release-check-last"
            let now=Date().timeIntervalSince1970
            if now-UserDefaults.standard.double(forKey:key)<86400{return}
            let tag=await ReleaseChecker.latestTag()
            UserDefaults.standard.set(now,forKey:key)
            let current=Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "0.1.7"
            if let tag,ReleaseChecker.isNewer(tag,than:current){latestRelease=tag;try? await Task.sleep(for:.seconds(8));latestRelease=nil}
        }
        .fullScreenCover(isPresented: $store.nowPlayingPresented) {
            NowPlayingView(
                store: store,
                onImportLyrics: { trackType in
                    pendingMvLyricsId = nil
                    pendingLyricTrackType = trackType
                    importingLyrics = true
                }
            )
            .environment(\.yorushikaPalette, palette)
            .environment(\.yorushikaStrings, strings)
            .preferredColorScheme(palette.colorScheme)
        }
        .fileImporter(
            isPresented: $importingAudio,
            allowedContentTypes: [.audio],
            allowsMultipleSelection: true
        ) { result in
            if case .success(let urls) = result {
                store.importAudioURLs(urls)
            }
        }
        .fileImporter(
            isPresented: $importingLyrics,
            allowedContentTypes: [.plainText, .data],
            allowsMultipleSelection: false
        ) { result in
            if case .success(let urls) = result, let first = urls.first {
                if let mvId = pendingMvLyricsId {
                    pendingMvLyricsId = nil
                    store.importLyricsForMv(mvId: mvId, url: first, trackType: pendingLyricTrackType)
                } else {
                    store.importLyricsURL(first, trackType: pendingLyricTrackType)
                }
            }
        }
        .fileImporter(
            isPresented: $importingMv,
            allowedContentTypes: [.movie, .mpeg4Movie, .video],
            allowsMultipleSelection: true
        ) { result in
            if case .success(let urls) = result {
                store.importMvURLs(urls)
            }
        }
        .fileImporter(
            isPresented: $importingGalleryImages,
            allowedContentTypes: [.image],
            allowsMultipleSelection: true
        ) { result in
            if case .success(let urls) = result {
                store.importGalleryImageURLs(urls)
            }
        }
        .fileImporter(
            isPresented: $importingFolder,
            allowedContentTypes: [.folder],
            allowsMultipleSelection: false
        ) { result in
            if case .success(let urls) = result, let folder = urls.first {
                store.importFolderURL(folder)
            }
        }
        .fileImporter(
            isPresented: $pickingAvatar,
            allowedContentTypes: [.image],
            allowsMultipleSelection: false
        ) { result in
            if case .success(let urls) = result, let first = urls.first {
                store.setUserAvatar(from: first)
            }
        }
        .fileImporter(
            isPresented: $pickingHomeCovers,
            allowedContentTypes: [.image],
            allowsMultipleSelection: true
        ) { result in
            if case .success(let urls) = result {
                store.addCustomHomeCoverURLs(urls)
            }
        }
    }

    @ViewBuilder
    private var activePageView: some View {
        if let secondary = store.secondaryDestination {
            switch secondary {
            case .personalStories: PersonalStoriesView(store:store)
            case .interviews: InterviewView {store.secondaryDestination = .story}
            case .advanced: AdvancedSettingsView(store:store)
            case .together: TogetherView(store:store)
            case .immersive: ImmersiveView(store:store)
            case .story:
                StoryView(
                    store: store,
                    onBack: { store.secondaryDestination = nil },
                    onOpenRelease: { releaseId in
                        store.secondaryDestination = nil
                        selectedRelease = CatalogData.release(for: releaseId)
                        store.activeTab = .catalog
                    }
                )
            case .gallery:
                GalleryView(
                    store: store,
                    onBack: { store.secondaryDestination = nil },
                    onImportImages: { importingGalleryImages = true },
                    onOpenRelease: { releaseId in
                        store.secondaryDestination = nil
                        selectedRelease = CatalogData.release(for: releaseId)
                        store.activeTab = .catalog
                    }
                )
            case .bookmarks:
                BookmarksView(store: store, onBack: { store.secondaryDestination = nil })
            case .mv:
                MvView(
                    store: store,
                    onBack: { store.secondaryDestination = nil },
                    onImportMv: { importingMv = true },
                    onImportMvLyrics: { mvId in
                        pendingMvLyricsId = mvId
                        pendingLyricTrackType = .original
                        importingLyrics = true
                    }
                )
            case .search:
                GlobalSearchView(store: store) { release in
                    store.secondaryDestination = nil
                    selectedRelease = release
                    store.activeTab = .catalog
                }
            case .online:
                OnlineView(store: store, onBack: { store.secondaryDestination = nil })
            case .profile:
                ProfileView(
                    store: store,
                    onBack: { store.secondaryDestination = nil },
                    onPickAvatar: { pickingAvatar = true },
                    onPickHomeCovers: { pickingHomeCovers = true }
                )
            }
        } else {
            switch store.activeTab {
            case .home:
                HomeView(
                    store: store,
                    onImportAudio: { importingAudio = true },
                    onOpenRelease: { release in
                        selectedRelease = release
                        store.activeTab = .catalog
                    }
                )
            case .library:
                LibraryView(
                    store: store,
                    onImportAudio: { importingAudio = true },
                    onImportFolder: { importingFolder = true }
                )
            case .catalog:
                CatalogView(store: store, selectedRelease: $selectedRelease)
            case .playlists:
                PlaylistsView(store: store)
            case .settings:
                SettingsView(store: store)
            }
        }
    }
}
