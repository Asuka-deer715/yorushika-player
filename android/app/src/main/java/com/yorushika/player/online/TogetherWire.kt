package com.yorushika.player.online

import org.json.JSONObject
import org.json.JSONArray

data class RoomPlayback(val songId:String,val position:Long,val playing:Boolean,val command:String="",val operationId:String="",val actorId:String="",val sequence:Long?=null,val timestamp:Long?=null)
data class RoomState(val id:String="",val invite:String="",val members:List<String> = emptyList(),val songs:List<String> = emptyList(),val playback:RoomPlayback?=null,val reconnecting:Boolean=false,val error:Boolean=false,val playlistVersion:Long=0)
object TogetherWire {
    val paths=mapOf("status" to "/api/listen/together/status/get","create" to "/api/listen/together/room/create",
        "check" to "/api/listen/together/room/check","join" to "/api/listen/together/play/invitation/accept",
        "playlist" to "/api/listen/together/sync/playlist/get","replace" to "/api/listen/together/sync/list/command/report",
        "command" to "/api/listen/together/play/command/report","heartbeat" to "/api/listen/together/heartbeat","end" to "/api/listen/together/end/v2")
    fun resolveInvite(raw:String):Pair<String,String>? {
        invite(raw)?.let{return it}
        val short=Regex("https://163cn\\.tv/[A-Za-z0-9_-]+").find(raw)?.value ?: return null
        val connection=(java.net.URL(short).openConnection() as java.net.HttpURLConnection).apply{
            instanceFollowRedirects=false;requestMethod="HEAD";connectTimeout=5000;readTimeout=5000
        }
        return try{
            if(connection.responseCode !in 300..399)return null
            val location=java.net.URI(connection.getHeaderField("Location")?:return null)
            if(location.scheme!="https"||location.host !in listOf("st.music.163.com","y.music.163.com","music.163.com")||location.userInfo!=null||location.port!=-1)return null
            invite(location.toString())
        }catch(_:Exception){null}finally{connection.disconnect()}
    }
    fun invite(raw:String):Pair<String,String>? {
        if (raw.length>8192 || raw.any{it.code<9})return null
        val link=Regex("""https?://[^\s<>"“”]+""").find(raw)?.value?.trimEnd('，','。','；','！','）',')')
        if(link!=null){
            val uri=runCatching{java.net.URI(link)}.getOrNull()?:return null
            if(uri.host !in listOf("st.music.163.com","y.music.163.com","music.163.com")||uri.userInfo!=null||uri.port!=-1)return null
        }
        var value=link?:raw
        repeat(2){value=runCatching{java.net.URLDecoder.decode(value,"UTF-8")}.getOrDefault(value)}
        val room=Regex("""(?:^|[?&#\s])roomId=([A-Za-z0-9_-]{1,128})(?=$|[&#\s])""").find(value)?.groupValues?.get(1)
        val user=Regex("""(?:^|[?&#\s])inviterId=([1-9]\d{0,19})(?=$|[&#\s])""").find(value)?.groupValues?.get(1)
        return if(room!=null&&user!=null)room to user else null
    }
    fun data(body:JSONObject)=body.optJSONObject("data")?:body
    fun room(body:JSONObject):String {
        val d=data(body); return ((d.optJSONObject("roomInfo")?:d.optJSONObject("room"))?.optString("roomId")?:d.optString("roomId")).takeIf{it.matches(Regex("[A-Za-z0-9_-]{1,128}"))}.orEmpty()
    }
    fun ok(body:JSONObject?)=body!=null&&body.optInt("code",200)==200&&data(body).optBoolean("success",true)
    fun apply(old:RoomState,body:JSONObject,userId:String=""):RoomState {
        val d=data(body);val info=d.optJSONObject("roomInfo")?:d.optJSONObject("room")?:JSONObject()
        val users=info.optJSONArray("roomUsers")?:d.optJSONArray("roomUsers")
        val members=users?.let{(0 until it.length()).mapNotNull{index->it.optJSONObject(index)?.let{u->(u.optJSONObject("userInfo")?:u.optJSONObject("user")?:u).optString("nickname").takeIf(String::isNotBlank)}}}?:old.members
        val list=d.optJSONObject("playlist")?.let{it.optJSONObject("displayList")?.optJSONArray("result")?:it.optJSONArray("displayList")}
        val ids=list?.let{(0 until it.length()).map{idx->it.optJSONObject(idx)?.optString("id")?:it.optString(idx)}.filter{it.matches(Regex("[1-9][0-9]*"))}.take(200)}?:old.songs
        val raw=d.opt("commandInfo")?:d.optJSONObject("playCommand")?.opt("commandInfo")?:d.opt("playCommand")?:d.opt("playbackInfo")?:d.opt("playback")?:d.opt("playingInfo")?:info.opt("playback")?:info.opt("playStatus")?:d.opt("playStatus")?:d
        val p=when(raw){is JSONObject->raw;is String->runCatching{JSONObject(raw)}.getOrNull();else->null}
        val song=p?.optString("targetSongId")?.ifBlank{p.optString("songId").ifBlank{p.optString("trackId")}}.orEmpty()
        val status=p?.optString("playStatus")?.ifBlank{p.optString("status")}.orEmpty()
        val pos=p?.optLong("progress",p.optLong("positionMs",-1))?:-1
        val command=p?.optString("commandType").orEmpty()
        val op=p?.let{listOf("commandId","eventId","serverSeq","clientSeq","commandTime","timestamp").firstNotNullOfOrNull{k->it.optString(k).takeIf(String::isNotBlank)}}.orEmpty()
        val actor=p?.optString("userId")?.ifBlank{p.optString("operatorId")}.orEmpty()
        val sequence=p?.let{it.optLong("serverSeq",it.optLong("clientSeq",-1)).takeIf{n->n>=0}}
        val timestamp=p?.let{it.optLong("commandTime",it.optLong("timestamp",-1)).takeIf{n->n>=0}}
        val versionRows=d.optJSONObject("playlist")?.optJSONArray("version")
        val version=versionRows?.let{arr->(0 until arr.length()).mapNotNull{arr.optJSONObject(it)}
            .find{it.optString("userId")==userId}?.optLong("version")}?:old.playlistVersion
        val playback=if(song.matches(Regex("[1-9][0-9]*"))&&status in listOf("PLAY","PAUSE")&&pos>=0)RoomPlayback(song,pos,status=="PLAY",command,op,actor,sequence,timestamp) else old.playback
        return old.copy(id=room(body).ifBlank{old.id},members=members,songs=ids,playback=playback,reconnecting=false,error=false,playlistVersion=version)
    }
}
