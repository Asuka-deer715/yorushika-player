import XCTest
@testable import YorushikaCore

final class CreativeParityTests:XCTestCase {
    func testNetEaseQRCodeNestedKeyAndCookie() {
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseNeteaseQrKey(#"{"code":200,"data":{"unikey":"sample-key"}}"#), "sample-key")
        let result = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(
            #"{"code":200,"data":{"code":803,"cookie":"MUSIC_U=sample-token;","nickname":"Listener"}}"#,
            cookies: ["__csrf": "sample"])
        XCTAssertEqual(result.status, .confirmed)
        XCTAssertTrue(result.cookie.contains("MUSIC_U=sample-token"))
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(#"{"code":803}"#, cookies: ["__csrf": "sample"]).status, .error)
    }
    func testStateRoundTrip()throws{
        var value=CreativeState()
        value.stories=[StoryNote(id:"id",title:"Story",body:"Body",clipTrackId:"song",clipStartMs:4000)]
        value.colors=["#000000","#111111","#FFFFFF","#BBBBBB","#AABBCC","#333333"]
        value.lyricSizes=[25,17,14];value.videoCategories=["a":1];value.filmPhotos=["file:///photo"];value.moonWalked=["ルラ"]
        XCTAssertEqual(try JSONDecoder().decode(CreativeState.self,from:JSONEncoder().encode(value)),value)
        let older=try JSONDecoder().decode(PersistedAppState.self,from:Data("{}".utf8))
        XCTAssertEqual(older.creative,CreativeState())
    }
    func testVideoPermission(){
        let results=VideoWire.parse(platform:.netease,raw:#"{"result":{"mvs":[{"id":123,"name":"MV","artistName":"Band"}]}}"#)
        XCTAssertEqual(results.first?.remoteId,"123")
        XCTAssertEqual(VideoWire.stream(.netease,#"{"code":200,"data":{"url":"https://v.music.126.net/a.mp4"}}"#,id:"123"),"https://v.music.126.net/a.mp4")
        XCTAssertNil(VideoWire.stream(.netease,#"{"code":200,"data":{"url":"https://music.126.net.evil.test/a.mp4"}}"#,id:"123"))
        XCTAssertFalse(VideoWire.kugouPermitted(#"{"status":1,"data":[{"hash":"a","status":1,"fail_process":0,"pay_type":1,"privilege":0}]}"#,id:"a"))
    }
    func testTogetherProjection(){
        let invite=TogetherWire.invite("https://st.music.163.com/listen-together/share/?roomId=room_1&inviterId=123")
        XCTAssertEqual(invite?.0,"room_1")
        XCTAssertEqual(invite?.1,"123")
        let raw=#"{"code":200,"data":{"roomInfo":{"roomId":"room_1","roomUsers":[{"userInfo":{"nickname":"Alice"}}]},"playlist":{"displayList":{"result":[1,2]}},"commandInfo":{"targetSongId":"1","progress":5000,"playStatus":"PLAY","commandId":"abc"}}}"#
        let state=TogetherWire.apply(RoomState(),TogetherWire.parse(raw)!)
        XCTAssertEqual(state.members,["Alice"]);XCTAssertEqual(state.songs,["1","2"])
        XCTAssertEqual(state.playback,RoomPlayback(songId:"1",position:5000,playing:true,operationId:"abc"))
    }
    func testRoomGateRejectsHeartbeatEchoAndOutOfOrderSeek(){
        var gate=RoomOperationGate()
        let seek=RoomPlayback(songId:"1",position:9000,playing:true,command:"seek",operationId:"one",actorId:"peer",sequence:2)
        XCTAssertTrue(gate.accept(seek,ownUserId:"self"))
        XCTAssertFalse(gate.accept(seek,ownUserId:"self"))
        XCTAssertFalse(gate.accept(RoomPlayback(songId:"1",position:3000,playing:true,command:"SEEK",operationId:"older",actorId:"peer",sequence:1),ownUserId:"self"))
        XCTAssertFalse(gate.accept(RoomPlayback(songId:"1",position:3000,playing:true,command:"SEEK",operationId:"unordered",actorId:"peer"),ownUserId:"self"))
        XCTAssertFalse(gate.accept(RoomPlayback(songId:"1",position:3000,playing:true,command:"SEEK",operationId:"mine",actorId:"self",sequence:3),ownUserId:"self"))
        XCTAssertFalse(gate.accept(RoomPlayback(songId:"1",position:3000,playing:true,operationId:"sample"),ownUserId:"self"))
        XCTAssertNil(TogetherWire.invite("https://evil.test/?roomId=room_1&inviterId=123"))
    }
    func testInterviewsMoonAndTitles(){
        XCTAssertEqual(InterviewArchive.entries.count,10)
        XCTAssertEqual(MoonChapters.titles.count,15)
        XCTAssertEqual(CatalogData.localizedSongTitle("春泥棒",setting:3,language:.en),"Spring Thief")
        XCTAssertEqual(AppStrings.forLanguage(.en).studio.studio,"Lyric card studio")
    }
}
