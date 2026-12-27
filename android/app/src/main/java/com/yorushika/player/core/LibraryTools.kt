package com.yorushika.player.core

import java.text.Normalizer
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Wave 3A · B05/B07/B08/B09/B13/B14 sorting, file-state filter and collection progress. */
enum class LibrarySortMode { DEFAULT, NAME, PLAYS }

enum class FileStateFilter { ALL, OK, MISSING }

enum class CollectionScope { BAND, ALL }

data class MissingReleaseGroup(
    val releaseId: String,
    val releaseTitle: String,
    val tracks: List<String>,
)

data class CollectionProgress(
    val collected: Int,
    val total: Int,
    val missingByRelease: List<MissingReleaseGroup>,
) {
    val remaining: Int get() = (total - collected).coerceAtLeast(0)
    val percent: Int get() = if (total > 0) Math.round(collected * 100f / total) else 0
}

enum class GreetingSlot { LATE_NIGHT, MORNING, NOON, AFTERNOON, EVENING }

data class FileInfo(
    val title: String,
    val uri: String,
    val mimeType: String = "",
    val sampleRateHz: Int = 0,
    val channelCount: Int = 0,
    val bitDepth: Int = 0,
    val bitrateKbps: Int = 0,
    val durationMs: Long = 0L,
    val sizeBytes: Long = 0L,
)

/** Only describe the selected audio track. A requested tier may have fallen back. */
fun playbackFormatLabel(mimeType: String?, sampleRateHz: Int, averageBitrate: Int): String? {
    val codec = when (mimeType) {
        "audio/mpeg" -> "MP3"
        "audio/mp4a-latm", "audio/aac" -> "AAC"
        "audio/raw" -> "PCM"
        "audio/flac", "audio/alac", "audio/opus", "audio/vorbis" -> mimeType.substringAfter('/').uppercase()
        else -> null
    }
    return listOfNotNull(
        codec,
        sampleRateHz.takeIf { it > 0 }?.let { "$it Hz" },
        averageBitrate.takeIf { it >= 1000 }?.let { "≈${Math.round(it / 1000.0)} kbps" },
    ).joinToString(" · ").ifEmpty { null }
}

object LibraryTools {
    private val leadingNumberRegex = Regex("""^\d{1,2}(?:\s*[.、_-]\s*|\s+)(?=[^\d\s])""")
    private val audioExtRegex = Regex("""\.(?:flac|m4a|mp3|ogg|wav|opus|aac|alac|ape|wma)$""", RegexOption.IGNORE_CASE)

    /** Strip a leading track number such as `01 - `, `02.` or `3_`; titles like `5/6`, `451`, `8/31` stay untouched. */
    fun removeTrackNumber(name: String): String {
        val clean = name.trim()
        return leadingNumberRegex.replace(clean, "").ifEmpty { clean }
    }

    /** Imported file name -> display title (extension and leading track number removed). */
    fun cleanImportedTitle(fileName: String): String {
        val trimmed = fileName.trim()
        val withoutExt = (if (audioExtRegex.containsMatchIn(trimmed)) audioExtRegex.replace(trimmed, "") else trimmed).trim()
        val stripped = removeTrackNumber(withoutExt)
        return stripped.ifEmpty { withoutExt }
    }

    private fun fold(value: String): String =
        Normalizer.normalize(value, Normalizer.Form.NFKC).lowercase(Locale.ROOT)

    fun isMissing(track: MediaTrack, missingIds: Set<String>): Boolean = track.id in missingIds

    fun filterAndSort(
        tracks: List<MediaTrack>,
        query: String,
        favoritesOnly: Boolean,
        fileState: FileStateFilter,
        missingIds: Set<String>,
        sort: LibrarySortMode,
    ): List<MediaTrack> {
        val q = fold(query.trim())
        val filtered = tracks.filter { t ->
            (!favoritesOnly || t.liked) &&
                when (fileState) {
                    FileStateFilter.ALL -> true
                    FileStateFilter.OK -> t.id !in missingIds
                    FileStateFilter.MISSING -> t.id in missingIds
                } &&
                (q.isEmpty() || fold(t.title).contains(q) || fold(t.artist).contains(q) || fold(t.album).contains(q))
        }
        return when (sort) {
            LibrarySortMode.DEFAULT -> filtered
            LibrarySortMode.NAME -> filtered.sortedBy { fold(it.title) }
            LibrarySortMode.PLAYS -> filtered.withIndex()
                .sortedWith(compareByDescending<IndexedValue<MediaTrack>> { it.value.playCount }.thenBy { it.index })
                .map { it.value }
        }
    }

