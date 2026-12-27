package com.yorushika.player.core

import java.text.Normalizer
import org.json.JSONArray
import org.json.JSONObject

/** Portable metadata only. Neither file paths nor session data cross the device boundary. */
object MobileBackup {
    const val MAX_BYTES = 8 * 1024 * 1024
    private const val FORMAT = "yorushika.mobile.v1"

    fun export(state: PlayerUiState, lyrics: (String) -> LyricsData?): String {
        val indices = state.tracks.mapIndexed { index, t -> t.id to index }.toMap()
        val tracks = state.tracks.map { t ->
            JSONObject().put("title", t.title).put("artist", t.artist).put("album", t.album)
                .put("liked", t.liked).put("offset", lyrics(t.id)?.offsetMs ?: 0)
        }
        val lists = state.playlists.map { list ->
            JSONObject().put("name", list.name).put("tracks", JSONArray(list.trackIds.mapNotNull(indices::get)))
        }
        val marks = state.bookmarks.mapNotNull { mark ->
            val index = indices[mark.trackId] ?: return@mapNotNull null
            JSONObject().put("track", index).put("line", mark.lineText).put("ms", mark.timeMs)
        }
        return JSONObject().put("format", FORMAT).put("tracks", JSONArray(tracks)).put("lists", JSONArray(lists))
            .put("marks", JSONArray(marks)).put("favorites", JSONArray(state.favoriteReleaseIds.toList()))
            .put("theme", state.themePreset.name.lowercase().replace("_", "")).toString()
            .also { require(it.toByteArray().size <= MAX_BYTES) }
    }

    data class Plan(val matched: Int, val total: Int, val likes: Set<String>, val offsets: Map<String, Long>,
                    val lists: List<Playlist>, val marks: List<LyricBookmark>, val favorites: Set<String>, val theme: ThemePreset?)

    fun preview(text: String, state: PlayerUiState): Plan {
        require(text.toByteArray().size <= MAX_BYTES)
        val root = JSONObject(text)
        require(root.getString("format") == FORMAT)
        fun key(title: String, artist: String, album: String) = listOf(title, artist, album).map {
            Normalizer.normalize(it.trim().lowercase(), Normalizer.Form.NFC)
        }
        val library = state.tracks.groupBy { key(it.title, it.artist, it.album) }
        val likes = mutableSetOf<String>()
        val offsets = mutableMapOf<String, Long>()
        val rows = root.getJSONArray("tracks")
        val mapped = mutableMapOf<Int, MediaTrack>()
        val keys = (0 until rows.length()).map { i ->
            val row = rows.getJSONObject(i)
            key(row.getString("title"), row.getString("artist"), row.getString("album"))
        }
        val counts = keys.groupingBy { it }.eachCount()
        for ((i, identity) in keys.withIndex()) {
            if (identity.first().isBlank() || counts[identity] != 1) continue
            val row = rows.getJSONObject(i)
            val t = library[identity]?.singleOrNull() ?: continue
            mapped[i] = t
            if (!t.liked && row.getBoolean("liked")) likes += t.id
            val offset = row.getLong("offset")
            if (offset != 0L && offset in -600_000L..600_000L) offsets[t.id] = offset
        }
        val knownLists = state.playlists.map { it.name to it.trackIds }.toMutableSet()
        val lists = mutableListOf<Playlist>()
        val saved = root.getJSONArray("lists")
        for (i in 0 until saved.length()) {
            val row = saved.getJSONObject(i)
            val name = row.getString("name")
            val refs = row.getJSONArray("tracks")
            val ids = (0 until refs.length()).mapNotNull { mapped[refs.getInt(it)]?.id }.distinct()
            if (name.isNotBlank() && (ids.isNotEmpty() || refs.length() == 0) && knownLists.add(name to ids)) {
                lists += Playlist(java.util.UUID.randomUUID().toString(), name, trackIds = ids)
            }
        }
        val marks = mutableListOf<LyricBookmark>()
        val known = state.bookmarks.map { Triple(it.trackId, it.timeMs, it.lineText) }.toMutableSet()
        val bookmarks = root.getJSONArray("marks")
        for (i in 0 until bookmarks.length()) {
            val row = bookmarks.getJSONObject(i)
            val t = mapped[row.getInt("track")] ?: continue
            val ms = row.getLong("ms")
            val line = row.getString("line")
            if (ms in 0..86_400_000L && known.add(Triple(t.id, ms, line))) {
                marks += LyricBookmark(java.util.UUID.randomUUID().toString(), t.id, t.title, t.artist, line, ms)
            }
        }
        val favorites = root.getJSONArray("favorites")
        val ids = CatalogData.releases.map { it.id }.toSet()
        val albums = (0 until favorites.length()).map { favorites.getString(it) }.filter { it in ids }.toSet()
        val theme = ThemePreset.entries.firstOrNull { it.name.lowercase().replace("_", "") == root.getString("theme") }
        return Plan(mapped.size, rows.length(), likes, offsets, lists, marks, albums, theme)
    }
}
