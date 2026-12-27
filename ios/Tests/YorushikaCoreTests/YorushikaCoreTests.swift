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
        XCTAssertEqual(CatalogData.releases.count, 105)
        XCTAssertEqual(CatalogData.releases(for: .band).count, 46)
        XCTAssertEqual(CatalogData.releases(for: .nbuna).count, 4)
        XCTAssertEqual(CatalogData.releases(for: .suis).count, 7)
        XCTAssertEqual(CatalogData.releases(for: .collabN).count, 34)
        XCTAssertEqual(CatalogData.releases(for: .collabS).count, 14)
        XCTAssertEqual(CatalogData.officialMvTracks.count, 19)
        XCTAssertTrue(CatalogData.hasVerifiedOfficialVideo("春泥棒"))
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "01 - Robber And Bouquet"), "creation")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Rain with Cappuccino"), "elma")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "思想犯"), "plagiarism")
        XCTAssertTrue(CatalogData.sameSongTitle("蓝二乘", "藍二乗"))
        XCTAssertTrue(CatalogData.sameSongTitle("花に亡灵 (花中亡灵)", "花に亡霊"))
        XCTAssertEqual(CatalogData.displayCatalogTitle("始発カフカ"), "始発とカフカ")
    }

    func testStoryGalleryAndAllFourI18nLanguages() {
        XCTAssertEqual(StoryData.chapters.count, 10)
        XCTAssertEqual(StoryData.bookshelfEntries.count, 13)
        XCTAssertEqual(StoryData.defaultOfficialGallery.count, 60)
        XCTAssertEqual(StoryData.defaultOfficialGallery.filter { $0.room == .officialCovers }.count, 56)
        XCTAssertEqual(StoryData.defaultOfficialGallery.filter { $0.room == .collaborations }.count, 1)
        XCTAssertEqual(StoryData.defaultOfficialGallery.filter { $0.room == .exhibitions }.count, 3)
        XCTAssertEqual(ThemePreset.allCases.count, 9)
        XCTAssertTrue(ThemePreset.fire451.isHiddenUntilUnlocked)
        XCTAssertEqual(SeekThumbPreset.allCases.count, 5)
        XCTAssertEqual(StoryData.unlockThresholdSeconds(durationSeconds: 100), 30.0, accuracy: 0.01)
        XCTAssertEqual(StoryData.unlockThresholdSeconds(durationSeconds: 10), 8.0, accuracy: 0.01)

        for lang in AppLanguage.allCases {
            let s = AppStrings.forLanguage(lang)
            XCTAssertFalse(s.tabHome.isEmpty)
            XCTAssertFalse(s.libraryTitle.isEmpty)
            XCTAssertFalse(s.releaseDetailTitle.isEmpty)
            XCTAssertFalse(s.playlistsTitle.isEmpty)
            XCTAssertFalse(s.nowPlayingTitle.isEmpty)
            XCTAssertFalse(s.settingsTitle.isEmpty)
            XCTAssertFalse(s.routingAndCredentials.isEmpty)
            XCTAssertFalse(s.saveEncrypted.isEmpty)
            XCTAssertFalse(s.viewTimeline.isEmpty)
            XCTAssertFalse(s.storyTabBookshelf.isEmpty)
            XCTAssertFalse(s.seekThumbTitle.isEmpty)
            for mode in PlaybackMode.allCases {
                XCTAssertFalse(s.label(for: mode).isEmpty)
            }
            for preset in ThemePreset.allCases {
                XCTAssertFalse(s.label(for: preset).isEmpty)
                XCTAssertFalse(s.subtitle(for: preset).isEmpty)
            }
            for cat in ReleaseCategory.allCases {
                XCTAssertFalse(s.label(for: cat).isEmpty)
            }
            for room in GalleryRoom.allCases {
                XCTAssertFalse(s.label(for: room).isEmpty)
            }
            for bCat in BookshelfCategory.allCases {
                XCTAssertFalse(s.label(for: bCat).isEmpty)
            }
            for thumb in SeekThumbPreset.allCases {
                XCTAssertFalse(s.label(for: thumb).isEmpty)
            }
            for platform in OnlinePlatform.allCases {
                XCTAssertFalse(s.label(for: platform).isEmpty)
                XCTAssertFalse(s.shortLabel(for: platform).isEmpty)
            }
        }

        let en = AppStrings.forLanguage(.en)
        XCTAssertEqual(en.tabSettings, "Settings")
        XCTAssertEqual(en.onlineSources, "Online Sources")
        XCTAssertEqual(en.rememberProgress, "Remember Progress")
        XCTAssertEqual(en.saveEncrypted, "Save Encrypted")
        // Verify English dictionary contains no CJK characters in core + Wave 2 labels
        let enSample = [
            en.tabHome, en.tabLibrary, en.tabCatalog, en.tabPlaylists, en.tabSettings,
            en.libraryTitle, en.releaseDetailTitle, en.nowPlayingTitle, en.routingTitle, en.saveEncrypted,
            en.viewTimeline, en.favoriteReleasesOnly, en.playAlbum, en.addAlbumToPlaylist,
            en.listenOnline, en.storyTabBookshelf, en.storyResetProgress, en.bookshelfListenSong,
            en.galleryRenameTitle, en.galleryPlayTrackHere, en.seekThumbTitle, en.followThemeColor
        ].joined(separator: " ")
        XCTAssertNil(enSample.range(of: #"[\u4e00-\u9fff]"#, options: .regularExpression))

        XCTAssertEqual(AppStrings.forLanguage(.ja).viewBookshelf, "本棚")
        XCTAssertEqual(AppStrings.forLanguage(.zhTW).tabSettings, "設定")
    }

    func testCookieNormalizerAndEapiEncrypt() {
        let bare = CookieNormalizer.normalize(platform: .netease, raw: "  DEADBEEF012345  \n")
        XCTAssertEqual(bare, "MUSIC_U=DEADBEEF012345; os=pc; appver=2.9.7")

        let full = CookieNormalizer.normalize(platform: .netease, raw: "MUSIC_U=abc; os=pc; appver=3.0.0")
        XCTAssertEqual(full, "MUSIC_U=abc; os=pc; appver=3.0.0")

        let qq = CookieNormalizer.normalize(platform: .qq, raw: "qm_keyst=xyz")
        XCTAssertEqual(qq, "qm_keyst=xyz")

        #if canImport(CommonCrypto) && canImport(CryptoKit)
        let encrypted = MultiPlatformOnlineMusicService.eapiEncrypt(
            apiPath: "/api/nuser/account/get",
            payloadJson: "{}"
        )
        XCTAssertNotNil(encrypted)
        XCTAssertTrue((encrypted?.count ?? 0) >= 32)
        XCTAssertEqual((encrypted?.count ?? 0) % 32, 0)
        XCTAssertEqual(encrypted, encrypted?.uppercased())
        #endif
    }

    func testOnlineParsersModernAndLegacyAndMultiSourceFailover() async {
        let lrclibJson = #"[{"id":1,"trackName":"春泥棒","artistName":"ヨルシカ","albumName":"創作","duration":290,"syncedLyrics":"[00:01.00] 花びら","plainLyrics":"花びら"}]"#
        XCTAssertEqual(LrclibOnlineLyricsService.parseSearchJson(lrclibJson).count, 1)

        let neteaseJson = #"{"result":{"songs":[{"id":101,"name":"春泥棒","ar":[{"name":"ヨルシカ"}],"al":{"name":"創作"},"dt":290000,"fee":1}]}}"#
        let neteaseTracks = MultiPlatformOnlineMusicService.parseNeteaseSearchJson(neteaseJson)
        XCTAssertEqual(neteaseTracks.count, 1)
        XCTAssertTrue(neteaseTracks[0].feeLimited)

        // Legacy QQ JSON
        let qqLegacyJson = #"{"data":{"song":{"list":[{"songmid":"qq101","songname":"春泥棒","singer":[{"name":"ヨルシカ"}],"albumname":"創作","interval":290,"pay":{"payplay":0}}]}}}"#
        XCTAssertEqual(MultiPlatformOnlineMusicService.parseQqSearchJson(qqLegacyJson).count, 1)

        // Modern QQ musicu.fcg JSON
        let qqModernJson = #"{"req":{"data":{"body":{"song":{"list":[{"mid":"001abc","name":"春泥棒","singer":[{"name":"ヨルシカ"}],"album":{"name":"創作"},"interval":290,"pay":{"pay_play":1}}]}}}}}"#
        let qqModern = MultiPlatformOnlineMusicService.parseQqSearchJson(qqModernJson)
        XCTAssertEqual(qqModern.count, 1)
        XCTAssertEqual(qqModern[0].remoteId, "001abc")
        XCTAssertEqual(qqModern[0].album, "創作")
        XCTAssertTrue(qqModern[0].feeLimited)

        // Modern Kugou song_search_v2 JSON with <em> tags
        let kugouModernJson = #"{"data":{"lists":[{"FileHash":"HASH123","SongName":"<em>春泥棒</em>","SingerName":"ヨルシカ","AlbumName":"創作","Duration":290,"Privilege":0}]}}"#
        let kugouModern = MultiPlatformOnlineMusicService.parseKugouSearchJson(kugouModernJson)
        XCTAssertEqual(kugouModern.count, 1)
        XCTAssertEqual(kugouModern[0].title, "春泥棒")
        XCTAssertEqual(kugouModern[0].remoteId, "HASH123")

        // 1) When primary platform returns nil streamUrl, failover routes to QQ
        final class FailoverMockService: OnlineMusicServicing, @unchecked Sendable {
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
        XCTAssertEqual(credStore.loadCookie(platform: .netease), "MUSIC_U=abc; os=pc; appver=2.9.7")

        let resolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: FailoverMockService(),
            track: neteaseTracks[0],
            accounts: credStore.loadAccountStates(),
            preferredOrder: SourceRouting.defaultOrder,
            respectUserOrder: true
        )
        XCTAssertEqual(resolution?.resolvedPlatform, .qq)
        XCTAssertEqual(resolution?.fallbackFrom, .netease)

        // 2) VIP account: feeLimited=true MUST still try primary platform first and succeed when stream URL is returned
        final class VipPrimaryMockService: OnlineMusicServicing, @unchecked Sendable {
            func searchTracks(platform: OnlinePlatform, query: String) async -> [OnlineTrack] { [] }
            func fetchPlaylist(platform: OnlinePlatform, playlistId: String) async -> OnlinePlaylistSummary? { nil }
            func resolveStreamUrl(track: OnlineTrack) async -> String? {
                track.platform == .netease ? "http://m701.music.126.net/vip_full.mp3" : nil
            }
        }

        let vipResolution = await MultiPlatformOnlineMusicService.resolveWithFailover(
            service: VipPrimaryMockService(),
            track: neteaseTracks[0],
            accounts: credStore.loadAccountStates(),
            preferredOrder: SourceRouting.defaultOrder,
            respectUserOrder: true
        )
        XCTAssertEqual(vipResolution?.resolvedPlatform, .netease)
        XCTAssertNil(vipResolution?.fallbackFrom)
        XCTAssertEqual(vipResolution?.streamUrl, "http://m701.music.126.net/vip_full.mp3")
    }

    func testPlaylistCoversTrackIdsAndOfficialLyricsParsing() {
        let plJson = #"{"playlist":{"id":999,"name":"King_set喜欢的音乐","coverImgUrl":"http://p1.music.126.net/pl.jpg","creator":{"nickname":"King_set"},"trackCount":250,"tracks":[{"id":1,"name":"Heathens","ar":[{"name":"twenty one pilots"}],"al":{"name":"Heathens","picUrl":"http://p2.music.126.net/t1.jpg"},"dt":195000,"fee":0}],"trackIds":[{"id":1},{"id":2},{"id":3}]}}"#
        let parsed = MultiPlatformOnlineMusicService.parseNeteasePlaylistJson(plJson, fallbackId: "999")
        XCTAssertEqual(parsed?.coverUrl, "https://p1.music.126.net/pl.jpg")
        XCTAssertEqual(parsed?.tracks.first?.coverUrl, "https://p2.music.126.net/t1.jpg")
        XCTAssertEqual(MultiPlatformOnlineMusicService.extractNeteasePlaylistTrackIds(plJson), ["1", "2", "3"])

        let detailJson = #"{"songs":[{"id":2,"name":"春泥棒","ar":[{"name":"ヨルシカ"}],"al":{"name":"創作","picUrl":"http://p2.music.126.net/t2.jpg"},"dt":290000,"fee":0}]}"#
        let details = MultiPlatformOnlineMusicService.parseNeteaseSongDetailJson(detailJson)
        XCTAssertEqual(details.count, 1)
        XCTAssertEqual(details.first?.coverUrl, "https://p2.music.126.net/t2.jpg")

        let neLyrJson = #"{"lrc":{"lyric":"[00:00.00]作词: n-buna\n[00:10.00]花に亡霊"},"tlyric":{"lyric":"[00:10.00]花上的亡灵"},"romalrc":{"lyric":"[00:10.00]hana ni bourei"}}"#
        let neLyr = MultiPlatformOnlineMusicService.parseNeteaseLyricsJson(neLyrJson)
        XCTAssertNotNil(neLyr)
        let origLines = LyricsParser.parse(neLyr!.lrc)
        let transLines = LyricsParser.parse(neLyr!.translationLrc)
        XCTAssertNil(LyricsParser.findMatchedText(in: transLines, targetTimeSeconds: origLines[0].timeSeconds, fallbackIndex: 0))
        XCTAssertEqual(LyricsParser.findMatchedText(in: transLines, targetTimeSeconds: origLines[1].timeSeconds, fallbackIndex: 1), "花上的亡灵")

        let qqLyrJson = #"{"lyric":"[00:05.00]I&apos;m a friend","trans":"[00:05.00]我是朋友"}"#
        let qqLyr = MultiPlatformOnlineMusicService.parseQqLyricsJson(qqLyrJson)
        XCTAssertEqual(qqLyr?.lrc, "[00:05.00]I'm a friend")
        XCTAssertEqual(qqLyr?.translationLrc, "[00:05.00]我是朋友")

        let kgB64 = Data("\u{FEFF}[00:02.00]春泥棒".utf8).base64EncodedString()
        let kgLyr = MultiPlatformOnlineMusicService.parseKugouLyricsJson("{\"content\":\"\(kgB64)\"}")
        XCTAssertEqual(kgLyr?.lrc, "[00:02.00]春泥棒")
    }

    func testQrLoginProtocolsForAllThreePlatforms() {
        let neWait = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(#"{"code":801,"message":"等待扫码"}"#, cookies: [:])
        XCTAssertEqual(neWait.status, .waitingScan)
        let neOk = MultiPlatformOnlineMusicService.parseNeteaseQrPollResponse(#"{"code":803,"nickname":"Elma"}"#, cookies: ["MUSIC_U": "TOK123"])
        XCTAssertEqual(neOk.status, .confirmed)
        XCTAssertTrue(neOk.cookie.contains("MUSIC_U=TOK123"))

        XCTAssertGreaterThan(MultiPlatformOnlineMusicService.qqPtqrToken("sample_qrsig"), 0)
        XCTAssertGreaterThan(MultiPlatformOnlineMusicService.qqGtk("sample_pskey"), 0)
        let qqWait = MultiPlatformOnlineMusicService.parseQqPtuiCb("ptuiCB('66','0','','0','二维码未失效。','')")
        XCTAssertEqual(qqWait.status, .waitingScan)
        let qqOk = MultiPlatformOnlineMusicService.parseQqPtuiCb("ptuiCB('0','0','https://ptlogin2.graph.qq.com/check_sig?a=1','0','登录成功','Amy')")
        XCTAssertEqual(qqOk.status, .confirmed)
        XCTAssertEqual(qqOk.nickname, "Amy")

        let sig = MultiPlatformOnlineMusicService.kugouWebSign(["appid": "1001", "plat": "4"])
        XCTAssertEqual(sig.count, 32)
        let kgCreate = MultiPlatformOnlineMusicService.parseKugouQrCreateJson(
            #"{"status":1,"data":{"qrcode":"kg_qr_1","qrcode_img":"data:image/png;base64,iVBORw0KGgo="}}"#,
            mid: "m1",
            uuid: "u1"
        )
        XCTAssertEqual(kgCreate?.sessionKey, "kg_qr_1")
        let kgOk = MultiPlatformOnlineMusicService.parseKugouQrPollJson(
            #"{"status":1,"data":{"status":4,"token":"kg_tok","userid":4242,"nickname":"Suis"}}"#
        )
        XCTAssertEqual(kgOk.status, .confirmed)
        XCTAssertEqual(kgOk.cookie, "token=kg_tok; userid=4242")
        XCTAssertEqual(kgOk.nickname, "Suis")
    }

    func testWave1ModelsBackwardsCompatibleDecodeAndI18n() throws {
        // Verify legacy persisted JSON (missing new Wave 1 fields) decodes cleanly with safe defaults
        let legacyJson = #"{"tracks":[{"id":"t1","title":"春泥棒","filePath":"file:///a.flac"}],"playlists":[],"lyricsByTrackId":{},"bookmarks":[],"unlockedChapterIds":[],"galleryItems":[],"mvItems":[{"id":"m1","title":"MV","filePath":"file:///m.mp4"}],"themePreset":"rainCappuccino","appLanguage":"zhCN","themeEffectsEnabled":true,"playbackScene":"rain","catalogViewMode":"列表","sourcePriority":["netease","qq","kugou"],"respectUserSourceOrder":true,"playbackMode":"repeatAll","rememberProgress":true,"portraitDefaultPage":"自动","lyricFontScale":"标准","lastPositionSeconds":0}"#
        let decoded = try JSONDecoder().decode(PersistedAppState.self, from: Data(legacyJson.utf8))
        XCTAssertEqual(decoded.tracks.count, 1)
        XCTAssertEqual(decoded.tracks[0].playCount, 0)
        XCTAssertNil(decoded.tracks[0].lastPlayedAt)
        XCTAssertEqual(decoded.mvItems[0].lyricsOffsetSeconds, 0)
        XCTAssertEqual(decoded.volume, 0.75, accuracy: 0.001)
        XCTAssertFalse(decoded.muted)
        XCTAssertTrue(decoded.showLyrics)
        XCTAssertTrue(decoded.showTranslation)
        XCTAssertTrue(decoded.showRomaji)
        XCTAssertTrue(decoded.lastQueueIds.isEmpty)

        // Verify all 4 languages have Wave 1 strings & English has no CJK
        for lang in AppLanguage.allCases {
            let s = AppStrings.forLanguage(lang)
            XCTAssertFalse(s.recentlyPlayedTitle.isEmpty)
            XCTAssertFalse(s.playQueueTitle.isEmpty)
            XCTAssertFalse(s.editPlaylistTitle.isEmpty)
            XCTAssertFalse(s.lyricImportDialogTitle.isEmpty)
            for sort in PlaylistSortMode.allCases {
                XCTAssertFalse(s.label(for: sort).isEmpty)
            }
        }
        let en = AppStrings.forLanguage(.en)
        let enSample = [
            en.recentlyPlayedTitle, en.playQueueTitle, en.volumeLabel, en.editPlaylistTitle,
            en.playlistSearchPlaceholder, en.manageAction, en.lyricImportDialogTitle, en.mvImportLyrics
        ].joined(separator: " ")
        XCTAssertNil(enSample.range(of: #"[\u4e00-\u9fff]"#, options: .regularExpression))
    }

    func testWave2CatalogMatchingManualAssignExclusionsAndLegacyDecode() throws {
        // Legacy persisted JSON (missing Wave 2 fields) must decode cleanly with safe defaults
        let legacyJson = #"{"tracks":[{"id":"t1","title":"春泥棒","filePath":"file:///a.flac"}],"playlists":[],"lyricsByTrackId":{},"bookmarks":[],"unlockedChapterIds":["prologue"],"galleryItems":[],"mvItems":[],"themePreset":"rainCappuccino","appLanguage":"zhCN","themeEffectsEnabled":true,"playbackScene":"rain","catalogViewMode":"列表","sourcePriority":["netease","qq","kugou"],"respectUserSourceOrder":true,"playbackMode":"repeatAll","rememberProgress":true,"portraitDefaultPage":"自动","lyricFontScale":"标准","lastPositionSeconds":0}"#
        let decoded = try JSONDecoder().decode(PersistedAppState.self, from: Data(legacyJson.utf8))
        XCTAssertEqual(decoded.unlockedChapterIds, ["prologue"])
        XCTAssertFalse(decoded.theme451Unlocked)
        XCTAssertEqual(decoded.seekThumbPreset, .defaultDot)
        XCTAssertEqual(decoded.favoriteReleaseIds, [])
        XCTAssertEqual(decoded.manualCatalogAssignments, [:])
        XCTAssertEqual(decoded.catalogExclusions, [])

        // Multi-version local match + exclusion + manual assignment
        let creation = try XCTUnwrap(CatalogData.release(for: "creation"))
        let t1 = MediaTrack(id: "f1", title: "春泥棒", artist: "ヨルシカ", filePath: "file:///1.flac", releaseId: "creation")
        let t2 = MediaTrack(id: "f2", title: "02 - Spring Thief", artist: "ヨルシカ", filePath: "file:///2.mp3", releaseId: "creation")
        let o1 = MediaTrack(id: "o1", title: "Custom Demo", artist: "Unknown", filePath: "file:///demo.wav")
        let all = [t1, t2, o1]

        XCTAssertEqual(CatalogData.matchingTracks(tracks: all, release: creation, trackTitle: "春泥棒").count, 2)
        let exKey = CatalogData.exclusionKey(trackId: "f2", releaseId: "creation", trackTitle: "春泥棒")
        XCTAssertEqual(CatalogData.matchingTracks(tracks: all, release: creation, trackTitle: "春泥棒", exclusions: [exKey]).count, 1)

        XCTAssertTrue(CatalogData.unmatchedLocalTracks(tracks: all).contains(where: { $0.id == "o1" }))
        let assignMap = ["o1": CatalogData.assignmentKey(releaseId: "creation", trackTitle: "嘘月")]
        XCTAssertFalse(CatalogData.unmatchedLocalTracks(tracks: all, manualAssignments: assignMap).contains(where: { $0.id == "o1" }))
        XCTAssertEqual(CatalogData.matchingTracks(tracks: all, release: creation, trackTitle: "嘘月", manualAssignments: assignMap).map(\.id), ["o1"])

        // 10 chapters -> Theme 451 unlocked check
        XCTAssertFalse(StoryData.isAllTenChaptersUnlocked(Set(["prologue"])))
        XCTAssertTrue(StoryData.isAllTenChaptersUnlocked(Set(StoryData.chapters.map(\.id))))
    }
}
