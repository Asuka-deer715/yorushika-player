import XCTest
@testable import YorushikaCore

final class Wave3BTests: XCTestCase {

    func testFolderScannerNaturalSortAndArtistTitleParsing() {
        let unsorted = ["10 - Song.flac", "2 - Song.flac", "1 - Song.mp3", "02 - Song.flac"]
        let sorted = unsorted.sorted { FolderScannerTools.naturalCompare($0, $1) == .orderedAscending }
        XCTAssertEqual(sorted.first, "1 - Song.mp3")
        XCTAssertEqual(sorted.last, "10 - Song.flac")

        XCTAssertTrue(FolderScannerTools.isSupportedAudioFile("track.FLAC"))
        XCTAssertTrue(FolderScannerTools.isSupportedAudioFile("track.opus"))
        XCTAssertFalse(FolderScannerTools.isSupportedAudioFile("cover.png"))

        let p1 = FolderScannerTools.parseArtistAndTitle(fileName: "01 - 春泥棒.flac", defaultArtistPrefix: "ヨルシカ")
        XCTAssertEqual(p1.artist, "ヨルシカ")
        XCTAssertEqual(p1.title, "春泥棒")

        let p2 = FolderScannerTools.parseArtistAndTitle(fileName: "n-buna - 451.flac", defaultArtistPrefix: "ヨルシカ")
        XCTAssertEqual(p2.artist, "n-buna")
        XCTAssertEqual(p2.title, "451")

        let p3 = FolderScannerTools.parseArtistAndTitle(fileName: "5/6.mp3", defaultArtistPrefix: "Yorushika")
        XCTAssertEqual(p3.artist, "Yorushika")
        XCTAssertEqual(p3.title, "5/6")

        let p4 = FolderScannerTools.parseArtistAndTitle(fileName: "01 - Dr. Pepper", defaultArtistPrefix: "ヨルシカ")
        XCTAssertEqual(p4.title, "Dr. Pepper")
    }

    func testHomeCarouselSlidesAndReorder() {
        let custom = [
            CustomHomeCover(id: "c1", imagePath: "/a.jpg", title: "A"),
            CustomHomeCover(id: "c2", imagePath: "/b.jpg", title: "B")
        ]
        let moved = HomeCarouselTools.moveCustomCover(custom, id: "c2", delta: -1)
        XCTAssertEqual(moved.map(\.id), ["c2", "c1"])
        let slides = HomeCarouselTools.buildSlides(
            hiddenIds: ["second-person"],
            customCovers: moved,
            officialLabel: "Official",
            customLabel: { "Custom #\($0)" }
        )
        XCTAssertFalse(slides.contains { $0.releaseId == "second-person" })
        XCTAssertTrue(slides.contains { $0.title == "B" })
    }

