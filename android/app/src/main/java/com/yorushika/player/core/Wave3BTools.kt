package com.yorushika.player.core

import java.net.URI
import java.net.URLDecoder
import java.text.Normalizer
import java.util.Locale

/**
 * Wave 3B core pure logic (1:1 parity with desktop v0.1.8 & iOS Wave3BTools.swift):
 * - 3B-1: FolderScannerTools (natural sort, supported extensions, artist/title extraction)
 * - 3B-2: HomeCarouselTools (official + custom cover slides)
 * - 3B-3: WechatQrParser (desktop wechat-login.cjs protocol without eval)
 * - 3B-4: OnlineTrackMatcher (desktop track-editions.ts / track-identity.ts / playback-fallback.ts)
 * - 3B-5: OnlineLinkParser (desktop online-sources.ts parseSource)
 */
object FolderScannerTools {
    val SUPPORTED_EXTENSIONS: Set<String> = setOf(
        "flac", "m4a", "mp3", "ogg", "wav", "opus", "aac", "alac", "ape", "wma",
    )

    private val artistSplitRegex = Regex("""^(.+?)(?:\s+[-–—:：]\s*|\s*[-–—:：]\s+)(.+)$""")
    private val compactKnownArtistRegex = Regex("""^(ヨルシカ|夜鹿|yorushika|n-buna|nabuna|suis)[-–—:：](.+)$""", RegexOption.IGNORE_CASE)
    private val trailingNoiseRegex = Regex("""\s*[\[（(【]\s*(?:\d{5,}|BV[0-9A-Za-z]{10})\s*[\]）)】]\s*$""", RegexOption.IGNORE_CASE)
    private val trailingMvTagRegex = Regex("""[_\s-]+(?:EG|MV|Official\s*MV|Official\s*Video)\s*$""", RegexOption.IGNORE_CASE)
    private val audioExtRegex = Regex("""\.(?:flac|m4a|mp3|ogg|wav|opus|aac|alac|ape|wma)$""", RegexOption.IGNORE_CASE)

    fun isSupportedAudioFile(name: String): Boolean {
        val ext = name.substringAfterLast('.', "").lowercase(Locale.ROOT)
        return ext in SUPPORTED_EXTENSIONS
    }

