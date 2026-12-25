package com.yorushika.player

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import com.yorushika.player.core.OnlinePlaylistSummary
import com.yorushika.player.core.OnlineTrack
import com.yorushika.player.core.OnlineTrackLyrics
import com.yorushika.player.core.QrLoginSession
import com.yorushika.player.core.QrLoginStatus
import com.yorushika.player.core.QrPollResult
import com.yorushika.player.ui.components.QrCodeRenderer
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

        val neteasePlJson = """{"playlist":{"id":888,"name":"夜鹿精选","coverImgUrl":"http://p2.music.126.net/plcover.jpg","creator":{"nickname":"Elma"},"trackCount":1,"tracks":[{"id":101,"name":"晴る","ar":[{"name":"ヨルシカ"}],"al":{"name":"二人称","picUrl":"http://p2.music.126.net/t101.jpg"},"dt":270000,"fee":0}]}}"""
        val pl = MultiPlatformOnlineMusicService.parseNeteasePlaylistJson(neteasePlJson, "888")
        assertNotNull(pl)
        assertEquals("夜鹿精选", pl!!.name)
        assertEquals("https://p2.music.126.net/plcover.jpg", pl.coverUrl)
        assertEquals(1, pl.tracks.size)
        assertEquals("https://p2.music.126.net/t101.jpg", pl.tracks[0].coverUrl)
    }

    @Test
    fun neteasePlaylistOver200SongsFetchesAllTracksCoversAndOfficialLyrics() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.deleteDatabase("yorushika_android.db")

        // Simulate a 250-track Netease playlist where /playlist/detail returns only first 50 inline tracks
        // and all 250 IDs in `trackIds`, requiring chunked `/api/v3/song/detail` fetches.
        val inlineTracksJson = (1..50).joinToString(",") { i ->
            """{"id":$i,"name":"Song $i","ar":[{"name":"Artist $i"}],"al":{"name":"Album $i","picUrl":"http://p2.music.126.net/c$i.jpg"},"dt":210000,"fee":0}"""
        }
        val allTrackIdsJson = (1..250).joinToString(",") { i -> """{"id":$i}""" }
        val playlistDetailJson = """{"playlist":{"id":999,"name":"King_set喜欢的音乐","coverImgUrl":"http://p1.music.126.net/pl_999.jpg","creator":{"nickname":"King_set"},"trackCount":250,"tracks":[$inlineTracksJson],"trackIds":[$allTrackIdsJson]}}"""

        var songDetailCalls = 0
        val service = MultiPlatformOnlineMusicService(
            credentialStore = InMemoryCredentialStore(),
            httpGet = { url, _ ->
                if (url.contains("fcg_query_lyric_new")) {
                    """{"lyric":"[00:05.00]I&apos;m a friend","trans":"[00:05.00]我是朋友"}"""
                } else {
                    null
                }
            },
            httpPost = { url, _, _ ->
                when {
                    url.contains("/eapi/v6/playlist/detail") -> playlistDetailJson
                    url.contains("/eapi/v3/song/detail") -> {
                        songDetailCalls++
                        val start = if (songDetailCalls == 1) 51 else 251
                        val end = if (songDetailCalls == 1) 250 else 250
                        val chunk = (start..end).joinToString(",") { i ->
                            """{"id":$i,"name":"Song $i","ar":[{"name":"Artist $i"}],"al":{"name":"Album $i","picUrl":"http://p2.music.126.net/c$i.jpg"},"dt":210000,"fee":0}"""
                        }
                        """{"songs":[$chunk]}"""
                    }
                    url.contains("/eapi/song/lyric") -> {
                        """{"lrc":{"lyric":"[00:00.00]作词: n-buna\n[00:10.00]花に亡霊"},"tlyric":{"lyric":"[00:10.00]花上的亡灵"},"romalrc":{"lyric":"[00:10.00]hana ni bourei"}}"""
                    }
                    url.contains("/eapi/song/enhance/player/url/v1") -> {
                        """{"data":[{"id":250,"url":"http://m701.music.126.net/song250.mp3"}]}"""
                    }
                    else -> null
                }
            },
        )

        val fetched = service.fetchPlaylist(OnlinePlatform.NETEASE, "999")
        assertNotNull(fetched)
        assertEquals(250, fetched!!.tracks.size)
        assertEquals("https://p1.music.126.net/pl_999.jpg", fetched.coverUrl)
        assertEquals("https://p2.music.126.net/c250.jpg", fetched.tracks[249].coverUrl)
        assertEquals(1, songDetailCalls)

        // Import into SQLite repository, verify all 250 tracks + covers persist across DB reopen
        val repo1 = SqlitePlayerRepository(context)
        val controller = PlayerController(repo1, onlineMusicService = service)
        controller.importOnlinePlaylistToLocal(fetched)
        assertEquals(250, controller.state.value.tracks.size)
        assertEquals(250, controller.state.value.playlists.first().trackIds.size)
        assertEquals("https://p1.music.126.net/pl_999.jpg", controller.state.value.playlists.first().coverUrl)

        // Playing track #250 resolves stream URL, preserves coverUrl, and auto-loads official 3-track lyrics!
        controller.playTrack("netease:250", queue = controller.state.value.playlists.first().trackIds)
        val state = controller.state.value
        assertEquals("netease:250", state.currentTrackId)
        assertEquals("https://p2.music.126.net/c250.jpg", state.currentTrack?.coverUrl)
        assertNotNull(state.currentLyrics)
        assertEquals(2, state.currentLyrics!!.lines.size)
        assertEquals(1, state.currentLyrics!!.translationLines.size)
        assertEquals(1, state.currentLyrics!!.romajiLines.size)
        // Timestamp matching aligns [00:10.00] translation to line index 1 (NOT index 0!)
        assertEquals(null, LyricsParser.findMatchedText(state.currentLyrics!!.translationLines, state.currentLyrics!!.lines[0].timeMs, 0))
        assertEquals("花上的亡灵", LyricsParser.findMatchedText(state.currentLyrics!!.translationLines, state.currentLyrics!!.lines[1].timeMs, 1))

        // QQ lyrics HTML entity unescaping + Kugou Base64 decoding
        val qqLyrics = service.fetchTrackLyrics(OnlineTrack("qq:m1", OnlinePlatform.QQ, "m1", "Heathens", "twenty one pilots"))
        assertEquals("[00:05.00]I'm a friend", qqLyrics?.lrc)
        assertEquals("[00:05.00]我是朋友", qqLyrics?.translationLrc)

        val b64 = java.util.Base64.getEncoder().encodeToString("\uFEFF[00:02.00]春泥棒".toByteArray(Charsets.UTF_8))
        val kgLyrics = MultiPlatformOnlineMusicService.parseKugouLyricsJson("""{"content":"$b64"}""")
        assertEquals("[00:02.00]春泥棒", kgLyrics?.lrc)

        repo1.close()

        // Reopen SQLite DB and verify covers persisted
        val repo2 = SqlitePlayerRepository(context)
        assertEquals(250, repo2.loadTracks().size)
        assertEquals("https://p2.music.126.net/c250.jpg", repo2.loadTracks().first { it.id == "netease:250" }.coverUrl)
        assertEquals("https://p1.music.126.net/pl_999.jpg", repo2.loadPlaylists().first().coverUrl)
        repo2.close()
    }

    @Test
    fun qrLoginProtocolsAndUiFlowWorkAcrossAllThreePlatforms() {
        // 1. Netease QR poll parser (801 -> 802 -> 803 with Set-Cookie)
        val neWait = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse("""{"code":801,"message":"等待扫码"}""", emptyList())
        assertEquals(QrLoginStatus.WAITING_SCAN, neWait.status)
        val neScan = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse("""{"code":802,"nickname":"Elma"}""", emptyList())
        assertEquals(QrLoginStatus.SCANNED_CONFIRM, neScan.status)
        assertEquals("Elma", neScan.nickname)
        val neOk = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(
            """{"code":803,"message":"授权登陆成功"}""",
            listOf("MUSIC_U=TOKEN123; Path=/; HttpOnly", "__csrf=CSRF99; Path=/"),
        )
        assertEquals(QrLoginStatus.CONFIRMED, neOk.status)
        assertTrue(neOk.cookie.contains("MUSIC_U=TOKEN123"))

        // 2. QQ ptqrtoken, g_tk, and ptuiCB parser
        assertTrue(MultiPlatformOnlineMusicService.qqPtqrToken("sample_qrsig_value") > 0)
        assertTrue(MultiPlatformOnlineMusicService.qqGtk("sample_pskey_value") > 0)
        assertEquals(QrLoginStatus.WAITING_SCAN, MultiPlatformOnlineMusicService.parseQqPtuiCb("ptuiCB('66','0','','0','二维码未失效。','')").status)
        assertEquals(QrLoginStatus.SCANNED_CONFIRM, MultiPlatformOnlineMusicService.parseQqPtuiCb("ptuiCB('67','0','','0','认证中。','Amy')").status)
        val qqOk = MultiPlatformOnlineMusicService.parseQqPtuiCb("ptuiCB('0','0','https://ptlogin2.graph.qq.com/check_sig?x=1','0','登录成功！','Amy')")
        assertEquals(QrLoginStatus.CONFIRMED, qqOk.status)
        assertEquals("Amy", qqOk.nickname)
        assertTrue(qqOk.cookie.startsWith("https://"))

        // 3. Kugou web signature, create & poll parser
        val sig = MultiPlatformOnlineMusicService.kugouWebSign(mapOf("appid" to "1001", "plat" to "4"))
        assertEquals(32, sig.length)
        val kgCreate = MultiPlatformOnlineMusicService.parseKugouQrCreateJson(
            """{"status":1,"data":{"qrcode":"kg_key_1","qrcode_img":"data:image/png;base64,iVBORw0KGgo="}}""",
            "m1",
            "u1",
        )
        assertNotNull(kgCreate)
        assertEquals("kg_key_1", kgCreate!!.sessionKey)
        val kgOk = MultiPlatformOnlineMusicService.parseKugouQrPollJson(
            """{"status":1,"data":{"status":4,"token":"kg_tok","userid":"4242","nickname":"Suis"}}""",
        )
        assertEquals(QrLoginStatus.CONFIRMED, kgOk.status)
        assertEquals("token=kg_tok; userid=4242", kgOk.cookie)
        assertEquals("Suis", kgOk.nickname)

        // 4. ZXing QR code bitmap generation for Netease URL
        val qrBmp = QrCodeRenderer.generateQrBitmap("https://music.163.com/login?codekey=test-unikey-123", 128)
        assertNotNull(qrBmp)
        assertEquals(128, qrBmp!!.width)

        // 5. Controller + Compose QR dialog end-to-end (start -> scanned -> confirmed -> saves credential)
        var pollCount = 0
        val fakeQrService = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> = emptyList()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary? = null
            override fun resolveStreamUrl(track: OnlineTrack): String? = null
            override fun createQrLogin(platform: OnlinePlatform): QrLoginSession =
                QrLoginSession(platform = platform, sessionKey = "k_${platform.name}", qrUrl = "https://music.163.com/login?codekey=k", status = QrLoginStatus.WAITING_SCAN)

            override fun pollQrLogin(session: QrLoginSession): QrPollResult {
                pollCount++
                return if (pollCount == 1) {
                    QrPollResult(QrLoginStatus.SCANNED_CONFIRM, nickname = "King_set")
                } else {
                    QrPollResult(QrLoginStatus.CONFIRMED, cookie = "MUSIC_U=QR_OK_TOKEN", nickname = "King_set")
                }
            }
        }
        val credStore = InMemoryCredentialStore()
        val controller = PlayerController(
            repository = InMemoryPlayerRepository(),
            credentialStore = credStore,
            onlineMusicService = fakeQrService,
        )

        composeRule.setContent {
            YorushikaApp(controller = controller, onRequestImportAudio = {}, onRequestImportLyrics = {})
        }
        composeRule.dismissStartupIntro()
        composeRule.onNodeWithTag("home_open_online").performClick()
        composeRule.onNodeWithTag("online_qr_login_button").performClick()
        composeRule.onNodeWithTag("online_qr_dialog").assertIsDisplayed()

        controller.pollQrLoginOnce()
        assertEquals(QrLoginStatus.SCANNED_CONFIRM, controller.state.value.qrLoginSession?.status)

        controller.pollQrLoginOnce()
        assertEquals(null, controller.state.value.qrLoginSession)
        assertTrue(credStore.loadCookie(OnlinePlatform.NETEASE).contains("MUSIC_U=QR_OK_TOKEN"))
        assertTrue(controller.state.value.onlineAccounts[OnlinePlatform.NETEASE]!!.connected)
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
        composeRule.dismissStartupIntro()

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
        composeRule.onNodeWithTag("now_playing_tools").performClick()
        composeRule.onNodeWithTag("now_playing_switch_source").performClick()
        assertEquals(OnlinePlatform.KUGOU, controller.state.value.activeOnlinePlatform)
    }
}
