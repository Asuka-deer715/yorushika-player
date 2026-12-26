package com.yorushika.player

import android.net.Uri
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.CreativeState
import com.yorushika.player.core.LyricLine
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.playback.resolveFloatingLyricSnapshot
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.playback.floatingLyricsWindowAlpha
import com.yorushika.player.ui.screens.OfflineRenderer
import com.yorushika.player.ui.screens.isNeteaseLoginUrl
import com.yorushika.player.ui.screens.limitCardExcerpt
import com.yorushika.player.ui.screens.lyricBlocks
import com.yorushika.player.ui.screens.Lyrics4UState
import com.yorushika.player.ui.screens.buildInkflowPayloadJson
import com.yorushika.player.ui.screens.buildLyrics4UStateJson
import com.yorushika.player.ui.screens.extractNeteaseEssentialCookie
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class MobileEnhancementsUnitTest {

    @Test
    fun localizedAppleListingMatchesOnlyTheSameEdition() = with(CatalogData) {
        val original = releases.single { it.id == "band-雲を抜け風下へ私だけ" }
        val apple = original.copy(id = "itunes-6817316270", title = "Beyond the Clouds, Only Me Downwind")
        assertTrue(original.matchesAppleEdition(apple))
        assertFalse(original.matchesAppleEdition(apple.copy(releaseDate = "2026-11-14")))
        assertFalse(original.matchesAppleEdition(apple.copy(tracks = listOf("unrelated track"))))
    }

    @Test
    fun creativeStateRoundTripsDesktopLyricsPreferences() {
        val original = CreativeState(
            desktopLyricsEnabled = true,
            desktopLyricsLocked = true,
            desktopLyricsShowTranslation = false,
            desktopLyricsYRatio = 0.42f,
        )
        val decoded = CreativeState.decode(original.encode())
        assertTrue(decoded.desktopLyricsEnabled)
        assertTrue(decoded.desktopLyricsLocked)
        assertFalse(decoded.desktopLyricsShowTranslation)
        assertEquals(0.42f, decoded.desktopLyricsYRatio, 0.001f)
    }

    @Test
    fun floatingLyricsSnapshotResolvesActiveLineAndTranslation() {
        val track = MediaTrack(id = "t1", title = "春泥棒", artist = "ヨルシカ", uri = "file:///a.mp3")
        val lyrics = LyricsData(
            trackId = "t1",
            lines = listOf(LyricLine(0L, "高架下"), LyricLine(5_000L, "春が来た")),
            translationLines = listOf(LyricLine(0L, "高架桥下"), LyricLine(5_000L, "春天来了")),
        )
        val disabledState = PlayerUiState(
            tracks = listOf(track),
            currentTrackId = "t1",
            positionMs = 5_500L,
            currentLyrics = lyrics,
            creative = CreativeState(desktopLyricsEnabled = false),
        )
        assertNull(resolveFloatingLyricSnapshot(disabledState))

        val enabledState = disabledState.copy(
            creative = CreativeState(
                desktopLyricsEnabled = true,
                desktopLyricsLocked = true,
                desktopLyricsShowTranslation = true,
                desktopLyricsYRatio = 0.2f,
            ),
        )
        val snap = resolveFloatingLyricSnapshot(enabledState)
        assertNotNull(snap)
        assertEquals("春が来た", snap!!.primaryText)
        assertEquals("春天来了", snap.translationText)
        assertTrue(snap.locked)

        val noTransState = enabledState.copy(
            creative = enabledState.creative.copy(desktopLyricsShowTranslation = false),
        )
        assertEquals("", resolveFloatingLyricSnapshot(noTransState)!!.translationText)
    }

    @Test
    fun inkflowPayloadJsonSerializesLyricsAndTheme() {
        val lyrics = LyricsData(
            trackId = "t-ink",
            lines = listOf(LyricLine(1_500L, "命に嫌われている")),
            translationLines = listOf(LyricLine(2_300L, "被生命所厌恶")),
            romajiLines = listOf(LyricLine(1_500L, "inochi ni kirawareteiru")),
            offsetMs = 500L,
        )
        val raw = buildInkflowPayloadJson(
            trackId = "t-ink",
            title = "春泥棒",
            artist = "ヨルシカ",
            durationMs = 240_000L,
            positionMs = 12_000L,
            isPlaying = true,
            lyrics = lyrics,
            bgHex = "#DFD7D2",
            surfaceHex = "#EBE4E0",
            textHex = "#24272C",
            mutedHex = "#665C5D",
            accentHex = "#8E4C5C",
            lineHex = "#B7A8A4",
        )
        val obj = JSONObject(raw)
        assertEquals("t-ink", obj.getString("trackId"))
        assertEquals(240_000L, obj.getLong("durationMs"))
        assertTrue(obj.getBoolean("isPlaying"))
        val tracks = obj.getJSONObject("lyrics").getJSONObject("tracks")
        assertEquals(1, tracks.getJSONArray("original").length())
        assertEquals(1.5, tracks.getJSONArray("original").getJSONObject(0).getDouble("time"), 0.001)
        assertEquals(1.5, tracks.getJSONArray("translation").getJSONObject(0).getDouble("time"), 0.001)
        assertEquals("被生命所厌恶", tracks.getJSONArray("translation").getJSONObject(0).getString("text"))
    }

    @Test
    fun lyrics4UStateJsonEnforcesPhotoTemplateRatioAndExtras() {
        val depthState = Lyrics4UState(
            template = "depth",
            ratio = "auto",
            font = "genryu",
            darkMode = "dark",
            blur = "heavy",
            depthX = 0.72f,
            title = "ただ君に晴れ",
            artist = "ヨルシカ",
            lyrics = "夜に浮かんでいた\n浮游在夜色里",
            parseMode = "bilingual",
            focusIndex = 0,
            resolution = 2160,
        )
        assertEquals(4, depthState.exportScale)
        val obj = JSONObject(buildLyrics4UStateJson(depthState))
        assertEquals("depth", obj.getString("template"))
        assertEquals("9:16", obj.getString("ratio"))
        assertEquals("heavy", obj.getJSONObject("blur").getString("depth"))
        assertEquals(0, obj.getJSONArray("focus").getInt(0))
        assertEquals("dark", obj.getJSONObject("dark").getString("depth"))
    }

    @Test
    fun neteaseWebCookieExtractionRequiresMusicU() {
        assertNull(extractNeteaseEssentialCookie("NMTID=abc; __csrf=xyz"))
        val extracted = extractNeteaseEssentialCookie("foo=1; MUSIC_U=token123; __csrf=c456; bar=2")
        assertNotNull(extracted)
        assertTrue(extracted!!.contains("MUSIC_U=token123"))
        assertTrue(extracted.contains("__csrf=c456"))
        assertFalse(extracted.contains("foo=1"))
    }

    @Test
    fun themesRemainAvailableAndPreserveSavedSelection() {
        val regular = ThemePreset.entries.filter { it != ThemePreset.FIRE_451 }
        assertEquals(regular, ThemePreset.visibleEntries(theme451Unlocked = false))
        assertEquals(ThemePreset.entries.toList(), ThemePreset.visibleEntries(theme451Unlocked = true))
        assertEquals(ThemePreset.RAIN_CAPPUCCINO, ThemePreset.DEFAULT)
        regular.forEach { assertEquals(it, ThemePreset.normalize(it)) }
        assertEquals(ThemePreset.RAIN_CAPPUCCINO, ThemePreset.normalize(ThemePreset.FIRE_451, false))
        assertEquals(ThemePreset.FIRE_451, ThemePreset.normalize(ThemePreset.FIRE_451, true))
    }

    @Test
    fun neteaseLoginAllowsOnlyOfficialHttpsHosts() {
        listOf("https://music.163.com", "https://y.music.163.com/m/login", "https://passport.163.com").forEach {
            assertTrue(it, isNeteaseLoginUrl(Uri.parse(it)))
        }
        listOf("https://evil163.com", "https://music.163.com.evil.example", "https://music.163.com@evil.example",
            "https://user@music.163.com", "http://music.163.com", "https://music.163.com:444", "file:///private").forEach {
            assertFalse(it, isNeteaseLoginUrl(Uri.parse(it)))
        }
    }

    @Test
    fun offlineRenderersOnlyServeBundledAssets() {
        val renderer = OfflineRenderer.CARD
        assertEquals(renderer.entry, renderer.assetFor(Uri.parse(renderer.entryUrl)))
        assertEquals("card-generator/lyrics4u.bundle.js", renderer.assetFor(Uri.parse("${OfflineRenderer.ORIGIN}/assets/card-generator/lyrics4u.bundle.js")))
        listOf("https://evil.example/assets/card-generator/index.html", "file:///android_asset/card-generator/index.html",
            "content://private/settings", "${OfflineRenderer.ORIGIN}/assets/../private", "${OfflineRenderer.ORIGIN}/assets/%2e%2e/private",
            "${OfflineRenderer.ORIGIN}/assets/scenes/inkflow.html", renderer.entryUrl + "?redirect=1").forEach {
            assertNull(it, renderer.assetFor(Uri.parse(it)))
        }
    }

    @Test
    fun offlineFontAssetsAreShippedWithTheRenderers() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        for ((font, resource) in mapOf(
            "fonts/gen_ryu_min_bold.otf" to R.font.gen_ryu_min_bold,
            "fonts/gen_wan_min_regular.otf" to R.font.gen_wan_min_regular,
        )) {
            val uri = Uri.parse("${OfflineRenderer.ORIGIN}/assets/$font")
            for (renderer in listOf(OfflineRenderer.CARD, OfflineRenderer.INKFLOW)) {
                assertEquals(font, renderer.assetFor(uri))
                assertEquals(resource, renderer.fontResFor(font))
                val obsolete = Uri.parse("${OfflineRenderer.ORIGIN}/assets/${font.replace(".otf", ".woff2")}")
                assertNull(renderer.assetFor(obsolete))
            }
            context.resources.openRawResource(resource).use { stream ->
                val header = ByteArray(4)
                assertEquals(4, stream.read(header))
                assertEquals("OTTO", header.toString(Charsets.US_ASCII))
            }
        }
        assertTrue(context.assets.open("fonts/OFL-1.1.txt").bufferedReader().use { it.readText() }.contains("SIL OPEN FONT LICENSE"))
    }

    @Test
    fun cardProgressUsesActualPlaybackTimeAndDuration() {
        val timed = Lyrics4UState(showProgress = true, positionMs = 125_000L, durationMs = 375_000L)
        val extras = JSONObject(buildLyrics4UStateJson(timed)).getJSONObject("extras")
        assertTrue(extras.getBoolean("progress"))
        assertEquals("02:05", extras.getString("cur"))
        assertEquals("06:15", extras.getString("dur"))
        val unknown = JSONObject(buildLyrics4UStateJson(timed.copy(durationMs = null))).getJSONObject("extras")
        assertFalse(unknown.getBoolean("progress"))
    }

    @Test
    fun cardDurationRequiresMeasuredPlaybackAndResetsBetweenTracks() {
        val first = MediaTrack(id = "first", title = "First", uri = "file:///first.mp3")
        val second = first.copy(id = "second", title = "Second")
        val player = PlayerController(InMemoryPlayerRepository(initialTracks = listOf(first, second)))
        player.playTrack(first.id)
        assertNull(player.state.value.measuredPlaybackDurationMs)
        player.syncPlaybackProgress(125_000L, 375_000L, true)
        assertEquals(375_000L, player.state.value.measuredPlaybackDurationMs)
        player.playTrack(second.id)
        assertNull(player.state.value.measuredPlaybackDurationMs)
    }

    @Test
    fun bilingualCardsPreserveUntranslatedLinesAndLimitExcerpt() {
        val text = "one\n一\n\ntwo\n\nthree\n三\n\nfour\n\nfive\n五\n\nsix\n六"
        val groups = lyricBlocks(limitCardExcerpt(text, "blocks"))
        assertEquals(5, groups.size)
        assertEquals("two" to "", groups[1])
        assertEquals("three" to "三", groups[2])
        assertEquals(5, limitCardExcerpt("1\n2\n3\n4\n5\n6", "single").lines().size)
    }

    @Test
    fun lockedOverlayUsesTouchThroughOpacity() {
        assertEquals(0.8f, floatingLyricsWindowAlpha(true, 0.8f), 0.001f)
        assertEquals(1f, floatingLyricsWindowAlpha(false, 0.8f), 0.001f)
    }
}