    /** Natural numeric-aware case-insensitive comparator matching desktop `localeCompare({numeric:true})`. */
    fun naturalCompare(a: String, b: String): Int {
        val sa = Normalizer.normalize(a, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
        val sb = Normalizer.normalize(b, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
        var ia = 0
        var ib = 0
        while (ia < sa.length && ib < sb.length) {
            val ca = sa[ia]
            val cb = sb[ib]
            if (ca.isDigit() && cb.isDigit()) {
                var ea = ia
                while (ea < sa.length && sa[ea].isDigit()) ea++
                var eb = ib
                while (eb < sb.length && sb[eb].isDigit()) eb++
                val na = sa.substring(ia, ea).trimStart('0')
                val nb = sb.substring(ib, eb).trimStart('0')
                if (na.length != nb.length) return na.length.compareTo(nb.length)
                val cmp = na.compareTo(nb)
                if (cmp != 0) return cmp
                // Tie-break by raw digit length (e.g. "01" before "1")
                val rawLenCmp = (ea - ia).compareTo(eb - ib)
                if (rawLenCmp != 0) return rawLenCmp
                ia = ea
                ib = eb
            } else {
                if (ca != cb) return ca.compareTo(cb)
                ia++
                ib++
            }
        }
        return sa.length.compareTo(sb.length)
    }

    /**
     * Extract display title & artist from an imported filename (mirrors desktop `recordingName` + `defaultArtistPrefix`).
     * Preserves legitimate numeric titles (`451`, `5/6`, `8/31`) and dots without audio extension (`Dr. Pepper`).
     */
    fun parseArtistAndTitle(fileName: String, defaultArtistPrefix: String): Pair<String, String> {
        val trimmed = fileName.trim()
        val withoutExt = (if (audioExtRegex.containsMatchIn(trimmed)) audioExtRegex.replace(trimmed, "") else trimmed).trim()
        val cleanedDisplay = trailingMvTagRegex.replace(trailingNoiseRegex.replace(withoutExt, ""), "").trim().ifEmpty { withoutExt }
        val base = LibraryTools.removeTrackNumber(cleanedDisplay)
        val defaultArtist = defaultArtistPrefix.trim().ifEmpty { "ヨルシカ" }

        val pair = artistSplitRegex.matchEntire(base) ?: compactKnownArtistRegex.matchEntire(base)
        if (pair != null) {
            val parsedArtist = pair.groupValues[1].trim()
            val parsedTitle = LibraryTools.removeTrackNumber(pair.groupValues[2].trim())
            if (parsedArtist.isNotEmpty() && !parsedArtist.all { it.isDigit() } && parsedTitle.isNotEmpty()) {
                return parsedArtist to parsedTitle
            }
        }
        return defaultArtist to base.ifEmpty { cleanedDisplay }
    }
}

data class HomeCarouselSlide(
    val id: String,
    val title: String,
    val subtitle: String,
    val coverKey: String? = null,
    val imageUri: String = "",
    val remoteUrl: String = "",
    val releaseId: String? = null,
    val isOfficial: Boolean = true,
)

object HomeCarouselTools {
    const val MAX_CUSTOM_COVERS = 20
    const val ROTATE_INTERVAL_MS = 7_000L

    val officialFeaturedReleaseIds: List<String> = listOf(
        "second-person", "magic-lantern", "creation", "plagiarism", "elma", "dakara-boku-wa", "makeinu", "natsukusa",
    )

    fun buildSlides(
        hiddenIds: Set<String>,
        customCovers: List<CustomHomeCover>,
        officialLabel: String,
        customLabelFormatter: (Int) -> String,
    ): List<HomeCarouselSlide> {
        val official = officialFeaturedReleaseIds.mapNotNull { id ->
            if (id in hiddenIds) return@mapNotNull null
            val rel = CatalogData.releases.firstOrNull { it.id == id } ?: return@mapNotNull null
            HomeCarouselSlide(
                id = "official:$id",
                title = rel.title,
                subtitle = "${rel.releaseDate} · $officialLabel",
                coverKey = rel.coverKey,
                remoteUrl = rel.coverUrl,
                releaseId = rel.id,
                isOfficial = true,
            )
        }
        val custom = customCovers.mapIndexed { idx, item ->
            HomeCarouselSlide(
                id = item.id,
                title = item.title.ifBlank { customLabelFormatter(idx + 1) },
                subtitle = "",
                imageUri = item.imageUri,
                isOfficial = false,
            )
        }
        return official + custom
    }

    fun moveCustomCover(list: List<CustomHomeCover>, id: String, delta: Int): List<CustomHomeCover> {
        val from = list.indexOfFirst { it.id == id }
        if (from == -1) return list
        val to = (from + delta).coerceIn(0, list.lastIndex)
        if (from == to) return list
        val mutable = list.toMutableList()
        val item = mutable.removeAt(from)
        mutable.add(to, item)
        return mutable
    }
}

data class WechatQrPayload(val uuid: String, val imageBase64: String)

data class WechatPollPayload(val statusCode: Int, val code: String)

object WechatQrParser {
    private val uuidRegex = Regex("""^[A-Za-z0-9_=-]{1,200}$""")
    private val base64Regex = Regex("""^[A-Za-z0-9+/]+={0,2}$""")
    private val errcodeJsRegex = Regex("""(?:window\.)?wx_errcode\s*=\s*(\d+)""")
    private val codeJsRegex = Regex("""(?:window\.)?wx_code\s*=\s*['"]([A-Za-z0-9_-]{1,512})['"]""")
    private val codeSafeRegex = Regex("""^[A-Za-z0-9_-]{1,512}$""")

    /** Strictly parses WeChat poll text (JSON or JS assignment) without ever executing JavaScript. */
    fun parsePoll(rawBody: String): WechatPollPayload {
        val trimmed = rawBody.trim()
        if (trimmed.startsWith("{")) {
            val status = Regex(""""(?:wx_errcode|errcode)"\s*:\s*"?(\d+)"?""").find(trimmed)?.groupValues?.get(1)?.toIntOrNull() ?: -1
            val code = Regex(""""wx_code"\s*:\s*"([^"]*)"""").find(trimmed)?.groupValues?.get(1).orEmpty()
            return WechatPollPayload(status, if (codeSafeRegex.matches(code)) code else "")
        }
        val status = errcodeJsRegex.find(trimmed)?.groupValues?.get(1)?.toIntOrNull() ?: -1
        val code = codeJsRegex.find(trimmed)?.groupValues?.get(1).orEmpty()
        return WechatPollPayload(status, if (codeSafeRegex.matches(code)) code else "")
    }

    /** Strictly validates WeChat QR payload (UUID + PNG/JPEG base64, max 500 KB). */
    fun parseQrJson(rawJson: String): WechatQrPayload? {
        val uuid = Regex(""""uuid"\s*:\s*"([^"]+)"""").find(rawJson)?.groupValues?.get(1) ?: return null
        val b64 = Regex(""""qrcodebase64"\s*:\s*"([^"]+)"""").find(rawJson)?.groupValues?.get(1) ?: return null
        if (!uuidRegex.matches(uuid) || b64.length > 500_000 || !base64Regex.matches(b64)) return null
        if (!b64.startsWith("/9j/") && !b64.startsWith("iVBORw0KGgo")) return null
        return WechatQrPayload(uuid = uuid, imageBase64 = b64)
    }

    fun toQrLoginStatus(poll: WechatPollPayload): QrLoginStatus = when (poll.statusCode) {
        408 -> QrLoginStatus.WAITING_SCAN
        404 -> QrLoginStatus.SCANNED_CONFIRM
        402, 403 -> QrLoginStatus.EXPIRED
        405 -> if (poll.code.isNotEmpty()) QrLoginStatus.CONFIRMED else QrLoginStatus.ERROR
        else -> QrLoginStatus.ERROR
    }
}

object OnlineTrackMatcher {
    private val punctRegex = Regex("""[\s\p{P}\p{S}]+""")
    private val artistSplitRegex = Regex("""\s*[/／、&,，×]\s*""")
    private val pianoRegex = Regex("""(?:\bpiano\b|ピアノ|钢琴|鋼琴)""", RegexOption.IGNORE_CASE)
    private val gameRegex = Regex("""(?:game\s*(?:ver(?:sion)?\.?|edit)|ゲーム版|游戏版|遊戲版)""", RegexOption.IGNORE_CASE)
    private val editionPatterns = listOf(
        Regex("""\blive\b|ライブ|现场|現場""", RegexOption.IGNORE_CASE),
        Regex("""\bremix\b|混音""", RegexOption.IGNORE_CASE),
        Regex("""\bacoustic\b|アコースティック|不插电""", RegexOption.IGNORE_CASE),
        Regex("""\b(?:instrumental|inst|karaoke)\b|伴奏|纯音乐|純音樂|純音楽|カラオケ|オフ[・\s-]*ボーカル|off[\s-]*vocal""", RegexOption.IGNORE_CASE),
        Regex("""\bcover\b|翻唱|カバー|翻彈|翻弹""", RegexOption.IGNORE_CASE),
        Regex("""\b(?:remaster(?:ed)?|re[ -]?record(?:ed|ing)?|edit)\b|重录|重錄|再録|再录""", RegexOption.IGNORE_CASE),
    )
    private val shortEdit = Regex("""\btv[\s.-]*(?:ver(?:sion)?\b|size\b|edit\b)|\bshort[\s.-]*(?:ver(?:sion)?\b|edit\b)|电视版|動畫版""", RegexOption.IGNORE_CASE)
    private val instrumental = editionPatterns[3]
    private val narration = Regex("""^(.+?)\s*\((?:narr(?:ation)?\.?|旁白|ナレーション)(?:\s*:\s*|\s+)([^()]+)\)$""", RegexOption.IGNORE_CASE)
    private val bilingual = Regex("""^([^()]*[^\x00-\x7F][^()]*)\s*\(([A-Za-z][A-Za-z0-9 .'-]*)\)$""")

    private fun narrator(title: String) = narration.matchEntire(Normalizer.normalize(title.trim(), Normalizer.Form.NFKC))
        ?.destructured?.let { (song, person) -> song.trim() to person.trim() }

    private fun sameCredit(a: String, b: String): Boolean {
        if (canonicalArtist(a) == canonicalArtist(b)) return true
        val left = bilingual.matchEntire(a.trim())?.groupValues?.get(1)
        val right = bilingual.matchEntire(b.trim())?.groupValues?.get(1)
        // A bilingual label may match the plain name, never a different bilingual label.
        return (left == null) != (right == null) && canonicalArtist(left ?: a) == canonicalArtist(right ?: b)
    }

    private fun narratedMatch(track: OnlineTrack, wanted: Pair<String, String>, artist: String, album: String): Boolean {
        val (song, person) = wanted
        val leads = artistSplitRegex.split(artist).filter { it.isNotBlank() && !sameCredit(it, person) }
        val credits = artistSplitRegex.split(track.artist).filter(String::isNotBlank)
        if (leads.isEmpty() || !leads.all { lead -> credits.any { sameCredit(lead, it) } }) return false
        if (credits.any { name -> !sameCredit(name, person) && leads.none { sameCredit(it, name) } }) return false
        fun albums(name: String): Set<String> {
            val raw = Normalizer.normalize(name.trim(), Normalizer.Form.NFKC)
            return (bilingual.matchEntire(raw)?.groupValues ?: listOf(raw)).map(::key).filter(String::isNotEmpty).toSet()
        }
        val sameAlbum = albums(album).intersect(albums(track.album)).isNotEmpty()
        if (!sameAlbum && album.isNotBlank() && track.album.isNotBlank()) return false
        val actual = narrator(track.title)
        return if (actual != null) key(actual.first) == key(song) && sameCredit(actual.second, person)
        else sameAlbum && key(track.title) == key(song) && credits.any { sameCredit(it, person) }
    }

    private val compilationRegex = Regex("""精选|精選|best|greatest|compilation""", RegexOption.IGNORE_CASE)
    private val featRegex = Regex("""^(.+?)\s*[(\[（]?(?:feat\.?|ft\.?)\s+([^)）\]]+)[)\]）]?$""", RegexOption.IGNORE_CASE)

    private const val UNRAVEL = "unravel (n-buna from ヨルシカ Remix Exhibition edit)"
    private const val ASH = "ASH feat. Vaundy (n-buna from ヨルシカ Remix)"
    private const val POPS = "ポップス"
    private const val QQ_ALBUM = "だから僕は音楽を辞めた"
    private val qqTitleMap = mapOf(
        "8/31" to "8I31",
        "7/13" to "7I13",
        "5/6" to "5I6",
        "4/10" to "4I10",
        "詩書きとコーヒー" to "诗书きとコーヒー",
    )

    private fun key(value: String): String =
        punctRegex.replace(Normalizer.normalize(value, Normalizer.Form.NFKC).lowercase(Locale.ROOT), "")

    fun canonicalArtist(value: String): String {
        val n = key(value)
        if (n == "ナブナ") return "nbuna"
        if (n == "tsubakifactory") return "つばきファクトリー"
        if (n == "creephyp") return "クリープハイプ"
        if (n in setOf("yorushika", "夜鹿", "ヨルシカ")) return "ヨルシカ"
        if (n in setOf("suis", "suisfromヨルシカ", "suisfromyorushika")) return "suis"
        if (n in setOf("初音未来", "初音未來", "初音ミク", "hatsunemiku")) return "初音ミク"
        if (n == key("TK from 凛として時雨") || n == key("TK from 凛冽时雨")) return key("TK from 凛として時雨")
        return n
    }

    fun splitArtists(value: String): List<String> =
        artistSplitRegex.split(value).map(::canonicalArtist).filter { it.isNotEmpty() }

    fun editionTitleMatches(actual: String, album: String, wanted: String): Boolean {
        val ka = key(actual)
        val kw = key(wanted)
        if (ka == kw) return true
        if (CatalogData.sameSongTitle(actual, wanted)) return true
        if (key(album) == key(QQ_ALBUM) && qqTitleMap.any { (orig, alias) -> kw == key(orig) && ka == key(alias) }) return true
        if (kw == key(POPS) && ka == key("ポップス (Prod. n-buna from ヨルシカ)")) return true
        if (kw == key(ASH) && ka == key("ASH (n-buna from ヨルシカ Remix)")) return true
        return kw == key(UNRAVEL) && ka == "unravel" && key(album) == key(UNRAVEL)
    }

    fun isUnwantedEdition(actualTitle: String, actualAlbum: String, wantedTitle: String, albumHint: String = ""): Boolean {
        val actualCombined = Normalizer.normalize("$actualTitle $actualAlbum", Normalizer.Form.NFKC)
        val wantedCombined = Normalizer.normalize("$wantedTitle $albumHint", Normalizer.Form.NFKC)
        if (shortEdit.containsMatchIn(actualCombined) != shortEdit.containsMatchIn(wantedCombined)) return true
        if (pianoRegex.containsMatchIn(actualCombined) && !pianoRegex.containsMatchIn(wantedCombined)) return true
        if (gameRegex.containsMatchIn(actualTitle) && !gameRegex.containsMatchIn(wantedTitle)) return true
        for (pattern in editionPatterns) {
            if (pattern.containsMatchIn(actualCombined) != pattern.containsMatchIn(if (pattern == instrumental) wantedCombined else wantedTitle)) return true
        }
        return false
    }

    /** Rejects 30s preview clips or >55s duration mismatches (e.g. TV-size / medleys) when expected full duration > 45s. */
    fun isDurationCompatible(actualDurationMs: Long, expectedDurationMs: Long): Boolean {
        if (expectedDurationMs <= 45_000L || actualDurationMs <= 0L) return true
        if (actualDurationMs <= 45_000L && expectedDurationMs >= 90_000L) return false
        return kotlin.math.abs(actualDurationMs - expectedDurationMs) <= 55_000L
    }

    /** Explicitly detects 30-second trial/preview streams (E13). */
    fun isTrialStream(
        returnedDurationMs: Long,
        expectedDurationMs: Long,
        hasFreeTrialInfo: Boolean = false,
        isExplicitTryFlag: Boolean = false,
    ): Boolean {
        if (hasFreeTrialInfo || isExplicitTryFlag) return true
        if (returnedDurationMs in 1L..45_000L && expectedDurationMs >= 90_000L) return true
        return false
    }

    /** Builds ordered search queries: canonical + artist -> QQ special alias -> catalog aliases -> bare title. */
    fun buildSearchQueries(title: String, artist: String, platform: OnlinePlatform): List<String> {
        val cleanTitle = title.trim()
        val cleanArtist = artist.trim()
        val out = LinkedHashSet<String>()
        if ((platform == OnlinePlatform.QQ || (platform == OnlinePlatform.KUGOU && '/' in cleanTitle)) &&
            canonicalArtist(cleanArtist) == "ヨルシカ" && qqTitleMap.containsKey(cleanTitle)) {
            out += "${qqTitleMap[cleanTitle]} $cleanArtist"
        }
        when (key(cleanTitle)) {
            key(UNRAVEL) -> out += "unravel n-buna"
            key(ASH) -> out += "ASH Nulbarich"
            else -> out += if (cleanArtist.isNotEmpty()) "$cleanTitle $cleanArtist" else cleanTitle
        }
        narrator(cleanTitle)?.let { out += it.first }
        // Add verified catalog canonical Japanese title if the input was an alias (e.g. "Spring Thief" -> "春泥棒")
        val canonicalCatalog = CatalogData.releases
            .flatMap { it.tracks }
            .firstOrNull { CatalogData.sameSongTitle(it, cleanTitle) }
        if (canonicalCatalog != null && key(canonicalCatalog) != key(cleanTitle)) {
            out += if (cleanArtist.isNotEmpty()) "$canonicalCatalog $cleanArtist" else canonicalCatalog
        }
        if (cleanArtist.isNotEmpty()) {
            out += cleanTitle
        }
        return out.filter { it.isNotBlank() }
    }

    /**
     * Strict recovery candidate filter & ranker (mirrors desktop `recoveryTrackCandidates`):
     * rejects wrong artists, covers, piano versions, remixes, live/game edits, and duration mismatches.
     */
    fun recoveryTrackCandidates(
        tracks: List<OnlineTrack>,
        title: String,
        artist: String,
        albumHint: String = "",
        expectedDurationMs: Long = 0L,
    ): List<OnlineTrack> {
        val wantedArtists = splitArtists(artist)
        if (wantedArtists.isEmpty()) return emptyList()
        val narrated = narrator(title)
        val editions = CatalogData.releases.filter { it.tracks.any { slot -> CatalogData.sameSongTitle(slot, title) } }
        val requested = if (albumHint.isBlank()) null else editions.singleOrNull {
            CatalogData.normalizeKey(albumHint) in CatalogData.albumKeys(it)
        }
        val scoped = requested != null && (requested.id.startsWith("band-advance-") ||
            editions.any { release -> VerifiedEnglishTitles.recordings[release.id]?.keys.orEmpty().any { CatalogData.sameSongTitle(it, title) } })
        val formalAlbums = editions
            .filter { it.tracks.size > 1 }
            .map { key(it.title) }
            .toSet()

        val seen = HashSet<String>()
        val filtered = tracks.filter { track ->
            if (!seen.add(track.id)) return@filter false
            if (!isDurationCompatible(track.durationMs, expectedDurationMs)) return@filter false
            if (scoped) {
                if (track.album.isBlank() || CatalogData.matchReleaseId(track.title, track.album, track.artist) != requested.id) return@filter false
                val aliases = VerifiedEnglishTitles.recordings[requested.id]?.entries
                    ?.firstOrNull { CatalogData.sameSongTitle(it.key, title) }?.value.orEmpty()
                if (aliases.any { key(it) == key(track.title) }) return@filter wantedArtists.all { it in splitArtists(track.artist) }
            }
            if (isUnwantedEdition(track.title, track.album, title, albumHint)) return@filter false
            if (narrated != null) return@filter narratedMatch(track, narrated, artist, albumHint)

            val actualArtists = splitArtists(track.artist)
            val directMatch = editionTitleMatches(track.title, track.album, title) &&
                wantedArtists.all { it in actualArtists }
            if (directMatch) return@filter true

            // Support `Title feat. Guest` when platform puts Guest into artist field
            val feat = featRegex.matchEntire(title) ?: return@filter false
            val baseTitle = feat.groupValues[1].trim()
            val featArtists = splitArtists(feat.groupValues[2])
            editionTitleMatches(track.title, track.album, baseTitle) &&
                wantedArtists.all { it in actualArtists } &&
                featArtists.all { it in actualArtists }
        }

        val wantedAlbumKey = key(albumHint)
        fun rank(track: OnlineTrack): Int {
            val ak = key(track.album)
            if (wantedAlbumKey.isNotEmpty() && ak == wantedAlbumKey) return 0
            if (ak in formalAlbums) return 1
            return if (compilationRegex.containsMatchIn(track.album)) 3 else 2
        }
        return filtered.sortedBy(::rank)
    }
}

sealed class OnlineLinkParseResult {
    data class Success(val link: SavedOnlineLink) : OnlineLinkParseResult()
    data class Failure(val reason: String) : OnlineLinkParseResult()
}

object OnlineLinkParser {
    private val bareBvRegex = Regex("""^BV[0-9A-Za-z]{10}$""")
    private val neteaseIdRegex = Regex("""^\d{1,20}$""")
    private val qqSongDetailRegex = Regex("""/songDetail/([a-zA-Z0-9]+)(?:\.html)?$""")
    private val qqMidRegex = Regex("""^[a-zA-Z0-9]{10,20}$""")
    private val biliPathRegex = Regex("""^/video/(BV[0-9A-Za-z]{10})/?$""")

    private fun parseQueryParams(query: String?): Map<String, String> {
        if (query.isNullOrBlank()) return emptyMap()
        return query.split('&').mapNotNull { pair ->
            val idx = pair.indexOf('=')
            if (idx <= 0) return@mapNotNull null
            val k = URLDecoder.decode(pair.substring(0, idx), "UTF-8")
            val v = URLDecoder.decode(pair.substring(idx + 1), "UTF-8")
            k to v
        }.toMap()
    }

    /** Exact port of desktop `src/shared/online-sources.ts` `parseSource(input)`. */
    fun parse(input: String, customTitle: String = ""): OnlineLinkParseResult {
        val value = input.trim()
        if (value.isEmpty()) return OnlineLinkParseResult.Failure("请输入完整歌曲链接或 B 站 BV 号")

        if (bareBvRegex.matches(value)) {
            val title = customTitle.trim().ifEmpty { value }
            return OnlineLinkParseResult.Success(
                SavedOnlineLink(
                    key = "bilibili:$value:1",
                    platform = OnlineLinkPlatform.BILIBILI,
                    remoteId = value,
                    url = "https://www.bilibili.com/video/$value",
                    title = title,
                    part = 1,
                ),
            )
        }

        val uri = runCatching { URI(value) }.getOrNull()
            ?: return OnlineLinkParseResult.Failure("请粘贴完整歌曲链接、B 站视频链接或 BV 号")
        val scheme = uri.scheme?.lowercase(Locale.ROOT)
        if (scheme !in setOf("http", "https") || !uri.userInfo.isNullOrEmpty() || uri.port != -1) {
            return OnlineLinkParseResult.Failure("不支持此链接格式")
        }
        val host = uri.host?.lowercase(Locale.ROOT).orEmpty()

        return when (host) {
            "music.163.com", "www.music.163.com" -> {
                val frag = uri.fragment.orEmpty()
                val (path, query) = if (frag.startsWith("/")) {
                    val qIdx = frag.indexOf('?')
                    if (qIdx >= 0) frag.substring(0, qIdx) to frag.substring(qIdx + 1) else frag to ""
                } else {
                    (uri.path.orEmpty()) to (uri.rawQuery.orEmpty())
                }
                val id = parseQueryParams(query)["id"].orEmpty()
                if (path !in setOf("/song", "/song/") || !neteaseIdRegex.matches(id)) {
                    OnlineLinkParseResult.Failure("请使用网易云单曲链接（暂不支持歌单）")
                } else {
                    OnlineLinkParseResult.Success(
                        SavedOnlineLink(
                            key = "netease:$id:1",
                            platform = OnlineLinkPlatform.NETEASE,
                            remoteId = id,
                            url = "https://music.163.com/#/song?id=$id",
                            title = customTitle.trim().ifEmpty { "NetEase #$id" },
                            part = 1,
                        ),
                    )
                }
            }

            "y.qq.com", "www.y.qq.com" -> {
                val pathMatch = qqSongDetailRegex.find(uri.path.orEmpty())?.groupValues?.get(1)
                val mid = pathMatch ?: parseQueryParams(uri.rawQuery)["songmid"].orEmpty()
                if (!qqMidRegex.matches(mid)) {
                    OnlineLinkParseResult.Failure("请使用 QQ 音乐包含 songmid 的完整单曲链接")
                } else {
                    OnlineLinkParseResult.Success(
                        SavedOnlineLink(
                            key = "qq:$mid:1",
                            platform = OnlineLinkPlatform.QQ,
                            remoteId = mid,
                            url = "https://y.qq.com/n/ryqq/songDetail/$mid",
                            title = customTitle.trim().ifEmpty { "QQ #$mid" },
                            part = 1,
                        ),
                    )
                }
            }

            "www.bilibili.com", "bilibili.com", "m.bilibili.com" -> {
                val bv = biliPathRegex.find(uri.path.orEmpty())?.groupValues?.get(1)
                    ?: return OnlineLinkParseResult.Failure("请使用包含 BV 号的完整视频链接")
                val partRaw = parseQueryParams(uri.rawQuery)["p"] ?: "1"
                val part = partRaw.toIntOrNull()
                if (part == null || part !in 1..10000) {
                    OnlineLinkParseResult.Failure("无效的视频分 P")
                } else {
                    OnlineLinkParseResult.Success(
                        SavedOnlineLink(
                            key = "bilibili:$bv:$part",
                            platform = OnlineLinkPlatform.BILIBILI,
                            remoteId = bv,
                            url = if (part > 1) "https://www.bilibili.com/video/$bv?p=$part" else "https://www.bilibili.com/video/$bv",
                            title = customTitle.trim().ifEmpty { if (part > 1) "$bv · P$part" else bv },
                            part = part,
                        ),
                    )
                }
            }

            else -> OnlineLinkParseResult.Failure("支持网易云、QQ 音乐单曲和 B 站视频完整链接；短链接请先展开")
        }
    }
}
