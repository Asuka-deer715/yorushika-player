import SwiftUI
import YorushikaCore

struct TogetherView:View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    let store:YorushikaAppStore
    @State private var invite=""
    @State private var busy=false
    private var s:StudioStrings{strings.studio}
    var body:some View{
        VStack(alignment:.leading){
            CreativeHeader(title:s.together){store.secondaryDestination=nil}
            ScrollView{
                VStack(alignment:.leading,spacing:12){
                    if store.room.id.isEmpty{
                        TextField(s.invite,text:$invite).textFieldStyle(.roundedBorder)
                        Button(s.joinRoom){run{await store.enterRoom("join",invite:invite)}}.disabled(invite.isEmpty||busy)
                        Button(s.createRoom){run{await store.enterRoom("create")}}.disabled(busy)
                        Button(s.attachRoom){run{await store.enterRoom("attach")}}.disabled(busy)
                    }else{
                        Text(store.room.reconnecting ? s.reconnecting:s.togetherReady)
                        Text(s.room+" · "+store.room.id)
                        if let playback=store.room.playback{Text(playback.songId+" · "+(playback.playing ? s.progress:s.stopClip))}
                        Text(s.members).font(.headline)
                        ForEach(Array(store.room.members.enumerated()),id:\.offset){_,member in Text(member)}
                        Text(s.syncPlaylist+" · \(store.room.songs.count)").font(.headline)
                        ForEach(store.room.songs,id:\.self){song in Button(song){run{await store.playRoomTrack(song)}}.disabled(busy)}
                        Button(s.syncPlaylist){run{await store.syncRoomQueue()}}.disabled(busy)
                        if !store.room.invite.isEmpty{ShareLink(item:store.room.invite){Text(s.invite)}}
                        Button(s.leaveRoom,role:.destructive){run{await store.leaveRoom()}}.disabled(busy)
                    }
                    if busy{ProgressView()}
                    if store.room.error{Text(s.togetherError).foregroundStyle(.red)}
                }
            }
        }.padding(16).tint(palette.primary)
    }
    @MainActor private func run(_ action:@escaping @MainActor () async->Void){
        busy=true
        Task{await action();busy=false}
    }
}
