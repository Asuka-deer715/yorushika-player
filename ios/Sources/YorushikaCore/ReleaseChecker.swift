import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public enum ReleaseChecker {
    public static func latestTag() async -> String? {
        let url=URL(string:"https://api.github.com/repos/Asuka-deer715/yorushika-player/releases/latest")!
        var request=URLRequest(url:url,timeoutInterval:8)
        request.setValue("YorushikaPlayer",forHTTPHeaderField:"User-Agent")
        guard let (data,response)=try? await URLSession.shared.data(for:request),
              (response as? HTTPURLResponse)?.statusCode==200,
              let json=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
              let tag=json["tag_name"] as? String,version(tag) != nil else{return nil}
        return tag
    }
    private static func version(_ value:String)->[Int]? {
        let clean=value.hasPrefix("v") || value.hasPrefix("V") ? String(value.dropFirst()):value
        let parts=clean.split(separator:".",omittingEmptySubsequences:false)
        guard parts.count==3,parts.allSatisfy({!$0.isEmpty && $0.allSatisfy(\.isNumber)}),parts.compactMap({Int($0)}).count==3 else{return nil}
        return parts.compactMap{Int($0)}
    }
    public static func isNewer(_ candidate:String,than current:String)->Bool{
        guard let left=version(candidate),let right=version(current)else{return false}
        return zip(left,right).first{$0.0 != $0.1}.map{$0.0 > $0.1} ?? false
    }
}
