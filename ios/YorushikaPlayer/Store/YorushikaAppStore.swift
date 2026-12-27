import Foundation
import Observation
import YorushikaCore

@MainActor
@Observable
public final class YorushikaAppStore {
    public struct VideoPlayback {
        public let title:String
        public let position:Double
        public let duration:Double
        public let playing:Bool
    }
    public var videoNowPlaying:VideoPlayback?
    public var videoCommand=0
    public var creative = CreativeState()
    public var activeTab: AppTab = .home
    public var secondaryDestination: SecondaryDestination?
    public var tracks: [MediaTrack] = []
    public var playlists: [Playlist] = []
    public var lyricsByTrackId: [String: LyricsData] = [:]
    public var lyricsByTitleCache: [String: LyricsData] = [:]
    public var bookmarks: [LyricBookmark] = []
    public var unlockedChapterIds: Set<String> = []
    public var storyUnlockRecords: [String: StoryUnlockRecord] = [:]
    public var theme451Unlocked: Bool = false
    public var skipStoryLock: Bool = false
    public var galleryItems: [GalleryItem] = StoryData.defaultOfficialGallery
    public var favoriteReleaseIds: Set<String> = []
    public var catalogFavoritesOnly: Bool = false
    public var manualCatalogAssignments: [String: String] = [:]
    public var catalogExclusions: Set<String> = []
    public var catalogTrackMvLinks: [String: String] = [:]
    public var catalogSyncVersion: Int = 0
    public var mvItems: [MvItem] = []
    public var activeMvId: String?

    public var currentTrackId: String? {
        didSet { if oldValue != currentTrackId { playbackFormat = nil } }
    }
    public private(set) var playbackFormat: String?
    public var queueIds: [String] = []
    public var isPlaying: Bool = false
    public var positionSeconds: Double = 0
    public var durationSeconds: Double = 0
    public var audioPlayGeneration: Int = 0

    public var playbackMode: PlaybackMode = .repeatAll
    public var audioQuality: AudioQuality = AudioQuality(rawValue: UserDefaults.standard.string(forKey: "audio_quality") ?? "") ?? .high
    public var themePreset: ThemePreset = .rainCappuccino
    public var seekThumbPreset: SeekThumbPreset = .defaultDot
    public var seekPlayedColorHex: String = ""
    public var seekRemainingColorHex: String = ""
    public var appLanguage: AppLanguage = .zhCN
    public var themeEffectsEnabled: Bool = true
    public var playbackScene: PlaybackScene = .rain
    public var catalogCategory: ReleaseCategory = .all
    public var catalogViewMode: CatalogViewMode = .list
    public var rememberProgress: Bool = true
    public var sleepTimerMinutes: Int = 0
    public var portraitDefaultPage: PortraitDefaultPage = .auto
    public var lyricFontScale: LyricFontScale = .standard
    public var showLyrics: Bool = true
    public var showTranslation: Bool = true
    public var showRomaji: Bool = true
    public var volume: Float = 0.75
    public var muted: Bool = false
    public var lastPositiveVolume: Float = 0.75

    public var onlineLyricResults: [OnlineLyricCandidate] = []
    public var onlineLyricLoading: Bool = false

    public var sourcePriority: [OnlinePlatform] = SourceRouting.defaultOrder
    public var respectUserSourceOrder: Bool = true
    public var onlineAccounts: [OnlinePlatform: OnlineAccountState] = [:]
    public var onlineActivePlatform: OnlinePlatform = .netease
    public var onlineQuery: String = ""
    public var onlineSearchResults: [OnlineTrack] = []
    public var onlinePlaylists: [OnlinePlaylistSummary] = []
    public var onlineLoading: Bool = false
    public var activeOnlinePlatform: OnlinePlatform?
    public var qrLoginSession: QrLoginSession?

    public var nowPlayingPresented: Bool = false
    public var libraryQuery: String = ""
    public var libraryFavoritesOnly: Bool = false
    public var librarySort: LibrarySortMode = .default
    public var libraryFileState: FileStateFilter = .all
    public private(set) var missingTrackIds = Set<String>()
    public private(set) var checkingFiles = false
    public private(set) var globalOnlineResults: [OnlineTrack] = []
    public private(set) var globalOnlineLoading = false
    public private(set) var globalNextPage: GlobalSearch.NextPage?
    private var globalSearchGeneration = 0
    private var strings: AppStrings { .forLanguage(appLanguage) }
    public var playlistQuery: String = ""
    public var statusMessage: String?

    // Wave 3B state
    public var defaultArtistPrefix: String = "ヨルシカ"
    public var folderImportReport: FolderImportReport?
    public var homeCoverCarouselEnabled: Bool = true
    public var hiddenHomeCoverIds: Set<String> = []
    public var customHomeCovers: [CustomHomeCover] = []
    public var userAvatarPath: String = ""
    public var userDisplayName: String = "Yorushika"
    public var savedOnlineLinks: [SavedOnlineLink] = []
    public var audioCacheBytes: Int64 = 0
    public var checkingOnlineStatus: Bool = false

    private let engine: AudioPlaybackEngine
    private let stateFileURL: URL
    private let audioFileCache: AudioFileCache
    private let lyricsService: OnlineLyricsServicing
    private let credentialStore: SecureCredentialStoring
    private let onlineMusicService: OnlineMusicServicing
    private var sleepTimerTask: Task<Void, Never>?
    private var qrPollTask: Task<Void, Never>?
    private var seekStallTask: Task<Void, Never>?
    private var seekStallRetriedTarget: Double = -1
    private var loadGeneration: Int = 0
    private var qualityGeneration = 0
    private var resolvedStreamUrls: [String: String] = [:]
    private var activeSessionTrackId: String?
    private var lastSyncPositionSeconds: Double = 0
    private var accumulatedPlaySeconds: Double = 0
    private var countedThisSession: Bool = false
    private var storyUnlockedThisSession: Bool = false

    public init(
        engine: AudioPlaybackEngine? = nil,
        stateFileURL: URL? = nil,
        lyricsService: OnlineLyricsServicing = LrclibOnlineLyricsService(),
        credentialStore: SecureCredentialStoring? = nil,
        onlineMusicService: OnlineMusicServicing? = nil,
        audioFileCache: AudioFileCache? = nil
    ) {
        self.engine = engine ?? AudioPlaybackEngine()
        self.lyricsService = lyricsService
        #if canImport(Security)
        let store = credentialStore ?? KeychainCredentialStore()
        #else
        let store = credentialStore ?? InMemoryCredentialStore()
        #endif
        self.credentialStore = store
        self.onlineMusicService = onlineMusicService ?? MultiPlatformOnlineMusicService(credentialStore: store)
        self.onlineAccounts = store.loadAccountStates()
        if let stateFileURL {
            self.stateFileURL = stateFileURL
        } else {
            let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
                ?? FileManager.default.temporaryDirectory
            let folder = support.appendingPathComponent("YorushikaPlayer", isDirectory: true)
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            self.stateFileURL = folder.appendingPathComponent("state.json")
        }
        let cacheDir = self.stateFileURL.deletingLastPathComponent().appendingPathComponent("audio_cache", isDirectory: true)
        self.audioFileCache = audioFileCache ?? AudioFileCache(directory: cacheDir)
        self.audioCacheBytes = self.audioFileCache.totalBytes()
        loadPersistedState()
        bindEngineCallbacks()
        Task { [weak self] in await self?.recheckMissingFiles() }
    }

    public var userMediaDirectory: URL {
        stateFileURL.deletingLastPathComponent().appendingPathComponent("user_media", isDirectory: true)
    }

    public var currentTrack: MediaTrack? {
        guard let currentTrackId else { return nil }
        return tracks.first { $0.id == currentTrackId }
    }

    public var currentLyrics: LyricsData? {
        guard let track = currentTrack else { return nil }
        return loadLyrics(for: track)
    }

    public var effectiveVolume: Float {
        muted ? 0 : min(max(0, volume), 1)
    }

    public var recentPlayedTracks: [MediaTrack] {
        tracks
            .filter { $0.lastPlayedAt != nil }
            .sorted { ($0.lastPlayedAt ?? .distantPast) > ($1.lastPlayedAt ?? .distantPast) }
            .prefix(6)
            .map { $0 }
    }

    public var filteredPlaylists: [Playlist] {
        let q = playlistQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if q.isEmpty { return playlists }
        let trackMap = Dictionary(uniqueKeysWithValues: tracks.map { ($0.id, $0) })
        return playlists.filter { pl in
            pl.name.lowercased().contains(q) ||
            pl.description.lowercased().contains(q) ||
            pl.trackIds.contains { id in
                guard let t = trackMap[id] else { return false }
                return t.title.lowercased().contains(q) || t.artist.lowercased().contains(q)
            }
        }
    }

    public var likedTracks: [MediaTrack] {
        tracks.filter(\.liked)
    }

    public var filteredTracks: [MediaTrack] {
        LibraryTools.filterAndSort(tracks, query: libraryQuery, favoritesOnly: libraryFavoritesOnly,
            fileState: libraryFileState, missingIds: missingTrackIds, sort: librarySort)
    }

    public func setLibrarySort(_ sort: LibrarySortMode) { librarySort = sort }
    public func setLibraryFileState(_ filter: FileStateFilter) { libraryFileState = filter }

    func recheckMissingFiles(
        isAccessible: @Sendable @escaping (MediaTrack) -> Bool = { AudioFileReader.isAccessible($0) }
    ) async {
        guard !checkingFiles else { return }
        checkingFiles = true
        let snapshot = tracks
        let missing = await Task.detached(priority: .utility) {
            var paths: [String: String] = [:]
            for track in snapshot where !track.filePath.hasPrefix("online://") && !isAccessible(track) {
                paths[track.id] = track.filePath
            }
            return paths
        }.value
        missingTrackIds = Set(tracks.filter { missing[$0.id] == $0.filePath }.map(\.id))
        resetMissingFilterIfEmpty()
        checkingFiles = false
    }

    private func resetMissingFilterIfEmpty() {
        if missingTrackIds.isEmpty && libraryFileState == .missing { libraryFileState = .all }
    }

    func relinkTrack(_ id: String, url: URL) -> Bool {
        guard missingTrackIds.contains(id), let index = tracks.firstIndex(where: { $0.id == id }) else { return false }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard FileManager.default.isReadableFile(atPath: url.path),
              let bookmark = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
        else { return false }
        tracks[index].filePath = url.absoluteString
        tracks[index].bookmarkData = bookmark
        missingTrackIds.remove(id)
        resetMissingFilterIfEmpty()
        if currentTrackId == id { engine.load(track: tracks[index], startAt: positionSeconds, autoPlay: isPlaying) }
        persist()
        return true
    }

    func fileInfo(for track: MediaTrack) async -> FileInfo {
        await AudioFileReader.details(track)
    }

    public func renameTrack(_ id: String, newTitle: String) {
        let title = newTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty, let idx = tracks.firstIndex(where: { $0.id == id }) else { return }
        let old = tracks[idx]
        tracks[idx].title = title
        if manualCatalogAssignments[id] == nil {
            tracks[idx].releaseId = CatalogData.matchReleaseId(trackTitle: title, album: old.album, artist: old.artist) ?? old.releaseId
        }
        persist()
    }

    public func addTracks(_ ids: [String], toPlaylist id: String) {
        guard let index = playlists.firstIndex(where: { $0.id == id }) else { return }
        var seen = Set(playlists[index].trackIds)
        let fresh = ids.filter { seen.insert($0).inserted }
        playlists[index].trackIds.append(contentsOf: fresh)
        statusMessage = fresh.isEmpty ? strings.alreadyAdded : strings.libraryAdded(fresh.count)
        persist()
    }

    public func clearGlobalSearch() {
        globalSearchGeneration += 1
        globalNextPage = nil
        globalOnlineResults = []
        globalOnlineLoading = false
    }

