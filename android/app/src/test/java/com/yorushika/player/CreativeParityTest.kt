package com.yorushika.player

import com.yorushika.player.core.*
import com.yorushika.player.online.*
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.playback.PlayerController
import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[34])
class CreativeParityTest {
    @Test fun neteaseQrResponseUsesNestedKeyAndPristineSessionCookie() {
        val key = MultiPlatformOnlineMusicService.parseNeteaseQrKey("""{"code":200,"data":{"unikey":"room-key"}}""")
        assertEquals("room-key", key)
        val result = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(
            """{"code":200,"data":{"code":803,"cookie":"MUSIC_U=test-token;","nickname":"Listener"}}""",
            listOf("__csrf=csrf-test; Path=/"))
        assertEquals(QrLoginStatus.CONFIRMED, result.status)
        assertTrue(result.cookie.contains("MUSIC_U=test-token"))
        assertEquals(QrLoginStatus.ERROR, MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(
            """{"code":803}""", listOf("__csrf=csrf-test; Path=/")).status)
    }

    @Test fun reattachmentAndStaleEndPreserveTheCurrentTrackAndQueue() {
        val tracks = (1..3).map { MediaTrack(id = "t$it", title = "Track $it", artist = "Artist", uri = "file:///t$it", durationMs = 120_000) }
        val repo = InMemoryPlayerRepository(initialTracks = tracks)
        repo.saveRememberProgress(false)
        val initial = PlayerController(repo)
        initial.playTrack("t2", listOf("t1", "t2", "t3"), 30_000)
        val restored = PlayerController(repo)
        restored.attachActivePlayback("t2", 41_000, 120_000, false)
        assertEquals("t2", restored.state.value.currentTrackId)
        assertEquals(listOf("t1", "t2", "t3"), restored.state.value.queueIds)
        assertEquals(41_000L, restored.state.value.positionMs)
        restored.onTrackEnded("t1", restored.currentLoadGeneration())
        assertEquals("t2", restored.state.value.currentTrackId)
        restored.onTrackEnded("t2", restored.currentLoadGeneration())
        assertEquals("t3", restored.state.value.currentTrackId)
    }

