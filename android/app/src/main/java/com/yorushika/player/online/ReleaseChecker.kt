package com.yorushika.player.online

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object ReleaseChecker {
    fun latestTag():String? = runCatching {
        val connection=URL("https://api.github.com/repos/Asuka-deer715/yorushika-player/releases/latest").openConnection() as HttpURLConnection
        try{
            connection.connectTimeout=6000
            connection.readTimeout=6000
            connection.setRequestProperty("User-Agent","YorushikaPlayer")
            if(connection.responseCode!=200)return null
            val json=connection.inputStream.bufferedReader().use{it.readText()}
            JSONObject(json).optString("tag_name").takeIf{version(it)!=null}
        }finally{connection.disconnect()}
    }.getOrNull()
    private fun version(value:String):List<Int>? {
        val match=Regex("""^[vV]?(\d+)\.(\d+)\.(\d+)$""").matchEntire(value)?:return null
        return match.groupValues.drop(1).map{it.toIntOrNull()?:return null}
    }
    fun isNewer(candidate:String,current:String):Boolean{
        val left=version(candidate)?:return false
        val right=version(current)?:return false
        return left.indices.firstOrNull{left[it]!=right[it]}?.let{left[it]>right[it]}?:false
    }
}
