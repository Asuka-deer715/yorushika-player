import XCTest
@testable import YorushikaCore

final class LibraryToolsTests: XCTestCase {
    private func track(_ id: String, _ title: String, plays: Int = 0, liked: Bool = false, path: String? = nil) -> MediaTrack {
        MediaTrack(id: id, title: title, filePath: path ?? "file:///\(id)", liked: liked, playCount: plays)
    }

    func testCollectionTotalsAndOrder() {
        let band = LibraryTools.collectionProgress([], scope: .band, missingIds: [])
        let all = LibraryTools.collectionProgress([], scope: .all, missingIds: [])
        XCTAssertEqual(band.total, 114)
        XCTAssertEqual(all.total, 215)
        XCTAssertEqual(band.collected, 0)
        XCTAssertEqual(band.remaining, 114)
        XCTAssertEqual(band.percent, 0)
        XCTAssertFalse(band.missingByRelease.isEmpty)
        XCTAssertEqual(all.missingByRelease.flatMap(\.tracks).count, 215)
        XCTAssertEqual(all.missingByRelease.first?.releaseId, CatalogData.releases.first?.id)
    }

    func testCollectionLocalDedup() {
        let tracks = [track("a", "春泥棒"), track("b", "02 - Spring Thief"), track("c", "ただ君に晴れ"),
                      track("d", "雨とカプチーノ", path: "online://netease/1")]
        let p = LibraryTools.collectionProgress(tracks, scope: .band, missingIds: [])
        XCTAssertEqual(p.collected, 2)
        XCTAssertEqual(LibraryTools.collectionProgress(tracks, scope: .band, missingIds: ["c"]).collected, 1)
        XCTAssertFalse(p.missingByRelease.first { $0.releaseId == "creation" }?.tracks.contains("春泥棒") ?? false)
    }

    func testCollectionRespectsManualAssignmentsAndExclusions() {
        let tracks = [track("a", "Spring Thief"), track("b", "Unknown")]
        let key = CatalogData.assignmentKey(releaseId: "creation", trackTitle: "春泥棒")
        let excluded = CatalogData.exclusionKey(trackId: "a", releaseId: "creation", trackTitle: "春泥棒")
        let manual = LibraryTools.collectionProgress(tracks, scope: .band, missingIds: ["a"], manualAssignments: ["b": key])
        XCTAssertEqual(manual.collected, 1)
        let blocked = LibraryTools.collectionProgress(tracks, scope: .band, missingIds: [], exclusions: [excluded])
        XCTAssertEqual(blocked.collected, 0)
        XCTAssertEqual(LibraryTools.collectionProgress(tracks, scope: .band, missingIds: []).collected, 1)
    }

    func testTitleAndFilters() {
        XCTAssertEqual(LibraryTools.removeTrackNumber("01 - Robber And Bouquet"), "Robber And Bouquet")
        for (file, title) in [("03.春泥棒.flac", "春泥棒"), ("5/6.flac", "5/6"), ("451.mp3", "451"), ("夜行.m4a", "夜行"), ("01 - Dr. Pepper", "Dr. Pepper")] {
            XCTAssertEqual(LibraryTools.cleanImportedTitle(file), title)
        }
        let large = (1...1200).map { track("k\($0)", $0 == 600 ? "春泥棒" : "Track \($0)") }
        let largeProgress = LibraryTools.collectionProgress(large, scope: .all, missingIds: [])
        XCTAssertEqual(largeProgress.total, 215)
        XCTAssertEqual(largeProgress.collected, 1)
        XCTAssertEqual(GlobalSearch.local(large, query: "Spring Thief", missingIds: []).count, 1)
        let tracks = [track("1", "Banana", plays: 1), track("2", "apple", plays: 9, liked: true), track("3", "Cherry", plays: 9)]
        func ids(_ sort: LibrarySortMode, _ filter: FileStateFilter = .all, liked: Bool = false) -> [String] {
            LibraryTools.filterAndSort(tracks, query: "", favoritesOnly: liked, fileState: filter, missingIds: ["3"], sort: sort).map(\.id)
        }
        XCTAssertEqual(ids(.name), ["2", "1", "3"])
        XCTAssertEqual(ids(.plays), ["2", "3", "1"])
        XCTAssertEqual(ids(.default, .missing), ["3"])
        XCTAssertEqual(ids(.default, .ok, liked: true), ["2"])
    }