    func testWechatQrParserAndConservativeVipAndUserPlaylists() {
        let wait = WechatQrParser.parsePoll("window.wx_errcode=408;window.wx_code='';")
        XCTAssertEqual(WechatQrParser.toQrLoginStatus(wait), .waitingScan)
        let scan = WechatQrParser.parsePoll("window.wx_errcode=404;")
        XCTAssertEqual(WechatQrParser.toQrLoginStatus(scan), .scannedConfirm)
        let exp = WechatQrParser.parsePoll(#"{"wx_errcode":403}"#)
        XCTAssertEqual(WechatQrParser.toQrLoginStatus(exp), .expired)
        let ok = WechatQrParser.parsePoll("window.wx_errcode=405;window.wx_code='WX_CODE_42';")
        XCTAssertEqual(WechatQrParser.toQrLoginStatus(ok), .confirmed)
        XCTAssertEqual(ok.code, "WX_CODE_42")

        XCTAssertNotNil(WechatQrParser.parseQrJson(#"{"uuid":"u_1","qrcode":{"qrcodebase64":"iVBORw0KGgoAAAANSUhEUg=="}}"#))
        XCTAssertNil(WechatQrParser.parseQrJson(#"{"uuid":"u_1","qrcode":{"qrcodebase64":"BAD_DATA=="}}"#))

        XCTAssertEqual(MultiPlatformOnlineMusicService.parseQqMemberStatus(#"{"data":{"vipLevel":"super"}}"#), .yes)
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseQqMemberStatus(#"{"data":{"vipLevel":"free"}}"#), .no)
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseQqMemberStatus(#"{"data":{}}"#), .unknown)
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseKugouMemberStatus(#"{"data":{"is_vip":true}}"#), .yes)
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseKugouMemberStatus(#"{"data":{"is_vip":0}}"#), .no)
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseKugouMemberStatus(#"{"data":{}}"#), .unknown)

        let nePl = MultiPlatformOnlineMusicService.parseNeteaseUserPlaylistsJson(
            #"{"playlist":[{"id":3,"name":"Col","specialType":0,"creator":{"userId":99},"trackCount":5},{"id":1,"name":"Fav","specialType":5,"creator":{"userId":1},"trackCount":20},{"id":2,"name":"Mine","specialType":0,"creator":{"userId":1},"trackCount":10}]}"#,
            userId: 1
        )
        XCTAssertEqual(nePl.map(\.category), [.liked, .created, .collected])
    }

    func testStrictOnlineTrackMatcherAndTrialRejection() {
        XCTAssertTrue(OnlineTrackMatcher.isTrialStream(returnedSeconds: 30, expectedSeconds: 290))
        XCTAssertTrue(OnlineTrackMatcher.isTrialStream(returnedSeconds: 290, expectedSeconds: 290, hasFreeTrialInfo: true))
        XCTAssertFalse(OnlineTrackMatcher.isTrialStream(returnedSeconds: 290, expectedSeconds: 290))
        XCTAssertNil(MultiPlatformOnlineMusicService.extractNeteaseUrl(from: #"{"data":[{"url":"https://a.mp3","time":30000,"freeTrialInfo":{"start":0,"end":30}}]}"#, expectedSeconds: 290))
        XCTAssertEqual(MultiPlatformOnlineMusicService.extractNeteaseUrl(from: #"{"data":[{"url":"https://full.mp3","time":290000}]}"#, expectedSeconds: 290), "https://full.mp3")

        let candidates = [
            OnlineTrack(id: "qq:piano", platform: .qq, remoteId: "piano", title: "春泥棒", artist: "ヨルシカ", album: "Piano Arrange", durationSeconds: 290),
            OnlineTrack(id: "qq:live", platform: .qq, remoteId: "live", title: "春泥棒 (Live)", artist: "ヨルシカ", durationSeconds: 290),
            OnlineTrack(id: "qq:cover", platform: .qq, remoteId: "cover", title: "春泥棒 (Cover)", artist: "Other", durationSeconds: 290),
            OnlineTrack(id: "qq:trial", platform: .qq, remoteId: "trial", title: "春泥棒", artist: "ヨルシカ", durationSeconds: 30),
            OnlineTrack(id: "qq:tv", platform: .qq, remoteId: "tv", title: "春泥棒", artist: "ヨルシカ", durationSeconds: 90),
            OnlineTrack(id: "qq:good", platform: .qq, remoteId: "good", title: "春泥棒", artist: "ヨルシカ", album: "創作", durationSeconds: 290)
        ]
        let matched = OnlineTrackMatcher.recoveryTrackCandidates(candidates, title: "春泥棒", artist: "ヨルシカ", expectedSeconds: 290)
        XCTAssertEqual(matched.map(\.id), ["qq:good"])
    }

    func testAudioFileCacheLruAndOnlineLinkParserAndLegacyDecode() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("yorushika_test_\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        let cache = AudioFileCache(directory: dir, maxTotalBytes: 100, maxFileBytes: 60)
        XCTAssertNil(cache.storeComplete(platform: .netease, remoteId: "1", data: Data(repeating: 1, count: 40), cacheControl: "no-store"))
        XCTAssertNil(cache.storeComplete(platform: .netease, remoteId: "1", data: Data(repeating: 1, count: 80)))
        XCTAssertNotEqual(AudioFileCache.cacheKey(platform: .netease, remoteId: "1"), AudioFileCache.cacheKey(platform: .qq, remoteId: "1"))

        let f1 = try XCTUnwrap(cache.storeComplete(platform: .netease, remoteId: "1", data: Data(repeating: 1, count: 50)))
        try FileManager.default.setAttributes([.modificationDate: Date().addingTimeInterval(-60)], ofItemAtPath: f1.path)
        XCTAssertNotNil(cache.storeComplete(platform: .netease, remoteId: "2", data: Data(repeating: 2, count: 45)))
        XCTAssertNotNil(cache.storeComplete(platform: .netease, remoteId: "3", data: Data(repeating: 3, count: 40)))
        XCTAssertNil(cache.getCachedFile(platform: .netease, remoteId: "1"))
        XCTAssertNotNil(cache.getCachedFile(platform: .netease, remoteId: "2"))
        XCTAssertNotNil(cache.getCachedFile(platform: .netease, remoteId: "3"))
        XCTAssertEqual(cache.totalBytes(), 85)
        cache.clearAll()
        XCTAssertEqual(cache.totalBytes(), 0)

        if case .success(let ne) = OnlineLinkParser.parse("https://music.163.com/#/song?id=1811921555", customTitle: "春泥棒") {
            XCTAssertEqual(ne.platform, .netease)
            XCTAssertEqual(ne.remoteId, "1811921555")
        } else { XCTFail("Expected NetEase success") }

        if case .success(let qq) = OnlineLinkParser.parse("https://y.qq.com/n/ryqq/songDetail/001AbCdEfGhIjK") {
            XCTAssertEqual(qq.platform, .qq)
            XCTAssertEqual(qq.remoteId, "001AbCdEfGhIjK")
        } else { XCTFail("Expected QQ success") }

        if case .success(let bv) = OnlineLinkParser.parse("https://www.bilibili.com/video/BV1xx411c7mD?p=2") {
            XCTAssertEqual(bv.platform, .bilibili)
            XCTAssertEqual(bv.part, 2)
        } else { XCTFail("Expected Bilibili success") }

        if case .failure = OnlineLinkParser.parse("https://b23.tv/short") {} else { XCTFail("Short links must fail") }

        // Backwards compatible decode missing Wave 3B keys
        let legacyJson = #"{"tracks":[],"playlists":[],"lyricsByTrackId":{},"bookmarks":[],"unlockedChapterIds":[],"galleryItems":[],"mvItems":[],"themePreset":"rainCappuccino","appLanguage":"zhCN","themeEffectsEnabled":true,"playbackScene":"rain","catalogViewMode":"列表","sourcePriority":["netease","qq","kugou"],"respectUserSourceOrder":true,"playbackMode":"repeatAll","rememberProgress":true,"portraitDefaultPage":"自动","lyricFontScale":"标准","lastPositionSeconds":0}"#
        let decoded = try JSONDecoder().decode(PersistedAppState.self, from: Data(legacyJson.utf8))
        XCTAssertEqual(decoded.defaultArtistPrefix, "ヨルシカ")
        XCTAssertTrue(decoded.homeCoverCarouselEnabled)
        XCTAssertEqual(decoded.savedOnlineLinks, [])
    }

    func testWave3BFourLanguageI18nAndZeroCjkInEnglish() {
        for lang in AppLanguage.allCases {
            let s = AppStrings.forLanguage(lang)
            let sample = [
                s.importFolderAction, s.defaultPrefixTitle, s.defaultPrefixHint, s.folderScanning,
                s.folderScanSummary(3, 1, 0), s.autoEnrichRunning, s.autoEnrichDone(2, 2),
                s.profileTitle, s.changeAvatarAction, s.resetAvatarAction, s.editNicknameTitle,
                s.homeCarouselTitle, s.homeCarouselSubtitle, s.homeCarouselManage, s.homeCarouselAddPhoto,
                s.homeCarouselReset, s.homeCarouselEmpty, s.customCoverLabel(1), s.officialCoverTag,
                s.qrModeNative, s.qrModeWechat, s.qrWaitScanWechat, s.checkAllStatusAction,
                s.vipBadgeYes, s.vipBadgeNo, s.vipBadgeUnknown, s.accountExpiredHint,
                s.accountPlaylistsTitle, s.refreshPlaylistsAction, s.playlistCatLiked, s.playlistCatCreated,
                s.playlistCatCollected, s.statusCheckedDone, s.audioCacheTitle, s.audioCacheSubtitle,
                s.clearCacheAction, s.cacheClearedMsg, s.onlineLinksTitle, s.onlineLinkPlaceholder,
                s.onlineLinkTitleHint, s.saveOnlineLinkAction, s.onlineLinkSavedMsg, s.openExternalLinkAction,
                s.applyLyricsToCurrentAction, s.applyCoverOnlyAction, s.applyLyricsOnlyAction,
                s.lyricsSearchKeywordHint, s.bookmarkRecoveringMsg, s.trialSkippedMsg, s.onlineLinksEmptyHint
            ]
            for item in sample {
                XCTAssertFalse(item.isEmpty, "Empty string in \(lang)")
                if lang == .en {
                    XCTAssertNil(item.range(of: #"[\u4e00-\u9fff\u3040-\u30ff]"#, options: .regularExpression), "Unexpected CJK in EN: \(item)")
                }
            }
        }
    }
}
