import XCTest
@testable import YorushikaCore

final class MobileRelease018ParityTests: XCTestCase {
    func testFullSearchPaginatesOnlyActiveSourcesAndStopsOnRepeats() {
        let full = (1...20).map { OnlineTrack(id: "qq:\($0)", platform: .qq, remoteId: String($0), title: "Song", artist: "Band") }
        let part = [OnlineTrack(id: "kugou:1", platform: .kugou, remoteId: "1", title: "Song", artist: "Band")]
        let next = GlobalSearch.nextPage(query: "Song", page: 1, order: [.qq, .kugou], lists: [full, part], previous: [])
        XCTAssertEqual(next?.sources, [.qq])
        XCTAssertEqual(next?.number, 2)
        XCTAssertNil(GlobalSearch.nextPage(query: "Song", page: 2, order: [.qq], lists: [full], previous: full + part))
        XCTAssertEqual(GlobalSearch.balancedOnline([full, part]).count, 12)
    }

    func testRecoveryRespectsReleaseAndRecordingCredits() {
        func song(_ id: String, _ title: String, _ album: String, _ artist: String = "Yorushika") -> OnlineTrack {
            OnlineTrack(id: id, platform: .qq, remoteId: id, title: title, artist: artist, album: album)
        }
        let old = song("old", "ヒッチコック", "負け犬にアンコールはいらない")
        let new = song("new", "Hitchcock (Re-Recording)", "Second Person")
        let rows = [old, new, song("wrong", new.title, old.album)]
        XCTAssertEqual(OnlineTrackMatcher.recoveryTrackCandidates(rows, title: "ヒッチコック", artist: "ヨルシカ", albumHint: "二人称"), [new])
        XCTAssertEqual(OnlineTrackMatcher.recoveryTrackCandidates(rows, title: "ヒッチコック", artist: "ヨルシカ", albumHint: old.album), [old])
        let artist = "田小娟 (SOYEON) / 기안84"
        let title = "퇴사할게여 (Narr. 기안84)"
        let a = song("a", "퇴사할게여", "끝내주는 인생 (What a Wonderful Life)", "田小娟、기안84")
        let b = song("b", title, "끝내주는 인생", "田小娟")
        let rows2 = [a, b, song("c", a.title, "", a.artist), song("d", a.title, a.album, b.artist),
                     song("e", title, b.album, "田小娟 (AnotherSinger)"), song("f", "퇴사할게여 (Narr. Other)", b.album, b.artist)]
        XCTAssertEqual(OnlineTrackMatcher.recoveryTrackCandidates(rows2, title: title, artist: artist, albumHint: a.album), [a,b])
        XCTAssertEqual(OnlineTrackMatcher.buildSearchQueries(title: title, artist: artist, platform: .netease)[1], a.title)
        XCTAssertEqual(OnlineTrackMatcher.buildSearchQueries(title: "8/31", artist: "ヨルシカ", platform: .kugou).first, "8I31 ヨルシカ")
        for suffix in ["伴奏", "純音楽", "カラオケ", "ＩＮＳＴＲＵＭＥＮＴＡＬ", "オフ・ボーカル", "TV Size", "Short ver."] {
            let version = song("mix", "Demo", "Album " + suffix)
            XCTAssertTrue(OnlineTrackMatcher.recoveryTrackCandidates([version], title: "Demo", artist: "Yorushika", albumHint: "Album").isEmpty)
            XCTAssertEqual(OnlineTrackMatcher.recoveryTrackCandidates([version], title: "Demo", artist: "Yorushika", albumHint: version.album), [version])
        }
    }

