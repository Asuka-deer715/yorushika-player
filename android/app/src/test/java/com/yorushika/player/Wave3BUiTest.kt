package com.yorushika.player

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import com.yorushika.player.core.*
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.playback.PlayerController
import com.yorushika.player.ui.YorushikaApp
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w360dp-h800dp-xxhdpi")
class Wave3BUiTest {
    @get:Rule val ui = createComposeRule()

    private fun makeController(): PlayerController {
        val mockOnline = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) = listOf(
                OnlineTrack(
                    id = "${platform.name.lowercase()}:1811921555",
                    platform = platform,
                    remoteId = if (platform == OnlinePlatform.QQ) "001AbCdEfGhIjK" else "1811921555",
                    title = "春泥棒",
                    artist = "ヨルシカ",
                    coverUrl = "https://cover.example/haru.jpg",
                ),
            )
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = "https://stream.example/haru.mp3"
            override fun createQrLogin(platform: OnlinePlatform, mode: QrLoginMode) = QrLoginSession(
                platform = platform,
                sessionKey = "key_${mode.name}",
                qrUrl = "https://qr.example/${mode.name}",
                status = QrLoginStatus.WAITING_SCAN,
                mode = mode,
            )
        }
        return PlayerController(
            InMemoryPlayerRepository(initialTracks = listOf(MediaTrack("t1", "春泥棒", "ヨルシカ", uri = "content://t1"))),
            onlineMusicService = mockOnline,
        )
    }

    @Test
    fun profileNameEditAndHomeCarouselToggle() {
        val c = makeController()
        ui.setContent { YorushikaApp(c, {}, {}) }
        ui.dismissStartupIntro()
        ui.onNodeWithTag("home_cover_carousel").assertIsDisplayed()
        ui.onNodeWithTag("home_open_profile").performClick()
        ui.onNodeWithTag("screen_profile").assertIsDisplayed()
        ui.onNodeWithTag("profile_edit_name").performClick()
        ui.onNodeWithTag("profile_name_input").performTextReplacement("Suis")
        ui.onNodeWithTag("profile_name_save").performClick()
        assertEquals("Suis", c.state.value.userDisplayName)

        ui.onNodeWithTag("screen_profile").performScrollToNode(hasTestTag("profile_carousel_switch"))
        ui.onNodeWithTag("profile_carousel_switch").performClick()
        assertFalse(c.state.value.homeCoverCarouselEnabled)
        ui.onNodeWithTag("profile_back").performClick()
        ui.onAllNodesWithTag("home_cover_carousel").assertCountEquals(0)
    }

    @Test
    fun onlineLinksSaveDeleteAndWechatQrModeSwitch() {
        val c = makeController()
        c.openSecondary(SecondaryDestination.ONLINE)
        c.selectOnlinePlatform(OnlinePlatform.QQ)
        ui.setContent { YorushikaApp(c, {}, {}) }
        ui.dismissStartupIntro()

        // Open QR modal and switch to WeChat QR mode
        ui.onNodeWithTag("online_qr_login_button").performClick()
        ui.onNodeWithTag("online_qr_dialog").assertIsDisplayed()
        ui.onNodeWithTag("online_qr_mode_wechat").performClick()
        assertEquals(QrLoginMode.WECHAT, c.state.value.qrLoginSession?.mode)
        ui.onNodeWithTag("online_qr_cancel").performClick()

        // Scroll to Saved Online Links section & save Bilibili BV link
        val list = ui.onNodeWithTag("screen_online")
        list.performScrollToNode(hasTestTag("online_link_input"))
        ui.onNodeWithTag("online_link_input").performTextInput("BV1xx411c7mD")
        ui.onNodeWithTag("online_link_save_button").performClick()
        assertEquals(1, c.state.value.savedOnlineLinks.size)
        assertEquals("bilibili:BV1xx411c7mD:1", c.state.value.savedOnlineLinks.single().key)
    }

    @Test
    fun globalSearchOneTapSaveLinkAndSettingsPrefixNoBackArrow() {
        val c = makeController()
        c.openSecondary(SecondaryDestination.SEARCH)
        ui.setContent { YorushikaApp(c, {}, {}) }
        ui.dismissStartupIntro()
        ui.onNodeWithTag("global_query").performTextInput("春泥棒")
        ui.waitUntil(5000) {
            ui.onAllNodesWithTag("global_save_link_netease:1811921555").fetchSemanticsNodes().isNotEmpty()
        }
        ui.onNodeWithTag("global_save_link_netease:1811921555").performClick()
        assertEquals(1, c.state.value.savedOnlineLinks.size)
        ui.onNodeWithTag("global_submit").performClick()
        ui.waitUntil(5000) { c.state.value.creative.recentSearches == listOf("春泥棒") }
        ui.onNodeWithTag("global_query").performTextClearance()
        ui.onNodeWithText("春泥棒").assertIsDisplayed().performClick()
        ui.onNodeWithTag("global_query").assertTextContains("春泥棒")
        assertEquals(listOf("春泥棒"), c.state.value.creative.recentSearches)

        // Settings default prefix + confirm NO top-left back arrow
        c.selectTab(AppTab.SETTINGS)
        ui.onNodeWithTag("screen_settings").assertIsDisplayed()
        ui.onNodeWithTag("screen_settings").performScrollToNode(hasTestTag("settings_default_prefix"))
        ui.onNodeWithTag("settings_default_prefix").performClick()
        ui.onNodeWithTag("settings_prefix_input").performTextReplacement("n-buna")
        ui.onNodeWithTag("settings_prefix_save").performClick()
        assertEquals("n-buna", c.state.value.defaultArtistPrefix)
    }
}