    public func searchGlobalOnline(_ query: String, full: Bool = false) async {
        clearGlobalSearch()
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return }
        await fetchGlobalPage(q, page: 1, order: sourcePriority, full: full)
    }

    public func loadMoreGlobalResults() async {
        guard !globalOnlineLoading, let next = globalNextPage else { return }
        await fetchGlobalPage(next.query, page: next.number, order: next.sources, full: true)
    }

    private func fetchGlobalPage(_ query: String, page: Int, order: [OnlinePlatform], full: Bool) async {
        let generation = globalSearchGeneration
        globalOnlineLoading = true
        defer { if generation == globalSearchGeneration { globalOnlineLoading = false } }
        if !full {
            do { try await Task.sleep(for: .milliseconds(GlobalSearch.debounceMs)) } catch { return }
        }
        guard !Task.isCancelled, generation == globalSearchGeneration else { return }
        let service = onlineMusicService
        let lists = await withTaskGroup(of: (Int, [OnlineTrack]).self) { group in
            for (index, platform) in order.enumerated() {
                group.addTask { (index, await service.searchTracks(platform: platform, query: query, page: page)) }
            }
            var results = Array(repeating: [OnlineTrack](), count: order.count)
            for await (index, songs) in group { results[index] = songs }
            return results
        }
        guard !Task.isCancelled, generation == globalSearchGeneration else { return }
        if full {
            globalNextPage = GlobalSearch.nextPage(query: query, page: page, order: order, lists: lists, previous: globalOnlineResults)
            var seen = Set(globalOnlineResults.map(\.id))
            globalOnlineResults.append(contentsOf: lists.joined().filter { seen.insert($0.id).inserted })
        } else {
            globalOnlineResults = GlobalSearch.balancedOnline(lists)
        }
    }

    public func playGlobalOnlineTrack(_ track: OnlineTrack) async {
        await playOnlineTrackWithFailover(track, singleTrack: true)
    }

    private func bindEngineCallbacks() {
        engine.setVolume(effectiveVolume)
        engine.onProgress = { [weak self] pos, dur, playing in
            guard let self else { return }
            self.handleProgressTick(position: pos, duration: dur, isPlaying: playing)
        }
        engine.onPlaybackFormat = { [weak self] trackId, format in
            guard let self, currentTrackId == trackId else { return }
            playbackFormat = format
        }
        engine.onTrackEnded = { [weak self] in
            self?.onTrackEnded()
        }
        engine.onRemotePlayPause = { [weak self] in
            self?.togglePlayPause()
        }
        engine.onRemoteNext = { [weak self] in
            self?.skipNext()
        }
        engine.onRemotePrevious = { [weak self] in
            self?.skipPrevious()
        }
        engine.onRemoteSeek = { [weak self] target in
            self?.seek(to: target)
        }
    }

    private func handleProgressTick(position: Double, duration: Double, isPlaying playing: Bool) {
        let safePos = max(0, position)
        if playing, let trackId = currentTrackId {
            if activeSessionTrackId != trackId {
                resetPlayCountSession(trackId: trackId, startAt: safePos)
            } else {
                let delta = safePos - lastSyncPositionSeconds
                if delta > 0 && delta <= 2.5 {
                    recordPlaybackTick(elapsedSeconds: delta, durationSeconds: duration)
                }
            }
        }
        lastSyncPositionSeconds = safePos
        positionSeconds = safePos
        if duration > 0 { durationSeconds = duration }
        isPlaying = playing
        if let excerpt=storyExcerptEnd,currentTrackId==excerpt.0,position>=excerpt.1,playing {stopStoryExcerpt()}
    }

    private func resetPlayCountSession(trackId: String, startAt: Double) {
        activeSessionTrackId = trackId
        lastSyncPositionSeconds = startAt
        accumulatedPlaySeconds = 0
        countedThisSession = false
        storyUnlockedThisSession = false
    }

    public func recordPlaybackTick(elapsedSeconds: Double, durationSeconds dur: Double) {
        guard let trackId = currentTrackId, elapsedSeconds > 0 else { return }
        if activeSessionTrackId != trackId {
            resetPlayCountSession(trackId: trackId, startAt: positionSeconds)
        }
        accumulatedPlaySeconds += elapsedSeconds
        let effectiveDur = dur > 0 ? dur : durationSeconds
        guard effectiveDur > 0 else { return }

        var dirty = false
        if !countedThisSession {
            let playThreshold = min(30.0, max(1.0, effectiveDur / 2.0))
            if accumulatedPlaySeconds >= playThreshold {
                countedThisSession = true
                if let idx = tracks.firstIndex(where: { $0.id == trackId }) {
                    tracks[idx].playCount += 1
                    dirty = true
                }
            }
        }

        // Wave 2 K02: Real listening story unlock at 35% (clamped 8s..30s)
        if !storyUnlockedThisSession {
            let storyThreshold = StoryData.unlockThresholdSeconds(durationSeconds: effectiveDur)
            if accumulatedPlaySeconds >= storyThreshold {
                storyUnlockedThisSession = true
                if let track = tracks.first(where: { $0.id == trackId }) {
                    if unlockStoryChaptersIfNeeded(for: track) {
                        dirty = true
                    }
                }
            }
        }

        if dirty {
            persist()
        }
    }

    private func mergeGalleryWithOfficial(_ savedItems: [GalleryItem]) -> [GalleryItem] {
        let officialIds = Set(StoryData.defaultOfficialGallery.map(\.id))
        let favMap = Dictionary(uniqueKeysWithValues: savedItems.map { ($0.id, $0.favorite) })
        let officialMerged = StoryData.defaultOfficialGallery.map { item -> GalleryItem in
            var copy = item
            if let fav = favMap[item.id] { copy.favorite = fav }
            return copy
        }
        let userFanart = savedItems.filter { !officialIds.contains($0.id) }.map { item -> GalleryItem in
            if item.localImagePath != nil && item.room != .fanart {
                return GalleryItem(
                    id: item.id,
                    title: item.title,
                    subtitle: item.subtitle,
                    category: item.category,
                    room: .fanart,
                    coverAssetName: item.coverAssetName,
                    localImagePath: item.localImagePath,
                    remoteUrl: item.remoteUrl,
                    releaseId: item.releaseId,
                    linkedTrackTitle: item.linkedTrackTitle,
                    credit: item.credit,
                    sourceUrl: item.sourceUrl,
                    favorite: item.favorite
                )
            }
            return item
        }
        return userFanart + officialMerged
    }

    private func loadPersistedState() {
        guard let data = try? Data(contentsOf: stateFileURL),
              let saved = try? JSONDecoder().decode(PersistedAppState.self, from: data) else {
            return
        }
        tracks = saved.tracks
        playlists = saved.playlists
        lyricsByTrackId = saved.lyricsByTrackId
        lyricsByTitleCache = saved.lyricsByTitleCache
        bookmarks = saved.bookmarks
        unlockedChapterIds = Set(saved.unlockedChapterIds)
        storyUnlockRecords = saved.storyUnlockRecords
        theme451Unlocked = saved.theme451Unlocked || StoryData.isAllTenChaptersUnlocked(unlockedChapterIds)
        galleryItems = mergeGalleryWithOfficial(saved.galleryItems)
        favoriteReleaseIds = Set(saved.favoriteReleaseIds)
        manualCatalogAssignments = saved.manualCatalogAssignments
        catalogExclusions = Set(saved.catalogExclusions)
        catalogTrackMvLinks = saved.catalogTrackMvLinks
        mvItems = saved.mvItems
        themePreset = (saved.themePreset == .fire451 && !theme451Unlocked) ? .rainCappuccino : saved.themePreset
        seekThumbPreset = saved.seekThumbPreset
        seekPlayedColorHex = saved.seekPlayedColorHex
        seekRemainingColorHex = saved.seekRemainingColorHex
        appLanguage = saved.appLanguage
        themeEffectsEnabled = saved.themeEffectsEnabled
        playbackScene = saved.playbackScene
        catalogViewMode = saved.catalogViewMode
        sourcePriority = SourceRouting.normalizeOrder(saved.sourcePriority)
        respectUserSourceOrder = saved.respectUserSourceOrder
        playbackMode = saved.playbackMode
        rememberProgress = saved.rememberProgress
        portraitDefaultPage = saved.portraitDefaultPage
        lyricFontScale = saved.lyricFontScale
        showLyrics = saved.showLyrics
        showTranslation = saved.showTranslation
        showRomaji = saved.showRomaji
        volume = saved.volume
        muted = saved.muted
        lastPositiveVolume = saved.lastPositiveVolume
        defaultArtistPrefix = saved.defaultArtistPrefix.isEmpty ? "ヨルシカ" : saved.defaultArtistPrefix
        homeCoverCarouselEnabled = saved.homeCoverCarouselEnabled
        hiddenHomeCoverIds = Set(saved.hiddenHomeCoverIds)
        customHomeCovers = saved.customHomeCovers
        userAvatarPath = saved.userAvatarPath
        userDisplayName = saved.userDisplayName.isEmpty ? "Yorushika" : saved.userDisplayName
        savedOnlineLinks = saved.savedOnlineLinks
        creative = saved.creative

        let validIds = Set(tracks.map(\.id))
        let restoredQueue = Array(saved.lastQueueIds.filter { validIds.contains($0) }.prefix(1000))

        if saved.rememberProgress,
           let lastId = saved.lastTrackId,
           let restored = tracks.first(where: { $0.id == lastId }) {
            currentTrackId = restored.id
            if !restoredQueue.isEmpty {
                queueIds = restoredQueue.contains(restored.id) ? restoredQueue : Array(([restored.id] + restoredQueue).prefix(1000))
            } else {
                queueIds = Array(tracks.map(\.id).prefix(1000))
            }
            positionSeconds = saved.lastPositionSeconds
            durationSeconds = restored.durationSeconds
            isPlaying = false
            activeOnlinePlatform = parseOnlineTrackStub(restored)?.platform
            if !restored.filePath.hasPrefix("online://") {
                engine.load(track: restored, startAt: saved.lastPositionSeconds, autoPlay: false)
            }
        }
        engine.setVolume(effectiveVolume)
    }

    public func persist() {
        let snapshot = PersistedAppState(
            tracks: tracks,
            playlists: playlists,
            lyricsByTrackId: lyricsByTrackId,
            lyricsByTitleCache: lyricsByTitleCache,
            bookmarks: bookmarks,
            unlockedChapterIds: Array(unlockedChapterIds),
            storyUnlockRecords: storyUnlockRecords,
            theme451Unlocked: theme451Unlocked,
            galleryItems: galleryItems,
            favoriteReleaseIds: Array(favoriteReleaseIds),
            manualCatalogAssignments: manualCatalogAssignments,
            catalogExclusions: Array(catalogExclusions),
            catalogTrackMvLinks: catalogTrackMvLinks,
            mvItems: mvItems,
            themePreset: themePreset,
            seekThumbPreset: seekThumbPreset,
            seekPlayedColorHex: seekPlayedColorHex,
            seekRemainingColorHex: seekRemainingColorHex,
            appLanguage: appLanguage,
            themeEffectsEnabled: themeEffectsEnabled,
            playbackScene: playbackScene,
            catalogViewMode: catalogViewMode,
            sourcePriority: sourcePriority,
            respectUserSourceOrder: respectUserSourceOrder,
            playbackMode: playbackMode,
            rememberProgress: rememberProgress,
            portraitDefaultPage: portraitDefaultPage,
            lyricFontScale: lyricFontScale,
            showLyrics: showLyrics,
            showTranslation: showTranslation,
            showRomaji: showRomaji,
            volume: volume,
            muted: muted,
            lastPositiveVolume: lastPositiveVolume,
            lastTrackId: rememberProgress ? currentTrackId : nil,
            lastPositionSeconds: rememberProgress ? positionSeconds : 0,
            lastQueueIds: rememberProgress ? Array(queueIds.prefix(1000)) : [],
            defaultArtistPrefix: defaultArtistPrefix,
            homeCoverCarouselEnabled: homeCoverCarouselEnabled,
            hiddenHomeCoverIds: Array(hiddenHomeCoverIds),
            customHomeCovers: customHomeCovers,
            userAvatarPath: userAvatarPath,
            userDisplayName: userDisplayName,
            savedOnlineLinks: savedOnlineLinks,
            creative: creative
        )
        if let encoded = try? JSONEncoder().encode(snapshot) {
            try? encoded.write(to: stateFileURL, options: [.atomic])
        }
    }

    public func importAudioURLs(_ urls: [URL]) {
        guard !urls.isEmpty else { return }
        var addedCount = 0
        for url in urls {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }

            let bookmark = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            let parsed = FolderScannerTools.parseArtistAndTitle(fileName: url.lastPathComponent, defaultArtistPrefix: defaultArtistPrefix)
            let title = parsed.title.isEmpty ? strings.untitledTrack : parsed.title
            let track = MediaTrack(
                title: title,
                artist: parsed.artist,
                filePath: url.absoluteString,
                bookmarkData: bookmark,
                durationSeconds: 240,
                releaseId: CatalogData.matchReleaseId(trackTitle: title, artist: parsed.artist)
            )
            tracks.append(track)
            addedCount += 1
        }
        statusMessage = strings.libraryImported(addedCount)
        persist()
    }

    // MARK: - Wave 3B-1: Folder Scan Import, Default Prefix & Background Enrichment

    public func setDefaultArtistPrefix(_ prefix: String) {
        let clean = prefix.trimmingCharacters(in: .whitespacesAndNewlines)
        defaultArtistPrefix = clean.isEmpty ? "ヨルシカ" : clean
        persist()
    }

    public func dismissFolderImportReport() {
        folderImportReport = nil
    }

    public func importFolderURL(_ folderURL: URL) {
        folderImportReport = FolderImportReport(scanning: true)
        Task { [weak self] in
            let outcome = await Task.detached(priority: .userInitiated) {
                FolderScanner.scanFolder(rootURL: folderURL)
            }.value
            guard let self else { return }
            let newIds = self.importScannedFolderOutcome(outcome)
            if !newIds.isEmpty {
                await self.autoEnrichTracks(newIds)
            }
        }
    }

    @discardableResult
    public func importScannedFolderOutcome(_ outcome: FolderScanOutcome) -> [String] {
        var existingPaths = Set(tracks.map(\.filePath))
        var addedIds: [String] = []
        var duplicates = 0
        for file in outcome.files {
            let path = file.url.absoluteString
            guard existingPaths.insert(path).inserted else {
                duplicates += 1
                continue
            }
            let parsed = FolderScannerTools.parseArtistAndTitle(fileName: file.displayName, defaultArtistPrefix: defaultArtistPrefix)
            let title = parsed.title.isEmpty ? strings.untitledTrack : parsed.title
            let track = MediaTrack(
                title: title,
                artist: parsed.artist,
                filePath: path,
                bookmarkData: file.bookmarkData,
                durationSeconds: 240,
                releaseId: CatalogData.matchReleaseId(trackTitle: title, artist: parsed.artist)
            )
            tracks.append(track)
            addedIds.append(track.id)
        }
        folderImportReport = FolderImportReport(
            scanning: false,
            importedCount: addedIds.count,
            duplicateCount: duplicates,
            failedCount: outcome.failedFolders.count,
            failedFolders: outcome.failedFolders
        )
        statusMessage = strings.folderScanSummary(addedIds.count, duplicates, outcome.failedFolders.count)
        persist()
        return addedIds
    }

    /// Background NetEase cover + lyrics enrichment: never overwrites existing coverUrl or lyrics; offline-safe.
    public func autoEnrichTracks(_ trackIds: [String]) async {
        guard !trackIds.isEmpty else { return }
        let targetSet = Set(trackIds)
        let targets = tracks.filter { targetSet.contains($0.id) && !$0.filePath.hasPrefix("online://") }.prefix(40)
        var coversFilled = 0
        var lyricsFilled = 0
        for snapshot in targets {
            let needCover = snapshot.coverUrl.isEmpty
            let existingLrc = lyricsByTrackId[snapshot.id]
            let needLyrics = existingLrc == nil || (existingLrc?.lines.isEmpty ?? true)
            guard needCover || needLyrics else { continue }

            let queries = OnlineTrackMatcher.buildSearchQueries(title: snapshot.title, artist: snapshot.artist, platform: .netease)
            var matched: OnlineTrack?
            for q in queries.prefix(2) {
                let raw = await onlineMusicService.searchTracks(platform: .netease, query: q)
                if let best = OnlineTrackMatcher.recoveryTrackCandidates(
                    raw,
                    title: snapshot.title,
                    artist: snapshot.artist,
                    albumHint: snapshot.album,
                    expectedSeconds: snapshot.durationSeconds
                ).first {
                    matched = best
                    break
                }
            }
            guard let matched else { continue }
            guard let idx = tracks.firstIndex(where: { $0.id == snapshot.id }),
                  tracks[idx].title == snapshot.title, tracks[idx].artist == snapshot.artist,
                  tracks[idx].album == snapshot.album else { continue }
            if tracks[idx].coverUrl.isEmpty && !matched.coverUrl.isEmpty {
                tracks[idx].coverUrl = matched.coverUrl
                coversFilled += 1
            }
            let currentLrc = lyricsByTrackId[snapshot.id]
            if currentLrc == nil || (currentLrc?.lines.isEmpty ?? true) {
                if let official = await onlineMusicService.fetchTrackLyrics(track: matched), !official.isEmpty {
                    // Recheck identity and edits after suspension. The library may have been reordered.
                    guard let live = tracks.first(where: { $0.id == snapshot.id }),
                          live.title == snapshot.title, live.artist == snapshot.artist, live.album == snapshot.album else { continue }
                    var saved = lyricsByTrackId[live.id] ?? LyricsData(trackId: live.id)
                    guard saved.lines.isEmpty else { continue }
                    saved.fillMissing(official)
                    if !saved.lines.isEmpty {
                        lyricsByTrackId[live.id] = saved
                        cacheLyricsByTitle(artist: live.artist, title: live.title, lyrics: saved)
                        lyricsFilled += 1
                    }
                }
            }
        }
        if coversFilled > 0 || lyricsFilled > 0 {
            statusMessage = strings.autoEnrichDone(coversFilled, lyricsFilled)
            persist()
        }
    }

    // MARK: - Wave 3B-2: Home Cover Carousel & Profile

    public func setHomeCoverCarouselEnabled(_ enabled: Bool) {
        homeCoverCarouselEnabled = enabled
        persist()
    }

    public func toggleOfficialHomeCover(_ releaseId: String) {
        if hiddenHomeCoverIds.contains(releaseId) {
            hiddenHomeCoverIds.remove(releaseId)
        } else {
            hiddenHomeCoverIds.insert(releaseId)
        }
        persist()
    }

    public func addCustomHomeCoverURLs(_ urls: [URL]) {
        guard !urls.isEmpty else { return }
        let remaining = max(0, HomeCarouselTools.maxCustomCovers - customHomeCovers.count)
        guard remaining > 0 else { return }
        var added = false
        for url in urls.prefix(remaining) {
            let fileName = "hc_\(UUID().uuidString).jpg"
            if let savedPath = FolderScanner.saveCroppedSquareImage(from: url, directory: userMediaDirectory, fileName: fileName, maxSizePx: 720) {
                let title = url.deletingPathExtension().lastPathComponent
                customHomeCovers.append(CustomHomeCover(imagePath: savedPath, title: title))
                added = true
            }
        }
        if added { persist() }
    }

    public func moveCustomHomeCover(_ id: String, delta: Int) {
        customHomeCovers = HomeCarouselTools.moveCustomCover(customHomeCovers, id: id, delta: delta)
        persist()
    }

    public func removeCustomHomeCover(_ id: String) {
        if let item = customHomeCovers.first(where: { $0.id == id }) {
            try? FileManager.default.removeItem(atPath: item.imagePath)
        }
        customHomeCovers.removeAll { $0.id == id }
        persist()
    }

    public func resetHomeCovers() {
        for item in customHomeCovers {
            try? FileManager.default.removeItem(atPath: item.imagePath)
        }
        hiddenHomeCoverIds.removeAll()
        customHomeCovers.removeAll()
        homeCoverCarouselEnabled = true
        persist()
    }

    public func setUserAvatar(from url: URL) {
        if let saved = FolderScanner.saveCroppedSquareImage(from: url, directory: userMediaDirectory, fileName: "user_avatar.jpg", maxSizePx: 512) {
            userAvatarPath = saved
            persist()
        }
    }

    public func resetUserAvatar() {
        if !userAvatarPath.isEmpty {
            try? FileManager.default.removeItem(atPath: userAvatarPath)
        }
        userAvatarPath = ""
        persist()
    }

    public func setUserDisplayName(_ name: String) {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        userDisplayName = clean.isEmpty ? "Yorushika" : clean
        persist()
    }

    public func deleteTrack(_ trackId: String) { removeTracks([trackId]) }

    public func removeTracks(_ ids: Set<String>) {
        guard !ids.isEmpty else { return }
        tracks.removeAll { ids.contains($0.id) }
        for index in playlists.indices {
            playlists[index].trackIds.removeAll { ids.contains($0) }
        }
        queueIds.removeAll { ids.contains($0) }
        missingTrackIds.subtract(ids)
        resetMissingFilterIfEmpty()
        if let id = currentTrackId, ids.contains(id) {
            loadGeneration += 1
            seekStallTask?.cancel()
            currentTrackId = nil
            isPlaying = false
            nowPlayingPresented = false
            engine.setPlaying(false)
        }
        statusMessage = strings.libraryRemoved(ids.count)
        persist()
    }

    public func toggleLike(_ trackId: String) {
        guard let idx = tracks.firstIndex(where: { $0.id == trackId }) else { return }
        tracks[idx].liked.toggle()
        persist()
    }

    private var storyExcerptEnd: (String,Double)?
    private var pendingStoryExcerpt: (generation:Int,end:Double)?
    public func searchVideos(_ platform:OnlinePlatform,query:String) async->[OnlineVideo] {
        await onlineMusicService.searchVideos(platform:platform,query:query)
    }
    public func resolveVideo(_ video:OnlineVideo) async->String?{await onlineMusicService.resolveVideo(video)}
    public func resolveVideoDetailed(_ video:OnlineVideo) async->VideoResolveResult{await onlineMusicService.resolveVideoDetailed(video)}
    public private(set) var room = RoomState()
    public private(set) var roomTracks: [String: OnlineTrack] = [:]
    private var roomQueueEditing = false
    private var roomQueueRevision = 0
    private var roomUserId = ""
    private var roomSequence = 0
    private var roomVersion: Int64 = 0
    private var roomTask: Task<Void,Never>?
    private struct LocalRoomCommand: Equatable {
        let roomId:String
        let trackId:String
        let type:String
        let position:Int
        let playing:Bool
        let id=UUID()
    }
    private var pendingRoomCommand: LocalRoomCommand?
    private var operationGate=RoomOperationGate()
    private var applyingRoom=false
    private var roomSongIds:[String:String]=[:]
    private var projectedSong=""
    private var projectedPlaying:Bool?
    private var lastRoomRefresh=Date.distantPast
    private var roomBarrier=Date.distantPast
    private var roomCredentialHash=0
    private var roomEntering=false

    private func resetRoom(error:Bool=false){
        roomTask?.cancel()
        roomTask=nil
        room=RoomState();room.error=error
        roomTracks = [:]; roomQueueRevision += 1; roomQueueEditing = false
        operationGate.reset();pendingRoomCommand=nil;roomSongIds=[:]
        projectedSong="";projectedPlaying=nil;roomBarrier = .distantPast;lastRoomRefresh = .distantPast
        roomSequence=0;roomVersion=0
    }
    private func reportRoomOperation(_ type:String){
        guard !applyingRoom,!room.id.isEmpty,let track=currentTrackId else{return}
        pendingRoomCommand=LocalRoomCommand(roomId:room.id,trackId:track,type:type,position:Int(positionSeconds*1000),playing:isPlaying)
    }
    private func roomCall(_ action:String,_ data:[String:Any]=[:]) async->[String:Any]?{
        guard roomCredentialHash==credentialStore.loadCookie(platform:.netease).hashValue,
              let encoded=try? JSONSerialization.data(withJSONObject:data),let payload=String(data:encoded,encoding:.utf8) else{return nil}
        return TogetherWire.parse(await onlineMusicService.togetherRequest(action:action,payload:payload))
    }
    public func enterRoom(_ mode:String,invite:String="") async {
        guard room.id.isEmpty,!roomEntering else{return}
        roomEntering=true
        defer{roomEntering=false}
        guard let profile=await onlineMusicService.verifyNeteaseAccount() else{resetRoom(error:true);return}
        roomCredentialHash=credentialStore.loadCookie(platform:.netease).hashValue
        roomUserId=String(profile.userId)
        guard let status=await roomCall("status"),![301,401].contains(status["code"] as? Int ?? 0)else{resetRoom(error:true);return}
        let existing=(TogetherWire.data(status)["inRoom"] as? Bool == false) ? "" : TogetherWire.room(status)
        let input=mode=="join" ? await TogetherWire.resolveInvite(invite):nil
        if mode=="join",!existing.isEmpty,input?.0 != existing{resetRoom(error:true);return}
        var result:[String:Any]?
        if !existing.isEmpty{result=status}
        else if mode=="create"{result=await roomCall("create",["refer":"songplay_more"])}
        else if let input {
            let check=await roomCall("check",["roomId":input.0])
            if TogetherWire.ok(check){result=await roomCall("join",["roomId":input.0,"inviterId":input.1,"refer":"inbox_invite"])}
        }
        guard let result,TogetherWire.ok(result) else{resetRoom(error:true);return}
        var id=TogetherWire.room(result)
        if id.isEmpty && mode=="join"{id=input?.0 ?? ""}
        guard !id.isEmpty else{resetRoom(error:true);return}
        let info=TogetherWire.data(result)["roomInfo"] as? [String:Any]
        let inviter=input?.1 ?? (info?["inviterId"] as? String) ?? roomUserId
        var connected=RoomState();connected.id=id
        connected.invite="https://st.music.163.com/listen-together/share/?roomId=\(id)&inviterId=\(inviter)"
        room=TogetherWire.apply(connected,result,userId:roomUserId)
        guard let check=await roomCall("check",["roomId":id]),TogetherWire.ok(check),
              let list=await roomCall("playlist",["roomId":id]),TogetherWire.ok(list),room.id==id else{
            _=await roomCall("end",["roomId":id]);resetRoom(error:true);return
        }
        room=TogetherWire.apply(TogetherWire.apply(room,check,userId:roomUserId),list,userId:roomUserId)
        roomVersion=room.playlistVersion
        operationGate.reset();pendingRoomCommand=nil;projectedSong="";projectedPlaying=nil
        if mode=="create" && existing.isEmpty{await syncRoomQueue();reportRoomOperation("GOTO")}
        roomTask?.cancel()
        roomTask=Task{[weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for:.seconds(3))
                guard !Task.isCancelled,let self,!self.room.id.isEmpty else{return}
                await self.pollRoom()
            }
        }
    }
    public func leaveRoom() async{
        guard !room.id.isEmpty else{return}
        let id=room.id
        roomTask?.cancel()
        let success=TogetherWire.ok(await roomCall("end",["roomId":id]))
        resetRoom(error:!success)
    }
    private func neteaseIdentity(_ track:MediaTrack) async -> String?{
        if let known=roomSongIds[track.id]{return known}
        let result:String?
        if track.filePath.hasPrefix("online://netease/"){result=track.filePath.components(separatedBy:"/").last}
        else{
            let candidates=await onlineMusicService.searchTracks(platform:.netease,query:track.title+" "+track.artist)
            result=candidates.first{candidate in
                OnlineTrackMatcher.editionTitleMatches(actual:candidate.title,album:candidate.album,wanted:track.title) &&
                Set(OnlineTrackMatcher.splitArtists(candidate.artist))==Set(OnlineTrackMatcher.splitArtists(track.artist)) &&
                !OnlineTrackMatcher.isUnwantedEdition(actualTitle:candidate.title,actualAlbum:candidate.album,wantedTitle:track.title,albumHint:track.album) &&
                OnlineTrackMatcher.isDurationCompatible(actualSeconds:candidate.durationSeconds,expectedSeconds:track.durationSeconds)
            }?.remoteId
        }
        if let result{roomSongIds[track.id]=result}
        return result
    }
    public func refreshRoomTrackDetails(_ ids: [String]) async {
        let id = room.id
        guard !id.isEmpty else { return }
        var seen = Set<String>()
        let missing = ids.filter { roomTracks[$0] == nil && seen.insert($0).inserted }
        for start in stride(from: 0, to: missing.count, by: 80) {
            guard room.id == id else { return }
            let details = await onlineMusicService.fetchNeteaseTracks(ids: Array(missing[start..<min(start + 80, missing.count)]))
            guard room.id == id else { return }
            for track in details { roomTracks[track.remoteId] = track }
        }
    }

    public func searchRoomTracks(_ query: String) async -> [OnlineTrack] {
        guard !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return [] }
        return Array(await onlineMusicService.searchTracks(platform: .netease, query: query).prefix(20))
    }

    private func replaceRoomQueue(_ songIds: [String], in id: String) async {
        guard room.id == id, !id.isEmpty else { return }
        var seen = Set<String>()
        let ids = Array(songIds.filter { $0.range(of: #"^[1-9][0-9]*$"#, options: .regularExpression) != nil && seen.insert($0).inserted }.prefix(80))
        roomVersion += 1
        let params: [String: Any] = ["commandType": "REPLACE", "version": [["userId": roomUserId, "version": roomVersion]],
            "anchorSongId": "", "anchorPosition": -1, "randomList": ids, "displayList": ids]
        guard let bytes = try? JSONSerialization.data(withJSONObject: params),
            let string = String(data: bytes, encoding: .utf8),
            let response = await roomCall("replace", ["roomId": id, "playlistParam": string]), TogetherWire.ok(response), room.id == id else {
            if room.id == id { room.error = true }
            return
        }
        room.songs = ids
        room = TogetherWire.apply(room, response, userId: roomUserId)
        roomVersion = max(roomVersion, room.playlistVersion)
    }

    public func syncRoomQueue() async {
        let id = room.id
        guard !id.isEmpty, !roomQueueEditing else { return }
        roomQueueEditing = true; roomQueueRevision += 1
        defer { if room.id == id { roomQueueEditing = false } }
        let source = queueIds.isEmpty ? [currentTrackId].compactMap { $0 } : queueIds
        var ids: [String] = []
        for item in source.prefix(80) {
            guard room.id == id else { return }
            if let track = tracks.first(where: { $0.id == item }), let song = await neteaseIdentity(track), !ids.contains(song) { ids.append(song) }
        }
        if ids.isEmpty { room.error = true; return }
        await replaceRoomQueue(ids, in: id)
    }

    public func addRoomTrack(_ track: OnlineTrack) async {
        let id = room.id
        guard !id.isEmpty, !roomQueueEditing, track.platform == .netease,
              !room.songs.contains(track.remoteId), room.songs.count < 80 else { return }
        roomQueueEditing = true; roomQueueRevision += 1
        defer { if room.id == id { roomQueueEditing = false } }
        roomTracks[track.remoteId] = track
        await replaceRoomQueue(room.songs + [track.remoteId], in: id)
    }

    public func addLocalTrackToRoom(_ trackId: String) async {
        let id = room.id
        guard !id.isEmpty, !roomQueueEditing, room.songs.count < 80, let track = tracks.first(where: { $0.id == trackId }) else { return }
        roomQueueEditing = true; roomQueueRevision += 1
        defer { if room.id == id { roomQueueEditing = false } }
        guard let song = await neteaseIdentity(track), room.id == id else { if room.id == id { room.error = true }; return }
        if !room.songs.contains(song) { await replaceRoomQueue(room.songs + [song], in: id) }
    }

    public func removeRoomTrack(_ songId: String) async {
        let id = room.id
        guard !id.isEmpty, !roomQueueEditing, room.songs.contains(songId) else { return }
        roomQueueEditing = true; roomQueueRevision += 1
        defer { if room.id == id { roomQueueEditing = false } }
        await replaceRoomQueue(room.songs.filter { $0 != songId }, in: id)
    }
    public func playRoomTrack(_ songId:String) async {
        guard room.songs.contains(songId)else{return}
        if !(await playRoomSong(songId,position:0,playing:true,remote:false)){room.error=true}
    }
    private func playRoomSong(_ songId:String,position:Double,playing:Bool,remote:Bool) async->Bool{
        let roomID=room.id
        let before=loadGeneration
        let exactCandidate = roomTracks[songId]
        let resolved = exactCandidate == nil ? await onlineMusicService.fetchSingleTrack(platform: .netease, remoteId: songId) : exactCandidate
        guard let exact = resolved, room.id == roomID else { return false }
        roomTracks[songId] = exact
        if remote && (pendingRoomCommand != nil || before != loadGeneration){return false}
        let local=tracks.first{track in !track.filePath.hasPrefix("online://") && !missingTrackIds.contains(track.id) &&
            OnlineTrackMatcher.editionTitleMatches(actual:track.title,album:track.album,wanted:exact.title) &&
            Set(OnlineTrackMatcher.splitArtists(track.artist))==Set(OnlineTrackMatcher.splitArtists(exact.artist)) &&
            !OnlineTrackMatcher.isUnwantedEdition(actualTitle:track.title,actualAlbum:track.album,wantedTitle:exact.title,albumHint:exact.album) &&
            OnlineTrackMatcher.isDurationCompatible(actualSeconds:track.durationSeconds,expectedSeconds:exact.durationSeconds)}
        let same=currentTrackId.map{roomSongIds[$0]==songId || local?.id==$0 || currentTrack?.filePath=="online://netease/"+songId} ?? false
        if !same{
            if let local{
                applyingRoom=true;playTrack(local.id,queue:[local.id],startAt:position);applyingRoom=false
            }else{await playOnlineTrackWithFailover(exact,startAt:position,singleTrack:true,reportRoom:false)}
        }else if abs(positionSeconds-position)>0.35{applyingRoom=true;seek(to:position);applyingRoom=false}
        guard room.id==roomID,let active=currentTrack else{return false}
        guard same || local?.id==active.id || OnlineTrackMatcher.editionTitleMatches(actual:active.title,album:active.album,wanted:exact.title) else{return false}
        roomSongIds[active.id]=songId
        applyingRoom=true
        if !playing{pauseForVideo()}else if !isPlaying{togglePlayPause()}
        applyingRoom=false
        if !remote{reportRoomOperation("GOTO")}
        return true
    }
    private func roomStep(_ delta:Int)->Bool{
        guard !room.id.isEmpty,!room.songs.isEmpty,!applyingRoom else{return false}
        let id=currentTrackId.flatMap{roomSongIds[$0]} ?? room.playback?.songId
        let index=room.songs.firstIndex(where:{$0==id}) ?? -1
        let count=room.songs.count
        let target = index < 0 ? room.songs[delta < 0 ? count - 1 : 0] : room.songs[((index+delta)%count+count)%count]
        Task{await playRoomTrack(target)}
        return true
    }
    private func pollRoom() async{
        let id=room.id
        guard !id.isEmpty, !roomQueueEditing else{return}
        let queueRevision = roomQueueRevision
        if roomCredentialHash != credentialStore.loadCookie(platform:.netease).hashValue {resetRoom(error:true);return}
        if let local=pendingRoomCommand,local.roomId==id{
            let current=tracks.first{$0.id==local.trackId}
            let song:String?
            if let current{song=await neteaseIdentity(current)}else{song=nil}
            guard room.id==id else{return}
            if let song{
                roomSequence+=1
                let info:[String:Any]=["commandType":local.type,"progress":local.position,"playStatus":local.playing ? "PLAY":"PAUSE","formerSongId":room.playback?.songId ?? "-1","targetSongId":song,"clientSeq":roomSequence]
                if let bytes=try? JSONSerialization.data(withJSONObject:info),let json=String(data:bytes,encoding:.utf8),
                   let response=await roomCall("command",["roomId":id,"commandInfo":json]),TogetherWire.ok(response),room.id==id{
                    if pendingRoomCommand==local{pendingRoomCommand=nil}
                    projectedSong=song;projectedPlaying=local.playing;roomBarrier=Date().addingTimeInterval(10)
                    room=TogetherWire.apply(room,response,userId:roomUserId)
                    room.playback=RoomPlayback(songId:song,position:Int64(local.position),playing:local.playing)
                }else{if room.id==id{room.reconnecting=true};return}
            }else{if pendingRoomCommand==local{pendingRoomCommand=nil};room.error=true}
        }
        let song=currentTrackId.flatMap{roomSongIds[$0]} ?? room.playback?.songId ?? "0"
        guard let heartbeat=await roomCall("heartbeat",["roomId":id,"songId":song,"playStatus":isPlaying ? "PLAY":"PAUSE","progress":Int(positionSeconds*1000)]),room.id==id else{
            if room.id==id{room.reconnecting=true};return
        }
        if !TogetherWire.ok(heartbeat){
            if [488,301,401].contains(heartbeat["code"] as? Int ?? 0){resetRoom()}else{room.reconnecting=true}
            return
        }
        guard queueRevision == roomQueueRevision, !roomQueueEditing else { return }
        room=TogetherWire.apply(room,heartbeat,userId:roomUserId)
        var incoming:RoomPlayback?
        if let playback=room.playback,operationGate.accept(playback,ownUserId:roomUserId){incoming=playback}
        if let status=await roomCall("status"),room.id==id, queueRevision == roomQueueRevision, !roomQueueEditing {
            if [488,301,401].contains(status["code"] as? Int ?? 0) || TogetherWire.data(status)["inRoom"] as? Bool == false{resetRoom();return}
            if TogetherWire.ok(status){
                room=TogetherWire.apply(room,status,userId:roomUserId)
                if let playback=room.playback,operationGate.accept(playback,ownUserId:roomUserId){incoming=playback}
            }
        }
        if Date().timeIntervalSince(lastRoomRefresh)>=12,
           let list=await roomCall("playlist",["roomId":id]),TogetherWire.ok(list),room.id==id,queueRevision == roomQueueRevision,!roomQueueEditing{
            room=TogetherWire.apply(room,list,userId:roomUserId);roomVersion=max(roomVersion,room.playlistVersion);lastRoomRefresh=Date()
        }
        guard room.id==id,pendingRoomCommand==nil,queueRevision == roomQueueRevision,!roomQueueEditing else{return}
        let boundary=room.playback.flatMap{Date()>=roomBarrier && ($0.songId != projectedSong || $0.playing != projectedPlaying) ? $0:nil}
        if let remote=incoming ?? boundary,await playRoomSong(remote.songId,position:Double(remote.position)/1000,playing:remote.playing,remote:true){
            projectedSong=remote.songId;projectedPlaying=remote.playing
        }
    }
    public func playStoryExcerpt(_ id: String, startAt: Double) {
        guard let track = tracks.first(where: { $0.id == id }) else { return }
        let start = max(0, min(startAt, track.durationSeconds - 0.1))
        playTrack(id, queue: [id], startAt: start, excerptEnd: start + 30)
    }
    public func stopStoryExcerpt() {
        if let pending = pendingStoryExcerpt, pending.generation == loadGeneration { loadGeneration += 1 }
        pendingStoryExcerpt = nil
        guard let excerpt = storyExcerptEnd else { return }
        storyExcerptEnd = nil
        if currentTrackId == excerpt.0 { pauseForVideo() }
    }
    private func bindStoryExcerpt(generation: Int, trackId: String) {
        guard let pending = pendingStoryExcerpt, pending.generation == generation, loadGeneration == generation else { return }
        storyExcerptEnd = (trackId, pending.end)
        pendingStoryExcerpt = nil
    }
    public func playTrack(_ trackId: String, queue: [String]? = nil, startAt: Double = 0, excerptEnd: Double? = nil) {
        storyExcerptEnd = nil
        pendingStoryExcerpt = nil
        guard let idx = tracks.firstIndex(where: { $0.id == trackId }) else { return }
        guard !missingTrackIds.contains(trackId) else { statusMessage = strings.searchMissingFile; return }
        let track = tracks[idx]
        loadGeneration += 1
        let gen = loadGeneration
        if let excerptEnd { pendingStoryExcerpt = (gen, excerptEnd) }
        seekStallTask?.cancel()

        if track.filePath.hasPrefix("online://external/") {
            guard !track.artist.isEmpty else { statusMessage = strings.streamUnavailable; return }
            let preservedQueue = queue ?? tracks.map(\.id)
            Task {
                await playCatalogTrackOnline(release: nil, trackTitle: track.title, queueOverride: preservedQueue,
                    generationOverride: gen, startAt: startAt, placeholder: track)
            }
            return
        }
        if track.filePath.hasPrefix("online://catalog/") {
            let preservedQueue = Array((queue ?? tracks.map(\.id)).prefix(1000))
            queueIds = preservedQueue
            let rel = CatalogData.release(for: track.releaseId)
            Task { [weak self] in
                await self?.playCatalogTrackOnline(
                    release: rel,
                    trackTitle: track.title,
                    queueOverride: preservedQueue,
                    generationOverride: gen,
                    startAt: startAt,
                    placeholder: track
                )
            }
            return
        }

        if track.filePath.hasPrefix("online://") {
            let trimmed = String(track.filePath.dropFirst("online://".count))
            let parts = trimmed.split(separator: "/", maxSplits: 1).map(String.init)
            let platform = OnlinePlatform(rawValue: parts.first ?? "") ?? .netease
            let remoteId = parts.count > 1 ? parts[1] : (track.id.components(separatedBy: ":").last ?? track.id)
            let stub = OnlineTrack(
                id: track.id,
                platform: platform,
                remoteId: remoteId,
                title: track.title,
                artist: track.artist,
                album: track.album,
                durationSeconds: track.durationSeconds,
                streamUrl: resolvedStreamUrls[track.id] ?? "",
                coverUrl: track.coverUrl
            )
            let preservedQueue = Array((queue ?? tracks.map(\.id)).prefix(1000))
            queueIds = preservedQueue
            Task { [weak self] in
                await self?.playOnlineTrackWithFailover(stub, queueOverride: preservedQueue, startAt: startAt, generationOverride: gen)
            }
            return
        }

        tracks[idx].lastPlayedAt = Date()
        let updatedTrack = tracks[idx]
        currentTrackId = updatedTrack.id
        queueIds = Array((queue ?? tracks.map(\.id)).prefix(1000))
        positionSeconds = startAt
        durationSeconds = updatedTrack.durationSeconds > 0 ? updatedTrack.durationSeconds : 240
        isPlaying = true
        audioPlayGeneration += 1
        activeOnlinePlatform = parseOnlineTrackStub(updatedTrack)?.platform
        resetPlayCountSession(trackId: updatedTrack.id, startAt: startAt)
        engine.setVolume(effectiveVolume)
        engine.load(track: updatedTrack, streamUrlOverride: nil, startAt: startAt, autoPlay: true)
        if loadLyrics(for: updatedTrack)?.lines.isEmpty ?? true,
           let stub = parseOnlineTrackStub(updatedTrack) {
            Task { [weak self] in
                await self?.fetchAndSaveOfficialLyrics(trackId: updatedTrack.id, onlineTrack: stub)
            }
        }
        bindStoryExcerpt(generation: gen, trackId: updatedTrack.id)
        persist()
        reportRoomOperation("GOTO")
    }

    public func playFromQueue(_ trackId: String) {
        let currentQueue = queueIds.isEmpty ? tracks.map(\.id) : queueIds
        playTrack(trackId, queue: currentQueue)
    }

    public func pauseForVideo() {
        if isPlaying {
            isPlaying = false
            seekStallTask?.cancel()
            engine.setPlaying(false)
            persist()
        }
    }

    public func setVolume(_ level: Float) {
        let clamped = min(max(0, level), 1)
        volume = clamped
        if clamped <= 0.001 {
            muted = true
        } else {
            muted = false
            lastPositiveVolume = clamped
        }
        engine.setVolume(effectiveVolume)
        persist()
    }

    public func toggleMute() {
        if muted || volume <= 0.001 {
            muted = false
            volume = min(max(0.05, lastPositiveVolume), 1)
        } else {
            muted = true
        }
        engine.setVolume(effectiveVolume)
        persist()
    }

    public func toggleShowLyrics() {
        showLyrics.toggle()
        persist()
    }

    public func toggleShowTranslation() {
        showTranslation.toggle()
        persist()
    }

    public func toggleShowRomaji() {
        showRomaji.toggle()
        persist()
    }

    public func togglePlayPause() {
        if currentTrackId == nil {
            if let first = tracks.first(where: { !missingTrackIds.contains($0.id) }) {
                playTrack(first.id)
            }
            return
        }
        if !isPlaying, let id = currentTrackId, missingTrackIds.contains(id) { return }
        // On cold start resume of an online track, re-resolve a fresh URL at saved position (D11)
        if !isPlaying, let track = currentTrack, track.filePath.hasPrefix("online://"), resolvedStreamUrls[track.id] == nil {
            playTrack(track.id, queue: queueIds.isEmpty ? nil : queueIds, startAt: positionSeconds)
            return
        }
        isPlaying.toggle()
        if isPlaying {
            audioPlayGeneration += 1
            engine.setVolume(effectiveVolume)
        } else {
            seekStallTask?.cancel()
        }
        engine.setPlaying(isPlaying)
        persist()
        reportRoomOperation(isPlaying ? "PLAY":"PAUSE")
    }

    public func onTrackEnded() {
        if storyExcerptEnd != nil {stopStoryExcerpt();return}
        skipNext(fromTrackEnd: true)
    }

    public func skipNext(fromTrackEnd: Bool = false) {
        if roomStep(1){return}
        let queue = (queueIds.isEmpty ? tracks.map(\.id) : queueIds).filter { !missingTrackIds.contains($0) }
        guard !queue.isEmpty else { return }
        // 若精确 ID 未命中（如跨平台容灾切换了 track.id 或占位 ID 被替换），回退按歌名+歌手匹配避免误跳回第一首
        let rawIdx = currentTrackId.flatMap { queue.firstIndex(of: $0) } ?? -1
        let idx: Int
        if rawIdx >= 0 {
            idx = rawIdx
        } else if let active = currentTrack {
            idx = queue.firstIndex { id in
                guard let candidate = tracks.first(where: { $0.id == id }) else { return false }
                return candidate.title.caseInsensitiveCompare(active.title) == .orderedSame &&
                    candidate.artist.caseInsensitiveCompare(active.artist) == .orderedSame
            } ?? -1
        } else {
            idx = -1
        }
        let effectiveIdx = max(0, idx)
        let nextId: String
        switch playbackMode {
        case .repeatOne:
            if fromTrackEnd {
                nextId = currentTrackId ?? queue[0]
            } else {
                nextId = queue[(effectiveIdx + 1) % queue.count]
            }
        case .shuffle:
            nextId = queue.filter { $0 != currentTrackId }.randomElement() ?? queue[0]
        case .repeatAll:
            nextId = queue[(effectiveIdx + 1) % queue.count]
        case .sequential:
            if effectiveIdx + 1 < queue.count {
                nextId = queue[effectiveIdx + 1]
            } else {
                isPlaying = false
                engine.setPlaying(false)
                return
            }
        }
        playTrack(nextId, queue: queue)
    }

    public func skipPrevious() {
        if roomStep(-1){return}
        let queue = (queueIds.isEmpty ? tracks.map(\.id) : queueIds).filter { !missingTrackIds.contains($0) }
        guard !queue.isEmpty else { return }
        let idx = currentTrackId.flatMap { queue.firstIndex(of: $0) } ?? 0
        let prevId: String
        switch playbackMode {
        case .shuffle:
            prevId = queue.filter { $0 != currentTrackId }.randomElement() ?? queue[0]
        case .sequential:
            guard idx > 0 else { return }
            prevId = queue[idx - 1]
        case .repeatAll, .repeatOne:
            prevId = queue[(idx - 1 + queue.count) % queue.count]
        }
        playTrack(prevId, queue: queue)
    }

    public func seek(to seconds: Double) {
        let clamped = durationSeconds > 0 ? min(max(0, seconds), durationSeconds) : max(0, seconds)
        positionSeconds = clamped
        lastSyncPositionSeconds = clamped
        engine.seek(to: clamped)
        scheduleOnlineSeekStallWatchdog(targetSeconds: clamped)
        persist()
        reportRoomOperation("seek")
    }

    private func scheduleOnlineSeekStallWatchdog(targetSeconds: Double) {
        seekStallTask?.cancel()
        let isOnline = activeOnlinePlatform != nil || (currentTrack?.filePath.hasPrefix("online://") == true)
        guard isOnline, isPlaying else { return }
        let gen = loadGeneration
        guard abs(seekStallRetriedTarget - targetSeconds) > 0.5 else { return }
        let startPos = engine.currentPlaybackSeconds
        seekStallTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(20))
            guard !Task.isCancelled, let self else { return }
            guard self.loadGeneration == gen, self.isPlaying else { return }
            let stalled = self.engine.isWaitingToPlay || abs(self.engine.currentPlaybackSeconds - startPos) < 0.25
            if stalled, let track = self.currentTrack, let stub = self.parseOnlineTrackStub(track) {
                self.seekStallRetriedTarget = targetSeconds
                self.resolvedStreamUrls.removeValue(forKey: track.id)
                await self.playOnlineTrackWithFailover(
                    stub,
                    queueOverride: self.queueIds.isEmpty ? nil : self.queueIds,
                    startAt: targetSeconds
                )
            }
        }
    }

    public func createPlaylist(name: String, description: String = "") {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        playlists.append(Playlist(name: clean, description: description.trimmingCharacters(in: .whitespacesAndNewlines)))
        statusMessage = "已创建歌单「\(clean)」"
        persist()
    }

    public func updatePlaylistMetadata(_ playlistId: String, name: String, description: String) {
        guard let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        let cleanName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanName.isEmpty else { return }
        playlists[idx].name = cleanName
        playlists[idx].description = description.trimmingCharacters(in: .whitespacesAndNewlines)
        statusMessage = "已更新歌单「\(cleanName)」"
        persist()
    }

    public func deletePlaylist(_ playlistId: String) {
        playlists.removeAll { $0.id == playlistId }
        statusMessage = "已删除歌单"
        persist()
    }

    public func addTrack(_ trackId: String, to playlistId: String) {
        guard let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        if !playlists[idx].trackIds.contains(trackId) {
            playlists[idx].trackIds.append(trackId)
            statusMessage = "已加入歌单「\(playlists[idx].name)」"
            persist()
        }
    }

    public func removeTrack(_ trackId: String, from playlistId: String) {
        guard let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        playlists[idx].trackIds.removeAll { $0 == trackId }
        persist()
    }

    public func removeTracks(_ trackIds: Set<String>, from playlistId: String) {
        guard !trackIds.isEmpty, let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        let before = playlists[idx].trackIds.count
        playlists[idx].trackIds.removeAll { trackIds.contains($0) }
        let removed = before - playlists[idx].trackIds.count
        if removed > 0 {
            statusMessage = "已从歌单移出 \(removed) 首歌曲"
            persist()
        }
    }

    public func moveTrack(_ trackId: String, in playlistId: String, delta: Int) {
        guard let pIdx = playlists.firstIndex(where: { $0.id == playlistId }),
              let fromIdx = playlists[pIdx].trackIds.firstIndex(of: trackId) else { return }
        let toIdx = min(max(0, fromIdx + delta), playlists[pIdx].trackIds.count - 1)
        guard fromIdx != toIdx else { return }
        let moved = playlists[pIdx].trackIds.remove(at: fromIdx)
        playlists[pIdx].trackIds.insert(moved, at: toIdx)
        persist()
    }

    public func sortPlaylistTracks(_ playlistId: String, by mode: PlaylistSortMode) {
        guard mode != .custom, let idx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        let trackMap = Dictionary(uniqueKeysWithValues: tracks.map { ($0.id, $0) })
        switch mode {
        case .addedAsc:
            playlists[idx].trackIds.sort { (trackMap[$0]?.addedAt ?? .distantFuture) < (trackMap[$1]?.addedAt ?? .distantFuture) }
        case .addedDesc:
            playlists[idx].trackIds.sort { (trackMap[$0]?.addedAt ?? .distantPast) > (trackMap[$1]?.addedAt ?? .distantPast) }
        case .custom:
            break
        }
        persist()
    }

    public func importLyricsURL(_ url: URL, trackType: LyricTrackType = .original) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let raw = try? String(contentsOf: url, encoding: .utf8) else { return }
        importLyricsText(raw, trackType: trackType)
    }

    public func importLyricsForMv(mvId: String, url: URL, trackType: LyricTrackType = .original) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let raw = try? String(contentsOf: url, encoding: .utf8) else { return }
        let mvKey = "mv:\(mvId)"
        let parsed = LyricsParser.parse(raw)
        var existing = lyricsByTrackId[mvKey] ?? LyricsData(trackId: mvKey)
        switch trackType {
        case .original:
            existing.rawLrc = raw
            existing.lines = parsed
        case .translation:
            existing.rawTranslation = raw
            existing.translationLines = parsed
        case .romaji:
            existing.rawRomaji = raw
            existing.romajiLines = parsed
        }
        lyricsByTrackId[mvKey] = existing
        statusMessage = "已为 MV 导入\(trackType.rawValue)歌词（\(parsed.count) 行）"
        persist()
    }

    public func shiftLyricsFrom(_ index: Int, by delta: Double, mv: MvItem? = nil) {
        let data: LyricsData?
        if let mv { data = loadLyricsForMv(mv) } else { data = currentLyrics }
        guard let data, data.lines.indices.contains(index), data.lines[index].timeSeconds != nil else { return }
        let shifted = LyricTiming.shift(data, index: index, delta: delta)
        if let mv {
            let id = "mv:\(mv.id)"
            lyricsByTrackId[id] = LyricsData(trackId: id, rawLrc: shifted.rawLrc, lines: shifted.lines,
                rawTranslation: shifted.rawTranslation, translationLines: shifted.translationLines,
                rawRomaji: shifted.rawRomaji, romajiLines: shifted.romajiLines)
        } else if let id = currentTrackId {
            lyricsByTrackId[id] = shifted
        }
        statusMessage = strings.adjustedLyrics
        persist()
    }

    public func adjustLyricsOffset(by deltaSeconds: Double) {
        guard let currentTrackId else { return }
        var existing = lyricsByTrackId[currentTrackId] ?? (currentTrack.flatMap { loadLyrics(for: $0) } ?? LyricsData(trackId: currentTrackId))
        existing.offsetSeconds = min(max(-600, existing.offsetSeconds + deltaSeconds), 600)
        lyricsByTrackId[currentTrackId] = existing
        persist()
    }

    public func resetLyricsOffset() {
        guard let currentTrackId, var existing = lyricsByTrackId[currentTrackId] else { return }
        existing.offsetSeconds = 0
        lyricsByTrackId[currentTrackId] = existing
        persist()
    }

    public func adjustMvLyricsOffset(mvId: String, by deltaSeconds: Double) {
        guard let idx = mvItems.firstIndex(where: { $0.id == mvId }) else { return }
        mvItems[idx].lyricsOffsetSeconds = min(max(-600, mvItems[idx].lyricsOffsetSeconds + deltaSeconds), 600)
        persist()
    }

    public func resetMvLyricsOffset(mvId: String) {
        guard let idx = mvItems.firstIndex(where: { $0.id == mvId }) else { return }
        mvItems[idx].lyricsOffsetSeconds = 0
        persist()
    }

    public func loadLyrics(for track: MediaTrack) -> LyricsData? {
        if let direct = lyricsByTrackId[track.id], !direct.lines.isEmpty {
            return direct
        }
        let key = Self.normalizedLyricsKey(artist: track.artist, title: track.title)
        if let cached = lyricsByTitleCache[key], !cached.lines.isEmpty {
            return LyricsData(
                trackId: track.id,
                offsetSeconds: lyricsByTrackId[track.id]?.offsetSeconds ?? 0,
                rawLrc: cached.rawLrc,
                lines: cached.lines,
                rawTranslation: cached.rawTranslation,
                translationLines: cached.translationLines,
                rawRomaji: cached.rawRomaji,
                romajiLines: cached.romajiLines
            )
        }
        return lyricsByTrackId[track.id]
    }

    public func loadLyricsForMv(_ mv: MvItem) -> LyricsData? {
        if let override = lyricsByTrackId["mv:\(mv.id)"], !override.lines.isEmpty {
            var copy = override
            copy.offsetSeconds = mv.lyricsOffsetSeconds
            return copy
        }
        if let linkedId = mv.linkedTrackId,
           let track = tracks.first(where: { $0.id == linkedId }),
           var inherited = loadLyrics(for: track) {
            inherited.offsetSeconds = mv.lyricsOffsetSeconds
            return inherited
        }
        let key = Self.normalizedLyricsKey(artist: "ヨルシカ", title: mv.title)
        if var cached = lyricsByTitleCache[key], !cached.lines.isEmpty {
            cached.offsetSeconds = mv.lyricsOffsetSeconds
            return cached
        }
        return nil
    }

    private func cacheLyricsByTitle(artist: String, title: String, lyrics: LyricsData) {
        guard !lyrics.rawLrc.isEmpty else { return }
        let key = Self.normalizedLyricsKey(artist: artist, title: title)
        var copy = lyrics
        copy.offsetSeconds = 0
        lyricsByTitleCache[key] = copy
    }

    private static func normalizedLyricsKey(artist: String, title: String) -> String {
        let a = artist.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let t = title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return "\(a)::\(t)"
    }

    public func cyclePlaybackMode() {
        playbackMode = playbackMode.next()
        statusMessage = "播放模式：\(playbackMode.label)"
        persist()
    }

    public func cycleSleepTimer() {
        let steps = [0, 15, 30, 45, 60]
        let next = steps[((steps.firstIndex(of: sleepTimerMinutes) ?? 0) + 1) % steps.count]
        sleepTimerMinutes = next
        sleepTimerTask?.cancel()
        if next > 0 {
            statusMessage = "睡眠定时：\(next) 分钟后停止"
            sleepTimerTask = Task { [weak self] in
                try? await Task.sleep(for: .seconds(next * 60))
                guard !Task.isCancelled else { return }
                await MainActor.run {
                    self?.isPlaying = false
                    self?.engine.setPlaying(false)
                    self?.sleepTimerMinutes = 0
                    self?.statusMessage = "睡眠定时已到达，已自动暂停播放"
                }
            }
        } else {
            statusMessage = "睡眠定时已关闭"
        }
    }

    public func cyclePortraitDefaultPage() {
        portraitDefaultPage = portraitDefaultPage.next()
        persist()
    }

    public func cycleLyricFontScale() {
        lyricFontScale = lyricFontScale.next()
        persist()
    }

    public func mergeBackup(_ plan: MobileBackup.Plan, applyTheme: Bool) {
        for index in tracks.indices where plan.likes.contains(tracks[index].id) {
            tracks[index].liked = true
        }
        playlists.append(contentsOf: plan.lists)
        bookmarks.append(contentsOf: plan.marks)
        favoriteReleaseIds.formUnion(plan.favorites)
        for (id, offset) in plan.offsets {
            var existing = lyricsByTrackId[id] ?? LyricsData(trackId: id)
            if existing.offsetSeconds == 0 {
                existing.offsetSeconds = offset
                lyricsByTrackId[id] = existing
            }
        }
        if applyTheme, let theme = plan.theme { setThemePreset(theme) }
        statusMessage = strings.backupMatches + " \(plan.matched)/\(plan.total)"
        persist()
    }

    public func setThemePreset(_ preset: ThemePreset) {
        if preset == .fire451 && !theme451Unlocked {
            statusMessage = "实听集齐全部 10 篇故事即可永久解锁隐藏主题「451」"
            return
        }
        themePreset = preset
        persist()
    }

    public func setSeekThumbPreset(_ preset: SeekThumbPreset) {
        seekThumbPreset = preset
        persist()
    }

    public func setSeekCustomColors(playedHex: String, remainingHex: String) {
        seekPlayedColorHex = playedHex.trimmingCharacters(in: .whitespacesAndNewlines)
        seekRemainingColorHex = remainingHex.trimmingCharacters(in: .whitespacesAndNewlines)
        persist()
    }

    public func resetSeekCustomColors() {
        seekPlayedColorHex = ""
        seekRemainingColorHex = ""
        persist()
    }

    public func setRememberProgress(_ enabled: Bool) {
        rememberProgress = enabled
        persist()
    }

    public func refreshLocalMetadata() {
        for idx in tracks.indices {
            if tracks[idx].releaseId == nil {
                tracks[idx].releaseId = CatalogData.matchReleaseId(trackTitle: tracks[idx].title, album: tracks[idx].album, artist: tracks[idx].artist)
            }
        }
        statusMessage = "已刷新 \(tracks.count) 首本地曲目标签与封面关联"
        persist()
    }

    // MARK: - Batch 1 & Wave 2: Story, Bookshelf, Gallery, Catalog, Bookmarks, 3-Track Lyrics & LRCLIB

    @discardableResult
    public func unlockStoryChaptersIfNeeded(for track: MediaTrack) -> Bool {
        let matched = StoryData.matchingChapters(for: track.title, releaseId: track.releaseId)
        guard !matched.isEmpty else { return false }
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd HH:mm"
        let stamp = formatter.string(from: Date())
        var newlyUnlocked: [StoryChapter] = []
        for ch in matched where !unlockedChapterIds.contains(ch.id) {
            unlockedChapterIds.insert(ch.id)
            storyUnlockRecords[ch.id] = StoryUnlockRecord(
                chapterId: ch.id,
                unlockedAt: stamp,
                triggerSongTitle: track.title
            )
            newlyUnlocked.append(ch)
        }
        guard !newlyUnlocked.isEmpty else { return false }
        if !theme451Unlocked && StoryData.isAllTenChaptersUnlocked(unlockedChapterIds) {
            theme451Unlocked = true
            statusMessage = "已集齐全部 10 篇故事！永久解锁隐藏主题「451 · 紙が燃える温度」"
        } else {
            statusMessage = "已点亮故事章节《\(newlyUnlocked.first?.title ?? "")》"
        }
        return true
    }

    public func resetStoryProgress() {
        unlockedChapterIds.removeAll()
        storyUnlockRecords.removeAll()
        // K05: Theme 451 stays permanently unlocked once earned
        statusMessage = theme451Unlocked
            ? "已重置故事进度（隐藏主题 451 已永久保留）"
            : "已重置故事探索进度"
        persist()
    }

    // MARK: - Wave 2 Catalog Actions

    public func toggleFavoriteRelease(_ releaseId: String) {
        if favoriteReleaseIds.contains(releaseId) {
            favoriteReleaseIds.remove(releaseId)
        } else {
            favoriteReleaseIds.insert(releaseId)
        }
        persist()
    }

    public func toggleCatalogFavoritesOnly() {
        catalogFavoritesOnly.toggle()
    }

    public func assignTrackToCatalogSlot(trackId: String, releaseId: String, slotTitle: String) {
        let slotKey = CatalogData.assignmentKey(releaseId: releaseId, trackTitle: slotTitle)
        manualCatalogAssignments[trackId] = slotKey
        let exKey = CatalogData.exclusionKey(trackId: trackId, releaseId: releaseId, trackTitle: slotTitle)
        catalogExclusions.remove(exKey)
        if let idx = tracks.firstIndex(where: { $0.id == trackId }) {
            tracks[idx].releaseId = releaseId
        }
        statusMessage = "已手动归类到《\(CatalogData.displayCatalogTitle(slotTitle))》"
        persist()
    }

    public func excludeTrackFromCatalogSlot(trackId: String, releaseId: String, slotTitle: String) {
        let slotKey = CatalogData.assignmentKey(releaseId: releaseId, trackTitle: slotTitle)
        if manualCatalogAssignments[trackId] == slotKey {
            manualCatalogAssignments.removeValue(forKey: trackId)
        }
        let exKey = CatalogData.exclusionKey(trackId: trackId, releaseId: releaseId, trackTitle: slotTitle)
        catalogExclusions.insert(exKey)
        statusMessage = "已排除《\(CatalogData.displayCatalogTitle(slotTitle))》的误配关联"
        persist()
    }

    public func restoreAutoMatch(trackId: String) {
        manualCatalogAssignments.removeValue(forKey: trackId)
        catalogExclusions = catalogExclusions.filter { !$0.hasPrefix("\(trackId)::") }
        if let idx = tracks.firstIndex(where: { $0.id == trackId }) {
            tracks[idx].releaseId = CatalogData.matchReleaseId(
                trackTitle: tracks[idx].title,
                album: tracks[idx].album,
                artist: tracks[idx].artist
            )
        }
        statusMessage = "已恢复自动匹配"
        persist()
    }

    public func bindCatalogTrackMv(releaseId: String, slotTitle: String, mvId: String?) {
        let key = CatalogData.assignmentKey(releaseId: releaseId, trackTitle: slotTitle)
        if let mvId, !mvId.isEmpty {
            catalogTrackMvLinks[key] = mvId
            statusMessage = "已为《\(CatalogData.displayCatalogTitle(slotTitle))》绑定本地 MV"
        } else {
            catalogTrackMvLinks.removeValue(forKey: key)
            statusMessage = "已解除 MV 绑定"
        }
        persist()
    }

    public func addReleaseMatchedTracksToPlaylist(releaseId: String, playlistId: String) {
        guard let release = CatalogData.release(for: releaseId),
              let pIdx = playlists.firstIndex(where: { $0.id == playlistId }) else { return }
        var added = 0
        for slot in release.tracks {
            let matched = CatalogData.matchingTracks(
                tracks: tracks,
                release: release,
                trackTitle: slot,
                manualAssignments: manualCatalogAssignments,
                exclusions: catalogExclusions
            )
            if let first = matched.first, !playlists[pIdx].trackIds.contains(first.id) {
                playlists[pIdx].trackIds.append(first.id)
                added += 1
            }
        }
        statusMessage = added > 0
            ? "已将《\(release.title)》中 \(added) 首已匹配曲目加入歌单「\(playlists[pIdx].name)」"
            : "该作品暂无可新增至歌单的本地曲目"
        if added > 0 { persist() }
    }

    public func playCatalogRelease(_ release: YorushikaRelease, startIndex: Int = 0) {
        guard !release.tracks.isEmpty else { return }
        var albumQueueIds: [String] = []
        for (idx, slot) in release.tracks.enumerated() {
            let matched = CatalogData.matchingTracks(
                tracks: tracks,
                release: release,
                trackTitle: slot,
                manualAssignments: manualCatalogAssignments,
                exclusions: catalogExclusions
            )
            if let local = matched.first {
                albumQueueIds.append(local.id)
            } else {
                let placeholderId = "catalog:\(release.id):\(idx)"
                if !tracks.contains(where: { $0.id == placeholderId }) {
                    let placeholder = MediaTrack(
                        id: placeholderId,
                        title: CatalogData.displayCatalogTitle(slot),
                        artist: release.artist.isEmpty ? "ヨルシカ" : release.artist,
                        album: release.title,
                        filePath: "online://catalog/\(release.id)/\(idx)",
                        durationSeconds: 240,
                        releaseId: release.id,
                        coverUrl: release.coverUrl
                    )
                    tracks.append(placeholder)
                }
                albumQueueIds.append(placeholderId)
            }
        }
        let safeIdx = min(max(0, startIndex), albumQueueIds.count - 1)
        playTrack(albumQueueIds[safeIdx], queue: albumQueueIds)
    }

    public func playCatalogTrackOnline(
        release: YorushikaRelease?,
        trackTitle: String,
        queueOverride: [String]? = nil,
        generationOverride: Int? = nil,
        startAt: Double = 0,
        placeholder: MediaTrack? = nil
    ) async {
        let displayTitle = CatalogData.displayCatalogTitle(trackTitle)
        let credit = release?.artist ?? placeholder?.artist ?? ""
        let artistHint = credit.isEmpty ? "ヨルシカ" : credit
        let albumHint = release?.title ?? placeholder?.album ?? ""
        let gen: Int
        if let generationOverride {
            gen = generationOverride
        } else {
            loadGeneration += 1
            gen = loadGeneration
        }
        onlineLoading = true
        var found: OnlineTrack?
        for platform in sourcePriority {
            let queries = OnlineTrackMatcher.buildSearchQueries(title: displayTitle, artist: artistHint, platform: platform)
            var pooled: [OnlineTrack] = []
            for q in queries.prefix(2) {
                let results = await onlineMusicService.searchTracks(platform: platform, query: q)
                pooled.append(contentsOf: results)
                if let best = OnlineTrackMatcher.recoveryTrackCandidates(pooled, title: displayTitle, artist: artistHint, albumHint: albumHint).first {
                    found = best
                    break
                }
            }
            if found != nil { break }
        }
        onlineLoading = false
        guard loadGeneration == gen else { return }
        guard let found else {
            statusMessage = "在线三平台暂未找到《\(displayTitle)》"
            return
        }
        let resolvedQueue = queueOverride?.map { $0 == placeholder?.id ? found.id : $0 }
        await playOnlineTrackWithFailover(found, queueOverride: resolvedQueue, startAt: startAt, generationOverride: gen)
    }

    public func playSongByTitle(_ songTitle: String, releaseId: String? = nil) {
        let rel = CatalogData.release(for: releaseId)
        if let rel {
            let matched = CatalogData.matchingTracks(
                tracks: tracks,
                release: rel,
                trackTitle: songTitle,
                manualAssignments: manualCatalogAssignments,
                exclusions: catalogExclusions
            )
            if let local = matched.first {
                playTrack(local.id)
                return
            }
        }
        if let anyLocal = tracks.first(where: { !$0.filePath.hasPrefix("online://") && CatalogData.sameSongTitle($0.title, songTitle) }) {
            playTrack(anyLocal.id)
            return
        }
        Task { [weak self] in
            await self?.playCatalogTrackOnline(release: rel, trackTitle: songTitle)
        }
    }

    public func addLyricBookmark(lineText: String, timeSeconds: Double) {
        guard let track = currentTrack else { return }
        let clean = lineText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        let item = LyricBookmark(
            trackId: track.id,
            trackTitle: track.title,
            artist: track.artist,
            lineText: clean,
            timeSeconds: timeSeconds
        )
        bookmarks.insert(item, at: 0)
        statusMessage = "已收藏到「留住的一句」"
        persist()
    }

    public func deleteBookmark(_ id: String) {
        bookmarks.removeAll { $0.id == id }
        persist()
    }

    /// G15: Cross-source bookmark recovery: exact local ID -> matching local title -> strict online recovery at saved timestamp.
    public func playFromBookmark(_ bookmark: LyricBookmark) {
        if tracks.contains(where: { $0.id == bookmark.trackId }) && !missingTrackIds.contains(bookmark.trackId) {
            playTrack(bookmark.trackId, startAt: bookmark.timeSeconds)
            nowPlayingPresented = true
            return
        }
        if let localReplacement = tracks.first(where: {
            !$0.filePath.hasPrefix("online://") &&
            !missingTrackIds.contains($0.id) &&
            CatalogData.sameSongTitle($0.title, bookmark.trackTitle)
        }) {
            playTrack(localReplacement.id, startAt: bookmark.timeSeconds)
            nowPlayingPresented = true
            return
        }
        statusMessage = strings.bookmarkRecoveringMsg
        Task { [weak self] in
            guard let self else { return }
            var recovered: OnlineTrack?
            for platform in self.sourcePriority {
                let queries = OnlineTrackMatcher.buildSearchQueries(title: bookmark.trackTitle, artist: bookmark.artist, platform: platform)
                var pooled: [OnlineTrack] = []
                for q in queries.prefix(2) {
                    pooled.append(contentsOf: await self.onlineMusicService.searchTracks(platform: platform, query: q))
                    if let best = OnlineTrackMatcher.recoveryTrackCandidates(pooled, title: bookmark.trackTitle, artist: bookmark.artist).first {
                        recovered = best
                        break
                    }
                }
                if recovered != nil { break }
            }
            if let recovered {
                await self.playOnlineTrackWithFailover(recovered, startAt: bookmark.timeSeconds, singleTrack: true)
                self.nowPlayingPresented = true
            } else {
                self.statusMessage = self.strings.streamUnavailable
            }
        }
    }

    public func toggleGalleryFavorite(_ id: String) {
        guard let idx = galleryItems.firstIndex(where: { $0.id == id }) else { return }
        galleryItems[idx].favorite.toggle()
        persist()
    }

    public func importGalleryImage(title: String, localPath: String) {
        let item = GalleryItem(
            title: title,
            subtitle: "本地同人图",
            category: "同人图",
            room: .fanart,
            localImagePath: localPath
        )
        galleryItems.insert(item, at: 0)
        statusMessage = "已添加到夜鹿画廊 · 同人图"
        persist()
    }

    public func importGalleryImageURLs(_ urls: [URL]) {
        guard !urls.isEmpty else { return }
        let galleryDir = stateFileURL.deletingLastPathComponent().appendingPathComponent("gallery", isDirectory: true)
        try? FileManager.default.createDirectory(at: galleryDir, withIntermediateDirectories: true)
        var added = 0
        for url in urls {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            let ext = url.pathExtension.isEmpty ? "jpg" : url.pathExtension
            let dest = galleryDir.appendingPathComponent("\(UUID().uuidString).\(ext)")
            do {
                let data = try Data(contentsOf: url)
                try data.write(to: dest, options: [.atomic])
                let cleanTitle = url.deletingPathExtension().lastPathComponent.trimmingCharacters(in: .whitespacesAndNewlines)
                let item = GalleryItem(
                    title: cleanTitle.isEmpty ? "同人图" : cleanTitle,
                    subtitle: "本地导入",
                    category: "同人图",
                    room: .fanart,
                    localImagePath: dest.path
                )
                galleryItems.insert(item, at: 0)
                added += 1
            } catch {
                continue
            }
        }
        if added > 0 {
            statusMessage = "已导入 \(added) 张图片到画廊「同人图」"
            persist()
        }
    }

    public func renameGalleryItem(_ id: String, newTitle: String) {
        let clean = newTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, let idx = galleryItems.firstIndex(where: { $0.id == id }) else { return }
        galleryItems[idx].title = clean
        statusMessage = "已重命名为「\(clean)」"
        persist()
    }

    public func deleteGalleryItem(_ id: String) {
        guard let item = galleryItems.first(where: { $0.id == id }),
              item.room == .fanart || item.localImagePath != nil else { return }
        if let path = item.localImagePath {
            try? FileManager.default.removeItem(atPath: path)
        }
        galleryItems.removeAll { $0.id == id }
        statusMessage = "已移除图片"
        persist()
    }

    public func importLyricsText(_ raw: String, trackType: LyricTrackType = .original) {
        guard let currentTrackId else { return }
        let parsed = LyricsParser.parse(raw)
        var existing = lyricsByTrackId[currentTrackId] ?? LyricsData(trackId: currentTrackId)
        switch trackType {
        case .original:
            existing.rawLrc = raw
            existing.lines = parsed
        case .translation:
            existing.rawTranslation = raw
            existing.translationLines = parsed
        case .romaji:
            existing.rawRomaji = raw
            existing.romajiLines = parsed
        }
        lyricsByTrackId[currentTrackId] = existing
        if let track = currentTrack {
            cacheLyricsByTitle(artist: track.artist, title: track.title, lyrics: existing)
        }
        statusMessage = "已导入\(trackType.rawValue)歌词（\(parsed.count) 行）"
        persist()
    }

    public func searchOnlineLyricsForCurrent(customQuery: String? = nil) async {
        guard let track = currentTrack else { return }
        let keyword = (customQuery ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        onlineLyricLoading = true
        var officialCandidates: [OnlineLyricCandidate] = []
        if keyword.isEmpty,
           let stub = parseOnlineTrackStub(track),
           let official = await onlineMusicService.fetchTrackLyrics(track: stub),
           !official.isEmpty {
            officialCandidates.append(
                OnlineLyricCandidate(
                    id: -1,
                    title: "\(track.title) (\(stub.platform.shortLabel))",
                    artist: track.artist,
                    album: track.album,
                    durationSeconds: Int(track.durationSeconds),
                    syncedLrc: official.lrc,
                    plainLyrics: official.lrc,
                    translationLrc: official.translationLrc,
                    romajiLrc: official.romajiLrc,
                    coverUrl: track.coverUrl
                )
            )
        }
        let queryTitle = keyword.isEmpty ? track.title : keyword
        let queryArtist = keyword.isEmpty ? track.artist : ""
        let lrclib = await lyricsService.search(trackTitle: queryTitle, artist: queryArtist)
        if !keyword.isEmpty || lrclib.isEmpty {
            let neteaseHits = await onlineMusicService.searchTracks(platform: .netease, query: "\(queryTitle) \(queryArtist)".trimmingCharacters(in: .whitespaces)).prefix(3)
            for (idx, hit) in neteaseHits.enumerated() {
                let lyr = await onlineMusicService.fetchTrackLyrics(track: hit)
                if (lyr != nil && !(lyr?.isEmpty ?? true)) || !hit.coverUrl.isEmpty {
                    officialCandidates.append(
                        OnlineLyricCandidate(
                            id: -100 - idx,
                            title: "\(hit.title) (网易云)",
                            artist: hit.artist,
                            album: hit.album,
                            durationSeconds: Int(hit.durationSeconds),
                            syncedLrc: lyr?.lrc ?? "",
                            plainLyrics: lyr?.lrc ?? "",
                            translationLrc: lyr?.translationLrc ?? "",
                            romajiLrc: lyr?.romajiLrc ?? "",
                            coverUrl: hit.coverUrl
                        )
                    )
                }
            }
        }
        let results = officialCandidates + lrclib
        onlineLyricLoading = false
        onlineLyricResults = results
        statusMessage = results.isEmpty ? strings.searchNoResult : "\(results.count)"
    }

    /// G08: Independently apply lyrics and/or cover without losing lyrics offset.
    public func applyOnlineLyricCandidate(_ candidate: OnlineLyricCandidate, applyLyrics: Bool = true, applyCover: Bool = false) {
        guard let currentTrackId, let trackIdx = tracks.firstIndex(where: { $0.id == currentTrackId }) else { return }
        if applyLyrics {
            let raw = candidate.syncedLrc.isEmpty ? candidate.plainLyrics : candidate.syncedLrc
            if !raw.isEmpty {
                var existing = lyricsByTrackId[currentTrackId] ?? LyricsData(trackId: currentTrackId)
                existing.rawLrc = raw
                existing.lines = LyricsParser.parse(raw)
                if !candidate.translationLrc.isEmpty {
                    existing.rawTranslation = candidate.translationLrc
                    existing.translationLines = LyricsParser.parse(candidate.translationLrc)
                }
                if !candidate.romajiLrc.isEmpty {
                    existing.rawRomaji = candidate.romajiLrc
                    existing.romajiLines = LyricsParser.parse(candidate.romajiLrc)
                }
                lyricsByTrackId[currentTrackId] = existing
                cacheLyricsByTitle(artist: tracks[trackIdx].artist, title: tracks[trackIdx].title, lyrics: existing)
            }
        }
        if applyCover && !candidate.coverUrl.isEmpty {
            tracks[trackIdx].coverUrl = candidate.coverUrl
        }
        if applyLyrics { onlineLyricResults = [] }
        statusMessage = applyCover && !applyLyrics ? strings.applyCoverOnlyAction : strings.applyLyricsOnlyAction
        persist()
    }

    // MARK: - Batch 2: i18n, Theme Effects, Playback Scenes, Bookshelf & Local MV

    public func setAppLanguage(_ lang: AppLanguage) {
        appLanguage = lang
        statusMessage = "语言：\(lang.label)"
        persist()
    }

    public func setThemeEffectsEnabled(_ enabled: Bool) {
        themeEffectsEnabled = enabled
        persist()
    }

    public func cyclePlaybackScene() {
        playbackScene = playbackScene.next()
        statusMessage = "播放场景：\(playbackScene.label)"
        persist()
    }

    public func setCatalogViewMode(_ mode: CatalogViewMode) {
        catalogViewMode = mode
        persist()
    }

    public func importMvURLs(_ urls: [URL]) {
        guard !urls.isEmpty else { return }
        for url in urls {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            let bookmark = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            let title = url.deletingPathExtension().lastPathComponent.trimmingCharacters(in: .whitespacesAndNewlines)
            let cleanTitle = title.isEmpty ? "未命名 MV" : title
            let autoLinked = tracks.first { t in
                cleanTitle.lowercased().contains(t.title.lowercased()) || t.title.lowercased().contains(cleanTitle.lowercased())
            }?.id
            let item = MvItem(title: cleanTitle, filePath: url.absoluteString, bookmarkData: bookmark, linkedTrackId: autoLinked)
            mvItems.insert(item, at: 0)
            if activeMvId == nil { activeMvId = item.id }
        }
        statusMessage = "已导入 \(urls.count) 个本地 MV"
        persist()
    }

    public func preferredVideo(for trackId: String) -> MvItem? {
        let linked = mvItems.filter { $0.linkedTrackId == trackId }
        return linked.first { $0.id == creative.preferredVideos?[trackId] }
            ?? linked.first { creative.videoCategories[$0.id] == 0 } ?? linked.first
    }

    public func deleteMvItem(_ id: String) {
        creative.preferredVideos = creative.preferredVideos?.filter { $0.value != id }
        creative.videoTitles[id] = nil
        creative.videoCategories[id] = nil
        mvItems.removeAll { $0.id == id }
        if activeMvId == id { activeMvId = mvItems.first?.id }
        statusMessage = "已删除 MV"
        persist()
    }

    public func linkMv(_ mvId: String, to trackId: String?) {
        guard let idx = mvItems.firstIndex(where: { $0.id == mvId }) else { return }
        if mvItems[idx].linkedTrackId != trackId {
            creative.preferredVideos = creative.preferredVideos?.filter { $0.value != mvId }
        }
        mvItems[idx].linkedTrackId = trackId
        let name = trackId.flatMap { id in tracks.first(where: { $0.id == id })?.title }
        statusMessage = name.map { "已关联音频《\($0)》" } ?? "已取消曲目关联"
        persist()
    }

    // MARK: - Batch 3: 3-Platform Online Search, Playlists, Keychain Credentials & Failover

    public func moveSourcePriority(_ platform: OnlinePlatform, delta: Int) {
        sourcePriority = SourceRouting.moveOrder(sourcePriority, platform: platform, delta: delta)
        statusMessage = "音源顺位：\(sourcePriority.map(\.shortLabel).joined(separator: " → "))"
        persist()
    }

    public func setRespectUserSourceOrder(_ respect: Bool) {
        respectUserSourceOrder = respect
        persist()
    }

    public func saveOnlineCredential(platform: OnlinePlatform, cookie: String, nickname: String, customApiBaseUrl: String) {
        credentialStore.saveCredential(platform: platform, cookie: cookie, nickname: nickname, customApiBaseUrl: customApiBaseUrl)
        onlineAccounts = credentialStore.loadAccountStates()
        statusMessage = "\(platform.label) ✓"
        if !cookie.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            Task { [weak self] in
                guard let self else { return }
                if let verified = await self.onlineMusicService.verifyAccountStatus(platform: platform) {
                    var acc = self.onlineAccounts[platform] ?? OnlineAccountState(platform: platform)
                    if verified.loggedIn {
                        let nick = verified.nickname.isEmpty ? nickname : verified.nickname
                        self.credentialStore.saveCredential(platform: platform, cookie: cookie, nickname: nick, customApiBaseUrl: customApiBaseUrl)
                        acc = self.credentialStore.loadAccountStates()[platform] ?? acc
                        acc.memberStatus = verified.memberStatus
                        acc.hasMemberHint = verified.memberStatus == .yes
                        acc.statusError = ""
                        acc.statusCheckedAt = Date()
                        self.onlineAccounts[platform] = acc
                        await self.refreshAccountPlaylists(platform: platform)
                    } else if !verified.statusError.isEmpty {
                        acc.statusError = verified.statusError
                        acc.statusCheckedAt = Date()
                        self.onlineAccounts[platform] = acc
                    }
                }
            }
        }
    }

    /// Wave 3B-3: Conservative 3-platform status & VIP check (keeps local session on network failure).
    public func checkAllOnlineAccountStatuses() async {
        checkingOnlineStatus = true
        let now = Date()
        for platform in OnlinePlatform.allCases {
            var existing = onlineAccounts[platform] ?? OnlineAccountState(platform: platform)
            let cookie = credentialStore.loadCookie(platform: platform)
            if cookie.isEmpty {
                existing.connected = false
                existing.memberStatus = .unknown
                existing.hasMemberHint = false
                existing.statusError = ""
                existing.statusCheckedAt = now
                onlineAccounts[platform] = existing
                continue
            }
            let result = await onlineMusicService.verifyAccountStatus(platform: platform)
            if let result, !result.statusError.isEmpty {
                existing.connected = existing.connected || !cookie.isEmpty
                existing.statusError = result.statusError
                existing.statusCheckedAt = now
            } else if let result, result.loggedIn {
                existing.connected = true
                if !result.nickname.isEmpty { existing.nickname = result.nickname }
                existing.memberStatus = result.memberStatus
                existing.hasMemberHint = result.memberStatus == .yes
                existing.statusError = ""
                existing.statusCheckedAt = now
            } else if result == nil {
                existing.statusError = "账号状态暂无法确认"
                existing.statusCheckedAt = now
            } else {
                existing.connected = false
                existing.memberStatus = .unknown
                existing.hasMemberHint = false
                existing.statusError = strings.accountExpiredHint
                existing.statusCheckedAt = now
            }
            onlineAccounts[platform] = existing
        }
        checkingOnlineStatus = false
        statusMessage = strings.statusCheckedDone
    }

    /// Wave 3B-3: Refresh categorized account playlists for any connected platform.
    public func refreshAccountPlaylists(platform: OnlinePlatform) async {
        onlineLoading = true
        let fetched = await onlineMusicService.fetchUserPlaylists(platform: platform)
        onlineLoading = false
        let others = onlinePlaylists.filter { $0.platform != platform }
        onlinePlaylists = fetched + others
        statusMessage = "\(strings.shortLabel(for: platform)) · \(fetched.count)"
    }

    public func clearOnlineCredential(platform: OnlinePlatform) {
        credentialStore.clearCredential(platform: platform)
        onlineAccounts = credentialStore.loadAccountStates()
        statusMessage = "已清除 \(platform.label) 凭据"
    }

    public func startQrLogin(platform: OnlinePlatform, mode: QrLoginMode = .default) {
        qrPollTask?.cancel()
        qrLoginSession = QrLoginSession(platform: platform, status: .loading, mode: mode)
        qrPollTask = Task { [weak self] in
            guard let self else { return }
            guard let created = await self.onlineMusicService.createQrLogin(platform: platform, mode: mode) else {
                if !Task.isCancelled && self.qrLoginSession?.platform == platform && self.qrLoginSession?.mode == mode {
                    self.qrLoginSession = QrLoginSession(platform: platform, status: .error, mode: mode)
                }
                return
            }
            guard !Task.isCancelled, self.qrLoginSession?.platform == platform, self.qrLoginSession?.mode == mode else { return }
            var sessionWithMode = created
            sessionWithMode.mode = mode
            self.qrLoginSession = sessionWithMode

            var consecutiveFailures = 0
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(2))
                guard !Task.isCancelled, let active = self.qrLoginSession, active.sessionKey == created.sessionKey else {
                    break
                }
                guard active.status == .waitingScan || active.status == .scannedConfirm else { break }
                let poll = await self.onlineMusicService.pollQrLogin(session: active)
                guard !Task.isCancelled, let latest = self.qrLoginSession, latest.sessionKey == created.sessionKey else {
                    break
                }
                if poll.status == .error {
                    consecutiveFailures += 1
                    if consecutiveFailures < 3 { continue }
                } else { consecutiveFailures = 0 }
                if poll.status == .confirmed && !poll.cookie.isEmpty {
                    let baseUrl = self.onlineAccounts[platform]?.customApiBaseUrl ?? ""
                    self.qrLoginSession = nil
                    self.saveOnlineCredential(
                        platform: platform,
                        cookie: poll.cookie,
                        nickname: poll.nickname.isEmpty ? latest.nickname : poll.nickname,
                        customApiBaseUrl: baseUrl
                    )
                    break
                }
                var updated = latest
                updated.status = poll.status
                if !poll.nickname.isEmpty { updated.nickname = poll.nickname }
                updated.message = poll.message
                self.qrLoginSession = updated
                if poll.status == .expired || poll.status == .error {
                    break
                }
            }
        }
    }

    public func cancelQrLogin() {
        qrPollTask?.cancel()
        qrPollTask = nil
        qrLoginSession = nil
    }

    public func searchOnlineTracks() async {
        let q = onlineQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return }
        onlineLoading = true
        let results = await onlineMusicService.searchTracks(platform: onlineActivePlatform, query: q)
        onlineLoading = false
        onlineSearchResults = results
        statusMessage = results.isEmpty ? "\(onlineActivePlatform.shortLabel)未找到「\(q)」" : "\(onlineActivePlatform.shortLabel)找到 \(results.count) 首曲目"
    }

    public func fetchOnlinePlaylist(playlistId: String) async {
        guard let input = PlaylistInput.parse(playlistId, selected: onlineActivePlatform) else {
            statusMessage = strings.searchNoResult
            return
        }
        let clean = input.id
        onlineLoading = true
        let summary: OnlinePlaylistSummary?
        if let platform = input.platform {
            summary = await onlineMusicService.fetchPlaylist(platform: platform, playlistId: clean)
        } else {
            summary = await input.fetchPublic(selected: onlineActivePlatform)
        }
        onlineLoading = false
        if let summary {
            onlinePlaylists = [summary] + onlinePlaylists.filter { $0.id != summary.id }
            statusMessage = "已加载在线歌单「\(summary.name)」(\(summary.tracks.count) 首)"
        } else {
            statusMessage = "未读取到\(onlineActivePlatform.shortLabel)歌单 #\(clean)"
        }
    }

    public func importOnlinePlaylistToLocal(_ summary: OnlinePlaylistSummary) {
        if summary.tracks.isEmpty || summary.trackCount > summary.tracks.count {
            Task { [weak self] in
                guard let self else { return }
                self.onlineLoading = true
                let loaded = await self.onlineMusicService.fetchPlaylist(platform: summary.platform, playlistId: summary.remoteId)
                self.onlineLoading = false
                if let loaded, !loaded.tracks.isEmpty {
                    self.onlinePlaylists = [loaded] + self.onlinePlaylists.filter { $0.id != loaded.id }
                    self.commitImportedOnlinePlaylist(loaded)
                } else if !summary.tracks.isEmpty {
                    self.commitImportedOnlinePlaylist(summary)
                } else {
                    self.statusMessage = "未读取到\(summary.platform.shortLabel)歌单 #\(summary.remoteId)"
                }
            }
            return
        }
        commitImportedOnlinePlaylist(summary)
    }

    private func commitImportedOnlinePlaylist(_ summary: OnlinePlaylistSummary) {
        guard !summary.tracks.isEmpty else { statusMessage = strings.searchNoResult; return }
        let external = summary.id.hasPrefix("external:")
        let indices = Dictionary(tracks.enumerated().map { ($0.element.id, $0.offset) }, uniquingKeysWith: { first, _ in first })
        var seen = Set<String>()
        var addedIds: [String] = []
        for online in summary.tracks where seen.insert(online.id).inserted {
            let existingIdx = indices[online.id]
            let prev = existingIdx.map { tracks[$0] }
            if !online.streamUrl.isEmpty {
                resolvedStreamUrls[online.id] = online.streamUrl
            }
            let media = MediaTrack(
                id: online.id,
                title: online.title,
                artist: online.artist,
                album: online.album,
                filePath: external ? "online://external/" + online.remoteId : "online://\(online.platform.rawValue)/\(online.remoteId)",
                durationSeconds: online.durationSeconds,
                liked: prev?.liked ?? false,
                releaseId: CatalogData.matchReleaseId(trackTitle: online.title, album: online.album, artist: online.artist),
                coverUrl: online.coverUrl.isEmpty ? (prev?.coverUrl ?? "") : online.coverUrl,
                addedAt: prev?.addedAt ?? Date(),
                playCount: prev?.playCount ?? 0,
                lastPlayedAt: prev?.lastPlayedAt
            )
            if let existingIdx {
                tracks[existingIdx] = media
            } else {
                tracks.append(media)
            }
            addedIds.append(media.id)
        }
        let cover = summary.coverUrl.isEmpty ? (summary.tracks.first { !$0.coverUrl.isEmpty }?.coverUrl ?? "") : summary.coverUrl
        playlists.append(
            Playlist(
                name: summary.name,
                description: "导入自" + (external ? summary.creator : summary.platform.label),
                trackIds: addedIds,
                coverUrl: cover
            )
        )
        statusMessage = "已导入歌单「\(summary.name)」到本地 (\(addedIds.count) 首)"
        persist()
    }

    /// 切换在线播放音质（标准 / 高品质 / 无损），若当前正在播放线上歌曲则无缝重载。
    public func setAudioQuality(_ quality: AudioQuality) {
        qualityGeneration += 1
        let request = qualityGeneration
        guard quality != audioQuality else { return }
        guard let active = currentTrack, active.filePath.hasPrefix("online://"),
              let stub = parseOnlineTrackStub(active) else {
            resolvedStreamUrls.removeAll()
            saveQuality(quality)
            return
        }
        let generation = loadGeneration
        Task {
            let url = await onlineMusicService.resolveStreamUrl(track: stub, quality: quality)
            guard request == qualityGeneration, generation == loadGeneration, currentTrackId == active.id else { return }
            guard let url, !url.isEmpty else {
                statusMessage = strings.streamUnavailable
                return
            }
            resolvedStreamUrls = [active.id: url]
            engine.load(track: active, streamUrlOverride: url, startAt: positionSeconds, autoPlay: isPlaying)
            saveQuality(quality)
        }
    }

    private func saveQuality(_ quality: AudioQuality) {
        audioQuality = quality
        UserDefaults.standard.set(quality.rawValue, forKey: "audio_quality")
        statusMessage = strings.qualityPreference + " · " + (strings.qualityNames[quality] ?? quality.label)
    }

    public func playOnlineTrackWithFailover(
        _ track: OnlineTrack,
        excludePlatforms: Set<OnlinePlatform> = [],
        queueOverride: [String]? = nil,
        startAt: Double = 0,
        generationOverride: Int? = nil,
        singleTrack: Bool = false,
        reportRoom:Bool=true
    ) async {
        let gen: Int
        if let generationOverride {
            gen = generationOverride
        } else {
            storyExcerptEnd = nil
            pendingStoryExcerpt = nil
            loadGeneration += 1
            gen = loadGeneration
        }
        seekStallTask?.cancel()
        let requestedQuality = audioQuality
        guard let resolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: onlineMusicService,
            track: track,
            accounts: onlineAccounts,
            preferredOrder: sourcePriority,
            respectUserOrder: respectUserSourceOrder,
            excludePlatforms: excludePlatforms,
            quality: requestedQuality
        ) else {
            if loadGeneration == gen {
                statusMessage = strings.streamUnavailable
            }
            return
        }
        // D12: discard stale async resolution if user tapped another track meanwhile
        guard loadGeneration == gen else { return }

        let resolved = resolution.track
        let existingIdx = tracks.firstIndex(where: { $0.id == resolved.id })
        let prev = existingIdx.map { tracks[$0] }
        let resolvedCover = !resolved.coverUrl.isEmpty ? resolved.coverUrl : (!track.coverUrl.isEmpty ? track.coverUrl : (prev?.coverUrl ?? ""))
        let canonicalPath = "online://\(resolution.resolvedPlatform.rawValue)/\(resolved.remoteId)"
        resolvedStreamUrls[resolved.id] = resolution.streamUrl
        let media = MediaTrack(
            id: resolved.id,
            title: resolved.title,
            artist: resolved.artist,
            album: resolved.album,
            filePath: canonicalPath,
            durationSeconds: resolved.durationSeconds,
            liked: prev?.liked ?? false,
            releaseId: CatalogData.matchReleaseId(trackTitle: resolved.title, album: resolved.album, artist: resolved.artist),
            coverUrl: resolvedCover,
            addedAt: prev?.addedAt ?? Date(),
            playCount: prev?.playCount ?? 0,
            lastPlayedAt: Date()
        )
        if let existingIdx {
            tracks[existingIdx] = media
        } else {
            tracks.append(media)
        }
        currentTrackId = media.id
        if singleTrack {
            queueIds = [media.id]
        } else {
            // 跨平台容灾切换后同步替换队列里的旧 track.id 为实际解析出的 media.id，防止切歌回到第一首
            let base = (queueOverride?.isEmpty == false ? queueOverride! : tracks.map(\.id))
                .map { $0 == track.id ? media.id : $0 }
            let ensured = base.contains(media.id) ? base : base + [media.id]
            var seen = Set<String>()
            queueIds = Array(ensured.filter { seen.insert($0).inserted }.prefix(1000))
        }
        positionSeconds = startAt
        durationSeconds = media.durationSeconds > 0 ? media.durationSeconds : 240
        isPlaying = true
        audioPlayGeneration += 1
        activeOnlinePlatform = resolution.resolvedPlatform
        resetPlayCountSession(trackId: media.id, startAt: startAt)
        let cacheId = resolved.remoteId + ":" + requestedQuality.rawValue
        let cachedURL = audioFileCache.getCachedFile(platform: resolution.resolvedPlatform, remoteId: cacheId)
        let effectiveURL = cachedURL?.absoluteString ?? resolution.streamUrl
        if cachedURL == nil {
            let cache = audioFileCache
            let plat = resolution.resolvedPlatform
            let rid = cacheId
            let urlStr = resolution.streamUrl
            Task(priority: .utility) { [weak self] in
                let bytes = await Task.detached(priority: .utility) {
                    await cache.cacheStreamInBackground(platform: plat, remoteId: rid, streamUrl: urlStr)
                    return cache.totalBytes()
                }.value
                self?.audioCacheBytes = bytes
            }
        }
        engine.setVolume(effectiveVolume)
        engine.load(track: media, streamUrlOverride: effectiveURL, startAt: startAt, autoPlay: true)
        bindStoryExcerpt(generation: gen, trackId: media.id)
        if loadLyrics(for: media)?.lines.isEmpty ?? true {
            await fetchAndSaveOfficialLyrics(trackId: media.id, onlineTrack: resolved)
        }
        guard loadGeneration == gen else { return }
        let source = strings.shortLabel(for: resolution.resolvedPlatform)
        statusMessage = resolution.fallbackFrom == nil
            ? strings.nowPlayingBadge + " · " + source + " · " + resolved.title
            : strings.sourceSwitched + " · " + source
        persist()
        if reportRoom{reportRoomOperation("GOTO")}
    }

    private func parseOnlineTrackStub(_ track: MediaTrack) -> OnlineTrack? {
        let parts = track.id.split(separator: ":", maxSplits: 1).map(String.init)
        guard parts.count == 2,
              let platform = OnlinePlatform(rawValue: parts[0].lowercased()),
              !parts[1].isEmpty
        else { return nil }
        return OnlineTrack(
            id: track.id,
            platform: platform,
            remoteId: parts[1],
            title: track.title,
            artist: track.artist,
            album: track.album,
            durationSeconds: track.durationSeconds,
            coverUrl: track.coverUrl
        )
    }

    private func fetchAndSaveOfficialLyrics(trackId: String, onlineTrack: OnlineTrack) async {
        func merge(_ incoming: OnlineTrackLyrics) -> Bool {
            var saved = lyricsByTrackId[trackId] ?? LyricsData(trackId: trackId)
            saved.fillMissing(incoming)
            guard !saved.lines.isEmpty else { return false }
            lyricsByTrackId[trackId] = saved
            cacheLyricsByTitle(artist: onlineTrack.artist, title: onlineTrack.title, lyrics: saved)
            persist()
            return true
        }
        if let official = await onlineMusicService.fetchTrackLyrics(track: onlineTrack), merge(official) { return }
        if let fallback = await lyricsService.search(trackTitle: onlineTrack.title, artist: onlineTrack.artist).first {
            let raw = fallback.syncedLrc.isEmpty ? fallback.plainLyrics : fallback.syncedLrc
            _ = merge(OnlineTrackLyrics(lrc: raw))
        }
    }

    public func switchCurrentTrackSource() async {
        guard let track = currentTrack else { return }
        let currentPlat = activeOnlinePlatform ?? .netease
        let resumePos = positionSeconds
        let stub = OnlineTrack(
            id: track.id,
            platform: currentPlat,
            remoteId: track.id.components(separatedBy: ":").last ?? track.id,
            title: track.title,
            artist: track.artist,
            album: track.album,
            durationSeconds: track.durationSeconds,
            coverUrl: track.coverUrl
        )
        await playOnlineTrackWithFailover(stub, excludePlatforms: [currentPlat], startAt: resumePos)
    }

    // MARK: - Wave 3B-5: Audio Cache & Saved Online Links Library

    public func refreshAudioCacheSize() {
        audioCacheBytes = audioFileCache.totalBytes()
    }

    public func clearAudioCache() {
        audioFileCache.clearAll()
        audioCacheBytes = 0
        statusMessage = strings.cacheClearedMsg
    }

    @discardableResult
    public func addOnlineLink(_ rawInput: String, customTitle: String = "") -> Bool {
        switch OnlineLinkParser.parse(rawInput, customTitle: customTitle) {
        case .failure(let reason):
            statusMessage = reason
            return false
        case .success(let link):
            savedOnlineLinks = [link] + savedOnlineLinks.filter { $0.key != link.key }
            statusMessage = strings.onlineLinkSavedMsg
            persist()
            return true
        }
    }

    @discardableResult
    public func saveOnlineTrackAsLink(_ track: OnlineTrack) -> Bool {
        let url: String
        switch track.platform {
        case .netease: url = "https://music.163.com/#/song?id=\(track.remoteId)"
        case .qq: url = "https://y.qq.com/n/ryqq/songDetail/\(track.remoteId)"
        case .kugou: return false
        }
        let title = "\(track.artist) - \(track.title)".trimmingCharacters(in: CharacterSet(charactersIn: " -"))
        return addOnlineLink(url, customTitle: title)
    }

    public func removeOnlineLink(_ key: String) {
        savedOnlineLinks.removeAll { $0.key == key }
        persist()
    }

    /// 0.1.8: rename the saved display label without changing the source identity.
    public func renameOnlineLink(_ key: String, newTitle: String) {
        let clean = newTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, clean.count <= 200 else {
            statusMessage = "名称不能为空，且不能超过 200 个字符"
            return
        }
        guard let index = savedOnlineLinks.firstIndex(where: { $0.key == key }) else { return }
        savedOnlineLinks[index].title = clean
        statusMessage = "名称已保存"
        persist()
    }

    /// Plays a saved NetEase/QQ link in-app; returns Bilibili URL string for external open.
    public func playSavedOnlineLink(_ link: SavedOnlineLink) async -> String? {
        let platform: OnlinePlatform
        switch link.platform {
        case .netease: platform = .netease
        case .qq: platform = .qq
        case .bilibili: return link.url
        }
        let fetched = await onlineMusicService.fetchSingleTrack(platform: platform, remoteId: link.remoteId)
        let stub = fetched ?? OnlineTrack(
            id: "\(platform.rawValue):\(link.remoteId)",
            platform: platform,
            remoteId: link.remoteId,
            title: link.title,
            artist: "ヨルシカ"
        )
        await playOnlineTrackWithFailover(stub, singleTrack: true)
        return nil
    }

    @discardableResult
    public func applyLyricsFromSavedLink(_ link: SavedOnlineLink) async -> Bool {
        guard let track = currentTrack else { return false }
        let platform: OnlinePlatform
        switch link.platform {
        case .netease: platform = .netease
        case .qq: platform = .qq
        case .bilibili: return false
        }
        let stub = OnlineTrack(
            id: "\(platform.rawValue):\(link.remoteId)",
            platform: platform,
            remoteId: link.remoteId,
            title: link.title,
            artist: track.artist
        )
        guard let official = await onlineMusicService.fetchTrackLyrics(track: stub), !official.isEmpty else {
            statusMessage = strings.searchNoResult
            return false
        }
        applyOnlineLyricCandidate(
            OnlineLyricCandidate(
                id: -999,
                title: link.title,
                artist: track.artist,
                album: track.album,
                durationSeconds: Int(track.durationSeconds),
                syncedLrc: official.lrc,
                plainLyrics: official.lrc,
                translationLrc: official.translationLrc,
                romajiLrc: official.romajiLrc
            ),
            applyLyrics: true,
            applyCover: false
        )
        return true
    }
}
