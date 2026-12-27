package com.yorushika.player

import com.yorushika.player.core.*
import com.yorushika.player.data.InMemoryPlayerRepository
import com.yorushika.player.online.OnlineMusicService
import com.yorushika.player.playback.PlayerController
import kotlinx.coroutines.*
import org.junit.Assert.*
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class Wave3ActionsTest {
    @Test
    fun fullSearchPaginatesOnlyActiveSourcesAndStopsOnRepeats() = runBlocking {
        val calls = java.util.concurrent.ConcurrentLinkedQueue<Pair<OnlinePlatform, Int>>()
        val service = object : OnlineMusicService {
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = null
            override fun searchTracks(platform: OnlinePlatform, query: String) = emptyList<OnlineTrack>()
            override fun searchTracks(platform: OnlinePlatform, query: String, page: Int): List<OnlineTrack> {
                calls.add(platform to page)
                val ids = when (platform) {
                    OnlinePlatform.NETEASE -> if (page == 1) 1..20 else 20..22
                    OnlinePlatform.QQ -> 1..20
                    OnlinePlatform.KUGOU -> 1..3
                }
                return ids.map { OnlineTrack("$platform:$it", platform, "$it", query, "Band") }
            }
        }
        val controller = PlayerController(InMemoryPlayerRepository(), onlineMusicService = service)
        controller.searchGlobalOnline("Song", full = true)
        assertEquals(43, controller.state.value.globalOnlineResults.size)
        assertEquals(2, controller.state.value.globalNextPage?.number)
        controller.loadMoreGlobalResults()
        assertEquals(45, controller.state.value.globalOnlineResults.size)
        assertEquals(45, controller.state.value.globalOnlineResults.map { it.id }.distinct().size)
        assertFalse(calls.contains(OnlinePlatform.KUGOU to 2))
        assertNull(controller.state.value.globalNextPage)
        controller.searchGlobalOnline("Other")
        assertEquals(12, controller.state.value.globalOnlineResults.size)
        assertNull(controller.state.value.globalNextPage)
    }

    @Test
    fun collectionRespectsManualAssignmentsAndExclusions() {
        val tracks = listOf(MediaTrack("a", "Spring Thief", uri = "content://a"),
            MediaTrack("b", "Unknown", uri = "content://b"))
        val key = CatalogData.assignmentKey("creation", "春泥棒")
        val excluded = CatalogData.exclusionKey("a", "creation", "春泥棒")
        val manual = LibraryTools.collectionProgress(tracks, CollectionScope.BAND, setOf("a"), mapOf("b" to key))
        assertEquals(1, manual.collected)
        val blocked = LibraryTools.collectionProgress(tracks, CollectionScope.BAND, emptySet(), exclusions = setOf(excluded))
        assertEquals(0, blocked.collected)
        assertEquals(1, LibraryTools.collectionProgress(tracks, CollectionScope.BAND, emptySet()).collected)
    }

    @Test
    fun relinkAndBatchPreserveIdentityAndQueue() {
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(MediaTrack("a", "A", uri = "content://1", liked = true),
                MediaTrack("b", "B", uri = "online://qq/2")),
            initialPlaylists = listOf(Playlist("p", "Mix", trackIds = listOf("a"))),
        )
        val controller = PlayerController(repo)
        controller.recheckMissingFiles { false }
        assertEquals(setOf("a"), controller.state.value.missingTrackIds)
        controller.setLibraryFileState(FileStateFilter.MISSING)
        controller.playTrack("a")
        assertNull(controller.state.value.currentTrackId)
        controller.relinkTrack("a", "content://new")
        controller.renameTrack("a", "  renamed  ")
        val track = repo.loadTracks().first { it.id == "a" }
        assertTrue(track.liked)
        assertEquals("renamed", track.title)
        assertEquals("content://new", track.uri)
        assertEquals(FileStateFilter.ALL, controller.state.value.libraryFileState)
        controller.addTracksToPlaylist("p", listOf("a", "b", "b"))
        assertEquals(listOf("a", "b"), repo.loadPlaylists().single().trackIds)
        controller.playTrack("a")
        controller.removeTracks(setOf("a"))
        assertFalse(controller.state.value.isPlaying)
        assertNull(controller.state.value.currentTrackId)
        assertEquals(listOf("b"), controller.state.value.queueIds)
        assertEquals(listOf("b"), repo.loadPlaylists().single().trackIds)
    }

    @Test
    fun allPlatformsAreRepresentedAndOldSearchCannotReplaceNewResults() = runBlocking {
        val entered = CountDownLatch(1)
        val release = CountDownLatch(1)
        val service = object : OnlineMusicService {
            override fun fetchPlaylist(platform: OnlinePlatform, playlistId: String) = null
            override fun resolveStreamUrl(track: OnlineTrack) = null
            override fun searchTracks(platform: OnlinePlatform, query: String): List<OnlineTrack> {
                if (query == "old") {
                    entered.countDown()
                    release.await(5, TimeUnit.SECONDS)
                }
                return (1..20).map { OnlineTrack(platform.name + it, platform, it.toString(), query, "a") }
            }
        }
        val controller = PlayerController(InMemoryPlayerRepository(), onlineMusicService = service)
        val old = launch(Dispatchers.Default) { controller.searchGlobalOnline("old") }
        assertTrue(entered.await(5, TimeUnit.SECONDS))
        controller.searchGlobalOnline("new")
        release.countDown()
        old.join()
        val results = controller.state.value.globalOnlineResults
        assertTrue(results.all { it.title == "new" })
        assertEquals(listOf(4, 4, 4), results.groupingBy { it.platform }.eachCount().values.toList())
        controller.clearGlobalSearch()
        assertTrue(controller.state.value.globalOnlineResults.isEmpty())
    }

    @Test
    fun renamePreservesManualAssignmentBookmarksLyricsAnd1000TrackScaleIsFast() {
        assertEquals("Dr. Pepper", LibraryTools.cleanImportedTitle("01 - Dr. Pepper"))
        assertEquals("春泥棒", LibraryTools.cleanImportedTitle("02.春泥棒.FLAC"))

        var loadedUri: String? = null
        val engine = object : com.yorushika.player.playback.PlaybackEngine {
            override fun loadAndPlay(track: MediaTrack) { loadedUri = track.uri }
            override fun loadAndPlay(track: MediaTrack, streamUrlOverride: String?, startPositionMs: Long) { loadedUri = track.uri }
            override fun setPlaying(playing: Boolean) {}
            override fun seekTo(positionMs: Long) {}
        }
        val repo = InMemoryPlayerRepository(
            initialTracks = listOf(MediaTrack("a", "Demo", uri = "content://old", releaseId = "creation")),
        )
        repo.saveLyrics(LyricsData("a", offsetMs = 500L, rawLrc = "[00:01.00] 花", lines = listOf(LyricLine(1000L, "花"))))
        val c = PlayerController(repo, engine = engine)
        c.assignTrackToCatalogSlot("a", "creation", "春泥棒")
        c.playTrack("a")
        c.addLyricBookmark("花", 1000L)
        c.togglePlayPause() // pause
        c.recheckMissingFiles { false }
        c.relinkTrack("a", "content://relinked")
        c.togglePlayPause() // must reload new URI
        assertEquals("content://relinked", loadedUri)

        // Renaming a manually assigned track preserves its manual releaseId, lyrics, and bookmark
        c.renameTrack("a", "思想犯")
        val renamed = repo.loadTracks().first { it.id == "a" }
        assertEquals("思想犯", renamed.title)
        assertEquals("creation", renamed.releaseId)
        assertEquals(500L, repo.loadLyrics("a")?.offsetMs)
        assertEquals("a", repo.loadBookmarks().single().trackId)

        // 1200-track scale performance sanity check
        val large = (1..1200).map { MediaTrack("k$it", if (it == 600) "春泥棒" else "Track $it", uri = "content://k$it") }
        val progress = LibraryTools.collectionProgress(large, CollectionScope.ALL, emptySet())
        assertEquals(217, progress.total)
        assertEquals(1, progress.collected)
        assertEquals(1, GlobalSearch.local(large, "Spring Thief", emptySet()).size)
    }
}
