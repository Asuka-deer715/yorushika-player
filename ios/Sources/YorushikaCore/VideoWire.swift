import Foundation
public struct OnlineVideo:Identifiable,Sendable {
    public let platform:OnlinePlatform
    public let remoteId:String
    public let title:String
    public let artist:String
    public let cover:String
    public var id:String{platform.rawValue+":"+remoteId}
}
public enum VideoWire {
    public static func validId(_ p:OnlinePlatform,_ id:String)->Bool{
        let pattern=p == .netease ? "^[1-9][0-9]*$":p == .qq ? "^[A-Za-z0-9]{1,32}$":"^[a-fA-F0-9]{32}$"
        return id.range(of:pattern,options:.regularExpression) != nil
    }
    private static func string(_ value:Any?)->String{if let s=value as? String{return s};if let n=value as? NSNumber{return n.stringValue};return ""}
    public static func parse(platform:OnlinePlatform,raw:String?)->[OnlineVideo]{
        guard let root=TogetherWire.parse(raw) else{return []}
        let req=(root["req"] as? [String:Any])?["data"] as? [String:Any]
        let d=(req?["body"] as? [String:Any]) ?? TogetherWire.data(root)
        let rows:[[String:Any]]
        switch platform{
        case .netease:rows=(root["result"] as? [String:Any])?["mvs"] as? [[String:Any]] ?? []
        case .qq:rows=((d["mv"] as? [String:Any])?["list"] ?? d["list"]) as? [[String:Any]] ?? []
        case .kugou:rows=d["lists"] as? [[String:Any]] ?? []
        }
        return rows.prefix(20).compactMap{row in
            let id=string(row[platform == .netease ? "id":platform == .qq ? "vid":"MvHash"] ?? row["v_id"])
            let title=string(row["name"] ?? row["title"] ?? row["MvName"] ?? row["mv_name"])
            guard validId(platform,id),!title.isEmpty else{return nil}
            if platform == .qq, (row["notplay"] as? Int ?? 0) != 0 || !["","0"].contains(string(row["uploader_uin"])){return nil}
            let names=(row["singer_list"] as? [[String:Any]])?.compactMap{$0["name"] as? String}.joined(separator:" / ")
            return OnlineVideo(platform:platform,remoteId:id,title:title,artist:string(row["artistName"] ?? row["SingerName"] ?? names),cover:string(row["cover"]))
        }
    }
    public static func kugouPermitted(_ raw:String?,id:String)->Bool{
        guard let root=TogetherWire.parse(raw),root["status"] as? Int==1,let rows=root["data"] as? [[String:Any]]else{return false}
        return rows.contains{row in string(row["hash"]).lowercased()==id.lowercased() && row["status"] as? Int==1 && row["fail_process"] as? Int==0 && row["pay_type"] as? Int==0 && row["privilege"] as? Int==0}
    }
    public static func stream(_ p:OnlinePlatform,_ raw:String?,id:String)->String?{
        guard let root=TogetherWire.parse(raw)else{return nil}
        let d=TogetherWire.data(root)
        let result:String
        switch p{
        case .netease:guard root["code"] as? Int==200 else{return nil};result=string(d["url"])
        case .qq:
            if let direct=root["req"] as? [String:Any] {
                guard direct["code"] as? Int==0,let rows=((direct["data"] as? [String:Any])?[id] as? [String:Any])?["mp4"] as? [[String:Any]] else{return nil}
                result=rows.filter{$0["code"] as? Int==0}.sorted{($0["filetype"] as? Int ?? 0)>($1["filetype"] as? Int ?? 0)}.compactMap{(($0["url"] ?? $0["freeflow_url"]) as? [String])?.first}.first ?? ""
            }else{
                guard root["code"] as? Int==200,let files=(root["files"] ?? d["files"]) as? [[String:Any]]else{return nil}
                result=files.sorted{($0["quality"] as? Int ?? 0)>($1["quality"] as? Int ?? 0)}.compactMap{($0["urls"] as? [String])?.first}.first ?? ""
            }
        case .kugou:
            guard root["status"] as? Int==1,(root["privileges"] as? [String:Int])?[id.lowercased()]==0 else{return nil}
            result=string(((d[id.lowercased()] ?? d[id.uppercased()]) as? [String:Any])?["downurl"])
        }
        guard let url=URLComponents(string:result),["https","http"].contains(url.scheme ?? ""),let host=url.host,url.user==nil,url.password==nil,url.port==nil else{return nil}
        let domains=p == .netease ? ["music.126.net","music.163.com","vod.126.net"]:p == .qq ? ["music.tc.qq.com","video.qq.com","qqmusic.qq.com","qmv-xyy.tencentmusic.com"]:["kugou.com"]
        guard domains.contains(where:{host==$0||host.hasSuffix("."+$0)}),url.path.range(of:"preview|trial|\\.m3u8",options:[.regularExpression,.caseInsensitive])==nil else{return nil}
        return result
    }
}
