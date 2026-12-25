package com.yorushika.player

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.LyricsData
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlaybackMode
import com.yorushika.player.core.ThemePreset
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.playback.PlaybackEngine
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.YorushikaApp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h915dp-xxhdpi")
class FullFeatureVerificationTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun sqlitePersistenceSurvivesFullRestartIncludingRememberProgressAndSettings() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.deleteDatabase("yorushika_android.db")

        val repo1 = SqlitePlayerRepository(context)
        val controller1 = PlayerController(repo1)

        controller1.importTracks(
            listOf(
                "ヨルシカ - 春泥棒.flac" to "content://media/101",
                "ヨルシカ - 花に亡霊.mp3" to "content://media/102",
            ),
        )
        val t1 = controller1.state.value.tracks[0].id
        val t2 = controller1.state.value.tracks[1].id

        controller1.toggleLike(t1)
        controller1.createPlaylist("雨天散步", "阴雨通勤")
        val p1 = controller1.state.value.playlists.single().id
        controller1.addTrackToPlaylist(p1, t1)
        controller1.addTrackToPlaylist(p1, t1) // duplicate ignored
        controller1.addTrackToPlaylist(p1, t2)

        controller1.playTrack(t1)
        controller1.seekTo(42_500L)
        controller1.importLyricsForCurrent("[00:10.00]春はまだ終わらない\n[00:40.00]風が頬を撫でる")
        controller1.adjustLyricsOffset(-500L)
        controller1.setThemePreset(ThemePreset.MOONLIGHT_DARK)
        controller1.cyclePlaybackMode() // REPEAT_ALL -> REPEAT_ONE
        controller1.cyclePortraitDefaultPage() // 自动 -> 封面
        controller1.cyclePortraitDefaultPage() // 封面 -> 歌词
        controller1.cycleLyricFontScale() // 标准 -> 较大
        repo1.close()

        // Simulate cold app restart with fresh SqlitePlayerRepository + PlayerController
        val repo2 = SqlitePlayerRepository(context)
        val controller2 = PlayerController(repo2)
        val restored = controller2.state.value

        assertEquals(2, restored.tracks.size)
        assertTrue(restored.tracks.first { it.id == t1 }.liked)
        assertEquals(1, restored.playlists.size)
        assertEquals(listOf(t1, t2), restored.playlists.single().trackIds)
        assertEquals(t1, restored.currentTrackId)
        assertEquals(42_500L, restored.positionMs)
        assertFalse("重启恢复进度后应处于待播状态，不自动播放", restored.isPlaying)
        assertNotNull(restored.currentLyrics)
        assertEquals(-500L, restored.currentLyrics?.offsetMs)
        assertEquals(ThemePreset.MOONLIGHT_DARK, restored.themePreset)
        assertEquals(PlaybackMode.REPEAT_ONE, restored.playbackMode)
        assertEquals("歌词", restored.portraitDefaultPage)
        assertEquals("较大", restored.lyricFontScale)

        // Deleting a track cascades out of playlists and clears active playback
        controller2.deleteTrack(t1)
        assertEquals(1, controller2.state.value.tracks.size)
        assertEquals(listOf(t2), controller2.state.value.playlists.single().trackIds)
        assertNull(controller2.state.value.currentTrackId)
        repo2.close()
    }

    @Test
    fun allFourPlaybackModesSeekClampAndSleepTimerWorkCorrectly() {
        val events = mutableListOf<String>()
        val recordingEngine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) { events += "load:${track.id}" }
            override fun setPlaying(playing: Boolean) { events += "play:$playing" }
            override fun seekTo(positionMs: Long) { events += "seek:$positionMs" }
        }
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(
                MediaTrack("a", "春泥棒", uri = "content://a", durationMs = 100_000L, addedAtMs = 1L),
                MediaTrack("b", "花に亡霊", uri = "content://b", durationMs = 100_000L, addedAtMs = 2L),
            ),
        )
        val controller = PlayerController(repo, recordingEngine)

        // Play/pause with empty currentTrack auto-starts first track
        controller.togglePlayPause()
        assertEquals("a", controller.state.value.currentTrackId)
        assertTrue(controller.state.value.isPlaying)

        // Seek clamps safely
        controller.seekTo(-500L)
        assertEquals(0L, controller.state.value.positionMs)
        controller.seekTo(999_999L)
        assertEquals(100_000L, controller.state.value.positionMs)

        // REPEAT_ALL wraps forward & backward
        controller.skipNext()
        assertEquals("b", controller.state.value.currentTrackId)
        controller.skipNext()
        assertEquals("a", controller.state.value.currentTrackId)
        controller.skipPrevious()
        assertEquals("b", controller.state.value.currentTrackId)

        // REPEAT_ONE auto-repeats on track end, while manual skipNext still switches tracks (D06)
        controller.cyclePlaybackMode() // REPEAT_ONE
        controller.onTrackEnded()
        assertEquals("b", controller.state.value.currentTrackId)
        controller.skipNext()
        assertEquals("a", controller.state.value.currentTrackId)

        // SHUFFLE switches to another track when 2 tracks exist
        controller.cyclePlaybackMode() // SHUFFLE
        controller.skipNext()
        assertEquals("b", controller.state.value.currentTrackId)

        // SEQUENTIAL stops cleanly at end of queue
        controller.cyclePlaybackMode() // SEQUENTIAL
        controller.skipNext()
        assertFalse(controller.state.value.isPlaying)

        // Sleep timer cycle & expiry pauses playback
        controller.togglePlayPause()
        assertTrue(controller.state.value.isPlaying)
        controller.cycleSleepTimer()
        assertEquals(15, controller.state.value.sleepTimerMinutes)
        controller.onSleepTimerExpired()
        assertFalse(controller.state.value.isPlaying)
        assertEquals(0, controller.state.value.sleepTimerMinutes)
        assertTrue(events.any { it == "play:false" })
    }

    @Test
    fun portraitDefaultLyricsAndClickLyricLineSeeksPlayback() {
        val raw = "[00:02.00]高架橋を抜けたら\n[00:18.00]春はまだ終わらない"
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(
                MediaTrack("t1", "春泥棒", uri = "content://1", durationMs = 240_000L, releaseId = "creation"),
            ),
            initialLyrics = mapOf("t1" to LyricsData("t1", 0L, raw, LyricsParser.parse(raw))),
        )
        repo.savePortraitDefaultPage("歌词")
        val controller = PlayerController(repo)
        controller.playTrack("t1")
        controller.openNowPlaying(true)

        composeRule.setContent {
            YorushikaApp(
                controller = controller,
                onRequestImportAudio = {},
                onRequestImportLyrics = {},
            )
        }
        composeRule.dismissStartupIntro()

        // Setting portraitDefaultPage="歌词" opens directly into full-screen lyrics view
        composeRule.onNodeWithTag("screen_fullscreen_lyrics").assertIsDisplayed()
        // Tapping a lyric line seeks directly to its timestamp (18_000ms)
        composeRule.onNodeWithText("春はまだ終わらない").performClick()
        assertEquals(18_000L, controller.state.value.positionMs)
    }

    @Test
    fun refreshLocalMetadataReAssociatesUnmatchedYorushikaTracks() {
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(
                MediaTrack("t1", "ヨルシカ - 451", uri = "content://451", releaseId = null),
            ),
        )
        val controller = PlayerController(repo)
        assertNull(controller.state.value.tracks.single().releaseId)

        controller.refreshLocalMetadata()
        assertEquals("magic-lantern", controller.state.value.tracks.single().releaseId)
    }
}
