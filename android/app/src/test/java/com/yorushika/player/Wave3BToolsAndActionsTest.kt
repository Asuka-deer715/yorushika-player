package com.yorushika.player

import com.yorushika.player.core.*
import com.yorushika.player.data.AudioFileCache
import com.yorushika.player.data.InMemoryCredentialStore
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.data.ScannedAudioEntry
import com.yorushika.player.online.AccountVerificationResult
import com.yorushika.player.online.MultiPlatformOnlineMusicService
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.playback.PlaybackEngine
import com.yorushika.player.playback.PlayerController
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class Wave3BToolsAndActionsTest {

    @Test
    fun folderScannerNaturalSortAndArtistTitleParsing() {
        val unsorted = listOf("10 - Track.flac", "2 - Track.flac", "1 - Track.mp3", "02 - Track.flac")
        val sorted = unsorted.sortedWith(FolderScannerTools::naturalCompare)
        assertEquals(listOf("1 - Track.mp3", "2 - Track.flac", "02 - Track.flac", "10 - Track.flac"), sorted)

        assertTrue(FolderScannerTools.isSupportedAudioFile("song.FLAC"))
        assertTrue(FolderScannerTools.isSupportedAudioFile("song.opus"))
        assertFalse(FolderScannerTools.isSupportedAudioFile("cover.jpg"))

        assertEquals("ヨルシカ" to "春泥棒", FolderScannerTools.parseArtistAndTitle("01 - 春泥棒.flac", "ヨルシカ"))
        assertEquals("n-buna" to "451", FolderScannerTools.parseArtistAndTitle("n-buna - 451.flac", "ヨルシカ"))
        assertEquals("Yorushika" to "5/6", FolderScannerTools.parseArtistAndTitle("5/6.mp3", "Yorushika"))
        assertEquals("ヨルシカ" to "Dr. Pepper", FolderScannerTools.parseArtistAndTitle("01 - Dr. Pepper", "ヨルシカ"))
        assertEquals("ヨルシカ" to "晴る", FolderScannerTools.parseArtistAndTitle("ヨルシカ - 晴る [BV1234567890].m4a", "Default"))
    }

    @Test
    fun folderImportDeduplicatesAndAutoEnrichNeverOverwritesManualData() {
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(
                MediaTrack(id = "existing", title = "Manual", uri = "content://folder/existing.flac", coverUrl = "https://manual.cover/1.jpg"),
            ),
        )
        repo.saveLyrics(LyricsData("existing", offsetMs = 300L, rawLrc = "[00:01.00] Manual", lines = listOf(LyricLine(1000L, "Manual"))))

        val mockOnline = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> = listOf(
                OnlineTrack("netease:100", OnlinePlatform.NETEASE, "100", "春泥棒 (Piano Ver.)", "ヨルシカ", coverUrl = "https://wrong.cover/piano.jpg", durationMs = 290_000L),
                OnlineTrack("netease:200", OnlinePlatform.NETEASE, "200", "春泥棒", "ヨルシカ", album = "創作", coverUrl = "https://official.cover/haru.jpg", durationMs = 290_000L),
            )
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = null
            override fun fetchTrackLyrics(track: OnlineTrack) = if (track.remoteId == "200") {
                OnlineTrackLyrics(lrc = "[00:05.00] 花ももう終わる", translationLrc = "[00:05.00] 花也快要落尽")
            } else null
        }

        val controller = PlayerController(repo, onlineMusicService = mockOnline)
        controller.setDefaultArtistPrefix("ヨルシカ")
        val newIds = controller.importScannedFolder(
            entries = listOf(
                ScannedAudioEntry("existing.flac", "existing.flac", "content://folder/existing.flac"),
                ScannedAudioEntry("01 - 春泥棒.flac", "01 - 春泥棒.flac", "content://folder/haru.flac"),
            ),
            failedFolders = listOf("restricted_sub"),
        )
        assertEquals(1, newIds.size)
        val report = controller.state.value.folderImportReport!!
        assertEquals(1, report.importedCount)
        assertEquals(1, report.duplicateCount)
        assertEquals(1, report.failedCount)

        // Pre-populate manual cover on existing; enrich both -> existing untouched, haru enriched with official non-piano match
        val (covers, lyrics) = controller.autoEnrichTracks(listOf("existing") + newIds)
        assertEquals(1, covers)
        assertEquals(1, lyrics)

        val existingAfter = repo.loadTracks().first { it.id == "existing" }
        assertEquals("https://manual.cover/1.jpg", existingAfter.coverUrl)
        assertEquals(300L, repo.loadLyrics("existing")?.offsetMs)

        val haruAfter = repo.loadTracks().first { it.id == newIds.single() }
        assertEquals("https://official.cover/haru.jpg", haruAfter.coverUrl)
        assertEquals("花ももう終わる", repo.loadLyrics(haruAfter.id)?.lines?.firstOrNull()?.text)
        assertEquals("花也快要落尽", repo.loadLyrics(haruAfter.id)?.translationLines?.firstOrNull()?.text)
    }

    @Test
    fun homeCarouselAndProfileStateManagement() {
        val repo = InMemoryPlayerRepository()
        val c = PlayerController(repo)
        c.setUserDisplayName("Elma")
        c.setUserAvatar("file:///tmp/avatar.jpg")
        assertEquals("Elma", c.state.value.userDisplayName)
        assertEquals("file:///tmp/avatar.jpg", c.state.value.userAvatarUri)
        c.resetUserAvatar()
        assertEquals("", c.state.value.userAvatarUri)

        c.toggleOfficialHomeCover("second-person")
        assertTrue("second-person" in c.state.value.hiddenHomeCoverIds)
        c.addCustomHomeCovers(listOf("file:///c1.jpg" to "C1", "file:///c2.jpg" to "C2"))
        assertEquals(2, c.state.value.customHomeCovers.size)
        val secondId = c.state.value.customHomeCovers[1].id
        c.moveCustomHomeCover(secondId, -1)
        assertEquals(secondId, c.state.value.customHomeCovers[0].id)
        val slides = HomeCarouselTools.buildSlides(c.state.value.hiddenHomeCoverIds, c.state.value.customHomeCovers, "Official") { "Custom #$it" }
        assertFalse(slides.any { it.releaseId == "second-person" })
        assertTrue(slides.any { it.title == "C2" })
        c.resetHomeCovers()
        assertTrue(c.state.value.hiddenHomeCoverIds.isEmpty())
        assertTrue(c.state.value.customHomeCovers.isEmpty())
    }

    @Test
    fun wechatQrParserConservativeVipAndAccountPlaylists() {
        val pWait = WechatQrParser.parsePoll("window.wx_errcode=408;window.wx_code='';")
        assertEquals(QrLoginStatus.WAITING_SCAN, WechatQrParser.toQrLoginStatus(pWait))
        val pScan = WechatQrParser.parsePoll("window.wx_errcode=404;window.wx_code='';")
        assertEquals(QrLoginStatus.SCANNED_CONFIRM, WechatQrParser.toQrLoginStatus(pScan))
        val pExp = WechatQrParser.parsePoll("""{"wx_errcode":402}""")
        assertEquals(QrLoginStatus.EXPIRED, WechatQrParser.toQrLoginStatus(pExp))
        val pOk = WechatQrParser.parsePoll("window.wx_errcode=405;window.wx_code='AUTH_CODE_99';")
        assertEquals(QrLoginStatus.CONFIRMED, WechatQrParser.toQrLoginStatus(pOk))
        assertEquals("AUTH_CODE_99", pOk.code)

        // Valid PNG base64 accepted; invalid header rejected
        assertNotNull(WechatQrParser.parseQrJson("""{"uuid":"abc_123","qrcode":{"qrcodebase64":"iVBORw0KGgoAAAANSUhEUg=="}}"""))
        assertNull(WechatQrParser.parseQrJson("""{"uuid":"abc_123","qrcode":{"qrcodebase64":"INVALID_HEADER=="}}"""))

        // Conservative VIP parsing
        assertEquals(MemberStatus.YES, MultiPlatformOnlineMusicService.parseQqMemberStatus("""{"data":{"vipLevel":"green"}}"""))
        assertEquals(MemberStatus.NO, MultiPlatformOnlineMusicService.parseQqMemberStatus("""{"data":{"vipLevel":"free"}}"""))
        assertEquals(MemberStatus.UNKNOWN, MultiPlatformOnlineMusicService.parseQqMemberStatus("""{"data":{}}"""))
        assertEquals(MemberStatus.YES, MultiPlatformOnlineMusicService.parseKugouMemberStatus("""{"data":{"is_vip":true}}"""))
        assertEquals(MemberStatus.NO, MultiPlatformOnlineMusicService.parseKugouMemberStatus("""{"data":{"is_vip":0}}"""))
        assertEquals(MemberStatus.UNKNOWN, MultiPlatformOnlineMusicService.parseKugouMemberStatus("""{"data":{"vip_note":"maybe"}}"""))

        // Categorized user playlists sorted LIKED -> CREATED -> COLLECTED
        val nePl = MultiPlatformOnlineMusicService.parseNeteaseUserPlaylistsJson(
            """{"playlist":[{"id":3,"name":"Collected","specialType":0,"creator":{"userId":999},"trackCount":10},{"id":1,"name":"Liked","specialType":5,"creator":{"userId":10},"trackCount":50},{"id":2,"name":"Created","specialType":0,"creator":{"userId":10},"trackCount":20}]}""",
            userId = 10L,
        )
        assertEquals(listOf(OnlinePlaylistCategory.LIKED, OnlinePlaylistCategory.CREATED, OnlinePlaylistCategory.COLLECTED), nePl.map { it.category })

        // Conservative status check preserves local session on network error and flags expiry cleanly
        val credStore = InMemoryCredentialStore()
        credStore.saveCredential(OnlinePlatform.NETEASE, "MUSIC_U=ok", "Elma", "")
        credStore.saveCredential(OnlinePlatform.QQ, "uin=123; qm_keyst=neterr", "Amy", "")
        credStore.saveCredential(OnlinePlatform.KUGOU, "token=expired; userid=99", "Suis", "")
        val service = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) = emptyList<OnlineTrack>()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = null
            override fun verifyAccountStatus(platform: OnlinePlatform) = when (platform) {
                OnlinePlatform.NETEASE -> AccountVerificationResult(platform, loggedIn = true, nickname = "Elma", memberStatus = MemberStatus.YES)
                OnlinePlatform.QQ -> AccountVerificationResult(platform, loggedIn = false, statusError = "账号状态暂无法确认")
                OnlinePlatform.KUGOU -> AccountVerificationResult(platform, loggedIn = false)
            }
        }
        val c = PlayerController(InMemoryPlayerRepository(), credentialStore = credStore, onlineMusicService = service)
        c.checkAllOnlineAccountStatuses()
        val accounts = c.state.value.onlineAccounts
        assertEquals(MemberStatus.YES, accounts[OnlinePlatform.NETEASE]?.memberStatus)
        assertTrue(accounts[OnlinePlatform.QQ]?.connected == true) // preserved on network error!
        assertEquals("账号状态暂无法确认", accounts[OnlinePlatform.QQ]?.statusError)
        assertFalse(accounts[OnlinePlatform.KUGOU]?.connected == true)
        assertTrue(accounts[OnlinePlatform.KUGOU]?.statusError?.isNotBlank() == true)
    }

    @Test
    fun strictMatcherRejectsCoversPianoTrialsAndFailoverPreservesQualityAndPosition() {
        // Trial interception
        assertTrue(OnlineTrackMatcher.isTrialStream(30_000L, 290_000L))
        assertTrue(OnlineTrackMatcher.isTrialStream(290_000L, 290_000L, hasFreeTrialInfo = true))
        assertFalse(OnlineTrackMatcher.isTrialStream(290_000L, 290_000L))
        assertNull(MultiPlatformOnlineMusicService.extractNeteasePlayableUrl("""{"data":[{"url":"https://a.mp3","time":30000,"freeTrialInfo":{"start":0,"end":30}}]}""", 290_000L))
        assertEquals("https://full.mp3", MultiPlatformOnlineMusicService.extractNeteasePlayableUrl("""{"data":[{"url":"https://full.mp3","time":290000}]}""", 290_000L))

        val candidates = listOf(
            OnlineTrack("qq:piano", OnlinePlatform.QQ, "piano", "春泥棒", "ヨルシカ", album = "春泥棒 Piano Arrange", durationMs = 290_000L),
            OnlineTrack("qq:live", OnlinePlatform.QQ, "live", "春泥棒 (Live)", "ヨルシカ", durationMs = 290_000L),
            OnlineTrack("qq:cover", OnlinePlatform.QQ, "cover", "春泥棒 (Cover)", "Someone", durationMs = 290_000L),
            OnlineTrack("qq:short", OnlinePlatform.QQ, "short", "春泥棒", "ヨルシカ", durationMs = 30_000L),
            OnlineTrack("qq:tv", OnlinePlatform.QQ, "tv", "春泥棒", "ヨルシカ", durationMs = 90_000L),
            OnlineTrack("qq:best", OnlinePlatform.QQ, "best", "春泥棒", "ヨルシカ", album = "創作", durationMs = 290_000L),
        )
        val strict = OnlineTrackMatcher.recoveryTrackCandidates(candidates, "春泥棒", "ヨルシカ", expectedDurationMs = 290_000L)
        assertEquals(listOf("qq:best"), strict.map { it.id })

        // Switch source preserves current positionMs
        var startedAt = -1L
        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) {}
            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) { startedAt = startPositionMs }
            override fun setPlaying(playing: Boolean) {}
            override fun seekTo(positionMs: Long) {}
        }
        val mockService = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) = if (platform == OnlinePlatform.QQ) candidates else emptyList()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = when (track.id) {
                "netease:1" -> "https://ne.example/1.mp3"
                "qq:best" -> "https://qq.example/best.m4a"
                else -> null
            }
        }
        val c = PlayerController(InMemoryPlayerRepository(), engine = engine, onlineMusicService = mockService)
        c.playOnlineTrackWithFailover(OnlineTrack("netease:1", OnlinePlatform.NETEASE, "1", "春泥棒", "ヨルシカ", durationMs = 290_000L))
        c.syncPlaybackProgress(positionMs = 75_000L, durationMs = 290_000L, isPlaying = true)
        c.switchCurrentTrackSource()
        assertEquals(OnlinePlatform.QQ, c.state.value.activeOnlinePlatform)
        assertEquals(75_000L, startedAt)
    }

    @Test
    fun audioCacheLruOnlineLinksSeparateApplyAndCrossSourceBookmarkRecovery() {
        val dir = Files.createTempDirectory("yorushika_cache_test").toFile()
        try {
            val cache = AudioFileCache(directory = dir, maxTotalBytes = 100L, maxFileBytes = 60L)
            // Skips no-store and oversize
            assertNull(cache.storeComplete(OnlinePlatform.NETEASE, "1", ByteArray(40), cacheControl = "no-store"))
            assertNull(cache.storeComplete(OnlinePlatform.NETEASE, "1", ByteArray(80)))
            // Keyed strictly by platform:remoteId, never by title
            assertNotEquals(AudioFileCache.cacheKey(OnlinePlatform.NETEASE, "1"), AudioFileCache.cacheKey(OnlinePlatform.QQ, "1"))
            val f1 = cache.storeComplete(OnlinePlatform.NETEASE, "1", ByteArray(50) { 1 })!!
            f1.setLastModified(System.currentTimeMillis() - 10_000L)
            cache.storeComplete(OnlinePlatform.NETEASE, "2", ByteArray(45) { 2 })!!
            // Adding a 3rd 40-byte file exceeds 100B cap -> evicts oldest ("1")
            cache.storeComplete(OnlinePlatform.NETEASE, "3", ByteArray(40) { 3 })!!
            assertNull(cache.getCachedFile(OnlinePlatform.NETEASE, "1"))
            assertNotNull(cache.getCachedFile(OnlinePlatform.NETEASE, "2"))
            assertNotNull(cache.getCachedFile(OnlinePlatform.NETEASE, "3"))
            assertEquals(85L, cache.totalBytes())
            cache.clearAll()
            assertEquals(0L, cache.totalBytes())

            // OnlineLinkParser
            val ne = (OnlineLinkParser.parse("https://music.163.com/#/song?id=1811921555", "春泥棒") as OnlineLinkParseResult.Success).link
            assertEquals(OnlineLinkPlatform.NETEASE, ne.platform)
            assertEquals("1811921555", ne.remoteId)
            val qq = (OnlineLinkParser.parse("https://y.qq.com/n/ryqq/songDetail/001AbCdEfGhIjK") as OnlineLinkParseResult.Success).link
            assertEquals(OnlineLinkPlatform.QQ, qq.platform)
            val bv = (OnlineLinkParser.parse("https://www.bilibili.com/video/BV1xx411c7mD?p=3") as OnlineLinkParseResult.Success).link
            assertEquals(OnlineLinkPlatform.BILIBILI, bv.platform)
            assertEquals(3, bv.part)
            assertTrue(OnlineLinkParser.parse("https://b23.tv/abc") is OnlineLinkParseResult.Failure)
            assertTrue(OnlineLinkParser.parse("https://user:pass@music.163.com/#/song?id=1") is OnlineLinkParseResult.Failure)

            // Separate cover-only vs lyrics-only apply preserving offset + Cross-source bookmark recovery
            val repo = InMemoryPlayerRepository(
                initialTracks = listOf(MediaTrack("local1", "春泥棒", "ヨルシカ", uri = "content://missing.flac")),
            )
            repo.saveLyrics(LyricsData("local1", offsetMs = 400L, rawLrc = "[00:01.00] Old", lines = listOf(LyricLine(1000L, "Old"))))
            var recoveredPos = -1L
            val engine = object : PlaybackEngine {
                override fun loadAndPlay(track: MediaTrack) {}
                override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) { recoveredPos = startPositionMs }
                override fun setPlaying(playing: Boolean) {}
                override fun seekTo(positionMs: Long) {}
            }
            val service = object : OnlineMusicService {
                override fun searchTracks(platform: OnlinePlatform, query: String) = listOf(
                    OnlineTrack("netease:55", OnlinePlatform.NETEASE, "55", "春泥棒", "ヨルシカ", durationMs = 290_000L, coverUrl = "https://img/55.jpg"),
                )
                override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
                override fun resolveStreamUrl(track: OnlineTrack) = "https://stream.example/55.mp3"
            }
            val c = PlayerController(repo, engine = engine, onlineMusicService = service, audioFileCache = cache)
            c.playTrack("local1")
            val cand = OnlineLyricCandidate(1L, "春泥棒", "ヨルシカ", "創作", 290, "[00:02.00] NewLine", "NewLine", coverUrl = "https://new.cover/c.jpg")
            c.applyOnlineLyricCandidate(cand, applyLyrics = false, applyCover = true)
            assertEquals("https://new.cover/c.jpg", c.state.value.currentTrack?.coverUrl)
            assertEquals("Old", c.state.value.currentLyrics?.lines?.first()?.text)
            c.applyOnlineLyricCandidate(cand, applyLyrics = true, applyCover = false)
            assertEquals("NewLine", c.state.value.currentLyrics?.lines?.first()?.text)
            assertEquals(400L, c.state.value.currentLyrics?.offsetMs) // preserved!

            // Bookmark cross-source recovery when original local file is missing
            c.addLyricBookmark("花ももう終わる", 195_000L)
            val bm = c.state.value.bookmarks.single()
            c.recheckMissingFiles { false } // mark local1 missing
            c.playFromBookmark(bm)
            assertEquals("netease:55", c.state.value.currentTrackId)
            assertEquals(195_000L, recoveredPos)

            // Save online link + remove
            assertTrue(c.addOnlineLink("BV1xx411c7mD", "MV"))
            assertEquals(1, c.state.value.savedOnlineLinks.size)
            c.removeOnlineLink("bilibili:BV1xx411c7mD:1")
            assertTrue(c.state.value.savedOnlineLinks.isEmpty())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun wave3BFourLanguageI18nCompleteAndEnglishZeroCjk() {
        val cjkRegex = Regex("""[\u4e00-\u9fff\u3040-\u30ff]""")
        for (lang in AppLanguage.entries) {
            val s = AppStringsCatalog.forLanguage(lang)
            val sample = listOf(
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
                s.lyricsSearchKeywordHint, s.bookmarkRecoveringMsg, s.trialSkippedMsg, s.onlineLinksEmptyHint,
            )
            sample.forEach { assertTrue("Empty string in $lang", it.isNotBlank()) }
            if (lang == AppLanguage.EN) {
                sample.forEach { text ->
                    assertFalse("Unexpected CJK in EN string: $text", cjkRegex.containsMatchIn(text))
                }
            }
        }
    }

    @Test
    fun portableBackupMapsUniqueTracksAndPreservesLocalEdits() {
        val old = MediaTrack("old", "Test", "Band", uri = "file:///private/audio", liked = true)
        val state = PlayerUiState(tracks = listOf(old), playlists = listOf(Playlist("p", "Set", trackIds = listOf("old"))),
            bookmarks = listOf(LyricBookmark("mark", "old", "Test", "Band", "demo", 3500)),
            favoriteReleaseIds = setOf("creation"), themePreset = ThemePreset.RAIN_CAPPUCCINO)
        val data = MobileBackup.export(state) { LyricsData(it, offsetMs = -500) }
        assertFalse(data.contains("private"))
        val current = old.copy(id = "new", uri = "content://new", liked = false)
        val repo = InMemoryPlayerRepository(initialTracks = listOf(current),
            initialLyrics = mapOf("new" to LyricsData("new", offsetMs = 250)))
        val controller = PlayerController(repo)
        val plan = MobileBackup.preview(data, controller.state.value)
        assertEquals(1, plan.matched)
        assertEquals(setOf("new"), plan.likes)
        assertEquals(-500L, plan.offsets["new"])
        assertEquals("new", plan.marks.single().trackId)
        assertEquals(listOf("new"), plan.lists.single().trackIds)
        assertEquals(ThemePreset.RAIN_CAPPUCCINO, plan.theme)
        controller.mergeBackup(plan, true)
        assertEquals(250L, repo.loadLyrics("new")?.offsetMs)
        val repeated = MobileBackup.preview(data, controller.state.value)
        assertTrue(repeated.marks.isEmpty() && repeated.lists.isEmpty() && repeated.likes.isEmpty())
        val ambiguous = state.copy(tracks = listOf(old, current))
        assertEquals(0, MobileBackup.preview(data, ambiguous).matched)
        val decomposed = MobileBackup.export(state.copy(tracks = listOf(old.copy(title = "Cafe\u0301")))) { null }
        assertEquals(1, MobileBackup.preview(decomposed, state.copy(tracks = listOf(current.copy(title = "Café")))).matched)
        val duplicateSource = MobileBackup.export(ambiguous) { null }
        val skipped = MobileBackup.preview(duplicateSource, controller.state.value)
        assertEquals(0, skipped.matched)
        assertTrue(skipped.lists.isEmpty() && skipped.marks.isEmpty() && skipped.likes.isEmpty())
        assertTrue(runCatching { MobileBackup.preview("{}", state) }.isFailure)
    }

    @Test
    fun publicPlaylistMetadataAndRenamedLinksSurviveImport() {
        val samples = mapOf(
            "https://open.spotify.com/playlist/example" to """<script id="__NEXT_DATA__">{"props":{"pageProps":{"state":{"data":{"entity":{"name":"Set","trackList":[{"title":"Demo","subtitle":"Band"}]}}}}}}</script>""",
            "https://music.youtube.com/playlist?list=example" to """<script>var ytInitialData = {"contents":[{"playlistVideoRenderer":{"videoId":"12345678901","title":{"simpleText":"Demo"},"shortBylineText":{"runs":[{"text":"Band - Topic"}]}}}]};</script>""",
            "https://music.apple.com/jp/playlist/demo/pl.example" to """<script id="serialized-server-data">{"data":[{"intent":{"${'$'}kind":"PlaylistDetail"},"data":{"sections":[{"itemKind":"trackLockup","items":[{"title":"Demo","artistName":"Band"}]}]}}]}</script>""",
        )
        for ((url, html) in samples) {
            val summary = requireNotNull(PlaylistInput.parse(url, OnlinePlatform.QQ)?.preview(html, OnlinePlatform.QQ))
            assertEquals("Demo", summary.tracks.single().title)
            if ("spotify" in url) {
                val inserted = html.replace(""""trackList":[""", """"trackList":[{"title":"Intro","subtitle":"Band"},""")
                val updated = requireNotNull(PlaylistInput.parse(url, OnlinePlatform.QQ)?.preview(inserted, OnlinePlatform.QQ))
                assertEquals(2, updated.tracks.size)
                assertEquals(summary.tracks.single().id, updated.tracks.last().id)
                assertNotEquals(summary.tracks.single().id, updated.tracks.first().id)
            }
            assertEquals("Band", summary.tracks.single().artist)
            assertTrue(summary.tracks.single().streamUrl.isEmpty())
            val repo = InMemoryPlayerRepository()
            val controller = PlayerController(repo)
            controller.importOnlinePlaylistToLocal(summary)
            assertEquals(summary.name, repo.loadPlaylists().single().name)
            assertTrue(repo.loadTracks().single().uri.startsWith("online://external/"))
            assertTrue(controller.addOnlineLink("https://music.163.com/#/song?id=12345", "demo"))
            val link = controller.state.value.savedOnlineLinks.single()
            assertFalse(controller.renameOnlineLink(link.key, " "))
            assertTrue(controller.renameOnlineLink(link.key, " Renamed "))
            assertEquals(link.copy(title = "Renamed"), PlayerController(repo).state.value.savedOnlineLinks.single())
        }
    }

    @Test
    fun upgradeKeepsTheQueueIndependentMvTimingAndTheNewPreferenceAcrossRestarts() {
        val repo = com.yorushika.player.data.SqlitePlayerRepository(
            org.robolectric.RuntimeEnvironment.getApplication())
        val sample = MediaTrack("a", "Sample", "Test", uri = "content://local/1", liked = true)
        repo.upsertTracks(listOf(sample, sample.copy(id = "b", uri = "content://local/2")))
        repo.saveLastPlayback("a", 12345)
        repo.saveLastQueueIds(listOf("b", "a"))
        repo.saveLyrics(LyricsData("a", offsetMs = -550, rawLrc = "[00:02.1]A"))
        repo.upsertMvItem(MvItem("m", "Older", "content://video/a", "a", 111, 450))
        repo.upsertMvItem(MvItem("n", "Newer", "content://video/b", "a", 222))
        repo.writableDatabase.execSQL("""INSERT OR REPLACE INTO prefs VALUES('creative_state','{"videoTitles":{"m":"Saved"},"reduceMotion":true}')""")
        val before = PlayerController(repo)
        assertEquals("n", before.state.value.preferredVideo("a")?.id)
        before.updateCreative { it.copy(preferredVideos = mapOf("a" to "m")) }
        repo.close()

        val reopened = com.yorushika.player.data.SqlitePlayerRepository(org.robolectric.RuntimeEnvironment.getApplication())
        val after = PlayerController(reopened)
        val state = after.state.value
        assertEquals("a", state.currentTrackId)
        assertEquals(listOf("b", "a"), state.queueIds)
        assertEquals(12345L, state.positionMs)
        assertFalse(state.isPlaying)
        assertTrue(state.creative.reduceMotion)
        assertEquals("Saved", state.creative.videoTitles["m"])
        assertEquals("m", state.preferredVideo("a")?.id)
        assertEquals(-550L, state.currentLyrics?.offsetMs)
        assertEquals(450L, after.loadLyricsForMv("m")?.offsetMs)
        after.linkMvToTrack("m", "b")
        assertEquals("n", after.state.value.preferredVideo("a")?.id)
        assertTrue(reopened.loadCreativeState().preferredVideos.isEmpty())
        reopened.close()
    }

    @Test
    fun enrichmentRechecksEditsWhileLyricsWereInFlight() {
        val track = MediaTrack("local", "Demo", "Band", "Album", "content://audio")
        val repo = InMemoryPlayerRepository(initialTracks = listOf(track))
        val service = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) =
                listOf(OnlineTrack("ne:1", platform, "1", track.title, track.artist, track.album))
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = null
            override fun fetchTrackLyrics(track: OnlineTrack): OnlineTrackLyrics {
                repo.saveLyrics(LyricsData("local", offsetMs = -450, rawTranslation = "[00:02]Edit",
                    translationLines = LyricsParser.parse("[00:02]Edit")))
                return OnlineTrackLyrics("[00:01]A", "[00:01]B")
            }
        }
        assertEquals(0 to 1, PlayerController(repo, onlineMusicService = service).autoEnrichTracks(listOf("local")))
        val saved = requireNotNull(repo.loadLyrics("local"))
        assertEquals(-450L, saved.offsetMs)
        assertEquals("Edit", saved.translationLines.single().text)
        assertEquals("A", saved.lines.single().text)
    }

    @Test
    fun providerSamplesKeepAccountPlaylistCategoriesSeparate() {
        val ne = MultiPlatformOnlineMusicService.parseNeteaseUserPlaylistsJson(
            """{"playlist":[{"id":7,"creator":{"userId":9}},{"id":1,"specialType":5},{"id":2,"creator":{"userId":8}}]}""", 8)
        val qq = MultiPlatformOnlineMusicService.parseQqUserPlaylistsJson(
            """{"playlist":[{"tid":7,"name":"Saved"},{"tid":2,"name":"Mine","dirid":6}]}""", """{"code":200,"total":3}""")
        val kg = MultiPlatformOnlineMusicService.parseKugouUserPlaylistsJson(
            """{"data":{"info":[{"listid":7,"name":"Saved"},{"listid":2,"name":"Likes"},{"listid":4,"name":"Mine","list_create_userid":8}]}}""", "8")
        for (items in listOf(ne, qq, kg)) {
            assertEquals(listOf(OnlinePlaylistCategory.LIKED, OnlinePlaylistCategory.CREATED, OnlinePlaylistCategory.COLLECTED),
                items.map { it.category })
        }
    }

    @Test
    fun qualitySwitchKeepsPositionPauseAndOriginalStreamOnFailure() {
        val track = MediaTrack("netease:42", "Test", "Band", uri = "online://netease/42")
        val repo = InMemoryPlayerRepository(initialTracks = listOf(track),
            initialLyrics = mapOf(track.id to LyricsData(track.id, lines = listOf(LyricLine(0, "a")), translationLines = listOf(LyricLine(0, "b")))))
        val service = object : OnlineMusicService {
            override fun searchTracks(platform: OnlinePlatform, query: String) = emptyList<OnlineTrack>()
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = "https://example.org/audio"
            override fun resolveStreamUrl(track: OnlineTrack, quality: AudioQuality) =
                if (quality == AudioQuality.LOSSLESS) null else resolveStreamUrl(track) + quality.name
        }
        val loads = mutableListOf<Pair<Long,String?>>()
        var enginePlaying = true
        val engine = object : PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) = Unit
            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) {
                loads.add(startPositionMs to streamUrlOverride)
                enginePlaying = true
            }
            override fun setPlaying(playing: Boolean) { enginePlaying = playing }
            override fun seekTo(positionMs: Long) = Unit
        }
        val controller = PlayerController(repo, engine, onlineMusicService = service)
        controller.playTrack(track.id, listOf(track.id), 12500)
        controller.togglePlayPause()
        controller.syncPlaybackFormat(track.id, "FLAC")
        controller.setAudioQuality(AudioQuality.STANDARD)
        assertNull(controller.state.value.playbackFormat)
        val actual = playbackFormatLabel("audio/mpeg", 44100, 128000)
        controller.syncPlaybackFormat(track.id, actual)
        controller.syncPlaybackFormat("different-track", "FLAC")
        assertNull(playbackFormatLabel(null, -1, -1))
        assertEquals(12500L, loads.last().first)
        assertFalse(enginePlaying)
        assertFalse(controller.state.value.isPlaying)
        val generation = controller.currentLoadGeneration()
        controller.setAudioQuality(AudioQuality.STANDARD)
        controller.setAudioQuality(AudioQuality.LOSSLESS)
        assertEquals(generation, controller.currentLoadGeneration())
        assertEquals(2, loads.size)
        assertEquals("MP3 · 44100 Hz · ≈128 kbps", controller.state.value.playbackFormat)
        assertEquals(AudioQuality.STANDARD, controller.state.value.audioQuality)
        assertEquals(listOf(track.id), controller.state.value.queueIds)
    }
}
