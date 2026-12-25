package com.yorushika.player

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import com.yorushika.player.core.AppTab
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.YorushikaApp
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h915dp-xxhdpi")
class StartupIntroInteractionTest {
    @get:Rule val ui = createComposeRule()

    @Test fun tapIntroThenNavigateInActualApp() {
        val controller = PlayerController(InMemoryPlayerRepository())
        ui.mainClock.autoAdvance = false
        ui.setContent { YorushikaApp(controller, {}, {}) }
        ui.mainClock.advanceTimeByFrame()
        ui.onNodeWithTag("startup_intro_overlay").assertIsDisplayed()
        ui.onNodeWithTag("startup_intro_overlay").performClick()
        ui.mainClock.autoAdvance = true
        ui.onNodeWithTag("startup_intro_overlay").assertDoesNotExist()
        ui.onNodeWithTag("nav_library").performClick()
        ui.onNodeWithTag("screen_library").assertIsDisplayed()
        assertEquals(AppTab.LIBRARY, controller.state.value.activeTab)
    }
}
