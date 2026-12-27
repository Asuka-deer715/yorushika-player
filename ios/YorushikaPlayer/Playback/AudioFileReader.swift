import AVFoundation
import Foundation
import YorushikaCore

enum AudioFileReader {
    static func isAccessible(_ track: MediaTrack) -> Bool {
        guard let url = AudioPlaybackEngine.resolveTrackURL(track) else { return false }
        guard url.isFileURL else { return true }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        return FileManager.default.isReadableFile(atPath: url.path)
    }

    static func details(_ track: MediaTrack) async -> FileInfo {
        var info = FileInfo(title: track.title, path: track.filePath)
        guard !track.filePath.hasPrefix("online://"),
              let url = AudioPlaybackEngine.resolveTrackURL(track), url.isFileURL else {
            info.durationSeconds = track.durationSeconds
            return info
        }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        info.path = url.path
        if let bytes = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize { info.sizeBytes = Int64(bytes) }
        let asset = AVURLAsset(url: url)
        if let duration = try? await asset.load(.duration).seconds, duration.isFinite {
            info.durationSeconds = duration
        }
        guard let audio = try? await asset.loadTracks(withMediaType: .audio).first else { return info }
        return await details(audio, base: info)
    }

    static func playbackFormat(for asset: AVAsset) async -> String? {
        guard let tracks = try? await asset.loadTracks(withMediaType: .audio),
              tracks.count == 1, let audio = tracks.first else { return nil }
        let info = await details(audio, base: FileInfo(title: "", path: ""))
        return info.playbackFormatLabel
    }

    private static func details(_ audio: AVAssetTrack, base: FileInfo) async -> FileInfo {
        var info = base
        if let rate = try? await audio.load(.estimatedDataRate), rate > 0, rate < 1_000_000_000 {
            info.bitrateKbps = Int((rate / 1000).rounded())
        } else if info.durationSeconds > 0 {
            info.bitrateKbps = Int(Double(info.sizeBytes) * 0.008 / info.durationSeconds)
        }
        if let format = try? await audio.load(.formatDescriptions).first,
           let stream = CMAudioFormatDescriptionGetStreamBasicDescription(format)?.pointee {
            var code = stream.mFormatID.bigEndian
            info.codec = withUnsafeBytes(of: &code) { String(decoding: $0, as: UTF8.self) }
                .trimmingCharacters(in: .whitespaces)
            if stream.mSampleRate > 0 && stream.mSampleRate < 10_000_000 {
                info.sampleRateHz = Int(stream.mSampleRate)
            }
            info.channelCount = Int(stream.mChannelsPerFrame)
            info.bitDepth = Int(stream.mBitsPerChannel)
        }
        return info
    }
}
