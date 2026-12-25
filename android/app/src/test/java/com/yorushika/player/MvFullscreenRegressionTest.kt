package com.yorushika.player

import android.content.res.Configuration
import com.yorushika.player.core.MediaTrack
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.core.SecondaryDestination
import com.yorushika.player.core.VideoNowPlaying
import com.yorushika.player.ui.shouldEnterImmersiveOnRotation
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MvFullscreenRegressionTest {
    private val portrait = Configuration.ORIENTATION_PORTRAIT
    private val landscape = Configuration.ORIENTATION_LANDSCAPE
    private val audio = PlayerUiState(
        tracks = listOf(MediaTrack("test", "fixture", uri = "content://test/audio")),
        currentTrackId = "test",
    )

    @Test fun normalAudioRotationStillOpensImmersive() {
        assertTrue(shouldEnterImmersiveOnRotation(portrait, landscape, audio, false))
        assertFalse(shouldEnterImmersiveOnRotation(landscape, portrait, audio, false))
        assertFalse(shouldEnterImmersiveOnRotation(landscape, landscape, audio, false))
    }

    @Test fun mvPageAndFullscreenNeverNavigateAway() {
        val mv = audio.copy(secondaryDestination = SecondaryDestination.MV)
        assertFalse(shouldEnterImmersiveOnRotation(portrait, landscape, mv, true))
        assertFalse(shouldEnterImmersiveOnRotation(portrait, landscape, mv, false))
        assertFalse(shouldEnterImmersiveOnRotation(landscape, portrait, mv, false))
        assertFalse(shouldEnterImmersiveOnRotation(portrait, landscape, audio, true))
    }

    @Test fun videoInOnlineSourcesAlsoOwnsRotationEvenWhenPaused() {
        for (playing in listOf(true, false)) {
            val state = audio.copy(secondaryDestination = SecondaryDestination.ONLINE,
                videoNowPlaying = VideoNowPlaying("fixture", 1000, 9000, playing))
            assertFalse(shouldEnterImmersiveOnRotation(portrait, landscape, state, false))
        }
    }
}