    func testGlobalSearch() {
        let many = (1...20).map { track("x\($0)", "春泥棒 Live \($0)") }
        let hits = GlobalSearch.local(many, query: "春泥棒", missingIds: ["x2"])
        XCTAssertEqual(hits.count, 8)
        XCTAssertTrue(hits.first { $0.id == "x2" }?.missing == true)
        XCTAssertFalse(GlobalSearch.local([track("e", "Spring Thief")], query: "春泥棒", missingIds: []).isEmpty)
        XCTAssertTrue(GlobalSearch.local([], query: "  ", missingIds: []).isEmpty)
        XCTAssertTrue(GlobalSearch.catalog("春泥棒").contains { $0.id == "creation" })
        XCTAssertFalse(GlobalSearch.catalog("蓝二乘").isEmpty)
        XCTAssertLessThanOrEqual(GlobalSearch.catalog("a").count, 5)
        func online(_ n: Int) -> OnlineTrack {
            OnlineTrack(id: "n\(n)", platform: .netease, remoteId: "\(n)", title: "t\(n)", artist: "a")
        }
        let merged = GlobalSearch.mergeOnline([(1...8).map(online), (5...20).map(online)])
        XCTAssertEqual(merged.count, 12)
        XCTAssertEqual(Set(merged.map(\.id)).count, merged.count)
        let balanced = GlobalSearch.balancedOnline([(1...20).map(online), [online(21)], [online(22)]])
        XCTAssertEqual(balanced.count, 12)
        XCTAssertEqual(balanced[4].id, "n21")
        XCTAssertEqual(balanced[5].id, "n22")
    }

    func testHomeAndLanguages() throws {
        XCTAssertEqual([4, 5, 10, 11, 14, 18, 23].map(HomeTools.greetingSlot),
                       [.lateNight, .morning, .morning, .noon, .afternoon, .evening, .evening])
        XCTAssertEqual(HomeTools.nextQuoteIndex(0, count: 1), 0)
        XCTAssertEqual(HomeTools.nextQuoteIndex(0, count: 3), 1)
        XCTAssertEqual(HomeTools.nextQuoteIndex(2, count: 3), 0)
        XCTAssertEqual(HomeTools.formatQuoteTime(195_000), "03:15")
        let date = try XCTUnwrap(Calendar(identifier: .gregorian).date(from: DateComponents(year: 2026, month: 12, day: 19)))
        XCTAssertEqual(HomeTools.formatDate(date, language: .zhCN), "12月19日 星期六")
        XCTAssertEqual(HomeTools.formatDate(date, language: .en), "Saturday, December 19")
        for lang in AppLanguage.allCases {
            let s = AppStrings.forLanguage(lang)
            let values = [s.greetingLateNight, s.greetingMorning, s.greetingNoon, s.greetingAfternoon, s.greetingEvening,
                s.sortDefault, s.sortName, s.sortPlays, s.fileFilterMissing, s.recheckFiles, s.fileInfoTitle, s.collectionTitle,
                s.collectionScopeBand, s.collectionScopeAll, s.searchTitle, s.searchPlaceholder, s.searchLocalSection,
                s.searchOnlineSection, s.nowPlayingBadge, s.quoteNext, s.collectionProgressLine(1, 2, 1), s.searchEmptyHint,
                s.removeConfirmBody(2), s.batchSelectedCount(2), s.relinkAction, s.relinkFailed]
            XCTAssertFalse(values.contains(where: \.isEmpty))
            XCTAssertTrue(s.collectionProgressLine(1, 2, 1).contains("1"))
            XCTAssertTrue(s.missingFilesBanner(3).contains("3"))
            if lang == .en {
                XCTAssertNil(values.joined().range(of: #"[\u3040-\u30ff\u3400-\u9fff]"#, options: .regularExpression))
            }
        }
    }
}
