package com.yorushika.player

import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.CollectionScope
import com.yorushika.player.core.FileStateFilter
import com.yorushika.player.core.GlobalSearch
import com.yorushika.player.core.GreetingSlot
import com.yorushika.player.core.HomeTools
import com.yorushika.player.core.LibrarySortMode
import com.yorushika.player.core.LibraryTools
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlineTrack
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class LibraryToolsTest {

    private fun t(id: String, title: String, artist: String = "ヨルシカ", plays: Int = 0, liked: Boolean = false, uri: String = "content://$id") =
        MediaTrack(id = id, title = title, artist = artist, uri = uri, playCount = plays, liked = liked)

    @Test
    fun collectionTotalsMatchDesktop114And215() {
        val band = LibraryTools.collectionProgress(emptyList(), CollectionScope.BAND, emptySet())
        val all = LibraryTools.collectionProgress(emptyList(), CollectionScope.ALL, emptySet())
        assertEquals(114, band.total)
        assertEquals(215, all.total)
        assertEquals(0, band.collected)
        assertEquals(114, band.remaining)
        assertEquals(0, band.percent)
        assertTrue(band.missingByRelease.isNotEmpty())
    }

    @Test
    fun collectionCountsLocalDedupAndIgnoresMissingAndOnline() {
        val tracks = listOf(
            t("a", "春泥棒"),
            t("b", "02 - Spring Thief"),
            t("c", "ただ君に晴れ"),
            t("d", "雨とカプチーノ", uri = "online://netease/1"),
        )
        val p = LibraryTools.collectionProgress(tracks, CollectionScope.BAND, emptySet())
        assertEquals(2, p.collected)
        val missingC = LibraryTools.collectionProgress(tracks, CollectionScope.BAND, setOf("c"))
        assertEquals(1, missingC.collected)
        val creation = p.missingByRelease.firstOrNull { it.releaseId == "creation" }
        assertFalse(creation?.tracks?.contains("春泥棒") ?: false)
    }

    @Test
    fun trackNumberCleanupAndSortFilter() {
        assertEquals("Robber And Bouquet", LibraryTools.removeTrackNumber("01 - Robber And Bouquet"))
        assertEquals("春泥棒", LibraryTools.cleanImportedTitle("03.春泥棒.flac"))
        assertEquals("5/6", LibraryTools.cleanImportedTitle("5/6.flac"))
        assertEquals("451", LibraryTools.cleanImportedTitle("451.mp3"))
        assertEquals("夜行", LibraryTools.cleanImportedTitle("夜行.m4a"))

        val tracks = listOf(t("1", "Banana", plays = 1), t("2", "apple", plays = 9, liked = true), t("3", "Cherry", plays = 9))
        val byName = LibraryTools.filterAndSort(tracks, "", false, FileStateFilter.ALL, emptySet(), LibrarySortMode.NAME)
        assertEquals(listOf("2", "1", "3"), byName.map { it.id })
        val byPlays = LibraryTools.filterAndSort(tracks, "", false, FileStateFilter.ALL, emptySet(), LibrarySortMode.PLAYS)
        assertEquals(listOf("2", "3", "1"), byPlays.map { it.id })
        val missingOnly = LibraryTools.filterAndSort(tracks, "", false, FileStateFilter.MISSING, setOf("3"), LibrarySortMode.DEFAULT)
        assertEquals(listOf("3"), missingOnly.map { it.id })
        val okOnly = LibraryTools.filterAndSort(tracks, "", true, FileStateFilter.OK, setOf("3"), LibrarySortMode.DEFAULT)
        assertEquals(listOf("2"), okOnly.map { it.id })
    }

    @Test
    fun globalSearchLocalCapMissingFlagCatalogAndOnlineMerge() {
        val many = (1..20).map { t("x$it", "春泥棒 Live $it") }
        val hits = GlobalSearch.local(many, "春泥棒", setOf("x2"))
        assertEquals(GlobalSearch.LOCAL_LIMIT, hits.size)
        assertTrue(hits.first { it.track.id == "x2" }.missing)
        assertTrue(GlobalSearch.local(listOf(t("e", "Spring Thief")), "春泥棒", emptySet()).isNotEmpty())
        assertTrue(GlobalSearch.local(emptyList(), "  ", emptySet()).isEmpty())
        assertTrue(GlobalSearch.catalog("春泥棒").any { it.id == "creation" })
        assertTrue(GlobalSearch.catalog("蓝二乘").isNotEmpty())

        fun o(id: String) = OnlineTrack(id, OnlinePlatform.NETEASE, id, "t$id", "a")
        val merged = GlobalSearch.mergeOnline(listOf((1..8).map { o("n$it") }, (5..20).map { o("n$it") }))
        assertEquals(GlobalSearch.ONLINE_LIMIT, merged.size)
        assertEquals(merged.size, merged.map { it.id }.toSet().size)
    }

    @Test
    fun greetingDateQuoteAndI18nCompleteInFourLanguages() {
        assertEquals(GreetingSlot.LATE_NIGHT, HomeTools.greetingSlot(4))
        assertEquals(GreetingSlot.MORNING, HomeTools.greetingSlot(5))
        assertEquals(GreetingSlot.MORNING, HomeTools.greetingSlot(10))
        assertEquals(GreetingSlot.NOON, HomeTools.greetingSlot(11))
        assertEquals(GreetingSlot.AFTERNOON, HomeTools.greetingSlot(14))
        assertEquals(GreetingSlot.EVENING, HomeTools.greetingSlot(18))
        assertEquals(GreetingSlot.EVENING, HomeTools.greetingSlot(23))
        assertEquals(0, HomeTools.nextQuoteIndex(0, 1))
        assertEquals(1, HomeTools.nextQuoteIndex(0, 3))
        assertEquals(0, HomeTools.nextQuoteIndex(2, 3))
        assertEquals("03:15", HomeTools.formatQuoteTime(195_000L))

        val d = LocalDate.of(2026, 12, 19)
        assertEquals("12月19日 星期六", HomeTools.formatDate(d, AppLanguage.ZH_CN))
        assertEquals("Saturday, December 19", HomeTools.formatDate(d, AppLanguage.EN))

        for (lang in AppLanguage.entries) {
            val s = AppStringsCatalog.forLanguage(lang)
            listOf(
                s.greetingLateNight, s.greetingMorning, s.greetingNoon, s.greetingAfternoon, s.greetingEvening,
                s.sortDefault, s.sortName, s.sortPlays, s.fileFilterMissing, s.recheckFiles, s.fileInfoTitle,
                s.collectionTitle, s.collectionScopeBand, s.collectionScopeAll, s.searchTitle, s.searchPlaceholder,
                s.searchLocalSection, s.searchOnlineSection, s.nowPlayingBadge, s.quoteNext,
            ).forEach { assertTrue(it.isNotBlank()) }
            assertTrue(s.collectionProgressLine(1, 2, 1).contains("1"))
            assertTrue(s.missingFilesBanner(3).contains("3"))
        }
        val en = AppStringsCatalog.forLanguage(AppLanguage.EN)
        val sample = listOf(
            en.greetingMorning, en.sortPlays, en.fileFilterMissing, en.recheckFiles, en.fileInfoTitle, en.collectionTitle,
            en.collectionProgressLine(1, 2, 1), en.searchPlaceholder, en.searchEmptyHint, en.removeConfirmBody(2), en.batchSelectedCount(2),
        ).joinToString(" ")
        assertFalse(Regex("[\\u3040-\\u30ff\\u4e00-\\u9fff]").containsMatchIn(sample))
    }
}
