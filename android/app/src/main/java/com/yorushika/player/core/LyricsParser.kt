package com.yorushika.player.core

import kotlin.math.max

/**
 * Pure Kotlin LRC / Enhanced LRC / plain-text lyric parser matching the desktop
 * semantics in `src/shared/collection.ts`.
 */
object LyricsParser {
    private val offsetRegex = Regex("""\[offset:([+-]?\d+)]""", RegexOption.IGNORE_CASE)
    private val timestampRegex = Regex("""\[(\d+):(\d{1,2}(?:[.:]\d{1,3})?)]""")
    private val inlineTagRegex = Regex("""<\d+:\d{1,2}(?:[.:]\d{1,3})?>""")
    private val bracketTagRegex = Regex("""\[[^\]]*]""")

    fun parse(raw: String): List<LyricLine> {
        val cleaned = raw.removePrefix("\uFEFF")
        val headerOffsetMs = offsetRegex.find(cleaned)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
        val result = mutableListOf<LyricLine>()

        for (line in cleaned.lineSequence()) {
            val trimmed = line.trim()
            if (trimmed.isEmpty()) continue
            val timed = LyricTiming.parseTimed(trimmed, headerOffsetMs)
            if (timed != null) {
                result += timed
                continue
            }
            val stamps = timestampRegex.findAll(trimmed).toList()
            val text = trimmed
                .replace(bracketTagRegex, "")
                .replace(inlineTagRegex, "")
                .trim()
            if (text.isEmpty()) continue

            if (stamps.isEmpty()) {
                result += LyricLine(timeMs = null, text = text)
            } else {
                for (match in stamps) {
                    val minutes = match.groupValues[1].toLongOrNull() ?: continue
                    val seconds = match.groupValues[2].replace(':', '.').toDoubleOrNull() ?: continue
                    if (!seconds.isFinite() || seconds >= 60.0) continue
                    val ms = max(0L, Math.round((minutes * 60.0 + seconds) * 1000.0) + headerOffsetMs)
                    result += LyricLine(timeMs = ms, text = text, words = LyricTiming.enhancedWords(trimmed, headerOffsetMs))
                }
            }
        }
        return result.sortedBy { it.timeMs ?: Long.MAX_VALUE }
    }

    fun activeLineIndex(lines: List<LyricLine>, positionMs: Long, offsetMs: Long = 0L): Int {
        val adjusted = positionMs + offsetMs
        var active = -1
        for (index in lines.indices) {
            val time = lines[index].timeMs ?: continue
            if (time <= adjusted) active = index else break
        }
        return active
    }

    fun findMatchedText(lines: List<LyricLine>, targetTimeMs: Long?, fallbackIndex: Int): String? {
        if (lines.isEmpty()) return null
        if (targetTimeMs != null) {
            var bestText: String? = null
            var bestDiff = Long.MAX_VALUE
            for (line in lines) {
                val t = line.timeMs ?: continue
                val diff = kotlin.math.abs(t - targetTimeMs)
                // 放宽翻译/罗马音时间轴容差（部分平台译文与原文存在 0.5~1s 偏差，原 450ms 会导致整行译文被过滤）
                if (diff <= 1_200L && diff < bestDiff) {
                    bestDiff = diff
                    bestText = line.text
                }
            }
            if (bestText != null) return bestText
            return null
        }
        return lines.getOrNull(fallbackIndex)?.text
    }

    fun formatTimestamp(ms: Long): String {
        val totalSeconds = max(0L, ms / 1000L)
        val minutes = totalSeconds / 60L
        val seconds = totalSeconds % 60L
        return "%d:%02d".format(minutes, seconds)
    }
}
