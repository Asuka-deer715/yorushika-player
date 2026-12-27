import Foundation

public struct StoryNote: Codable, Equatable, Identifiable, Sendable {
    public var id: String
    public var title: String
    public var body: String
    public var image: String
    public var clipTrackId: String
    public var clipStartMs: Int64
    public init(id: String = UUID().uuidString,title:String="",body:String="",image:String="",clipTrackId:String="",clipStartMs:Int64=0){
        self.id=id;self.title=title;self.body=body;self.image=image;self.clipTrackId=clipTrackId;self.clipStartMs=clipStartMs
    }
}
public struct CreativeState: Codable, Equatable, Sendable {
    public var preferredVideos: [String: String]?
    public var recentSearches: [String]?
    public var stories: [StoryNote] = []
    public var colors: [String] = []
    public var lyricSizes: [Int] = []
    public var highlight = ""
    public var vertical = false
    public var titleLanguage = 1
    public var playlistView = 0
    public var videoCategories: [String:Int] = [:]
    public var videoTitles: [String:String] = [:]
    public var reduceMotion = false
    public var filmPhotos: [String]? = nil
    public var moonWalked: Set<String>? = nil
    public init() {}
}