    @Test fun roomQueueMetadataAddAndRemoveUseServerReplacement() {
        val first = OnlineTrack("netease:1", OnlinePlatform.NETEASE, "1", "First", "Artist")
        val second = OnlineTrack("netease:2", OnlinePlatform.NETEASE, "2", "Second", "Artist")
        val replacements = mutableListOf<List<String>>()
        val service = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) = emptyList<OnlineTrack>()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String): OnlinePlaylistSummary? = null
            override fun resolveStreamUrl(track: OnlineTrack): String? = null
            override fun verifyNeteaseAccount() = NeteaseAccountProfile(1, "Listener", 0)
            override fun fetchNeteaseTracks(ids: List<String>) = listOf(first, second).filter { it.remoteId in ids }
            override fun togetherRequest(action: String, data: JSONObject): JSONObject {
                if (action == "replace") {
                    val list = JSONObject(data.getString("playlistParam")).getJSONArray("displayList")
                    replacements += (0 until list.length()).map(list::getString)
                    return JSONObject("""{"code":200}""")
                }
                return JSONObject("""{"code":200,"data":{"roomInfo":{"roomId":"room_1"},"playlist":{"displayList":{"result":[1]}}}}""")
            }
        }
        val controller = PlayerController(InMemoryPlayerRepository(), onlineMusicService = service)
        controller.enterRoom("attach")
        controller.refreshRoomTrackDetails(listOf("1"))
        assertEquals("First", controller.roomTracks.value["1"]?.title)
        controller.addRoomTrack(second)
        assertEquals(listOf("1", "2"), controller.room.value.songs)
        assertEquals("Second", controller.roomTracks.value["2"]?.title)
        controller.removeRoomTrack("1")
        assertEquals(listOf("2"), controller.room.value.songs)
        assertEquals(listOf(listOf("1", "2"), listOf("2")), replacements)
    }

    @Test fun stateRoundTripAndOldState(){
        val value=CreativeState(stories=listOf(StoryNote("id","Story","Body",clipTrackId="song",clipStartMs=4000)),
            colors=listOf("#000000","#111111","#FFFFFF","#BBBBBB","#AABBCC","#333333"),
            lyricSizes=listOf(25,17,14),videoCategories=mapOf("a" to 1),filmPhotos=listOf("content://photo"),moonWalked=setOf("ルラ"))
        assertEquals(value,CreativeState.decode(value.encode()))
        assertEquals(CreativeState(),CreativeState.decode("{}"))
    }
    @Test fun officialVideoPermissionAndUrl(){
        val result=VideoWire.parse(OnlinePlatform.NETEASE,"""{"result":{"mvs":[{"id":123,"name":"MV","artistName":"Band"}]}}""")
        assertEquals("123",result.single().remoteId)
        assertEquals("https://v.music.126.net/a.mp4",VideoWire.stream(OnlinePlatform.NETEASE,"""{"code":200,"data":{"url":"https://v.music.126.net/a.mp4"}}""","123"))
        assertNull(VideoWire.stream(OnlinePlatform.NETEASE,"""{"code":200,"data":{"url":"https://music.126.net.evil.test/a.mp4"}}""","123"))
        assertFalse(VideoWire.kugouPermitted("""{"status":1,"data":[{"hash":"a","status":1,"fail_process":0,"pay_type":1,"privilege":0}]}""","a"))
    }
    @Test fun roomProjectionAndInvitation(){
        val invite=TogetherWire.invite("https://st.music.163.com/listen-together/share/?roomId=room_1&inviterId=123")
        assertEquals("room_1" to "123",invite)
        val result=TogetherWire.apply(RoomState(),JSONObject("""{"code":200,"data":{"roomInfo":{"roomId":"room_1","roomUsers":[{"userInfo":{"nickname":"Alice"}}]},"playlist":{"displayList":{"result":[1,2]}},"commandInfo":{"targetSongId":"1","progress":5000,"playStatus":"PLAY","commandId":"abc"}}}"""))
        assertEquals("room_1",result.id);assertEquals(listOf("Alice"),result.members);assertEquals(listOf("1","2"),result.songs)
        assertEquals(RoomPlayback("1",5000,true,"","abc"),result.playback)
        assertNull(TogetherWire.invite("roomId=x&inviterId=bad"))
    }
    @Test fun roomGateRejectsHeartbeatEchoAndOutOfOrderSeek(){
        val gate=RoomOperationGate()
        val seek=RoomPlayback("1",9000,true,"seek","one","peer",2)
        assertTrue(gate.accept(seek,"self"))
        assertFalse(gate.accept(seek,"self"))
        assertFalse(gate.accept(seek.copy(operationId="older",sequence=1),"self"))
        assertFalse(gate.accept(seek.copy(operationId="unordered",sequence=null),"self"))
        assertFalse(gate.accept(seek.copy(operationId="mine",actorId="self",sequence=3),"self"))
        assertFalse(gate.accept(seek.copy(command="",operationId="heartbeat"),"self"))
        assertNull(TogetherWire.invite("https://evil.test/?roomId=room_1&inviterId=123"))
    }
    @Test fun cardSizesRubyArchiveAndLocalization(){
        val bitmap=CardDesignRenderer.render(CardDesign("Song","Artist","A\nB",aspect=1),null,320)
        assertEquals(320,bitmap.width);assertEquals(320,bitmap.height)
        assertEquals("東京",CardRuby.styled("東京《とうきょう》",false).toString())
        assertEquals(10,InterviewArchive.entries.size);assertEquals(15,MoonChapters.titles.size)
        assertEquals("Spring Thief",CatalogData.localizedSongTitle("春泥棒",3,AppLanguage.EN))
        assertEquals("Lyric card studio",AppStringsCatalog.forLanguage(AppLanguage.EN).studio.studio)
        bitmap.recycle()
    }
}
