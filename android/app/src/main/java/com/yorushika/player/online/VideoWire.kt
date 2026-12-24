package com.yorushika.player.online

import com.yorushika.player.core.OnlinePlatform
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI

data class OnlineVideo(val platform:OnlinePlatform,val remoteId:String,val title:String,val artist:String,val cover:String="")
object VideoWire{
    fun validId(p:OnlinePlatform,id:String)=when(p){
        OnlinePlatform.NETEASE->id.matches(Regex("[1-9][0-9]*"))
        OnlinePlatform.QQ->id.matches(Regex("[A-Za-z0-9]{1,32}"))
        OnlinePlatform.KUGOU->id.matches(Regex("[a-fA-F0-9]{32}"))
    }
    fun parse(p:OnlinePlatform,raw:String):List<OnlineVideo> = runCatching{
        val root=JSONObject(raw)
        val d=root.optJSONObject("req")?.optJSONObject("data")?.optJSONObject("body")?:root.optJSONObject("data")?:root
        val rows=when(p){
            OnlinePlatform.NETEASE->root.optJSONObject("result")?.optJSONArray("mvs")
            OnlinePlatform.QQ->d.optJSONObject("mv")?.optJSONArray("list")?:d.optJSONArray("list")
            OnlinePlatform.KUGOU->d.optJSONArray("lists")
        }?:JSONArray()
        (0 until rows.length()).mapNotNull{index->
            val row=rows.optJSONObject(index)?:return@mapNotNull null
            val id=row.optString(if(p==OnlinePlatform.NETEASE)"id" else if(p==OnlinePlatform.QQ)"vid" else "MvHash").ifBlank{row.optString("v_id")}
            if(!validId(p,id))return@mapNotNull null
            val title=row.optString("name").ifBlank{row.optString("title").ifBlank{row.optString("MvName").ifBlank{row.optString("mv_name")}}}
            val singers=row.optJSONArray("singer_list")
            val artist=row.optString("artistName").ifBlank{row.optString("SingerName").ifBlank{ singers?.let{(0 until it.length()).mapNotNull{idx->it.optJSONObject(idx)?.optString("name")}.joinToString(" / ")}.orEmpty() }}
            if(p==OnlinePlatform.QQ&&(row.optInt("notplay")!=0||row.optString("uploader_uin","0") !in listOf("","0")))return@mapNotNull null
            if(title.isBlank())null else OnlineVideo(p,id,title,artist,row.optString("cover"))
        }.take(20)
    }.getOrDefault(emptyList())
    fun kugouPermitted(raw:String?,id:String):Boolean = runCatching{
        val root=JSONObject(raw?:return false);val rows=root.optJSONArray("data")?:return false
        root.optInt("status")==1&&(0 until rows.length()).any{
            val row=rows.optJSONObject(it)?:return@any false
            row.optString("hash").equals(id,true)&&row.optInt("status")==1&&row.optInt("fail_process",-1)==0&&row.optInt("pay_type",-1)==0&&row.optInt("privilege",-1)==0
        }
    }.getOrDefault(false)
    fun stream(p:OnlinePlatform,raw:String?,id:String):String?=runCatching{
        val root=JSONObject(raw?:return null)
        val d=root.optJSONObject("data")?:root
        val url=when(p){
            OnlinePlatform.NETEASE->if(root.optInt("code")==200)d.optString("url")else ""
            OnlinePlatform.QQ->{
                val direct=root.optJSONObject("req")
                if(direct!=null){
                    if(direct.optInt("code",-1)!=0)return null
                    val files=direct.optJSONObject("data")?.optJSONObject(id)?.optJSONArray("mp4")?:return null
                    (0 until files.length()).mapNotNull{files.optJSONObject(it)}.filter{it.optInt("code",-1)==0}
                        .sortedByDescending{it.optInt("filetype")}.firstNotNullOfOrNull{file->
                            (file.optJSONArray("url")?:file.optJSONArray("freeflow_url"))?.optString(0)?.takeIf(String::isNotBlank)
                        }.orEmpty()
                }else{
                    if(root.optInt("code")!=200)return null
                    val files=root.optJSONArray("files")?:d.optJSONArray("files")?:return null
                    (0 until files.length()).mapNotNull{files.optJSONObject(it)}.sortedByDescending{it.optInt("quality")}.firstNotNullOfOrNull{it.optJSONArray("urls")?.optString(0)?.takeIf(String::isNotBlank)}.orEmpty()
                }
            }
            OnlinePlatform.KUGOU->if(root.optInt("status")==1&&root.optJSONObject("privileges")?.optInt(id.lowercase(),-1)==0)
                (d.optJSONObject(id.lowercase())?:d.optJSONObject(id.uppercase()))?.optString("downurl").orEmpty() else ""
        }
        val uri=URI(url);val host=uri.host.orEmpty()
        val domains=when(p){OnlinePlatform.NETEASE->listOf("music.126.net","music.163.com","vod.126.net");OnlinePlatform.QQ->listOf("music.tc.qq.com","video.qq.com","qqmusic.qq.com","qmv-xyy.tencentmusic.com");OnlinePlatform.KUGOU->listOf("kugou.com")}
        url.takeIf{uri.scheme in listOf("http","https")&&uri.userInfo==null&&uri.port==-1&&domains.any{host==it||host.endsWith("."+it)}&&!Regex("preview|trial|\\.m3u8",RegexOption.IGNORE_CASE).containsMatchIn(uri.path.orEmpty())}
    }.getOrNull()
}