    func testVerifiedEnglishAlbumAndTrackAliasesResolveToTheirEdition() {
        var count = 0
        for (releaseId, data) in VerifiedEnglishTitles.albums {
            let artist = ["tsuki-wo-aruiteiru", "hana-to-mizuame", "curtain-call"].contains(releaseId) ? "n-buna" : "Yorushika"
            for (track, aliases) in data.tracks {
                count += 1
                for album in data.albums {
                    for alias in aliases {
                        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: alias, album: album, artist: artist), releaseId)
                        if alias.localizedCaseInsensitiveContains("(Re-Recording)") {
                            XCTAssertFalse(CatalogData.sameSongTitle(alias, track))
                        } else {
                            XCTAssertTrue(CatalogData.sameSongTitle(alias, track))
                        }
                    }
                }
            }
        }
        XCTAssertEqual(count, 154)
    }

    func testReRecordingAliasesStayScopedToTheirPublishedAlbum() {
        XCTAssertFalse(CatalogData.sameSongTitle("Hitchcock (Re-Recording)", "ヒッチコック"))
        XCTAssertFalse(CatalogData.sameSongTitle("Bomber (Re-Recording)", "爆弾魔"))
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Hitchcock (Re-Recording)", album: "Second Person", artist: "Yorushika"), "second-person")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Fireworks of shoes (Re-Recording)", album: "Magic Lantern", artist: "Yorushika"), "magic-lantern")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Bomber (Re-Recording)", album: "Plagiarism", artist: "Yorushika"), "plagiarism")
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "Bomber (Re-Recording)", album: "Second Person", artist: "Yorushika"))
    }

    func testVerifiedSinglesRemainSearchable() {
        XCTAssertTrue(CatalogData.sameSongTitle("Only Sorrow", "憂一乗"))
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Rain with Cappuccino"), "elma")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Catdays", artist: "suis"), "suis-猫日")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "Uchu No Kisetsu", artist: "suis"), "collab-s-宇宙の季節")
    }

    func testCreditsEditionsAndFullSearch() {
        XCTAssertNil(CatalogData.matchReleaseId(for: "Hitchcock"))
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "春泥棒 (伴奏)", album: "創作", artist: "Yorushika"))
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "春泥棒", album: "創作", artist: "NotYorushika"))
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "unravel", album: "unravel (n-buna from ヨルシカ Remix Exhibition edit)", artist: "TK tribute"))
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "8I31", album: "だから僕は音楽を辞めた", artist: "夜鹿"), "dakara-boku-wa")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "エイミー (Eimy)", album: "エルマ", artist: "夜鹿"), "elma")
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "Robber And Bouquet", album: "Creation", artist: "Other Artist"))
        XCTAssertNil(CatalogData.matchReleaseId(trackTitle: "Hitchcock (Live)", album: "Second Person", artist: "Yorushika"))
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "unravel", album: "Tribute to Khaos", artist: "Yorushika"), "collab-band-unravel")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "unravel", album: "unravel (n-buna from ヨルシカ Remix) - Exhibition edit", artist: "TK from 凛冽时雨"), "collab-n-unravel")
        XCTAssertEqual(CatalogData.matchReleaseId(trackTitle: "プレイシック", album: "プレイシック - Single"), "band-advance-67")
        XCTAssertEqual(CatalogData.matchReleaseId(for: "プレイシック"), "second-person")
        XCTAssertEqual(GlobalSearch.catalog("Tribute to Khaos").first?.id, "collab-band-unravel")
        XCTAssertEqual(GlobalSearch.catalog("Yorushika", full: true).filter { $0.category == .band }.count, 46)
        let local = (1...16).map { MediaTrack(id: String($0), title: "Only Sorrow", filePath: "file:///\($0)") }
        XCTAssertEqual(GlobalSearch.local(local, query: "憂一乗", missingIds: []).count, 8)
        XCTAssertEqual(GlobalSearch.local(local, query: "憂一乗", missingIds: [], full: true).count, 16)
        XCTAssertEqual(GlobalSearch.history([" 夏　 草 ", "n-buna", "Ｎ－ＢＵＮＡ", "", String(repeating: "x", count: 201)]), ["夏 草", "n-buna"])
        XCTAssertEqual(GlobalSearch.history((1...12).map(String.init)).count, 8)
    }

    func testAutomaticLyricsPreserveImportedOffsetsAndAdjustedOriginal() {
        var lyrics = LyricsData(trackId: "song", offsetSeconds: -0.5)
        lyrics.fillMissing(OnlineTrackLyrics(lrc: "[00:01]A"))
        lyrics = LyricTiming.shift(lyrics, index: 0, delta: 0.5)
        let raw = lyrics.rawLrc
        lyrics.fillMissing(OnlineTrackLyrics(lrc: "[00:01]A", translationLrc: "[00:01]B"))
        XCTAssertEqual(lyrics.offsetSeconds, -0.5)
        XCTAssertEqual(lyrics.lines.first?.timeSeconds, 1.5)
        XCTAssertEqual(lyrics.rawLrc, raw)
        XCTAssertEqual(lyrics.translationLines.first?.text, "B")
    }

    func testAllWordFormatsShiftAndRoundTripWithAlignedTranslation() throws {
        for raw in ["[2000,500](2000,250,0)A(2250,250,0)B", "[2000,500]<0,250,0>A<250,250,0>B",
                    "[2000,500]A(2000,250)B(2250,250)", "[00:02.00]<00:02.00>A<00:02.25>B<00:02.50>"] {
            let data = LyricsData(trackId: "id", offsetSeconds: 0.25, lines: LyricsParser.parse("[00:01]X\n\(raw)\n[00:03]Y"),
                                  translationLines: LyricsParser.parse("[00:01]x\n[00:02.1]y"))
            let shifted = LyricTiming.shift(data, index: 1, delta: 0.5)
            XCTAssertEqual(shifted.lines[1].text, "AB")
            XCTAssertEqual(shifted.lines[1].words?.map(\.start), [2.5, 2.75])
            XCTAssertEqual(shifted.translationLines[1].timeSeconds, 2.6)
            XCTAssertEqual(shifted.lines[2].timeSeconds, 3.5)
            XCTAssertEqual(LyricsParser.parse(shifted.rawLrc), shifted.lines)
            XCTAssertTrue(LyricTiming.lrc(shifted.lines, offset: 0.25).contains("[00:02.250]AB"))
            XCTAssertEqual(LyricTiming.shift(data, index: 1, delta: -5).lines[1].timeSeconds, 1.1)
        }
    }

    func testPlaylistLinksAndPublicMetadata() throws {
        XCTAssertEqual(PlaylistInput.parse("https://music.163.com/#/playlist?id=1234", selected: .qq)?.id, "1234")
        XCTAssertEqual(PlaylistInput.parse("https://y.qq.com/n/ryqq/playlist/12345", selected: .netease)?.platform, .qq)
        XCTAssertEqual(PlaylistInput.parse("https://www.kugou.com/collection/ab12cd", selected: .qq)?.id, "ab12cd")
        XCTAssertNil(PlaylistInput.parse("https://y.qq.com.example.org/playlist/12345", selected: .qq))
        XCTAssertNil(PlaylistInput.parse("https://music.163.com/song?id=12345", selected: .netease))
        for (url, html) in [
            ("https://open.spotify.com/playlist/example", #"<script id="__NEXT_DATA__">{"props":{"pageProps":{"state":{"data":{"entity":{"name":"Set","trackList":[{"title":"Demo","subtitle":"Band"}]}}}}}}</script>"#),
            ("https://music.youtube.com/playlist?list=example", #"<script>var ytInitialData = {"contents":[{"playlistVideoRenderer":{"videoId":"12345678901","title":{"simpleText":"Demo"},"shortBylineText":{"runs":[{"text":"Band - Topic"}]}}}]};</script>"#),
            ("https://music.apple.com/jp/playlist/demo/pl.example", #"<script id="serialized-server-data">{"data":[{"intent":{"$kind":"PlaylistDetail"},"data":{"sections":[{"itemKind":"trackLockup","items":[{"title":"Demo","artistName":"Band"}]}]}}]}</script>"#)
        ] {
            let preview = try XCTUnwrap(PlaylistInput.parse(url, selected: .qq)?.preview(html, selected: .qq))
            XCTAssertEqual(preview.tracks.first?.title, "Demo")
            XCTAssertEqual(preview.tracks.first?.artist, "Band")
            XCTAssertTrue(preview.tracks.first?.streamUrl.isEmpty == true)
            if url.contains("spotify") {
                let inserted = html.replacingOccurrences(of: #""trackList":["#, with: #""trackList":[{"title":"Intro","subtitle":"Band"},"#)
                let updated = try XCTUnwrap(PlaylistInput.parse(url, selected: .qq)?.preview(inserted, selected: .qq))
                XCTAssertEqual(updated.tracks.count, 2)
                XCTAssertEqual(updated.tracks.last?.id, preview.tracks.first?.id)
                XCTAssertNotEqual(updated.tracks.first?.id, preview.tracks.first?.id)
            }
        }
    }

    func test017SavedStateRecoversWordTimesWithoutOverwritingAdjustedLines() throws {
        let legacy = #"""
        {
          "tracks":[{"id":"a","title":"Demo","filePath":"file:///local","liked":true},
                    {"id":"b","title":"Next","filePath":"online://qq/test2"}],
          "lastTrackId":"a","lastPositionSeconds":12.345,"lastQueueIds":["b","a"],
          "manualCatalogAssignments":{"a":"creation"},"catalogTrackMvLinks":{"slot":"m"},
          "mvItems":[{"id":"m","title":"Video","filePath":"file:///movie","linkedTrackId":"a","lyricsOffsetSeconds":0.45}],
          "creative":{"stories":[],"colors":[],"lyricSizes":[],"highlight":"","vertical":false,"titleLanguage":1,
                      "playlistView":0,"videoCategories":{},"videoTitles":{"m":"Older video"},"reduceMotion":true},
          "lyricsByTrackId":{
            "a":{"trackId":"a","offsetSeconds":-0.55,"rawLrc":"[2000,500](2000,250,0)A(2250,250,0)B",
                 "lines":[{"id":"line-0","text":"(2000,250,0)A(2250,250,0)B"}],
                 "rawTranslation":"[00:02]<00:02>X<00:02.5>","translationLines":[{"id":"line-0","timeSeconds":2,"text":"X"}],
                 "rawRomaji":"[00:02]<00:02>Z<00:02.5>","romajiLines":[{"id":"line-0","timeSeconds":2.5,"text":"Z"}]}
          }
        }
        """#
        var saved = try JSONDecoder().decode(PersistedAppState.self, from: Data(legacy.utf8))
        XCTAssertEqual(saved.lastQueueIds, ["b","a"])
        XCTAssertEqual(saved.lastTrackId, "a")
        XCTAssertEqual(saved.lastPositionSeconds, 12.345)
        XCTAssertEqual(saved.manualCatalogAssignments["a"], "creation")
        XCTAssertEqual(saved.catalogTrackMvLinks["slot"], "m")
        XCTAssertEqual(saved.mvItems.first?.lyricsOffsetSeconds, 0.45)
        XCTAssertNil(saved.creative.preferredVideos)
        XCTAssertEqual(saved.creative.videoTitles["m"], "Older video")
        let lyrics = try XCTUnwrap(saved.lyricsByTrackId["a"])
        XCTAssertEqual(lyrics.offsetSeconds, -0.55)
        XCTAssertEqual(lyrics.lines.first?.words?.map(\.start), [2, 2.25])
        XCTAssertEqual(lyrics.translationLines.first?.words?.first?.start, 2)
        XCTAssertEqual(lyrics.romajiLines.first?.timeSeconds, 2.5)
        saved.creative.preferredVideos = ["a":"m"]
        saved.creative.recentSearches = ["Demo"]
        let updated = try JSONDecoder().decode(PersistedAppState.self, from: JSONEncoder().encode(saved))
        XCTAssertEqual(updated, saved)
    }

    func testPlaybackFormatShowsOnlyAvailableAudioMetadata() {
        var info = FileInfo(title: "Demo", path: "online://qq/demo")
        XCTAssertNil(info.playbackFormatLabel)
        info.codec = ".mp3"
        info.sampleRateHz = 44100
        info.bitrateKbps = 128
        XCTAssertEqual(info.playbackFormatLabel, "MP3 · 44100 Hz · ≈128 kbps")
        info.codec = "flac"
        info.bitrateKbps = 0
        XCTAssertEqual(info.playbackFormatLabel, "FLAC · 44100 Hz")
    }

    func testProviderSamplesKeepAccountPlaylistCategoriesSeparate() {
        let ne = MultiPlatformOnlineMusicService.parseNeteaseUserPlaylistsJson(
            #"{"playlist":[{"id":7,"creator":{"userId":9}},{"id":1,"specialType":5},{"id":2,"creator":{"userId":8}}]}"#, userId: 8)
        let qq = MultiPlatformOnlineMusicService.parseQqUserPlaylistsJson(
            #"{"playlist":[{"tid":7,"name":"Saved"},{"tid":2,"name":"Mine","dirid":6}]}"#, likedJson: #"{"code":200,"total":3}"#)
        let kg = MultiPlatformOnlineMusicService.parseKugouUserPlaylistsJson(
            #"{"data":{"info":[{"listid":7,"name":"Saved"},{"listid":2,"name":"Likes"},{"listid":4,"name":"Mine","list_create_userid":8}]}}"#, myUid: "8")
        for items in [ne, qq, kg] {
            XCTAssertEqual(items.map(\.category), [.liked, .created, .collected])
        }
    }

    func testBackupRemapsOnlyUniqueTracksAndCanBeMergedTwice() throws {
        let t = MediaTrack(id: "old", title: "Test", artist: "Band", filePath: "file:///private/audio", liked: true)
        let file = MobileBackup(tracks: [t], playlists: [Playlist(name: "Set", trackIds: ["old"])],
            bookmarks: [LyricBookmark(trackId: "old", trackTitle: "Test", artist: "Band", lineText: "demo", timeSeconds: 3.5)],
            favorites: ["creation"], theme: .rainCappuccino, lyrics: ["old": LyricsData(trackId: "old", offsetSeconds: -0.5)])
        let data = try JSONEncoder().encode(file)
        XCTAssertFalse(String(decoding: data, as: UTF8.self).contains("private"))
        let new = MediaTrack(id: "new", title: "Test", artist: "Band", filePath: "/different")
        let plan = try MobileBackup.preview(data, library: [new], playlists: [], bookmarks: [])
        XCTAssertEqual(plan.matched, 1)
        XCTAssertEqual(plan.likes, ["new"])
        XCTAssertEqual(plan.offsets["new"], -0.5)
        XCTAssertEqual(plan.marks.first?.trackId, "new")
        XCTAssertEqual(plan.lists.first?.trackIds, ["new"])
        XCTAssertEqual(plan.theme, .rainCappuccino)
        let repeated = try MobileBackup.preview(data, library: [new], playlists: plan.lists, bookmarks: plan.marks)
        XCTAssertTrue(repeated.marks.isEmpty && repeated.lists.isEmpty)
        XCTAssertEqual(try MobileBackup.preview(data, library: [new, t], playlists: [], bookmarks: []).matched, 0)
        let ambiguous = MobileBackup(tracks: [t,new], playlists: [Playlist(name: "Set", trackIds: ["old"])],
                                     bookmarks: [], favorites: [], theme: .paperLight, lyrics: [:])
        let skipped = try MobileBackup.preview(JSONEncoder().encode(ambiguous), library: [new], playlists: [], bookmarks: [])
        XCTAssertEqual(skipped.matched, 0)
        XCTAssertTrue(skipped.likes.isEmpty && skipped.lists.isEmpty)
        XCTAssertThrowsError(try MobileBackup.preview(Data("{}".utf8), library: [], playlists: [], bookmarks: []))
    }
}
