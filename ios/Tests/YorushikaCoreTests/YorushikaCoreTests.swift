import XCTest
@testable import YorushikaCore

final class YorushikaCoreTests: XCTestCase {

    func testLrcParsingAndActiveLineLookup() {
        let lrc = """
        [00:05.00] 晴る
        [00:12.50] 雲になる
        [00:20.00] 海へ
        """
        let lines = LyricsParser.parse(lrc)
        XCTAssertEqual(lines.count, 3)
        XCTAssertEqual(LyricsParser.activeLineIndex(in: lines, positionSeconds: 4.0), nil)
        XCTAssertEqual(LyricsParser.activeLineIndex(in: lines, positionSeconds: 6.0), 0)
        XCTAssertEqual(LyricsParser.activeLineIndex(in: lines, positionSeconds: 13.0), 1)
        XCTAssertEqual(LyricsParser.activeLineIndex(in: lines, positionSeconds: 12.0, offsetSeconds: 1.0), 1)
    }

    func testCatalogCategoriesAndMultilingualCoverMatching() {
        XCTAssertEqual(CatalogData.releases.count, 12)
        XCTAssertFalse(CatalogData.releases(for: .nbuna).isEmpty)
        XCTAssertFalse(CatalogData.releases(for: .suis).isEmpty)
        XCTAssertFalse(CatalogData.releases(for: .collab).isEmpty)
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "01 - Robber And Bouquet"), "creation")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Rain with Cappuccino"), "elma")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "思想犯"), "plagiarism")
    }

    func testStoryGalleryAndI18nStrings() {
        XCTAssertEqual(StoryData.chapters.count, 7)
        XCTAssertEqual(StoryData.defaultOfficialGallery.count, 6)
        XCTAssertEqual(AppStrings.forLanguage(.en).tabSettings, "Settings")
        XCTAssertEqual(AppStrings.forLanguage(.ja).viewBookshelf, "本棚")
    }

    func testOnlineParsersAndMultiSourceFailover() async {
        let lrclibJson = #"[{"id":1,"trackName":"春泥棒","artistName":"ヨルシカ","albumName":"創作","duration":290,"syncedLyrics":"[00:01.00] 花びら","plainLyrics":"花びら"}]"#
        XCTAssertEqual(LrclibOnlineLyricsService.parseSearchJson(lrclibJson).count, 1)

        let neteaseJson = #"{"result":{"songs":[{"id":101,"name":"春泥棒","ar":[{"name":"ヨルシカ"}],"al":{"name":"創作"},"dt":290000,"fee":1}]}}"#
        let neteaseTracks = MultiPlatformOnlineMusicService.parseNeteaseSearchJson(neteaseJson)
        XCTAssertEqual(neteaseTracks.count, 1)
        XCTAssertTrue(neteaseTracks[0].feeLimited)

        let qqJson = #"{"data":{"song":{"list":[{"songmid":"qq101","songname":"春泥棒","singer":[{"name":"ヨルシカ"}],"albumname":"創作","interval":290,"pay":{"payplay":0}}]}}}"#
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseQqSearchJson(qqJson).count, 1)

        let kugouJson = #"{"data":{"info":[{"hash":"kg101","songname":"春泥棒","singername":"ヨルシカ","album_name":"創作","duration":290,"privilege":0}]}}"#
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseKugouSearchJson(kugouJson).count, 1)

        final class MockOnlineService: OnlineMusicServicing, @unchecked Sendable {
            func searchTracks(platform: OnlinePlatform, query: String) async -> [OnlineTrack] {
                switch platform {
                case .netease:
                    return [OnlineTrack(id: "netease:1", platform: .netease, remoteId: "1", title: "春泥棒", artist: "ヨルシカ", feeLimited: true)]
                case .qq:
                    return [OnlineTrack(id: "qq:1", platform: .qq, remoteId: "1", title: "春泥棒", artist: "ヨルシカ", streamUrl: "https://qq.example/haru.m4a", feeLimited: false)]
                case .kugou:
                    return [OnlineTrack(id: "kugou:1", platform: .kugou, remoteId: "1", title: "春泥棒", artist: "ヨルシカ", streamUrl: "https://kg.example/haru.mp3", feeLimited: false)]
                }
            }
            func fetchPlaylist(platform: OnlinePlatform, playlistId: String) async -> OnlinePlaylistSummary? { nil }
            func resolveStreamUrl(track: OnlineTrack) async -> String? { track.streamUrl.isEmpty ? nil : track.streamUrl }
        }

        let credStore = InMemoryCredentialStore()
        credStore.saveCredential(platform: .netease, cookie: "MUSIC_U=abc", nickname: "Elma", customApiBaseUrl: "")
        XCTAssertEqual(credStore.loadCookie(platform: .netease), "MUSIC_U=abc")

        let resolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: MockOnlineService(),
            track: neteaseTracks[0],
            accounts: credStore.loadAccountStates(),
            preferredOrder: SourceRouting.defaultOrder,
            respectUserOrder: true
        )
        XCTAssertEqual(resolution?.resolvedPlatform, .qq)
        XCTAssertEqual(resolution?.fallbackFrom, .netease)
    }
}
