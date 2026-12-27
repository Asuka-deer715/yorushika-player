package com.yorushika.player.ui.screens

import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import org.json.JSONObject

internal object SongAtlas {
    private var atlas: JSONObject? = null

    @Synchronized
    fun forRelease(context: Context, id: String): JSONObject? {
        val data = atlas ?: context.assets.open("song-atlas.json").bufferedReader().use {
            JSONObject(it.readText()).also { pages -> atlas = pages }
        }
        return data.optJSONObject(id)
    }
}

@Composable
internal fun AtlasBooks(page: JSONObject, track: String) {
    val books = page.optJSONArray("books") ?: return
    for (index in 0 until books.length()) {
        val book = books.getJSONObject(index)
        if (book.optString("track") != track) continue
        Text(book.getString("book") + " · " + book.getString("author"),
            color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelMedium)
        Text(book.getString("synopsis"), style = MaterialTheme.typography.bodySmall)
    }
}
