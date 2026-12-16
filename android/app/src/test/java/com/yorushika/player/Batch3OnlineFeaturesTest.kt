package com.yorushika.player

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.data.AndroidKeystoreCredentialStore
import com.yorushika.player.data.InMemoryCredentialStore
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.data.SqlitePlayerRepository
import com.yorushika.player.online.MultiPlatformOnlineMusicService
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.online.SourceRouting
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
class Batch3OnlineFeaturesTest {

    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun parsersDecodeNeteaseQqAndKugouPayloads() {
        val neteaseJson = """{"result":{"songs":[{"id":1815684465,"name":"春泥棒","ar":[{"name":"ヨルシカ"}],"al":{"name":"創作"},"dt":290000,"fee":1}]}}"""
        val netease = MultiPlatformOnlineMusicService.parseNeteaseSearchJson(neteaseJson)
        assertEquals(1, netease.size)
        assertEquals("春泥棒", netease[0].title)
        assertTrue(netease[0].feeLimited)

        val qqJson = """{"data":{"song":{"list":[{"songmid":"003OUlho2HcRHC","songname":"春泥棒","singer":[{"name":"ヨルシカ"}],"albumname":"創作","interval":290,"pay":{"payplay":0}}]}}}"""
        val qq = MultiPlatformOnlineMusicService.parseQqSearchJson(qqJson)
        assertEquals(1, qq.size)
        assertEquals(OnlinePlatform.QQ, qq[0].platform)
        assertFalse(qq[0].feeLimited)

        val kugouJson = """{"data":{"info":[{"hash":"AABBCC1122","songname":"春泥棒","singername":"ヨルシカ","album_name":"創作","duration":290,"privilege":0}]}}"""
        val kugou = MultiPlatformOnlineMusicService.parseKugouSearchJson(kugouJson)
        assertEquals(1, kugou.size)
        assertEquals(OnlinePlatform.KUGOU, kugou[0].platform)

        val neteasePlJson = """{"playlist":{"id":888,"name":"夜鹿精选","creator":{"nickname":"Elma"},"trackCount":1,"tracks":[{"id":101,"name":"晴る","ar":[{"name":"ヨルシカ"}],"al":{"name":"二人称"},"dt":270000,"fee":0}]}}"""
        val pl = MultiPlatformOnlineMusicService.parseNeteasePlaylistJson(neteasePlJson, "888")
        assertNotNull(pl)
        assertEquals("夜鹿精选", pl!!.name)
        assertEquals(1, pl.tracks.size)
    }

    @Test
    fun sourceRoutingAndCredentialStorePersistAcrossRestart() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.deleteDatabase("yorushika_android.db")

        val credStore = AndroidKeystoreCredentialStore(context)
        credStore.clearCredential(OnlinePlatform.NETEASE)
        // Bare MUSIC_U hex token (without "MUSIC_U=" prefix) should be normalized automatically
        credStore.saveCredential(OnlinePlatform.NETEASE, "secret_token_123", "Elma", "https://api.example.com")
        val loadedCookie = credStore.loadCookie(OnlinePlatform.NETEASE)
        assertTrue(loadedCookie.startsWith("MUSIC_U=secret_token_123"))
        assertTrue(loadedCookie.contains("os=pc"))
        assertTrue(MultiPlatformOnlineMusicService.eapiEncrypt("/api/nuser/account/get", "{}").isNotEmpty())
        val states = credStore.loadAccountStates()
        assertTrue(states[OnlinePlatform.NETEASE]!!.connected)
        assertTrue(states[OnlinePlatform.NETEASE]!!.hasMemberHint)

        // Ranking with respectUserOrder=false promotes connected member source first
        val rankedByMember = SourceRouting.rankPlatforms(
            accounts = mapOf(
                OnlinePlatform.NETEASE to OnlineAccountState(OnlinePlatform.NETEASE, connected = false),
                OnlinePlatform.QQ to OnlineAccountState(OnlinePlatform.QQ, connected = true, hasMemberHint = true),
                OnlinePlatform.KUGOU to OnlineAccountState(OnlinePlatform.KUGOU, connected = false),
            ),
            preferredOrder = listOf(OnlinePlatform.NETEASE, OnlinePlatform.QQ, OnlinePlatform.KUGOU),
            respectUserOrder = false,
        )
        assertEquals(OnlinePlatform.QQ, rankedByMember.first())

