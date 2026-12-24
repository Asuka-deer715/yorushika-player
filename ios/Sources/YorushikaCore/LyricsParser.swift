import Foundation

public enum LyricsParser {
    private static let offsetPattern = try! NSRegularExpression(pattern: #"\[offset:([+-]?\d+)\]"#, options: [.caseInsensitive])
    private static let timestampPattern = try! NSRegularExpression(pattern: #"\[(\d+):(\d{1,2}(?:[.:]\d{1,3})?)\]"#)
    private static let bracketPattern = try! NSRegularExpression(pattern: #"\[[^\]]*\]"#)
    private static let inlinePattern = try! NSRegularExpression(pattern: #"<\d+:\d{1,2}(?:[.:]\d{1,3})?>"#)

    public static func parse(_ raw: String) -> [LyricLine] {
        let cleaned = raw.hasPrefix("\u{FEFF}") ? String(raw.dropFirst()) : raw
        let nsFull = cleaned as NSString
        var headerOffsetSeconds = 0.0
        if let offsetMatch = offsetPattern.firstMatch(in: cleaned, range: NSRange(location: 0, length: nsFull.length)),
           let ms = Double(nsFull.substring(with: offsetMatch.range(at: 1))) {
            headerOffsetSeconds = ms / 1000.0
        }

        var result: [LyricLine] = []
        var lineIndex = 0
        for rawLine in cleaned.components(separatedBy: .newlines) {
            let trimmed = rawLine.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty { continue }

            let nsLine = trimmed as NSString
            let fullRange = NSRange(location: 0, length: nsLine.length)
            let stamps = timestampPattern.matches(in: trimmed, range: fullRange)

            let withoutBrackets = bracketPattern.stringByReplacingMatches(in: trimmed, range: fullRange, withTemplate: "")
            let nsWithoutBrackets = withoutBrackets as NSString
            let text = inlinePattern.stringByReplacingMatches(
                in: withoutBrackets,
                range: NSRange(location: 0, length: nsWithoutBrackets.length),
                withTemplate: ""
            ).trimmingCharacters(in: .whitespacesAndNewlines)

            if text.isEmpty { continue }

            if stamps.isEmpty {
                result.append(LyricLine(id: "line-\(lineIndex)", timeSeconds: nil, text: text))
                lineIndex += 1
            } else {
                for stamp in stamps {
                    guard let minVal = Double(nsLine.substring(with: stamp.range(at: 1))),
                          let secVal = Double(nsLine.substring(with: stamp.range(at: 2)).replacingOccurrences(of: ":", with: ".")),
                          secVal.isFinite, secVal < 60 else {
                        continue
                    }
                    let seconds = max(0, minVal * 60.0 + secVal + headerOffsetSeconds)
                    result.append(LyricLine(id: "line-\(lineIndex)", timeSeconds: seconds, text: text))
                    lineIndex += 1
                }
            }
        }

        return result.sorted { ($0.timeSeconds ?? .infinity) < ($1.timeSeconds ?? .infinity) }
    }

    public static func activeLineIndex(in lines: [LyricLine], positionSeconds: Double, offsetSeconds: Double = 0) -> Int? {
        let adjusted = positionSeconds + offsetSeconds
        var active: Int?
        for (index, line) in lines.enumerated() {
            guard let t = line.timeSeconds else { continue }
            if t <= adjusted {
                active = index
            } else {
                break
            }
        }
        return active
    }

    public static func findMatchedText(in lines: [LyricLine], targetTimeSeconds: Double?, fallbackIndex: Int) -> String? {
        guard !lines.isEmpty else { return nil }
        if let target = targetTimeSeconds {
            var bestText: String?
            var bestDiff = Double.infinity
            for line in lines {
                guard let t = line.timeSeconds else { continue }
                let diff = abs(t - target)
                if diff <= 0.45 && diff < bestDiff {
                    bestDiff = diff
                    bestText = line.text
                }
            }
            return bestText
        }
        return fallbackIndex >= 0 && fallbackIndex < lines.count ? lines[fallbackIndex].text : nil
    }

    public static func formatTimestamp(_ seconds: Double) -> String {
        let safe = max(0, Int(seconds.isFinite ? seconds : 0))
        return String(format: "%d:%02d", safe / 60, safe % 60)
    }
}
