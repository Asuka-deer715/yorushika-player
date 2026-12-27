import AVFoundation
import Foundation
import MediaPlayer
import UIKit
import YorushikaCore

@MainActor
public final class AudioPlaybackEngine {
    private let player = AVPlayer()
    private var formatTask: Task<Void, Never>?
    private var timeObserver: Any?
    private var endObserver: NSObjectProtocol?
    private var interruptionObserver: NSObjectProtocol?
    private var wantsPlayback = false
    private var interruptedItem: AVPlayerItem?
    private var activeSecurityScopedURL: URL?

    public var onProgress: ((Double, Double, Bool) -> Void)?
    public var onPlaybackFormat: ((String, String?) -> Void)?
    public var onTrackEnded: (() -> Void)?
    public var onRemotePlayPause: (() -> Void)?
    public var onRemoteNext: (() -> Void)?
    public var onRemotePrevious: (() -> Void)?
    public var onRemoteSeek: ((Double) -> Void)?

    public init() {
        configureAudioSession()
        observeInterruptions()
        configureRemoteCommands()
        installTimeObserver()
    }

    deinit {
        if let token = timeObserver {
            player.removeTimeObserver(token)
        }
        if let endObserver {
            NotificationCenter.default.removeObserver(endObserver)
        }
        if let interruptionObserver { NotificationCenter.default.removeObserver(interruptionObserver) }
        activeSecurityScopedURL?.stopAccessingSecurityScopedResource()
    }