        val repo1 = SqlitePlayerRepository(context)
        val c1 = PlayerController(repo1, credentialStore = credStore)
        c1.moveSourcePriority(OnlinePlatform.KUGOU, -1) // [NETEASE, KUGOU, QQ]
        c1.toggleRespectUserSourceOrder(false)
        repo1.close()

        val repo2 = SqlitePlayerRepository(context)
        val c2 = PlayerController(repo2, credentialStore = credStore)
        assertEquals(listOf(OnlinePlatform.NETEASE, OnlinePlatform.KUGOU, OnlinePlatform.QQ), c2.state.value.sourcePriority)
        assertFalse(c2.state.value.respectUserSourceOrder)
        repo2.close()
    }

    @Test
    fun onlineScreenSearchFailoverPlaylistImportAndManualSourceSwitchWork() {
        val fakeService = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> = when (platform) {
                OnlinePlatform.NETEASE -> listOf(
                    OnlineTrack("netease:101", OnlinePlatform.NETEASE, "101", "春泥棒", "ヨルシカ", "創作", feeLimited = true),
                )
                OnlinePlatform.QQ -> listOf(
                    OnlineTrack("qq:qq101", OnlinePlatform.QQ, "qq101", "春泥棒", "ヨルシカ", "創作", streamUrl = "https://qq.example/haru.m4a", feeLimited = false),
                )
                OnlinePlatform.KUGOU -> listOf(
                    OnlineTrack("kugou:kg101", OnlinePlatform.KUGOU, "kg101", "春泥棒", "ヨルシカ", "創作", streamUrl = "https://kg.example/haru.mp3", feeLimited = false),
                )
            }

            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary =
                OnlinePlaylistSummary(
                    id = "${platform.name.lowercase()}_pl:$playlistId",
                    platform = platform,
                    remoteId = playlistId,
                    name = "夜鹿入坑歌单",
                    creator = "Shika",
                    trackCount = 1,
                    tracks = listOf(
                        OnlineTrack("netease:202", platform, "202", "晴る", "ヨルシカ", "二人称", streamUrl = "https://example/haru.mp3"),
                    ),
                )

            override fun resolveStreamUrl(track: OnlineTrack): String? =
                track.streamUrl.takeIf { it.isNotBlank() }
        }

        val controller = PlayerController(
            repository = InMemoryPlayerRepository(),
            credentialStore = InMemoryCredentialStore(),
            onlineMusicService = fakeService,
        )

        composeRule.setContent {
            YorushikaApp(
                controller = controller,
                onRequestImportAudio = {},
                onRequestImportLyrics = {},
            )
        }

        // Open Online screen from Home
        composeRule.onNodeWithTag("home_open_online").performClick()
        composeRule.onNodeWithTag("screen_online").assertIsDisplayed()

        // Search Netease and tap fee-limited track -> auto-failover to QQ
        composeRule.onNodeWithTag("online_search_input").performTextInput("春泥棒")
        composeRule.onNodeWithTag("online_search_button").performClick()
        composeRule.onNodeWithTag("online_track_101").performClick()
        assertEquals(OnlinePlatform.QQ, controller.state.value.activeOnlinePlatform)
        assertTrue(controller.state.value.isPlaying)

        // Fetch and import online playlist into local playlists
        composeRule.onNodeWithTag("online_playlist_id_input").performTextInput("888")
        composeRule.onNodeWithTag("online_playlist_fetch_button").performClick()
        composeRule.onNodeWithTag("online_import_pl_888").performClick()
        assertEquals(1, controller.state.value.playlists.size)

        // Open NowPlaying and tap manual source switch -> switches from QQ to Kugou
        composeRule.onNodeWithTag("mini_player_bar").performClick()
        composeRule.onNodeWithTag("now_playing_switch_source").performClick()
        assertEquals(OnlinePlatform.KUGOU, controller.state.value.activeOnlinePlatform)
    }
}
