package com.yorushika.player

import android.content.Context
import android.os.Looper
import org.robolectric.Shadows.shadowOf
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.CreativeState
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.playback.YorushikaPlaybackService
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class PlaybackServiceRegressionTest {
    @Test
    fun serviceOwnsRestoredPlayerAndHandlesActionsWithoutAnActivity() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val audio = File(context.cacheDir, "background-test.mp3").apply { writeBytes(byteArrayOf(0)) }
        val track = MediaTrack(id = "background", title = "Background", uri = audio.toURI().toString())
        val next = track.copy(id = "next", title = "Next")
        SqlitePlayerRepository(context).use { repository ->
            repository.upsertTracks(listOf(track, next))
            repository.saveRememberProgress(true)
            repository.saveLastPlayback(track.id, 12345L)
            repository.saveLastQueueIds(listOf(track.id, next.id))
            repository.saveCreativeState(CreativeState(desktopLyricsEnabled = true, desktopLyricsLocked = true))
        }
        val service = Robolectric.buildService(YorushikaPlaybackService::class.java).create()
        try {
            val controller = YorushikaPlaybackService.controllerForActivity()
            assertNotNull(controller)
            assertEquals(track.id, controller!!.state.value.currentTrackId)
            assertEquals(12345L, controller.state.value.positionMs)
            assertTrue(service.get().dispatchMediaAction(YorushikaPlaybackService.ACTION_TOGGLE_LIKE))
            assertTrue(controller.state.value.currentTrack!!.liked)
            assertTrue(service.get().dispatchMediaAction(YorushikaPlaybackService.ACTION_TOGGLE_LYRICS))
            assertFalse(controller.state.value.creative.desktopLyricsLocked)
            assertTrue(service.get().dispatchMediaAction(YorushikaPlaybackService.ACTION_TOGGLE_LYRICS))
            assertFalse(controller.state.value.creative.desktopLyricsEnabled)
            assertTrue(service.get().dispatchMediaAction(YorushikaPlaybackService.ACTION_SKIP_NEXT))
            awaitTrack(next.id) { controller.state.value.currentTrackId }
            assertTrue(service.get().dispatchMediaAction(YorushikaPlaybackService.ACTION_SKIP_PREVIOUS))
            awaitTrack(track.id) { controller.state.value.currentTrackId }
        } finally {
            service.destroy()
            assertNull(YorushikaPlaybackService.controllerForActivity())
        }
    }

    private fun awaitTrack(expected: String, current: () -> String?) {
        repeat(200) {
            shadowOf(Looper.getMainLooper()).idle()
            if (current() == expected) return
            Thread.sleep(10)
        }
        fail("Expected $expected, actual ${current()}")
    }
}
