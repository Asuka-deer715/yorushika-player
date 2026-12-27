package com.yorushika.player.core

import org.json.JSONArray
import org.json.JSONObject

data class StoryNote(val id:String,val title:String="",val body:String="",val image:String="",val clipTrackId:String="",val clipStartMs:Long=0)
data class CreativeState(
    val stories:List<StoryNote> = emptyList(),
    val colors:List<String> = emptyList(),
    val lyricSizes:List<Int> = emptyList(),
    val highlight:String="",
    val vertical:Boolean=false,
    val titleLanguage:Int=1,
    val playlistView:Int=0,
    val videoCategories:Map<String,Int> = emptyMap(),
    val videoTitles:Map<String,String> = emptyMap(),
    val reduceMotion:Boolean=false,
    val filmPhotos:List<String> = emptyList(),
    val moonWalked:Set<String> = emptySet(),
    val playlistOrder: List<String> = emptyList(),
    val desktopLyricsEnabled: Boolean = false,
    val desktopLyricsLocked: Boolean = false,
    val desktopLyricsShowTranslation: Boolean = true,
    val desktopLyricsYRatio: Float = 0.14f,
    val preferredVideos: Map<String, String> = emptyMap(),
    val recentSearches: List<String> = emptyList(),
) {
    fun encode() = JSONObject().apply {
        put("preferredVideos", JSONObject(preferredVideos))
        put("recentSearches", JSONArray(recentSearches))
        put("stories",JSONArray(stories.map { JSONObject().put("id",it.id).put("title",it.title).put("body",it.body).put("image",it.image).put("clipTrackId",it.clipTrackId).put("clipStartMs",it.clipStartMs) }))
        put("colors",JSONArray(colors));put("lyricSizes",JSONArray(lyricSizes));put("highlight",highlight)
        put("vertical",vertical);put("titleLanguage",titleLanguage);put("playlistView",playlistView)
        put("videoCategories",JSONObject(videoCategories));put("videoTitles",JSONObject(videoTitles));put("reduceMotion",reduceMotion);put("filmPhotos",JSONArray(filmPhotos));put("moonWalked",JSONArray(moonWalked.toList()));put("playlistOrder",JSONArray(playlistOrder))
        put("desktopLyricsEnabled",desktopLyricsEnabled);put("desktopLyricsLocked",desktopLyricsLocked);put("desktopLyricsShowTranslation",desktopLyricsShowTranslation);put("desktopLyricsYRatio",desktopLyricsYRatio.toDouble())
    }.toString()
    companion object {
        fun decode(raw:String):CreativeState = runCatching {
            val obj=JSONObject(raw)
            val stories=obj.optJSONArray("stories") ?: JSONArray()
            val colors=obj.optJSONArray("colors") ?: JSONArray()
            val sizes=obj.optJSONArray("lyricSizes") ?: JSONArray()
            val categories=obj.optJSONObject("videoCategories") ?: JSONObject()
            val titles=obj.optJSONObject("videoTitles") ?: JSONObject()
            CreativeState(
                (0 until stories.length()).mapNotNull { stories.optJSONObject(it)?.let { row ->
                    StoryNote(row.getString("id"),row.optString("title"),row.optString("body"),row.optString("image"),row.optString("clipTrackId"),row.optLong("clipStartMs"))
                }},
                (0 until colors.length()).map{colors.optString(it)},(0 until sizes.length()).map{sizes.optInt(it,18)},
                obj.optString("highlight"),obj.optBoolean("vertical"),obj.optInt("titleLanguage",1),obj.optInt("playlistView"),
                categories.keys().asSequence().associateWith{categories.optInt(it)},titles.keys().asSequence().associateWith{titles.optString(it)},obj.optBoolean("reduceMotion"),
                obj.optJSONArray("filmPhotos")?.let{arr-> (0 until arr.length()).map{arr.optString(it)}}?:emptyList(),
                obj.optJSONArray("moonWalked")?.let{arr->(0 until arr.length()).map{arr.optString(it)}.toSet()}?:emptySet(),
                obj.optJSONArray("playlistOrder")?.let{arr->(0 until arr.length()).map{arr.optString(it)}}?:emptyList(),
                preferredVideos = obj.optJSONObject("preferredVideos")?.let { prefs ->
                    prefs.keys().asSequence().associateWith { prefs.getString(it) }
                }.orEmpty(),
                recentSearches = obj.optJSONArray("recentSearches")?.let { history ->
                    GlobalSearch.history((0 until history.length()).mapNotNull { history.opt(it) as? String })
                }.orEmpty(),
                desktopLyricsEnabled = obj.optBoolean("desktopLyricsEnabled", false),
                desktopLyricsLocked = obj.optBoolean("desktopLyricsLocked", false),
                desktopLyricsShowTranslation = obj.optBoolean("desktopLyricsShowTranslation", true),
                desktopLyricsYRatio = obj.optDouble("desktopLyricsYRatio", 0.14).toFloat().coerceIn(0.05f, 0.85f))
        }.getOrDefault(CreativeState())
    }
}
