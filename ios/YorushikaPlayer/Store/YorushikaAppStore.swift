import Foundation
import Observation
import YorushikaCore

@MainActor
@Observable
public final class YorushikaAppStore {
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
    public var mvItems: [MvItem] = []
    public var activeMvId: String?

    public var currentTrackId: String?
    public var queueIds: [String] = []
    public var isPlaying: Bool = false
    public var positionSeconds: Double = 0
    public var durationSeconds: Double = 0
    public var audioPlayGeneration: Int = 0

    public var playbackMode: PlaybackMode = .repeatAll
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
    private var globalSearchGeneration = 0
    private var strings: AppStrings { .forLanguage(appLanguage) }
    public var playlistQuery: String = ""
    public var statusMessage: String?

    private let engine: AudioPlaybackEngine
    private let stateFileURL: URL
    private let lyricsService: OnlineLyricsServicing
    private let credentialStore: SecureCredentialStoring
    private let onlineMusicService: OnlineMusicServicing
    private var sleepTimerTask: Task<Void, Never>?
    private var qrPollTask: Task<Void, Never>?
    private var seekStallTask: Task<Void, Never>?
    private var seekStallRetriedTarget: Double = -1
    private var loadGeneration: Int = 0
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
        onlineMusicService: OnlineMusicServicing? = nil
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
        loadPersistedState()
        bindEngineCallbacks()
        Task { [weak self] in await self?.recheckMissingFiles() }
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
        globalOnlineResults = []
        globalOnlineLoading = false
    }

    public func searchGlobalOnline(_ query: String) async {
        clearGlobalSearch()
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return }
        let generation = globalSearchGeneration
        globalOnlineLoading = true
        defer { if generation == globalSearchGeneration { globalOnlineLoading = false } }
        do { try await Task.sleep(for: .milliseconds(GlobalSearch.debounceMs)) } catch { return }
        guard generation == globalSearchGeneration else { return }
        let service = onlineMusicService
        let order = sourcePriority
        let results = await withTaskGroup(of: (Int, [OnlineTrack]).self) { group in
            for (index, platform) in order.enumerated() {
                group.addTask { (index, await service.searchTracks(platform: platform, query: q)) }
            }
            var lists = Array(repeating: [OnlineTrack](), count: order.count)
            for await (index, songs) in group { lists[index] = songs }
            return GlobalSearch.balancedOnline(lists)
        }
        guard !Task.isCancelled, generation == globalSearchGeneration else { return }
        globalOnlineResults = results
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
            lastQueueIds: rememberProgress ? Array(queueIds.prefix(1000)) : []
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
            let baseName = LibraryTools.cleanImportedTitle(url.lastPathComponent)
            let title = baseName.isEmpty ? strings.untitledTrack : baseName
            let track = MediaTrack(
                title: title,
                artist: "ヨルシカ",
                filePath: url.absoluteString,
                bookmarkData: bookmark,
                durationSeconds: 240,
                releaseId: CatalogData.matchReleaseId(for: title)
            )
            tracks.append(track)
            addedCount += 1
        }
        statusMessage = strings.libraryImported(addedCount)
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

    public func playTrack(_ trackId: String, queue: [String]? = nil, startAt: Double = 0) {
        guard let idx = tracks.firstIndex(where: { $0.id == trackId }) else { return }
        guard !missingTrackIds.contains(trackId) else { statusMessage = strings.searchMissingFile; return }
        let track = tracks[idx]
        loadGeneration += 1
        let gen = loadGeneration
        seekStallTask?.cancel()

        if track.filePath.hasPrefix("online://catalog/") {
            let preservedQueue = Array((queue ?? tracks.map(\.id)).prefix(1000))
            queueIds = preservedQueue
            let rel = CatalogData.release(for: track.releaseId)
            Task { [weak self] in
                await self?.playCatalogTrackOnline(
                    release: rel,
                    trackTitle: track.title,
                    queueOverride: preservedQueue,
                    generationOverride: gen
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
        persist()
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
    }

    public func onTrackEnded() {
        skipNext(fromTrackEnd: true)
    }

    public func skipNext(fromTrackEnd: Bool = false) {
        let queue = (queueIds.isEmpty ? tracks.map(\.id) : queueIds).filter { !missingTrackIds.contains($0) }
        guard !queue.isEmpty else { return }
        let idx = currentTrackId.flatMap { queue.firstIndex(of: $0) } ?? -1
        let nextId: String
        switch playbackMode {
        case .repeatOne:
            if fromTrackEnd {
                nextId = currentTrackId ?? queue[0]
            } else {
                nextId = queue[(idx + 1) % queue.count]
            }
        case .shuffle:
            nextId = queue.filter { $0 != currentTrackId }.randomElement() ?? queue[0]
        case .repeatAll:
            nextId = queue[(idx + 1) % queue.count]
        case .sequential:
            if idx + 1 < queue.count {
                nextId = queue[idx + 1]
            } else {
                isPlaying = false
                engine.setPlaying(false)
                return
            }
        }
        playTrack(nextId, queue: queue)
    }

    public func skipPrevious() {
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
                tracks[idx].releaseId = CatalogData.matchReleaseId(trackTitle: tracks[idx].title, album: tracks[idx].album)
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
        generationOverride: Int? = nil
    ) async {
        let displayTitle = CatalogData.displayCatalogTitle(trackTitle)
        let artistHint = (release?.artist.isEmpty == false) ? release!.artist : "ヨルシカ"
        let query = "\(displayTitle) \(artistHint)"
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
            let results = await onlineMusicService.searchTracks(platform: platform, query: query)
            if let best = results.first(where: { CatalogData.sameSongTitle($0.title, displayTitle) }) ?? results.first {
                found = best
                break
            }
        }
        onlineLoading = false
        guard loadGeneration == gen else { return }
        guard let found else {
            statusMessage = "在线三平台暂未找到《\(displayTitle)》"
            return
        }
        await playOnlineTrackWithFailover(found, queueOverride: queueOverride, generationOverride: gen)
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

    public func playFromBookmark(_ bookmark: LyricBookmark) {
        if tracks.contains(where: { $0.id == bookmark.trackId }) {
            playTrack(bookmark.trackId, startAt: bookmark.timeSeconds)
            nowPlayingPresented = true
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

    public func searchOnlineLyricsForCurrent() async {
        guard let track = currentTrack else { return }
        onlineLyricLoading = true
        var officialCandidates: [OnlineLyricCandidate] = []
        if let stub = parseOnlineTrackStub(track),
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
                    romajiLrc: official.romajiLrc
                )
            )
        }
        let lrclib = await lyricsService.search(trackTitle: track.title, artist: track.artist)
        let results = officialCandidates + lrclib
        onlineLyricLoading = false
        onlineLyricResults = results
        statusMessage = results.isEmpty ? "未找到在线歌词候选" : "找到 \(results.count) 条在线歌词"
    }

    public func applyOnlineLyricCandidate(_ candidate: OnlineLyricCandidate) {
        let raw = candidate.syncedLrc.isEmpty ? candidate.plainLyrics : candidate.syncedLrc
        guard !raw.isEmpty, let currentTrackId else { return }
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
        if let track = currentTrack {
            cacheLyricsByTitle(artist: track.artist, title: track.title, lyrics: existing)
        }
        onlineLyricResults = []
        statusMessage = "已导入歌词（\(existing.lines.count) 行）"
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

    public func deleteMvItem(_ id: String) {
        mvItems.removeAll { $0.id == id }
        if activeMvId == id { activeMvId = mvItems.first?.id }
        statusMessage = "已删除 MV"
        persist()
    }

    public func linkMv(_ mvId: String, to trackId: String?) {
        guard let idx = mvItems.firstIndex(where: { $0.id == mvId }) else { return }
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
        statusMessage = "\(platform.label) 凭据已加密保存至 Keychain"
        if platform == .netease && !cookie.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            Task { [weak self] in
                guard let self else { return }
                if let profile = await self.onlineMusicService.verifyNeteaseAccount() {
                    let displayNick = profile.vipType > 0 ? "\(profile.nickname) (VIP)" : profile.nickname
                    self.credentialStore.saveCredential(
                        platform: .netease,
                        cookie: cookie,
                        nickname: displayNick,
                        customApiBaseUrl: customApiBaseUrl
                    )
                    self.onlineAccounts = self.credentialStore.loadAccountStates()
                    let userLists = await self.onlineMusicService.fetchNeteaseUserPlaylists(userId: profile.userId)
                    if !userLists.isEmpty {
                        let existingIds = Set(userLists.map(\.id))
                        self.onlinePlaylists = userLists + self.onlinePlaylists.filter { !existingIds.contains($0.id) }
                    }
                    self.statusMessage = "\(displayNick) · \(userLists.count)"
                }
            }
        }
    }

    public func clearOnlineCredential(platform: OnlinePlatform) {
        credentialStore.clearCredential(platform: platform)
        onlineAccounts = credentialStore.loadAccountStates()
        statusMessage = "已清除 \(platform.label) 凭据"
    }

    public func startQrLogin(platform: OnlinePlatform) {
        qrPollTask?.cancel()
        qrLoginSession = QrLoginSession(platform: platform, status: .loading)
        qrPollTask = Task { [weak self] in
            guard let self else { return }
            guard let created = await self.onlineMusicService.createQrLogin(platform: platform) else {
                if self.qrLoginSession?.platform == platform {
                    self.qrLoginSession = QrLoginSession(platform: platform, status: .error)
                }
                return
            }
            guard !Task.isCancelled, self.qrLoginSession?.platform == platform else { return }
            self.qrLoginSession = created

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
        let clean = playlistId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        onlineLoading = true
        let summary = await onlineMusicService.fetchPlaylist(platform: onlineActivePlatform, playlistId: clean)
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
        var addedIds: [String] = []
        for online in summary.tracks {
            let existingIdx = tracks.firstIndex(where: { $0.id == online.id })
            let prev = existingIdx.map { tracks[$0] }
            if !online.streamUrl.isEmpty {
                resolvedStreamUrls[online.id] = online.streamUrl
            }
            let media = MediaTrack(
                id: online.id,
                title: online.title,
                artist: online.artist,
                album: online.album,
                filePath: "online://\(online.platform.rawValue)/\(online.remoteId)",
                durationSeconds: online.durationSeconds,
                liked: prev?.liked ?? false,
                releaseId: CatalogData.matchReleaseId(trackTitle: online.title, album: online.album),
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
                name: "\(summary.name) (\(summary.platform.shortLabel))",
                description: "导入自\(summary.platform.label)",
                trackIds: addedIds,
                coverUrl: cover
            )
        )
        statusMessage = "已导入歌单「\(summary.name)」到本地 (\(addedIds.count) 首)"
        persist()
    }

    public func playOnlineTrackWithFailover(
        _ track: OnlineTrack,
        excludePlatforms: Set<OnlinePlatform> = [],
        queueOverride: [String]? = nil,
        startAt: Double = 0,
        generationOverride: Int? = nil,
        singleTrack: Bool = false
    ) async {
        let gen: Int
        if let generationOverride {
            gen = generationOverride
        } else {
            loadGeneration += 1
            gen = loadGeneration
        }
        seekStallTask?.cancel()
        guard let resolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: onlineMusicService,
            track: track,
            accounts: onlineAccounts,
            preferredOrder: sourcePriority,
            respectUserOrder: respectUserSourceOrder,
            excludePlatforms: excludePlatforms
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
            releaseId: CatalogData.matchReleaseId(trackTitle: resolved.title, album: resolved.album),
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
        queueIds = singleTrack ? [media.id] : Array((queueOverride?.isEmpty == false ? queueOverride! : tracks.map(\.id)).prefix(1000))
        positionSeconds = startAt
        durationSeconds = media.durationSeconds > 0 ? media.durationSeconds : 240
        isPlaying = true
        audioPlayGeneration += 1
        activeOnlinePlatform = resolution.resolvedPlatform
        resetPlayCountSession(trackId: media.id, startAt: startAt)
        engine.setVolume(effectiveVolume)
        engine.load(track: media, streamUrlOverride: resolution.streamUrl, startAt: startAt, autoPlay: true)
        if loadLyrics(for: media)?.lines.isEmpty ?? true {
            await fetchAndSaveOfficialLyrics(trackId: media.id, onlineTrack: resolved)
        }
        guard loadGeneration == gen else { return }
        let source = strings.shortLabel(for: resolution.resolvedPlatform)
        statusMessage = resolution.fallbackFrom == nil
            ? strings.nowPlayingBadge + " · " + source + " · " + resolved.title
            : strings.sourceSwitched + " · " + source
        persist()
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
        if let official = await onlineMusicService.fetchTrackLyrics(track: onlineTrack), !official.isEmpty {
            let orig = LyricsParser.parse(official.lrc)
            if !orig.isEmpty {
                let trans = official.translationLrc.isEmpty ? [] : LyricsParser.parse(official.translationLrc)
                let romaji = official.romajiLrc.isEmpty ? [] : LyricsParser.parse(official.romajiLrc)
                let saved = LyricsData(
                    trackId: trackId,
                    offsetSeconds: 0,
                    rawLrc: official.lrc,
                    lines: orig,
                    rawTranslation: official.translationLrc,
                    translationLines: trans,
                    rawRomaji: official.romajiLrc,
                    romajiLines: romaji
                )
                lyricsByTrackId[trackId] = saved
                cacheLyricsByTitle(artist: onlineTrack.artist, title: onlineTrack.title, lyrics: saved)
                persist()
                return
            }
        }
        if let fallback = await lyricsService.search(trackTitle: onlineTrack.title, artist: onlineTrack.artist).first {
            let raw = fallback.syncedLrc.isEmpty ? fallback.plainLyrics : fallback.syncedLrc
            let lines = LyricsParser.parse(raw)
            if !lines.isEmpty {
                let saved = LyricsData(trackId: trackId, offsetSeconds: 0, rawLrc: raw, lines: lines)
                lyricsByTrackId[trackId] = saved
                cacheLyricsByTitle(artist: onlineTrack.artist, title: onlineTrack.title, lyrics: saved)
                persist()
            }
        }
    }

    public func switchCurrentTrackSource() async {
        guard let track = currentTrack else { return }
        let currentPlat = activeOnlinePlatform ?? .netease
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
        await playOnlineTrackWithFailover(stub, excludePlatforms: [currentPlat])
    }
}