    /**
     * Dedup by `category:normalizedTitle` exactly like desktop `computeCollectionProgress`.
     * Only local (non-online), non-missing audio counts as collected.
     */
    fun collectionProgress(
        tracks: List<MediaTrack>,
        scope: CollectionScope,
        missingIds: Set<String>,
        manualAssignments: Map<String, String> = emptyMap(),
        exclusions: Set<String> = emptySet(),
    ): CollectionProgress {
        val usable = tracks.filter { it.id !in missingIds && !it.uri.startsWith("online://") }
        // Index once. Re-check only candidate titles through the catalog's artist and exclusion rules.
        val byTitle = usable.groupBy { CatalogData.normalizeKey(CatalogData.stripTrackDecorations(it.title)) }
        val byAssignment = usable.filter { it.id in manualAssignments }.groupBy { manualAssignments[it.id] }
        val releases = if (scope == CollectionScope.BAND) {
            CatalogData.releases.filter { it.category == ReleaseCategory.BAND }
        } else {
            CatalogData.releases
        }
        class Entry(val track: String, val release: YorushikaRelease, var matched: Boolean)
        val map = LinkedHashMap<String, Entry>()
        for (rel in releases) {
            for (slot in rel.tracks) {
                val key = "${rel.category.name}:${CatalogData.normalizeKey(slot)}"
                val assigned = byAssignment[CatalogData.assignmentKey(rel.id, slot)]
                val matched = !assigned.isNullOrEmpty() || CatalogData.slotKeys(rel.id, slot).any { title ->
                    CatalogData.matchingTracks(byTitle[title].orEmpty(), rel, slot, manualAssignments, exclusions).isNotEmpty()
                }
                val existing = map[key]
                if (existing == null) map[key] = Entry(slot, rel, matched) else if (matched) existing.matched = true
            }
        }
        var collected = 0
        val grouped = LinkedHashMap<String, MutableList<String>>()
        val titles = LinkedHashMap<String, String>()
        for (e in map.values) {
            if (e.matched) collected++ else {
                grouped.getOrPut(e.release.id) { mutableListOf() }.add(CatalogData.displayCatalogTitle(e.track))
                titles[e.release.id] = e.release.title
            }
        }
        return CollectionProgress(
            collected = collected,
            total = map.size,
            missingByRelease = grouped.map { (id, list) -> MissingReleaseGroup(id, titles.getValue(id), list) },
        )
    }
}

/** Wave 3A · A12/A13/A14 global search helpers. */
data class LocalSearchHit(val track: MediaTrack, val missing: Boolean)

object GlobalSearch {
    const val PAGE_SIZE = 20

    data class NextPage(val query: String, val number: Int, val sources: List<OnlinePlatform>)

    // A provider that ignores its page parameter must not offer the same page forever.
    fun nextPage(query: String, page: Int, order: List<OnlinePlatform>, lists: List<List<OnlineTrack>>,
                 previous: List<OnlineTrack>): NextPage? {
        val seen = previous.mapTo(HashSet()) { it.id }
        val more = order.zip(lists).filter { (_, songs) ->
            songs.size >= PAGE_SIZE && songs.any { it.id !in seen }
        }.map { it.first }
        return if (more.isEmpty()) null else NextPage(query, page + 1, more)
    }

    const val LOCAL_LIMIT = 8
    const val ONLINE_LIMIT = 12
    const val CATALOG_LIMIT = 5
    const val DEBOUNCE_MS = 320L

    private fun fold(value: String): String =
        Normalizer.normalize(value, Normalizer.Form.NFKC).lowercase(Locale.ROOT)

    fun history(entries: List<String>): List<String> = entries.asSequence()
        .map { it.trim().replace(Regex("[\\s\\p{Z}]+"), " ") }
        .filter { it.isNotBlank() && it.length <= 200 }
        .distinctBy(::fold).take(8).toList()

