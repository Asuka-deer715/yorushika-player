package com.yorushika.player

import com.yorushika.player.core.*
import com.yorushika.player.online.*
import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.*
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[34])
class CreativeParityTest {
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
