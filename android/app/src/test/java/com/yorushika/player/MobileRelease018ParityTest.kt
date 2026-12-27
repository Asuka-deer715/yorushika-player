package com.yorushika.player

import com.yorushika.player.core.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MobileRelease018ParityTest {
    @Test
    fun recoveryRespectsReleaseAndRecordingCredits() {
        fun song(id: String, title: String, album: String, artist: String = "Yorushika") =
            OnlineTrack(id, OnlinePlatform.QQ, id, title, artist, album)
        val old = song("old", "ヒッチコック", "負け犬にアンコールはいらない")
        val new = song("new", "Hitchcock (Re-Recording)", "Second Person")
        val rows = listOf(old, new, new.copy(id = "wrong", album = old.album))
        assertEquals(listOf(new), OnlineTrackMatcher.recoveryTrackCandidates(rows, "ヒッチコック", "ヨルシカ", "二人称"))
        assertEquals(listOf(old), OnlineTrackMatcher.recoveryTrackCandidates(rows, "ヒッチコック", "ヨルシカ", old.album))
        val artist = "田小娟 (SOYEON) / 기안84"
        val title = "퇴사할게여 (Narr. 기안84)"
        val a = song("a", "퇴사할게여", "끝내주는 인생 (What a Wonderful Life)", "田小娟、기안84")
        val b = song("b", title, "끝내주는 인생", "田小娟")
        val candidates = listOf(a, b, a.copy(id = "c", album = ""), a.copy(id = "d", artist = b.artist),
            b.copy(id = "e", artist = "田小娟 (AnotherSinger)"), b.copy(id = "f", title = "퇴사할게여 (Narr. Other)"))
        assertEquals(listOf(a, b), OnlineTrackMatcher.recoveryTrackCandidates(candidates, title, artist, a.album))
        assertEquals(a.title, OnlineTrackMatcher.buildSearchQueries(title, artist, OnlinePlatform.NETEASE)[1])
        assertEquals("8I31 ヨルシカ", OnlineTrackMatcher.buildSearchQueries("8/31", "ヨルシカ", OnlinePlatform.KUGOU).first())
        for (suffix in listOf("伴奏", "純音楽", "カラオケ", "ＩＮＳＴＲＵＭＥＮＴＡＬ", "オフ・ボーカル", "TV Size", "Short ver.")) {
            val version = song("mix", "Demo", "Album $suffix")
            assertTrue(OnlineTrackMatcher.recoveryTrackCandidates(listOf(version), "Demo", "Yorushika", "Album").isEmpty())
            assertEquals(listOf(version), OnlineTrackMatcher.recoveryTrackCandidates(listOf(version), "Demo", "Yorushika", version.album))
        }
    }

    @Test
    fun verifiedEnglishAlbumAndTrackAliasesResolveToTheirEdition() {
        var count = 0
        for ((releaseId, data) in VerifiedEnglishTitles.albums) {
            val artist = if (releaseId in setOf("tsuki-wo-aruiteiru", "hana-to-mizuame", "curtain-call")) "n-buna" else "Yorushika"
            for ((track, aliases) in data.tracks) {
                count++
                for (album in data.albums) {
                    for (alias in aliases) {
                        assertEquals(releaseId, CatalogData.matchReleaseId(alias, album, artist))
                        if (alias.contains("(Re-Recording)", ignoreCase = true)) {
                            assertFalse(CatalogData.sameSongTitle(alias, track))
                        } else {
                            assertTrue(CatalogData.sameSongTitle(alias, track))
                        }
                    }
                }
            }
        }
        assertEquals(154, count)
    }

    @Test
    fun reRecordingAliasesStayScopedToTheirPublishedAlbum() {
        assertFalse(CatalogData.sameSongTitle("Hitchcock (Re-Recording)", "ヒッチコック"))
        assertFalse(CatalogData.sameSongTitle("Bomber (Re-Recording)", "爆弾魔"))
        assertEquals("second-person", CatalogData.matchReleaseId("Hitchcock (Re-Recording)", "Second Person", "Yorushika"))
        assertEquals("magic-lantern", CatalogData.matchReleaseId("Fireworks of shoes (Re-Recording)", "Magic Lantern", "Yorushika"))
        assertEquals("plagiarism", CatalogData.matchReleaseId("Bomber (Re-Recording)", "Plagiarism", "Yorushika"))
        assertEquals(null, CatalogData.matchReleaseId("Bomber (Re-Recording)", "Second Person", "Yorushika"))
    }

    @Test
    fun verifiedSinglesAreSearchableWithoutChangingStoredJapaneseTitles() {
        assertTrue(CatalogData.sameSongTitle("Only Sorrow", "憂一乗"))
        assertEquals("elma", CatalogData.matchReleaseId("Rain with Cappuccino"))
        assertEquals("suis-猫日", CatalogData.matchReleaseId("Catdays", artist = "suis"))
        assertEquals("collab-s-宇宙の季節", CatalogData.matchReleaseId("Uchu No Kisetsu", artist = "suis"))
    }

    @Test
    fun editionsAndSearchRespectCreditsAndKeepPreviewsShort() {
        assertEquals(null, CatalogData.matchReleaseId("Hitchcock"))
        assertEquals(null, CatalogData.matchReleaseId("春泥棒 (伴奏)", "創作", "Yorushika"))
        assertEquals(null, CatalogData.matchReleaseId("春泥棒", "創作", "NotYorushika"))
        assertEquals(null, CatalogData.matchReleaseId("unravel", "unravel (n-buna from ヨルシカ Remix Exhibition edit)", "TK tribute"))
        assertEquals("dakara-boku-wa", CatalogData.matchReleaseId("8I31", "だから僕は音楽を辞めた", "夜鹿"))
        assertEquals("elma", CatalogData.matchReleaseId("エイミー (Eimy)", "エルマ", "夜鹿"))
        assertEquals(null, CatalogData.matchReleaseId("Robber And Bouquet", "Creation", "Other Artist"))
        assertEquals(null, CatalogData.matchReleaseId("Hitchcock (Live)", "Second Person", "Yorushika"))
        assertEquals("collab-band-unravel", CatalogData.matchReleaseId("unravel", "Tribute to Khaos", "Yorushika"))
        assertEquals("collab-n-unravel", CatalogData.matchReleaseId("unravel", "unravel (n-buna from ヨルシカ Remix) - Exhibition edit", "TK from 凛冽时雨"))
        assertEquals("band-advance-67", CatalogData.matchReleaseId("プレイシック", "プレイシック - Single"))
        assertEquals("second-person", CatalogData.matchReleaseId("プレイシック"))
        assertTrue(GlobalSearch.catalog("Tribute to Khaos").any { it.id == "collab-band-unravel" })
        assertEquals(46, GlobalSearch.catalog("Yorushika", full = true).count { it.category == ReleaseCategory.BAND })
        val local = (1..16).map { MediaTrack("$it", "Only Sorrow", uri = "content://$it") }
        assertEquals(8, GlobalSearch.local(local, "憂一乗", emptySet()).size)
        assertEquals(16, GlobalSearch.local(local, "憂一乗", emptySet(), full = true).size)
        assertEquals(listOf("夏 草", "n-buna"), GlobalSearch.history(listOf(" 夏　 草 ", "n-buna", "Ｎ－ＢＵＮＡ", "", "x".repeat(201))))
        assertEquals(8, GlobalSearch.history((1..12).map { "$it" }).size)
    }

    @Test
    fun automaticLyricsPreserveImportedOffsetsAndAdjustedOriginal() {
        val initial = LyricsData("song", offsetMs = -500).fillMissing(OnlineTrackLyrics(lrc = "[00:01]A"))
        val adjusted = LyricTiming.shift(initial, 0, 500)
        val enriched = adjusted.fillMissing(OnlineTrackLyrics("[00:01]A", "[00:01]B"))
        assertEquals(-500L, enriched.offsetMs)
        assertEquals(1500L, enriched.lines.single().timeMs)
        assertEquals(adjusted.rawLrc, enriched.rawLrc)
        assertEquals("B", enriched.translationLines.single().text)
    }

    @Test
    fun allWordFormatsShiftAndRoundTripWithAlignedTranslation() {
        val formats = listOf("[2000,500](2000,250,0)A(2250,250,0)B", "[2000,500]<0,250,0>A<250,250,0>B",
            "[2000,500]A(2000,250)B(2250,250)", "[00:02.00]<00:02.00>A<00:02.25>B<00:02.50>")
        for (raw in formats) {
            val data = LyricsData("id", offsetMs = 250, lines = LyricsParser.parse("[00:01]X\n$raw\n[00:03]Y"),
                translationLines = LyricsParser.parse("[00:01]x\n[00:02.1]y"))
            val shifted = LyricTiming.shift(data, 1, 500)
            assertEquals("AB", shifted.lines[1].text)
            assertEquals(listOf(2500L, 2750L), shifted.lines[1].words.map { it.startMs })
            assertEquals(2600L, shifted.translationLines[1].timeMs)
            assertEquals(3500L, shifted.lines[2].timeMs)
            assertEquals(shifted.lines, LyricsParser.parse(shifted.rawLrc))
            assertTrue(LyricTiming.lrc(shifted.lines, shifted.offsetMs).contains("[00:02.250]AB"))
            assertEquals(1100L, LyricTiming.shift(data, 1, -5000).lines[1].timeMs)
        }
    }

    @Test
    fun playlistLinksSelectTheirProviderWithoutAcceptingForeignHosts() {
        assertEquals("1234", PlaylistInput.parse("https://music.163.com/#/playlist?id=1234", OnlinePlatform.QQ)?.id)
        assertEquals(OnlinePlatform.QQ, PlaylistInput.parse("https://y.qq.com/n/ryqq/playlist/12345", OnlinePlatform.NETEASE)?.platform)
        assertEquals("ab12cd", PlaylistInput.parse("https://www.kugou.com/collection/ab12cd", OnlinePlatform.QQ)?.id)
        assertEquals(null, PlaylistInput.parse("https://y.qq.com.example.org/playlist/12345", OnlinePlatform.QQ))
        assertEquals(null, PlaylistInput.parse("https://music.163.com/song?id=12345", OnlinePlatform.NETEASE))
    }
}
