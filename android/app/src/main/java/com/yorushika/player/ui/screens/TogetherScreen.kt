package com.yorushika.player.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.yorushika.player.core.LocalAppStrings
import com.yorushika.player.core.PlayerUiState
import com.yorushika.player.playback.PlayerController
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun TogetherScreen(state:PlayerUiState,controller:PlayerController){
    val strings=LocalAppStrings.current
    val s=strings.studio
    val room by controller.room.collectAsState()
    val context=LocalContext.current
    val scope=rememberCoroutineScope()
    var invite by remember{mutableStateOf("")}
    var busy by remember{mutableStateOf(false)}
    fun request(block:()->Unit){busy=true;scope.launch{try{withContext(Dispatchers.IO){block()}}finally{busy=false}}}
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
        CreativeHeader(s.together){controller.openSecondary(null)}
        if(room.id.isBlank()){
            OutlinedTextField(invite,{invite=it},label={Text(s.invite)},modifier=Modifier.fillMaxWidth())
            Button({request{controller.enterRoom("join",invite)}},enabled=invite.isNotBlank()&&!busy){Text(s.joinRoom)}
            Button({request{controller.enterRoom("create")}},enabled=!busy){Text(s.createRoom)}
            TextButton({request{controller.enterRoom("attach")}},enabled=!busy){Text(s.attachRoom)}
        }else{
            Text(if(room.reconnecting)s.reconnecting else s.togetherReady)
            Text(s.room+" · "+room.id)
            room.playback?.let{Text(it.songId+" · "+if(it.playing)strings.play else strings.pause)}
            Text(s.members);room.members.forEach{Text(it)}
            Text(s.syncPlaylist+" · "+room.songs.size)
            room.songs.forEach{song->TextButton({request{controller.playRoomTrack(song)}},enabled=!busy){Text(song)}}
            Button({request{controller.syncRoomQueue()}},enabled=!busy){Text(s.syncPlaylist)}
            if(room.invite.isNotBlank())Button({
                context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,room.invite),s.invite))
            }){Text(s.invite)}
            TextButton({request{controller.leaveRoom()}},enabled=!busy){Text(s.leaveRoom)}
        }
        if(busy)CircularProgressIndicator()
        if(room.error)Text(s.togetherError,color=MaterialTheme.colorScheme.error)
    }
}
