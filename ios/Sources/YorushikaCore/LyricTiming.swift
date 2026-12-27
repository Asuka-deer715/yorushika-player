import Foundation

public struct LyricWord: Equatable, Codable, Sendable {
    public let start, duration: Double
    public let text: String
}

public enum LyricTiming {
    private static let header = try! NSRegularExpression(pattern: #"^\[(\d{1,10}),\d+\](.+)$"#)
    private static let yrc = try! NSRegularExpression(pattern: #"\((\d{1,10}),(\d{1,10})(?:,\d+)?\)([^()]*)"#)
    private static let krc = try! NSRegularExpression(pattern: #"<(\d{1,10}),(\d{1,10}),\d+>([^<]*)"#)
    private static let qrc = try! NSRegularExpression(pattern: #"([^()]+)\((\d{1,10}),(\d{1,10})\)"#)
    private static let enhanced = try! NSRegularExpression(pattern: #"<(\d{1,6}):(\d{1,2}(?:[.:]\d{1,3})?)>([^<]*)"#)

    private static func tokens(_ regex: NSRegularExpression, _ raw: String) -> [[String]] {
        let s = raw as NSString
        return regex.matches(in: raw, range: NSRange(location: 0, length: s.length)).map { match in
            (1..<match.numberOfRanges).map { s.substring(with: match.range(at: $0)) }
        }
    }

    static func parseTimed(_ raw: String, offset: Double, index: Int) -> LyricLine? {
        guard let parts = tokens(header, raw).first, let ms = Double(parts[0]) else { return nil }
        let body = parts[1]
        let pattern = body.hasPrefix("<") ? krc : (body.hasPrefix("(") ? yrc : qrc)
        let words = tokens(pattern, body).compactMap { row -> LyricWord? in
            let text = pattern === qrc ? row[0] : row[2]
            guard !text.isEmpty, let time = Double(row[pattern === qrc ? 1 : 0]),
                  let duration = Double(row[pattern === qrc ? 2 : 1]) else { return nil }
            let start = (time + (pattern === krc ? ms : 0)) / 1000 + offset
            return LyricWord(start: max(0, start), duration: duration / 1000, text: text)
        }
        let text = words.isEmpty ? body : words.map(\.text).joined()
        return LyricLine(id: "line-\(index)", timeSeconds: max(0, ms / 1000 + offset),
                         text: text.trimmingCharacters(in: .whitespaces), words: words)
    }

    static func enhancedWords(_ raw: String, offset: Double) -> [LyricWord] {
        guard raw.contains("<") else { return [] }
        let marks = tokens(enhanced, raw).compactMap { row -> (Double, String)? in
            guard let m = Double(row[0]), let s = Double(row[1].replacingOccurrences(of: ":", with: ".")) else { return nil }
            return (max(0, m * 60 + s + offset), row[2])
        }
        return marks.enumerated().compactMap { index, mark in
            guard !mark.1.isEmpty else { return nil }
            let duration = index + 1 < marks.count ? marks[index + 1].0 - mark.0 : 0
            return LyricWord(start: mark.0, duration: max(0, duration), text: mark.1)
        }
    }

    public static func lrc(_ lines: [LyricLine], offset: Double = 0, preserveWords: Bool = false) -> String {
        lines.map { line in
            guard let time = line.timeSeconds else { return line.text }
            let ms = Int((max(0, time - offset) * 1000).rounded())
            if preserveWords, let words = line.words, !words.isEmpty {
                let end = words.map { $0.start + $0.duration }.max() ?? time
                return "[\(ms),\(Int((max(0, end - time) * 1000).rounded()))]" + words.map {
                    "(\(Int(($0.start * 1000).rounded())),\(Int(($0.duration * 1000).rounded())),0)" + $0.text
                }.joined()
            }
            return String(format: "[%02d:%02d.%03d]", ms / 60000, ms / 1000 % 60, ms % 1000) + line.text
        }.joined(separator: "\n")
    }

    public static func shift(_ data: LyricsData, index: Int, delta: Double) -> LyricsData {
        guard data.lines.indices.contains(index), let anchor = data.lines[index].timeSeconds else { return data }
        let previous = data.lines.prefix(index).compactMap(\.timeSeconds).last { $0 < anchor }
        let floor = previous.map { min(anchor, $0 + 0.1) } ?? 0
        let shift = max(floor - anchor, min(600, delta))
        let boundary = max(anchor - 1.2, previous.map { ($0 + anchor) / 2 } ?? 0)
        func moved(_ lines: [LyricLine], from: Double) -> [LyricLine] {
            lines.map { line in
                guard let t = line.timeSeconds, t >= from else { return line }
                let words = line.words?.map { LyricWord(start: max(0, $0.start + shift), duration: $0.duration, text: $0.text) }
                return LyricLine(id: line.id, timeSeconds: max(0, t + shift), text: line.text, words: words)
            }
        }
        var result = data
        result.lines = moved(data.lines, from: anchor)
        result.translationLines = moved(data.translationLines, from: boundary)
        result.romajiLines = moved(data.romajiLines, from: boundary)
        result.rawLrc = lrc(result.lines, preserveWords: true)
        result.rawTranslation = lrc(result.translationLines, preserveWords: true)
        result.rawRomaji = lrc(result.romajiLines, preserveWords: true)
        return result
    }
}

public extension LyricsData {
    /// Automatic lookups only fill missing parts. Keep local edits and the user's calibration.
    mutating func fillMissing(_ incoming: OnlineTrackLyrics) {
        if lines.isEmpty {
            let parsed = LyricsParser.parse(incoming.lrc)
            if !parsed.isEmpty {
                rawLrc = incoming.lrc
                lines = parsed
            }
        }
        if translationLines.isEmpty {
            let parsed = LyricsParser.parse(incoming.translationLrc)
            if !parsed.isEmpty {
                rawTranslation = incoming.translationLrc
                translationLines = parsed
            }
        }
        if romajiLines.isEmpty {
            let parsed = LyricsParser.parse(incoming.romajiLrc)
            if !parsed.isEmpty {
                rawRomaji = incoming.romajiLrc
                romajiLines = parsed
            }
        }
    }
}
