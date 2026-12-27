package com.yorushika.player.core

import java.util.Locale

data class LyricWord(val startMs: Long, val durationMs: Long, val text: String)

object LyricTiming {
    private val header = Regex("""^\[(\d{1,10}),\d+](.+)$""")
    private val yrc = Regex("""\((\d{1,10}),(\d{1,10})(?:,\d+)?\)([^()]*)""")
    private val krc = Regex("""<(\d{1,10}),(\d{1,10}),\d+>([^<]*)""")
    private val qrc = Regex("""([^()]+)\((\d{1,10}),(\d{1,10})\)""")
    private val enhanced = Regex("""<(\d{1,6}):(\d{1,2}(?:[.:]\d{1,3})?)>([^<]*)""")

    internal fun parseTimed(raw: String, offset: Long): LyricLine? {
        val match = header.matchEntire(raw) ?: return null
        val start = match.groupValues[1].toLong()
        val body = match.groupValues[2]
        val pattern = when {
            body.startsWith('<') -> krc
            body.startsWith('(') -> yrc
            else -> qrc
        }
        val words = pattern.findAll(body).mapNotNull {
            val (_, a, b, c) = it.groupValues
            val text = if (pattern == qrc) a else c
            if (text.isEmpty()) return@mapNotNull null
            val time = (if (pattern == qrc) b else a).toLong() + if (pattern == krc) start else 0
            LyricWord((time + offset).coerceAtLeast(0), (if (pattern == qrc) c else b).toLong(), text)
        }.toList()
        val text = if (words.isEmpty()) body else words.joinToString("") { it.text }
        return LyricLine((start + offset).coerceAtLeast(0), text.trim(), words)
    }

    internal fun enhancedWords(raw: String, offset: Long): List<LyricWord> {
        if ('<' !in raw) return emptyList()
        val tokens = enhanced.findAll(raw).map {
            val (minutes, seconds, text) = it.destructured
            val time = minutes.toLong() * 60_000 + Math.round(seconds.replace(':', '.').toDouble() * 1000)
            (time + offset).coerceAtLeast(0) to text
        }.toList()
        return tokens.mapIndexedNotNull { index, (start, text) ->
            if (text.isEmpty()) null else LyricWord(start,
                (tokens.getOrNull(index + 1)?.first?.minus(start) ?: 0).coerceAtLeast(0), text)
        }
    }

    /** Player time is evaluated at position + offset, so export uses the inverse. */
    fun lrc(lines: List<LyricLine>, offset: Long = 0, preserveWords: Boolean = false): String =
        lines.joinToString("\n") { line ->
            val time = line.timeMs ?: return@joinToString line.text
            val stamp = (time - offset).coerceAtLeast(0)
            if (preserveWords && line.words.isNotEmpty()) {
                val end = line.words.maxOf { it.startMs + it.durationMs }
                "[$stamp," + (end - time).coerceAtLeast(0) + "]" + line.words.joinToString("") {
                    "(" + it.startMs + "," + it.durationMs + ",0)" + it.text
                }
            } else String.format(Locale.ROOT, "[%02d:%02d.%03d]%s",
                stamp / 60000, stamp / 1000 % 60, stamp % 1000, line.text)
        }

    fun shift(data: LyricsData, index: Int, deltaMs: Long): LyricsData {
        val anchor = data.lines.getOrNull(index)?.timeMs ?: return data
        val previous = data.lines.take(index).mapNotNull { it.timeMs }.lastOrNull { it < anchor }
        val floor = previous?.let { minOf(anchor, it + 100) } ?: 0L
        val delta = deltaMs.coerceIn(floor - anchor, 600_000L)
        val boundary = maxOf(anchor - 1200, previous?.let { it + (anchor - it + 1) / 2 } ?: 0)
        fun moved(lines: List<LyricLine>, from: Long) = lines.map { line ->
            if (line.timeMs == null || line.timeMs < from) line
            else line.copy(timeMs = (line.timeMs + delta).coerceAtLeast(0),
                words = line.words.map { it.copy(startMs = (it.startMs + delta).coerceAtLeast(0)) })
        }
        val original = moved(data.lines, anchor)
        val translation = moved(data.translationLines, boundary)
        val romaji = moved(data.romajiLines, boundary)
        return data.copy(lines = original, rawLrc = lrc(original, preserveWords = true),
            translationLines = translation, rawTranslation = lrc(translation, preserveWords = true),
            romajiLines = romaji, rawRomaji = lrc(romaji, preserveWords = true))
    }
}

/** Automatic lookups only fill missing parts. Keep local edits and the user's calibration. */
internal fun LyricsData.fillMissing(incoming: OnlineTrackLyrics): LyricsData {
    val original = if (lines.isEmpty()) LyricsParser.parse(incoming.lrc) else emptyList()
    val translation = if (translationLines.isEmpty()) LyricsParser.parse(incoming.translationLrc) else emptyList()
    val romaji = if (romajiLines.isEmpty()) LyricsParser.parse(incoming.romajiLrc) else emptyList()
    return copy(
        rawLrc = if (original.isEmpty()) rawLrc else incoming.lrc, lines = original.ifEmpty { lines },
        rawTranslation = if (translation.isEmpty()) rawTranslation else incoming.translationLrc,
        translationLines = translation.ifEmpty { translationLines },
        rawRomaji = if (romaji.isEmpty()) rawRomaji else incoming.romajiLrc, romajiLines = romaji.ifEmpty { romajiLines },
    )
}
