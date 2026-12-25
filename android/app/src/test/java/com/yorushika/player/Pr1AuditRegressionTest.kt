package com.yorushika.player

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.yorushika.player.core.SecondaryDestination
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
class Pr1AuditRegressionTest {
    @get:Rule val compose = createComposeRule()

    @Test fun togetherEntryRemainsReachableFromSettings() {
        val controller = PlayerController(InMemoryPlayerRepository())
        compose.setContent {
            YorushikaApp(controller = controller, onRequestImportAudio = {}, onRequestImportLyrics = {})
        }
        compose.dismissStartupIntro()
        compose.onNodeWithTag("nav_settings").performClick()
        compose.onNodeWithTag("screen_settings").assertIsDisplayed()
        compose.onNodeWithText("网易云一起听").performClick()
        assertEquals(SecondaryDestination.TOGETHER, controller.state.value.secondaryDestination)
    }
}
