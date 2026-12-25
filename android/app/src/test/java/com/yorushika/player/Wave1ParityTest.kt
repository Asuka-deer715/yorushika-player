package com.yorushika.player

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.LyricTrackType
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.PlaylistSortMode
import com.yorushika.player.data.InMemoryCredentialStore
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.playback.PlaybackEngine
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.YorushikaApp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h915dp-xxhdpi")
class Wave1ParityTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun playCountThresholdIgnoresSeeksAndDrivesHomeRecentPlayedAndAudioVideoMutualExclusion() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.deleteDatabase("yorushika_android.db")
        val volumes = mutableListOf<Float>()
        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) = Unit
            override fun setPlaying(playing: Boolean) = Unit
            override fun seekTo(positionMs: Long) = Unit
            override fun setVolume(volume: Float) { volumes += volume }
        }

        val repo1 = SqlitePlayerRepository(context)
        val controller = PlayerController(repo1, engine)
        controller.importTracks(
            listOf(
                "ShortTrack.mp3" to "content://short",
                "LongTrack.flac" to "content://long",
            ),
        )
        val shortId = controller.state.value.tracks[0].id
        val longId = controller.state.value.tracks[1].id
        // Override durations cleanly in SQLite (20s short track vs 180s long track)
        repo1.upsertTrack(controller.state.value.tracks[0].copy(durationMs = 20_000L))
        repo1.upsertTrack(controller.state.value.tracks[1].copy(durationMs = 180_000L))
        val c1 = PlayerController(repo1, engine)

        // D13: 20s track threshold = min(30s, 20s/2) = 10s
        c1.playTrack(shortId)
        assertTrue(c1.state.value.recentPlayedTracks.any { it.id == shortId })
        // Seeking straight to 19s must NOT increment play count
        c1.seekTo(19_000L)
        c1.syncPlaybackProgress(19_500L, 20_000L, true)
        assertEquals(0, c1.state.value.tracks.first { it.id == shortId }.playCount)
        // Contiguous ticks totaling 10s increment play count exactly once
        for (i in 1..20) {
            c1.recordPlaybackTick(500L, 20_000L)
        }
        assertEquals(1, c1.state.value.tracks.first { it.id == shortId }.playCount)
        c1.recordPlaybackTick(5_000L, 20_000L)
        assertEquals(1, c1.state.value.tracks.first { it.id == shortId }.playCount)

        // D13: 180s track threshold = 30s (not 90s)
        c1.playTrack(longId)
        c1.recordPlaybackTick(29_000L, 180_000L)
        assertEquals(0, c1.state.value.tracks.first { it.id == longId }.playCount)
        c1.recordPlaybackTick(1_000L, 180_000L)
        assertEquals(1, c1.state.value.tracks.first { it.id == longId }.playCount)

        // D01: pauseForVideo pauses audio; resuming audio increments audioPlayGeneration
        val genBefore = c1.state.value.audioPlayGeneration
        c1.pauseForVideo()
        assertFalse(c1.state.value.isPlaying)
        c1.togglePlayPause()
        assertTrue(c1.state.value.isPlaying)
        assertEquals(genBefore + 1L, c1.state.value.audioPlayGeneration)

        // D09: Volume & mute restore last positive volume and persist across restart
        assertEquals(0.75f, c1.state.value.volume, 0.001f)
        c1.setVolume(0.45f)
        assertEquals(0.45f, c1.state.value.effectiveVolume, 0.001f)
        c1.toggleMute()
        assertTrue(c1.state.value.muted)
        assertEquals(0f, c1.state.value.effectiveVolume, 0.001f)
        c1.toggleMute()
        assertFalse(c1.state.value.muted)
        assertEquals(0.45f, c1.state.value.effectiveVolume, 0.001f)
        c1.setVolume(0f) // dragging to 0 mutes while remembering 0.45f
        assertTrue(c1.state.value.muted)
        c1.toggleMute()
        assertEquals(0.45f, c1.state.value.effectiveVolume, 0.001f)

        // G03 & G05 & G10 & G11: lyrics visibility, offset clamp/reset, title cache, MV independent offset
        c1.toggleShowTranslation()
        assertFalse(c1.state.value.showTranslation)
        c1.importLyricsForCurrent("[00:05.00]春泥棒", LyricTrackType.ORIGINAL)
        c1.importLyricsForCurrent("[00:05.00]春贼", LyricTrackType.TRANSLATION)
        c1.adjustLyricsOffset(700_000L)
        assertEquals(600_000L, c1.state.value.currentLyrics?.offsetMs)
        c1.resetLyricsOffset()
        assertEquals(0L, c1.state.value.currentLyrics?.offsetMs)

        c1.importMvVideos(listOf("LongTrack MV.mp4" to "content://mv/1"))
        val mvId = c1.state.value.mvItems.first().id
        c1.adjustMvLyricsOffset(mvId, 1_500L)
        assertEquals(1_500L, c1.loadLyricsForMv(mvId)?.offsetMs)
        assertEquals(0L, c1.state.value.currentLyrics?.offsetMs) // audio track offset unaffected!
        c1.importLyricsForMv(mvId, "[00:01.00]MV专属字幕")
        assertEquals("MV专属字幕", c1.loadLyricsForMv(mvId)?.lines?.first()?.text)
        assertEquals("春泥棒", c1.state.value.currentLyrics?.lines?.first()?.text) // audio lyrics untouched!

        repo1.close()

        // Cold restart verifies SQLite v5 persistence of playCount, lastPlayedAt, volume, lyric visibility, queue & MV offset
        val repo2 = SqlitePlayerRepository(context)
        val c2 = PlayerController(repo2, engine)
        assertEquals(1, c2.state.value.tracks.first { it.id == shortId }.playCount)
        assertEquals(1, c2.state.value.tracks.first { it.id == longId }.playCount)
        assertEquals(0.45f, c2.state.value.volume, 0.001f)
        assertFalse(c2.state.value.showTranslation)
        assertEquals(1_500L, c2.state.value.mvItems.first().lyricsOffsetMs)
        assertEquals(listOf(shortId, longId), c2.state.value.queueIds)
        repo2.close()
    }

    @Test
    fun canonicalOnlineUriAndStaleLoadGenerationGuardWork() {
        val loadedUris = mutableListOf<String>()
        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) { loadedUris += track.uri }
            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) {
                loadedUris += (streamUrlOverride ?: track.uri)
            }
            override fun setPlaying(playing: Boolean) = Unit
            override fun seekTo(positionMs: Long) = Unit
        }
        val fakeService = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> = emptyList()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary? = null
            override fun resolveStreamUrl(track: OnlineTrack): String = "https://cdn.example/${track.remoteId}.mp3"
        }
        val controller = PlayerController(
            repository = InMemoryPlayerRepository(),
            engine = engine,
            credentialStore = InMemoryCredentialStore(),
            onlineMusicService = fakeService,
        )

        // D11: Persist canonical online:// URI instead of temporary CDN URL
        val onlineA = OnlineTrack("netease:111", OnlinePlatform.NETEASE, "111", "晴る", "ヨルシカ")
        controller.playOnlineTrackWithFailover(onlineA)
        assertEquals("online://netease/111", controller.state.value.currentTrack?.uri)
        assertEquals("https://cdn.example/111.mp3", loadedUris.last())

        // D12: Stale generation override must be silently discarded
        val staleGen = controller.currentLoadGeneration() - 1L
        val onlineB = OnlineTrack("netease:222", OnlinePlatform.NETEASE, "222", "盗作", "ヨルシカ")
        controller.playOnlineTrackWithFailover(onlineB, generationOverride = staleGen)
        assertEquals("netease:111", controller.state.value.currentTrackId)
    }

    @Test
    fun playlistSearchEditSortMoveBatchRemoveAndNowPlayingQueueSheetWorkInComposeUi() {
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(
                MediaTrack("t1", "春泥棒", "ヨルシカ", uri = "content://1", durationMs = 240_000L, addedAtMs = 100L),
                MediaTrack("t2", "花に亡霊", "ヨルシカ", uri = "content://2", durationMs = 240_000L, addedAtMs = 200L),
                MediaTrack("t3", "ただ君に晴れ", "ヨルシカ", uri = "content://3", durationMs = 240_000L, addedAtMs = 300L),
            ),
        )
        val controller = PlayerController(repo)
        controller.createPlaylist("雨天歌单", "初夏")
        val plId = controller.state.value.playlists.single().id
        controller.addTrackToPlaylist(plId, "t1")
        controller.addTrackToPlaylist(plId, "t2")
        controller.addTrackToPlaylist(plId, "t3")

        // F04: search by contained track title
        controller.updatePlaylistQuery("亡霊")
        assertEquals(1, controller.state.value.filteredPlaylists.size)
        controller.updatePlaylistQuery("不存在的曲名")
        assertEquals(0, controller.state.value.filteredPlaylists.size)
        controller.updatePlaylistQuery("")

        // F02: edit playlist name & description
        controller.updatePlaylistMetadata(plId, "夏日夜鹿", "晴天听")
        assertEquals("夏日夜鹿", controller.state.value.playlists.single().name)
        assertEquals("晴天听", controller.state.value.playlists.single().description)

        // F11: sort & manual reorder
        controller.sortPlaylistTracks(plId, PlaylistSortMode.ADDED_DESC)
        assertEquals(listOf("t3", "t2", "t1"), controller.state.value.playlists.single().trackIds)
        controller.moveTrackInPlaylist(plId, "t1", -1)
        assertEquals(listOf("t3", "t1", "t2"), controller.state.value.playlists.single().trackIds)

        // F12: batch remove preserves library tracks
        controller.removeTracksFromPlaylist(plId, setOf("t3", "t2"))
        assertEquals(listOf("t1"), controller.state.value.playlists.single().trackIds)
        assertEquals(3, controller.state.value.tracks.size)

        // D03: Play queue bottom sheet & jump to track
        controller.playTrack("t1", queue = listOf("t1", "t2", "t3"))
        composeRule.setContent {
            YorushikaApp(controller = controller, onRequestImportAudio = {}, onRequestImportLyrics = {})
        }
        composeRule.dismissStartupIntro()
        composeRule.onNodeWithTag("mini_player_bar").performClick()
        composeRule.onNodeWithTag("now_playing_queue_button").performClick()
        composeRule.onNodeWithTag("now_playing_queue_sheet").assertIsDisplayed()
        composeRule.onNodeWithTag("queue_item_t3").performClick()
        composeRule.waitForIdle()
        assertEquals("t3", controller.state.value.currentTrackId)
        assertEquals(listOf("t1", "t2", "t3"), controller.state.value.queueIds)

        // Verify all 4 languages have non-empty Wave 1 strings & English has no CJK
        for (lang in AppLanguage.entries) {
            val s = AppStringsCatalog.forLanguage(lang)
            assertTrue(s.recentlyPlayedTitle.isNotBlank())
            assertTrue(s.playQueueTitle.isNotBlank())
            assertTrue(s.editPlaylistTitle.isNotBlank())
            assertTrue(s.lyricImportDialogTitle.isNotBlank())
        }
        val en = AppStringsCatalog.forLanguage(AppLanguage.EN)
        val enSample = listOf(
            en.recentlyPlayedTitle, en.playQueueTitle, en.volumeLabel, en.editPlaylistTitle,
            en.playlistSearchHint, en.manageAction, en.lyricImportDialogTitle, en.mvImportLyrics,
        ).joinToString(" ")
        assertFalse(Regex("[\\u4e00-\\u9fff]").containsMatchIn(enSample))
    }
}