    private func configureAudioSession() {
        // 仅预配置音频类别，避免在 App.init() 阶段（尤其 LiveContainer 启动瞬间）提前激活音频会话
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default, options: [])
    }

    private func observeInterruptions() {
        interruptionObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance(), queue: .main
        ) { [weak self] notification in
            let type = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            let options = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            MainActor.assumeIsolated {
                guard let self, let type, let interruption = AVAudioSession.InterruptionType(rawValue: type) else { return }
                switch interruption {
                case .began:
                    self.interruptedItem = self.wantsPlayback ? self.player.currentItem : nil
                    self.player.pause()
                    self.updateNowPlayingRate(isPlaying: false)
                case .ended:
                    let resume = AVAudioSession.InterruptionOptions(rawValue: options).contains(.shouldResume)
                    if resume, self.wantsPlayback, let item = self.interruptedItem, self.player.currentItem === item {
                        try? AVAudioSession.sharedInstance().setActive(true)
                        self.player.play()
                    }
                    self.interruptedItem = nil
                @unknown default: break
                }
            }
        }
    }

    private func configureRemoteCommands() {
        let commands = MPRemoteCommandCenter.shared()
        commands.playCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onRemotePlayPause?() }
            return .success
        }
        commands.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onRemotePlayPause?() }
            return .success
        }
        commands.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onRemotePlayPause?() }
            return .success
        }
        commands.nextTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onRemoteNext?() }
            return .success
        }
        commands.previousTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onRemotePrevious?() }
            return .success
        }
        commands.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let positionEvent = event as? MPChangePlaybackPositionCommandEvent else {
                return .commandFailed
            }
            Task { @MainActor in self?.onRemoteSeek?(positionEvent.positionTime) }
            return .success
        }
    }

    private func installTimeObserver() {
        let interval = CMTime(seconds: 0.25, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
        timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] time in
            MainActor.assumeIsolated {
                guard let self else { return }
                let pos = time.seconds.isFinite ? max(0, time.seconds) : 0
                let dur = self.player.currentItem?.duration.seconds ?? 0
                let safeDur = dur.isFinite && dur > 0 ? dur : 0
                let playing = self.player.timeControlStatus == .playing
                self.onProgress?(pos, safeDur, playing)
                self.updateNowPlayingPosition(position: pos, duration: safeDur, isPlaying: playing)
            }
        }
    }

    public func load(track: MediaTrack, streamUrlOverride: String? = nil, startAt: Double = 0, autoPlay: Bool = true) {
        activeSecurityScopedURL?.stopAccessingSecurityScopedResource()
        activeSecurityScopedURL = nil

        let effectiveTrack: MediaTrack
        if let streamUrlOverride, !streamUrlOverride.isEmpty {
            var copy = track
            copy.filePath = streamUrlOverride
            effectiveTrack = copy
        } else {
            effectiveTrack = track
        }
        guard let resolvedURL = Self.resolveTrackURL(effectiveTrack) else { return }
        if resolvedURL.isFileURL, resolvedURL.startAccessingSecurityScopedResource() {
            activeSecurityScopedURL = resolvedURL
        }

        if let endObserver {
            NotificationCenter.default.removeObserver(endObserver)
        }

        let item: AVPlayerItem
        if resolvedURL.scheme == "http" || resolvedURL.scheme == "https" {
            let asset = AVURLAsset(url: resolvedURL, options: [
                "AVURLAssetHTTPHeaderFieldsKey": [
                    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
                ]
            ])
            item = AVPlayerItem(asset: asset)
        } else {
            item = AVPlayerItem(url: resolvedURL)
        }
        interruptedItem = nil
        wantsPlayback = autoPlay
        player.replaceCurrentItem(with: item)
        formatTask?.cancel()
        onPlaybackFormat?(track.id, nil)
        formatTask = Task { [weak self, weak item] in
            guard let item else { return }
            let label = await AudioFileReader.playbackFormat(for: item.asset)
            guard !Task.isCancelled, self?.player.currentItem === item else { return }
            self?.onPlaybackFormat?(track.id, label)
        }
        endObserver = NotificationCenter.default.addObserver(
            forName: .AVPlayerItemDidPlayToEndTime,
            object: item,
            queue: .main
        ) { [weak self, weak item] _ in
            Task { @MainActor in
                guard let self, let item, self.player.currentItem === item, self.interruptedItem == nil else { return }
                self.onTrackEnded?()
            }
        }

        if startAt > 0 {
            seek(to: startAt)
        }
        if autoPlay {
            try? AVAudioSession.sharedInstance().setActive(true)
            player.play()
        }
        publishNowPlayingMetadata(for: track, position: startAt, isPlaying: autoPlay)
    }

    public func setPlaying(_ playing: Bool) {
        wantsPlayback = playing
        if playing {
            if (try? AVAudioSession.sharedInstance().setActive(true)) != nil { interruptedItem = nil }
            player.play()
        } else {
            player.pause()
        }
        updateNowPlayingRate(isPlaying: playing)
    }

    public func setVolume(_ volume: Float) {
        player.volume = min(max(0, volume), 1)
    }

    public var isWaitingToPlay: Bool {
        player.timeControlStatus == .waitingToPlayAtSpecifiedRate
    }

    public var currentPlaybackSeconds: Double {
        let s = player.currentTime().seconds
        return s.isFinite ? max(0, s) : 0
    }

    public func seek(to seconds: Double) {
        let clamped = max(0, seconds)
        let target = CMTime(seconds: clamped, preferredTimescale: CMTimeScale(NSEC_PER_SEC))
        player.seek(to: target, toleranceBefore: .zero, toleranceAfter: .zero)
        updateNowPlayingPosition(
            position: clamped,
            duration: player.currentItem?.duration.seconds ?? 0,
            isPlaying: player.timeControlStatus == .playing
        )
    }

    nonisolated static func resolveTrackURL(_ track: MediaTrack) -> URL? {
        if let bookmark = track.bookmarkData {
            var isStale = false
            if let url = try? URL(
                resolvingBookmarkData: bookmark,
                options: [],
                relativeTo: nil,
                bookmarkDataIsStale: &isStale
            ) {
                return url
            }
        }
        if track.filePath.hasPrefix("http://") || track.filePath.hasPrefix("https://") || track.filePath.hasPrefix("file://") {
            return URL(string: track.filePath)
        }
        return URL(fileURLWithPath: track.filePath)
    }

    private func publishNowPlayingMetadata(for track: MediaTrack, position: Double, isPlaying: Bool) {
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: track.title,
            MPMediaItemPropertyArtist: track.artist,
            MPMediaItemPropertyPlaybackDuration: track.durationSeconds,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? 1.0 : 0.0,
        ]
        let release = track.releaseId.flatMap { id in CatalogData.releases.first { $0.id == id } }
        if let albumTitle = release?.title ?? (track.album.isEmpty ? nil : track.album) {
            info[MPMediaItemPropertyAlbumTitle] = albumTitle
        }
        let assetName = release?.coverAssetName ?? "ic_elma"
        if let image = UIImage(named: assetName) {
            info[MPMediaItemPropertyArtwork] = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func updateNowPlayingPosition(position: Double, duration: Double, isPlaying: Bool) {
        var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
        info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = position
        if duration > 0 {
            info[MPMediaItemPropertyPlaybackDuration] = duration
        }
        info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    private func updateNowPlayingRate(isPlaying: Bool) {
        var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
        info[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }
}
