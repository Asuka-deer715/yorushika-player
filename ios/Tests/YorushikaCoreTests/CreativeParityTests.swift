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
        let results=VideoWire.parse(platform:.netease,raw:#"{"result":{"mvs":[{"id":123,"name":"MV","artistName":"Band","duration":199000}]}}"#)
        XCTAssertEqual(results.first?.remoteId,"123")
        XCTAssertEqual(results.first?.durationSeconds,199)
        XCTAssertEqual(VideoWire.stream(.netease,#"{"code":200,"data":{"url":"http://v.music.126.net/a.mp4"}}"#,id:"123"),"https://v.music.126.net/a.mp4")
        XCTAssertEqual(VideoWire.stream(.netease,#"{"code":200,"data":{"brs":{"480":"http://vodkgeyttp8.vod.126.net/480.mp4","720":"http://vodkgeyttp8.vod.126.net/720.mp4"}}}"#,id:"123"),"https://vodkgeyttp8.vod.126.net/720.mp4")
        XCTAssertEqual(VideoWire.extractErrorReason(.netease,#"{"code":200,"data":{"code":-125,"msg":"版权方要求，当前资源暂时无法使用"}}"#,id:"123"),"版权方要求，当前资源暂时无法使用")
        XCTAssertNil(VideoWire.stream(.netease,#"{"code":200,"data":{"url":"https://music.126.net.evil.test/a.mp4"}}"#,id:"123"))
        let qqList=VideoWire.parse(platform:.qq,raw:#"{"req":{"data":{"body":{"mv":{"list":[{"v_id":"q001","mv_name":"晴る","singer_list":[{"name":"ヨルシカ"}],"uploader_uin":"0","notplay":1,"msg":"当前国家或地区暂不支持播放"}]}}}}}"#)
        XCTAssertEqual(qqList.first?.unavailableReason,"当前国家或地区暂不支持播放")
        XCTAssertEqual(VideoWire.stream(.qq,#"{"mvUrl":{"code":0,"data":{"q001":{"mp4":[{"code":0,"filetype":20,"url":["http://mv6.music.tc.qq.com/","https://mv.music.tc.qq.com/"],"freeflow_url":["http://mv6.music.tc.qq.com/mv.mp4","https://mv.music.tc.qq.com/mv.mp4"]}]}}}}"#,id:"q001"),"https://mv.music.tc.qq.com/mv.mp4")
        XCTAssertTrue(VideoWire.extractErrorReason(.qq,#"{"req":{"code":0,"data":{"q001":{"mp4":[{"code":2000,"url":[]}]}}}}"#,id:"q001")?.contains("版权") == true)
        let kgHash="0123456789abcdef0123456789abcdef"
        let kgList=VideoWire.parse(platform:.kugou,raw:"{\"status\":1,\"data\":{\"info\":[{\"hash\":\"\(kgHash)\",\"filename\":\"晴る\",\"singername\":\"ヨルシカ\",\"duration\":276}]}}")
        XCTAssertEqual(kgList.first?.remoteId,kgHash)
        XCTAssertEqual(VideoWire.stream(.kugou,#"{"status":1,"mvdata":{"le":{"downurl":"https://mvcdn.kugou.com/le.mp4"},"sq":{"downurl":"https://mvcdn.kugou.com/sq.mp4"}}}"#,id:kgHash),"https://mvcdn.kugou.com/sq.mp4")
        XCTAssertTrue(VideoWire.extractErrorReason(.kugou,#"{"status":1,"privilege":5,"mvdata":{"sq":{}}}"#,id:kgHash)?.contains("privilege=5") == true)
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