    fun local(tracks: List<MediaTrack>, query: String, missingIds: Set<String>, full: Boolean = false): List<LocalSearchHit> {
        val q = fold(query.trim())
        if (q.isEmpty()) return emptyList()
        val key = CatalogData.normalizeKey(query)
        val aliases = CatalogData.titleKeys(query)
        return tracks.asSequence()
            .filter { !it.uri.startsWith("online://") }
            .filter { t ->
                fold(t.title).contains(q) || fold(t.artist).contains(q) || fold(t.album).contains(q) ||
                    (key.isNotEmpty() && (
                        CatalogData.normalizeKey(t.title).contains(key) ||
                            CatalogData.normalizeKey(CatalogData.stripTrackDecorations(t.title)).let { it.contains(key) || it in aliases }
                        ))
            }
            .take(if (full) Int.MAX_VALUE else LOCAL_LIMIT)
            .map { LocalSearchHit(it, it.id in missingIds) }
            .toList()
    }

    fun catalog(query: String, full: Boolean = false): List<YorushikaRelease> {
        val key = CatalogData.normalizeKey(query)
        if (key.isEmpty()) return emptyList()
        return CatalogData.releases.filter { rel ->
            CatalogData.albumKeys(rel).any { it.contains(key) } ||
                CatalogData.normalizeKey(rel.artist).contains(key) ||
                (rel.category == ReleaseCategory.BAND && key in listOf("yorushika", "夜鹿")) ||
                rel.tracks.any { slot -> CatalogData.slotKeys(rel.id, slot).any { it.contains(key) } }
        }.take(if (full) Int.MAX_VALUE else CATALOG_LIMIT)
    }

    /** Reserve space for every source, then fill unused slots in priority order. */
    fun balancedOnline(lists: List<List<OnlineTrack>>): List<OnlineTrack> {
        val quota = ONLINE_LIMIT / lists.size.coerceAtLeast(1)
        return mergeOnline(lists.map { it.take(quota) } + lists.map { it.drop(quota) })
    }

    /** Merge per-platform result lists in priority order, dedup by id, cap at [ONLINE_LIMIT]. */
    fun mergeOnline(perPlatformInOrder: List<List<OnlineTrack>>): List<OnlineTrack> {
        val seen = HashSet<String>()
        val out = ArrayList<OnlineTrack>()
        for (list in perPlatformInOrder) for (t in list) {
            if (seen.add(t.id)) out += t
            if (out.size >= ONLINE_LIMIT) return out
        }
        return out
    }
}

/** Wave 3A · A03/A09/G13 greeting, date and quote rotation. */
object HomeTools {
    const val QUOTE_ROTATE_MS = 8_000L
    const val DEFAULT_QUOTE_TEXT = "花ももう終わる"
    const val DEFAULT_QUOTE_TRACK = "春泥棒"
    const val DEFAULT_QUOTE_TIME = "03:15"
    const val DEFAULT_QUOTE_RELEASE_ID = "creation"

    fun greetingSlot(hour: Int): GreetingSlot = when {
        hour < 5 -> GreetingSlot.LATE_NIGHT
        hour < 11 -> GreetingSlot.MORNING
        hour < 14 -> GreetingSlot.NOON
        hour < 18 -> GreetingSlot.AFTERNOON
        else -> GreetingSlot.EVENING
    }

    fun formatDate(date: LocalDate, language: AppLanguage): String = when (language) {
        AppLanguage.ZH_CN -> DateTimeFormatter.ofPattern("M月d日 EEEE", Locale.SIMPLIFIED_CHINESE).format(date)
        AppLanguage.ZH_TW -> DateTimeFormatter.ofPattern("M月d日 EEEE", Locale.TRADITIONAL_CHINESE).format(date)
        AppLanguage.JA -> DateTimeFormatter.ofPattern("M月d日 EEEE", Locale.JAPANESE).format(date)
        AppLanguage.EN -> DateTimeFormatter.ofPattern("EEEE, MMMM d", Locale.ENGLISH).format(date)
    }

    /** Index of the quote shown after [current]; wraps around; 0 when fewer than two quotes. */
    fun nextQuoteIndex(current: Int, count: Int): Int = if (count <= 1) 0 else (current + 1) % count

    fun formatQuoteTime(ms: Long): String {
        val total = (ms / 1000).coerceAtLeast(0)
        return "%02d:%02d".format(total / 60, total % 60)
    }
}
