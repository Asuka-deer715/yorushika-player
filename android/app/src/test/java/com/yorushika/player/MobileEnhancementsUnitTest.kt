package com.yorushika.player

import com.yorushika.player.core.CreativeState
import com.yorushika.player.core.LyricLine
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.playback.resolveFloatingLyricSnapshot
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
            translationLines = listOf(LyricLine(1_500L, "被生命所厌恶")),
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
    fun prunedThemePresetsAreHiddenAndNormalizeToPaperLight() {
        val visibleLocked = ThemePreset.visibleEntries(theme451Unlocked = false)
        assertFalse(ThemePreset.RAIN_CAPPUCCINO in visibleLocked)
        assertFalse(ThemePreset.MANUSCRIPT in visibleLocked)
        assertFalse(ThemePreset.MAKEINU in visibleLocked)
        assertFalse(ThemePreset.FIRE_451 in visibleLocked)
        assertTrue(ThemePreset.PAPER_LIGHT in visibleLocked)
        assertEquals(5, visibleLocked.size)

        val visibleUnlocked = ThemePreset.visibleEntries(theme451Unlocked = true)
        assertTrue(ThemePreset.FIRE_451 in visibleUnlocked)
        assertEquals(6, visibleUnlocked.size)

        assertEquals(ThemePreset.PAPER_LIGHT, ThemePreset.normalize(ThemePreset.RAIN_CAPPUCCINO))
        assertEquals(ThemePreset.PAPER_LIGHT, ThemePreset.normalize(ThemePreset.MANUSCRIPT))
        assertEquals(ThemePreset.PAPER_LIGHT, ThemePreset.normalize(ThemePreset.MAKEINU))
        assertEquals(ThemePreset.PAPER_LIGHT, ThemePreset.normalize(ThemePreset.FIRE_451, theme451Unlocked = false))
        assertEquals(ThemePreset.FIRE_451, ThemePreset.normalize(ThemePreset.FIRE_451, theme451Unlocked = true))
        assertEquals(ThemePreset.TSUKI, ThemePreset.normalize(ThemePreset.TSUKI))
    }
}
