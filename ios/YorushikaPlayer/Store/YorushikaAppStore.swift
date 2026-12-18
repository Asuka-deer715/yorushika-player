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
    public var bookmarks: [LyricBookmark] = []
    public var unlockedChapterIds: Set<String> = []
    public var skipStoryLock: Bool = false
    public var galleryItems: [GalleryItem] = StoryData.defaultOfficialGallery
    public var mvItems: [MvItem] = []
    public var activeMvId: String?

    public var currentTrackId: String?
    public var queueIds: [String] = []
    public var isPlaying: Bool = false
    public var positionSeconds: Double = 0
    public var durationSeconds: Double = 0

    public var playbackMode: PlaybackMode = .repeatAll
    public var themePreset: ThemePreset = .rainCappuccino
    public var appLanguage: AppLanguage = .zhCN
    public var themeEffectsEnabled: Bool = true
    public var playbackScene: PlaybackScene = .rain
    public var catalogCategory: ReleaseCategory = .all
    public var catalogViewMode: CatalogViewMode = .list
    public var rememberProgress: Bool = true
    public var sleepTimerMinutes: Int = 0
    public var portraitDefaultPage: PortraitDefaultPage = .auto
    public var lyricFontScale: LyricFontScale = .standard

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
    public var statusMessage: String?

    private let engine: AudioPlaybackEngine
    private let stateFileURL: URL
    private let lyricsService: OnlineLyricsServicing
    private let credentialStore: SecureCredentialStoring
    private let onlineMusicService: OnlineMusicServicing
    private var sleepTimerTask: Task<Void, Never>?
    private var qrPollTask: Task<Void, Never>?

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
    }

    public var currentTrack: MediaTrack? {
        guard let currentTrackId else { return nil }
        return tracks.first { $0.id == currentTrackId }
    }

    public var currentLyrics: LyricsData? {
        guard let currentTrackId else { return nil }
        return lyricsByTrackId[currentTrackId]
    }

    public var likedTracks: [MediaTrack] {
        tracks.filter(\.liked)
    }

    public var filteredTracks: [MediaTrack] {
        let q = libraryQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return tracks.filter { track in
            (!libraryFavoritesOnly || track.liked) &&
            (q.isEmpty ||
                track.title.lowercased().contains(q) ||
                track.artist.lowercased().contains(q) ||
                track.album.lowercased().contains(q))
        }
    }

    private func bindEngineCallbacks() {
        engine.onProgress = { [weak self] pos, dur, playing in
            guard let self else { return }
            self.positionSeconds = pos
            if dur > 0 { self.durationSeconds = dur }
            self.isPlaying = playing
        }
        engine.onTrackEnded = { [weak self] in
            self?.skipNext()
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

    private func loadPersistedState() {
        guard let data = try? Data(contentsOf: stateFileURL),
              let saved = try? JSONDecoder().decode(PersistedAppState.self, from: data) else {
            return
        }
        tracks = saved.tracks
        playlists = saved.playlists
        lyricsByTrackId = saved.lyricsByTrackId
        bookmarks = saved.bookmarks
        unlockedChapterIds = Set(saved.unlockedChapterIds)
        galleryItems = saved.galleryItems.isEmpty ? StoryData.defaultOfficialGallery : saved.galleryItems
        mvItems = saved.mvItems
        themePreset = saved.themePreset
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

        if saved.rememberProgress,
           let lastId = saved.lastTrackId,
           let restored = tracks.first(where: { $0.id == lastId }) {
            currentTrackId = restored.id
            queueIds = tracks.map(\.id)
            positionSeconds = saved.lastPositionSeconds
            durationSeconds = restored.durationSeconds
            isPlaying = false
            engine.load(track: restored, startAt: saved.lastPositionSeconds, autoPlay: false)
        }
    }

    public func persist() {
        let snapshot = PersistedAppState(
            tracks: tracks,
            playlists: playlists,
            lyricsByTrackId: lyricsByTrackId,
            bookmarks: bookmarks,
            unlockedChapterIds: Array(unlockedChapterIds),
            galleryItems: galleryItems,
            mvItems: mvItems,
            themePreset: themePreset,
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
            lastTrackId: rememberProgress ? currentTrackId : nil,
            lastPositionSeconds: rememberProgress ? positionSeconds : 0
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
            let baseName = url.deletingPathExtension().lastPathComponent.trimmingCharacters(in: .whitespacesAndNewlines)
            let title = baseName.isEmpty ? "未命名曲目" : baseName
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
        statusMessage = "已导入 \(addedCount) 首本地音频"
        persist()
    }

    public func deleteTrack(_ trackId: String) {
        tracks.removeAll { $0.id == trackId }
        for index in playlists.indices {
            playlists[index].trackIds.removeAll { $0 == trackId }
        }
        queueIds.removeAll { $0 == trackId }
        if currentTrackId == trackId {
            currentTrackId = nil
            isPlaying = false
            engine.setPlaying(false)
        }
        statusMessage = "已从曲库移除"
        persist()
    }

    public func toggleLike(_ trackId: String) {
        guard let idx = tracks.firstIndex(where: { $0.id == trackId }) else { return }
        tracks[idx].liked.toggle()
        persist()
    }

    public func playTrack(_ trackId: String, queue: [String]? = nil) {
        guard let track = tracks.first(where: { $0.id == trackId }) else { return }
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
                coverUrl: track.coverUrl
            )
            let preservedQueue = queue ?? tracks.map(\.id)
            queueIds = preservedQueue
            Task { [weak self] in
                await self?.playOnlineTrackWithFailover(stub, queueOverride: preservedQueue)
            }
            return
        }
        currentTrackId = track.id
        queueIds = queue ?? tracks.map(\.id)
        positionSeconds = 0
        durationSeconds = track.durationSeconds > 0 ? track.durationSeconds : 240
        isPlaying = true
        engine.load(track: track, startAt: 0, autoPlay: true)
        unlockStoryChapters(for: track)
        if lyricsByTrackId[track.id]?.lines.isEmpty ?? true,
           let stub = parseOnlineTrackStub(track) {
            Task { [weak self] in
                await self?.fetchAndSaveOfficialLyrics(trackId: track.id, onlineTrack: stub)
            }
        }
        persist()
    }

    public func togglePlayPause() {
        if currentTrackId == nil {
            if let first = tracks.first {
                playTrack(first.id)
            }
            return
        }
        isPlaying.toggle()
        engine.setPlaying(isPlaying)
        persist()
    }

    public func skipNext() {
        let queue = queueIds.isEmpty ? tracks.map(\.id) : queueIds
        guard !queue.isEmpty else { return }
        let idx = currentTrackId.flatMap { queue.firstIndex(of: $0) } ?? -1
        let nextId: String
        switch playbackMode {
        case .repeatOne:
            nextId = currentTrackId ?? queue[0]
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
        let queue = queueIds.isEmpty ? tracks.map(\.id) : queueIds
        guard !queue.isEmpty else { return }
        let idx = currentTrackId.flatMap { queue.firstIndex(of: $0) } ?? 0
        let prevId = queue[(idx - 1 + queue.count) % queue.count]
        playTrack(prevId, queue: queue)
    }

    public func seek(to seconds: Double) {
        let clamped = min(max(0, seconds), max(1, durationSeconds))
        positionSeconds = clamped
        engine.seek(to: clamped)
        persist()
    }

    public func createPlaylist(name: String, description: String = "") {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        playlists.append(Playlist(name: clean, description: description.trimmingCharacters(in: .whitespacesAndNewlines)))
        statusMessage = "已创建歌单「\(clean)」"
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

    public func importLyricsURL(_ url: URL) {
        guard let currentTrackId else { return }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let raw = try? String(contentsOf: url, encoding: .utf8) else { return }
        let lines = LyricsParser.parse(raw)
        lyricsByTrackId[currentTrackId] = LyricsData(trackId: currentTrackId, offsetSeconds: 0, rawLrc: raw, lines: lines)
        statusMessage = "已导入歌词（\(lines.count) 行）"
        persist()
    }

    public func adjustLyricsOffset(by deltaSeconds: Double) {
        guard let currentTrackId, var existing = lyricsByTrackId[currentTrackId] else { return }
        existing.offsetSeconds += deltaSeconds
        lyricsByTrackId[currentTrackId] = existing
        persist()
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
        themePreset = preset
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

    // MARK: - Batch 1: Story, Gallery, Bookmarks, 3-Track Lyrics & LRCLIB

    public func unlockStoryChapters(for track: MediaTrack) {
        let matched = StoryData.chapters.filter { ch in
            ch.releaseId == track.releaseId || ch.keyTracks.contains { track.title.lowercased().contains($0.lowercased()) }
        }
        if !matched.isEmpty {
            matched.forEach { unlockedChapterIds.insert($0.id) }
            persist()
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
            playTrack(bookmark.trackId)
            seek(to: bookmark.timeSeconds)
            nowPlayingPresented = true
        }
    }

    public func toggleGalleryFavorite(_ id: String) {
        guard let idx = galleryItems.firstIndex(where: { $0.id == id }) else { return }
        galleryItems[idx].favorite.toggle()
        persist()
    }

    public func importGalleryImage(title: String, localPath: String) {
        let item = GalleryItem(title: title, subtitle: "本地导入", category: "个人收藏", localImagePath: localPath)
        galleryItems.insert(item, at: 0)
        statusMessage = "已添加到夜鹿画廊"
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
            let media = MediaTrack(
                id: online.id,
                title: online.title,
                artist: online.artist,
                album: online.album,
                filePath: online.streamUrl.isEmpty ? "online://\(online.platform.rawValue)/\(online.remoteId)" : online.streamUrl,
                durationSeconds: online.durationSeconds,
                liked: prev?.liked ?? false,
                releaseId: CatalogData.matchReleaseId(trackTitle: online.title, album: online.album),
                coverUrl: online.coverUrl.isEmpty ? (prev?.coverUrl ?? "") : online.coverUrl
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
        queueOverride: [String]? = nil
    ) async {
        guard let resolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: onlineMusicService,
            track: track,
            accounts: onlineAccounts,
            preferredOrder: sourcePriority,
            respectUserOrder: respectUserSourceOrder,
            excludePlatforms: excludePlatforms
        ) else {
            statusMessage = "三平台均暂不可播，请检查账号凭据或自建 API"
            return
        }
        let resolved = resolution.track
        let existingIdx = tracks.firstIndex(where: { $0.id == resolved.id })
        let prev = existingIdx.map { tracks[$0] }
        let resolvedCover = !resolved.coverUrl.isEmpty ? resolved.coverUrl : (!track.coverUrl.isEmpty ? track.coverUrl : (prev?.coverUrl ?? ""))
        let media = MediaTrack(
            id: resolved.id,
            title: resolved.title,
            artist: resolved.artist,
            album: resolved.album,
            filePath: resolution.streamUrl,
            durationSeconds: resolved.durationSeconds,
            liked: prev?.liked ?? false,
            releaseId: CatalogData.matchReleaseId(trackTitle: resolved.title, album: resolved.album),
            coverUrl: resolvedCover
        )
        if let existingIdx {
            tracks[existingIdx] = media
        } else {
            tracks.append(media)
        }
        activeOnlinePlatform = resolution.resolvedPlatform
        playTrack(media.id, queue: queueOverride)
        if lyricsByTrackId[media.id]?.lines.isEmpty ?? true {
            await fetchAndSaveOfficialLyrics(trackId: media.id, onlineTrack: resolved)
        }
        if let from = resolution.fallbackFrom {
            statusMessage = "\(from.shortLabel)受限，已自动切源至 \(resolution.resolvedPlatform.shortLabel)"
        } else {
            statusMessage = "正在通过 \(resolution.resolvedPlatform.shortLabel) 播放《\(resolved.title)》"
        }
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
                lyricsByTrackId[trackId] = LyricsData(
                    trackId: trackId,
                    offsetSeconds: 0,
                    rawLrc: official.lrc,
                    lines: orig,
                    rawTranslation: official.translationLrc,
                    translationLines: trans,
                    rawRomaji: official.romajiLrc,
                    romajiLines: romaji
                )
                persist()
                return
            }
        }
        if let fallback = await lyricsService.search(trackTitle: onlineTrack.title, artist: onlineTrack.artist).first {
            let raw = fallback.syncedLrc.isEmpty ? fallback.plainLyrics : fallback.syncedLrc
            let lines = LyricsParser.parse(raw)
            if !lines.isEmpty {
                lyricsByTrackId[trackId] = LyricsData(trackId: trackId, offsetSeconds: 0, rawLrc: raw, lines: lines)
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
