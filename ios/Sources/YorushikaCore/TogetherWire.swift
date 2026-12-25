import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private final class InviteRedirectDelegate:NSObject,URLSessionTaskDelegate,@unchecked Sendable {
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping @Sendable(URLRequest?)->Void){completionHandler(nil)}
}

public struct RoomPlayback: Equatable, Sendable {
    public let songId:String
    public let position:Int64
    public let playing:Bool
    public let command:String
    public let operationId:String
    public let actorId:String
    public let sequence:Int64?
    public let timestamp:Int64?
    public init(songId:String,position:Int64,playing:Bool,command:String="",operationId:String="",actorId:String="",sequence:Int64?=nil,timestamp:Int64?=nil){
        self.songId=songId;self.position=position;self.playing=playing;self.command=command;self.operationId=operationId;self.actorId=actorId;self.sequence=sequence;self.timestamp=timestamp
    }
}
public struct RoomState: Equatable, Sendable {
    public var id=""
    public var invite=""
    public var members:[String]=[]
    public var songs:[String]=[]
    public var playback:RoomPlayback?
    public var playlistVersion:Int64=0
    public var reconnecting=false
    public var error=false
    public init(){}
}
public enum TogetherWire {
    public static let paths=["status":"/api/listen/together/status/get","create":"/api/listen/together/room/create","check":"/api/listen/together/room/check","join":"/api/listen/together/play/invitation/accept","playlist":"/api/listen/together/sync/playlist/get","replace":"/api/listen/together/sync/list/command/report","command":"/api/listen/together/play/command/report","heartbeat":"/api/listen/together/heartbeat","end":"/api/listen/together/end/v2"]
    public static func resolveInvite(_ raw:String) async -> (String,String)? {
        if let parsed=invite(raw){return parsed}
        guard let range=raw.range(of:#"https://163cn\.tv/[A-Za-z0-9_-]+"#,options:.regularExpression),
              let url=URL(string:String(raw[range]))else{return nil}
        let config=URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest=5
        let session=URLSession(configuration:config,delegate:InviteRedirectDelegate(),delegateQueue:nil)
        defer{session.finishTasksAndInvalidate()}
        var request=URLRequest(url:url);request.httpMethod="HEAD"
        guard let (_,response)=try? await session.data(for:request),let http=response as? HTTPURLResponse,(300...399).contains(http.statusCode),
            let location=http.value(forHTTPHeaderField:"Location"),let parts=URLComponents(string:location),parts.scheme=="https",
            ["st.music.163.com","y.music.163.com","music.163.com"].contains(parts.host ?? ""),parts.user==nil,parts.password==nil,parts.port==nil else{return nil}
        return invite(location)
    }
    public static func invite(_ raw:String)->(String,String)? {
        guard raw.count<=8192,!raw.unicodeScalars.contains(where:{$0.value<9}) else{return nil}
        var value=raw
        if let range=raw.range(of:#"https?://[^\s<>"“”]+"#,options:.regularExpression){
            let link=String(raw[range]).trimmingCharacters(in:CharacterSet(charactersIn:"，。；！）)"))
            guard let url=URLComponents(string:link),["st.music.163.com","y.music.163.com","music.163.com"].contains(url.host ?? ""),url.user==nil,url.password==nil,url.port==nil else{return nil}
            value=link
        }
        for _ in 0..<2{value=value.removingPercentEncoding ?? value}
        func match(_ pattern:String)->String?{
            guard let regex=try? NSRegularExpression(pattern:pattern),let found=regex.firstMatch(in:value,range:NSRange(value.startIndex...,in:value)),let range=Range(found.range(at:1),in:value) else{return nil}
            return String(value[range])
        }
        guard let room=match(#"(?:^|[?&#\s])roomId=([A-Za-z0-9_-]{1,128})(?=$|[&#\s])"#),let user=match(#"(?:^|[?&#\s])inviterId=([1-9]\d{0,19})(?=$|[&#\s])"#)else{return nil}
        return(room,user)
    }
    public static func parse(_ raw:String?)->[String:Any]?{
        guard let raw,let data=raw.data(using:.utf8)else{return nil}
        return try? JSONSerialization.jsonObject(with:data) as? [String:Any]
    }
    public static func data(_ body:[String:Any])->[String:Any]{body["data"] as? [String:Any] ?? body}
    private static func str(_ value:Any?)->String{
        if let string=value as? String{return string}
        if let n=value as? NSNumber{return n.stringValue}
        return ""
    }
    public static func room(_ body:[String:Any])->String{
        let d=data(body),info=(d["roomInfo"] ?? d["room"]) as? [String:Any] ?? [:]
        let raw=str(info["roomId"] ?? d["roomId"])
        return raw.range(of:"^[A-Za-z0-9_-]{1,128}$",options:.regularExpression) != nil ? raw : ""
    }
    public static func ok(_ body:[String:Any]?)->Bool{
        guard let body else{return false}
        return (body["code"] as? Int ?? 200)==200 && (data(body)["success"] as? Bool ?? true)
    }
    public static func apply(_ previous:RoomState,_ body:[String:Any],userId:String="")->RoomState{
        var state=previous
        let d=data(body),info=(d["roomInfo"] ?? d["room"]) as? [String:Any] ?? [:]
        if !room(body).isEmpty{state.id=room(body)}
        if let users=(info["roomUsers"] ?? d["roomUsers"]) as? [[String:Any]]{
            state.members=users.compactMap{row in ((row["userInfo"] ?? row["user"]) as? [String:Any] ?? row)["nickname"] as? String}
        }
        if let list=d["playlist"] as? [String:Any],let display=((list["displayList"] as? [String:Any])?["result"] ?? list["displayList"]) as? [Any]{
            state.songs=display.map{str(($0 as? [String:Any])?["id"] ?? $0)}.filter{$0.range(of:"^[1-9][0-9]*$",options:.regularExpression) != nil}
        }
        if let versions=(d["playlist"] as? [String:Any])?["version"] as? [[String:Any]],
           let own=versions.first(where:{str($0["userId"])==userId}),let version=own["version"] as? NSNumber{state.playlistVersion=version.int64Value}
        let command=d["playCommand"] as? [String:Any]
        // 拆分过长的 ?? 链，避免 Swift 编译器在 Intel macOS 上类型推断超时
        let rawCandidates: [Any?] = [
            d["commandInfo"],
            command?["commandInfo"],
            d["playCommand"],
            d["playbackInfo"],
            d["playback"],
            d["playingInfo"],
            info["playback"],
            info["playStatus"],
            d["playStatus"],
            d,
        ]
        let raw: Any? = rawCandidates.compactMap { $0 }.first
        let p=raw as? [String:Any] ?? parse(raw as? String) ?? [:]
        let song=str(p["targetSongId"] ?? p["songId"] ?? p["trackId"])
        let status=str(p["playStatus"] ?? p["status"])
        let position=(p["progress"] ?? p["positionMs"]) as? NSNumber
        if song.range(of:"^[1-9][0-9]*$",options:.regularExpression) != nil,["PLAY","PAUSE"].contains(status),let position,position.int64Value>=0 {
            let op=["commandId","eventId","serverSeq","clientSeq","commandTime","timestamp"].map{str(p[$0])}.first{!$0.isEmpty} ?? ""
            state.playback=RoomPlayback(songId:song,position:position.int64Value,playing:status=="PLAY",command:str(p["commandType"]),operationId:op,actorId:str(p["userId"] ?? p["operatorId"]),sequence:((p["serverSeq"] ?? p["clientSeq"]) as? NSNumber)?.int64Value,timestamp:((p["commandTime"] ?? p["timestamp"]) as? NSNumber)?.int64Value)
        }
        state.error=false;state.reconnecting=false
        return state
    }
}
