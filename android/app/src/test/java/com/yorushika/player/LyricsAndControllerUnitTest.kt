package com.yorushika.player

import com.yorushika.player.core.CatalogData
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.playback.PlayerController
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LyricsAndControllerUnitTest {

    @Test
    fun lyricsParserHandlesTimestampsOffsetAndEnhancedLrc() {
        val raw = """
            [offset:500]
            [00:01.00][00:10.00]花に亡霊
            [00:04.50]<00:04.50>夏を<00:05.20>待つ
        """.trimIndent()
        val lines = LyricsParser.parse(raw)
        assertEquals(3, lines.size)
        assertEquals(1500L, lines[0].timeMs)
        assertEquals("花に亡霊", lines[0].text)
        assertEquals(5000L, lines[1].timeMs)
        assertEquals("夏を待つ", lines[1].text)
        assertEquals(10500L, lines[2].timeMs)

        assertEquals(0, LyricsParser.activeLineIndex(lines, 2000L))
        assertEquals(1, LyricsParser.activeLineIndex(lines, 6000L))
        assertEquals(2, LyricsParser.activeLineIndex(lines, 11000L))
        assertEquals("3:05", LyricsParser.formatTimestamp(185_000L))
    }

    @Test
    fun catalogMatchesYorushikaTracksToReleases() {
        assertEquals("creation", CatalogData.matchReleaseId("ヨルシカ - 春泥棒"))
        assertEquals("plagiarism", CatalogData.matchReleaseId("花に亡霊"))
        assertEquals("elma", CatalogData.matchReleaseId("ノーチラス"))
        assertEquals("magic-lantern", CatalogData.matchReleaseId("451"))
        assertNull(CatalogData.matchReleaseId("Unknown Track"))
    }

    @Test
    fun playerControllerPersistsTracksPlaylistsLyricsAndModes() {
        val repo = InMemoryPlayerRepository()
        val controller = PlayerController(repo)

        controller.importTracks(
            listOf(
                "ヨルシカ - 春泥棒.flac" to "content://media/1",
                "ヨルシカ - 花に亡霊.mp3" to "content://media/2",
            ),
        )
        assertEquals(2, controller.state.value.tracks.size)
        val firstId = controller.state.value.tracks[0].id
        val secondId = controller.state.value.tracks[1].id

        controller.playTrack(firstId)
        assertEquals(firstId, controller.state.value.currentTrackId)
        assertTrue(controller.state.value.isPlaying)

        controller.togglePlayPause()
        assertFalse(controller.state.value.isPlaying)

        controller.skipNext()
        assertEquals(secondId, controller.state.value.currentTrackId)
        assertTrue(controller.state.value.isPlaying)

        controller.importLyricsForCurrent("[00:02.00]もう忘れてしまったかな\n[00:08.00]夏の木陰に座ったまま")
        assertNotNull(controller.state.value.currentLyrics)
        assertEquals(2, controller.state.value.currentLyrics?.lines?.size)

        controller.adjustLyricsOffset(500L)
        assertEquals(500L, controller.state.value.currentLyrics?.offsetMs)

        controller.createPlaylist("雨天歌单", "梅雨季")
        val playlistId = controller.state.value.playlists.single().id
        controller.addTrackToPlaylist(playlistId, firstId)
        assertEquals(listOf(firstId), controller.state.value.playlists.single().trackIds)

        controller.cyclePlaybackMode()
        assertEquals(PlaybackMode.REPEAT_ONE, controller.state.value.playbackMode)

        controller.setThemePreset(ThemePreset.MOONLIGHT_DARK)
        assertEquals(ThemePreset.MOONLIGHT_DARK, repo.loadThemePreset())
    }
}
