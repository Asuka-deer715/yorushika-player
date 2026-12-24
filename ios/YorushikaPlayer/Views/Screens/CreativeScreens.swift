import SwiftUI
import PhotosUI
import YorushikaCore

struct CreativeHeader: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let title: String
    let back: () -> Void
    var body: some View {
        HStack {
            Button(action:back){Image(systemName:"chevron.left").frame(width:36,height:36)}
                .accessibilityLabel(strings.searchBack)
            Text(title).font(.title3.bold())
            Spacer()
        }.foregroundStyle(palette.text)
    }
}

struct PersonalStoriesView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    let store: YorushikaAppStore
    @State private var selected: String?
    @State private var deletion: StoryNote?
    @State private var editing = true
    @State private var search = ""
    @State private var picker: PhotosPickerItem?
    private var s:StudioStrings {strings.studio}
    private var note:StoryNote? {store.creative.stories.first{$0.id==selected}}
    private func set(_ update:(inout StoryNote)->Void) {
        guard let index=store.creative.stories.firstIndex(where:{$0.id==selected}) else{return}
        update(&store.creative.stories[index]);store.persist()
    }
    var body: some View {
        VStack(alignment:.leading,spacing:12) {
            CreativeHeader(title:s.story){if selected != nil {selected=nil}else{store.secondaryDestination = .story}}
            ScrollView {
                VStack(alignment:.leading,spacing:14){
                    if let note {
                        Button(editing ? strings.doneAction : strings.manageAction){editing.toggle()}
                        if editing {
                            TextField(s.storyTitle,text:Binding(get:{self.note?.title ?? ""},set:{value in set{$0.title=value}})).textFieldStyle(.roundedBorder)
                            TextEditor(text:Binding(get:{self.note?.body ?? ""},set:{value in set{$0.body=value}})).frame(minHeight:160)
                        } else {
                            Text(note.title).font(.title2)
                            Text(.init(note.body))
                        }
                        if let image=UIImage(contentsOfFile:note.image){Image(uiImage:image).resizable().scaledToFit()}
                        if editing {
                            PhotosPicker(selection:$picker,matching:.images){Text(s.illustration)}
                            if !note.image.isEmpty{Button(strings.confirmDelete,role:.destructive){set{$0.image=""}}}
                            TextField(s.addClip,text:$search).textFieldStyle(.roundedBorder)
                            if !search.isEmpty {
                                ForEach(GlobalSearch.local(store.tracks,query:search,missingIds:store.missingTrackIds).filter{!$0.missing}){hit in
                                    Button(hit.track.title){set{$0.clipTrackId=hit.track.id;$0.clipStartMs=0};search=""}
                                }
                            }
                        }
                        if let track=store.tracks.first(where:{$0.id==note.clipTrackId}){
                            Text(s.clip+" · "+track.title).font(.headline)
                            if editing {
                                Slider(value:Binding(get:{Double(self.note?.clipStartMs ?? 0)/1000},
                                    set:{value in set{$0.clipStartMs=Int64(value*1000)}}),in:0...max(1,track.durationSeconds-30))
                            }
                            Text(HomeTools.formatQuoteTime(Int(note.clipStartMs))+" – "+HomeTools.formatQuoteTime(Int(note.clipStartMs)+30000))
                            HStack {
                                Button(strings.studio.clip){store.playStoryExcerpt(track.id,startAt:Double(note.clipStartMs)/1000)}
                                    .buttonStyle(.borderedProminent)
                                Button(s.stopClip){store.stopStoryExcerpt()}
                            }
                        }
                    } else {
                        Button(s.newStory){
                            let new=StoryNote();store.creative.stories.insert(new,at:0);store.persist();selected=new.id;editing=true
                        }.buttonStyle(.borderedProminent)
                        if store.creative.stories.isEmpty {Text(s.storyEmpty)}
                        ForEach(store.creative.stories){story in
                            HStack{
                                Button(story.title.isEmpty ? s.storyTitle : story.title){selected=story.id;editing=false}
                                Spacer()
                                Button(role:.destructive){deletion=story}label:{Image(systemName:"trash")}
                            }.padding(12).background(palette.surface,in:RoundedRectangle(cornerRadius:10))
                        }
                    }
                }
            }
        }.padding(16).tint(palette.primary).foregroundStyle(palette.text)
        .alert(s.storyDelete,isPresented:Binding(get:{deletion != nil},set:{if !$0{deletion=nil}}),presenting:deletion){story in
            Button(strings.confirmDelete,role:.destructive){store.creative.stories.removeAll{$0.id==story.id};store.persist()}
            Button(strings.cancel,role:.cancel){}
        }
        .task(id:picker) {
            guard let data=try? await picker?.loadTransferable(type:Data.self),let image=UIImage(data:data),
                  let png=image.jpegData(compressionQuality:0.8) else{return}
            let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("story-images",isDirectory:true)
            let file=folder.appendingPathComponent(UUID().uuidString+".jpg")
            do{
                try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
                try png.write(to:file,options:.atomic)
                set{$0.image=file.path}
            } catch {}
        }
    }
}
struct InterviewView: View {
    @Environment(\.yorushikaStrings) private var strings
    let back:()->Void
    var body:some View {
        VStack(alignment:.leading){
            CreativeHeader(title:strings.studio.interviews,back:back)
            ScrollView{
                LazyVStack(alignment:.leading,spacing:12){
                    Text(strings.studio.interviewNote).font(.caption)
                    ForEach(InterviewArchive.entries){entry in
                        Text(entry.title).font(.title2)
                        Text(entry.meta).font(.caption)
                        Text(entry.lead)
                        ForEach(Array(entry.questions.enumerated()),id:\.offset){_,pair in
                            Text(pair.question).font(.headline)
                            Text(pair.speaker).font(.caption.bold())
                            Text(pair.answer)
                        }
                        Text(entry.source).font(.caption)
                        if let raw=entry.url,let url=URL(string:raw){Link(strings.studio.source,destination:url)}
                    }
                }
            }
        }.padding(16)
    }
}
struct AdvancedSettingsView: View {
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.yorushikaPalette) private var palette
    let store:YorushikaAppStore
    @State private var colors:[String]=[]
    @State private var highlight=""
    @State private var release=""
    @State private var checking=false
    private var s:StudioStrings{strings.studio}
    private var sizes:[Int]{store.creative.lyricSizes.count==3 ? store.creative.lyricSizes : [23,16,14]}
    private func defaults()->[String] {
        [palette.background,palette.surface,palette.text,palette.muted,palette.primary,palette.outline].map{color in
            var r:CGFloat=0,g:CGFloat=0,b:CGFloat=0,a:CGFloat=0
            UIColor(color).getRed(&r,green:&g,blue:&b,alpha:&a)
            return String(format:"#%02X%02X%02X",Int(r*255),Int(g*255),Int(b*255))
        }
    }
    private func valid(_ str:String)->Bool { str.range(of:"^#[0-9a-fA-F]{6}$",options:.regularExpression) != nil }
    private func luminance(_ hex:String)->Double {
        guard let rgb=UInt64(hex.dropFirst(),radix:16) else{return 0}
        return [16,8,0].enumerated().reduce(0){sum,pair in
            let raw=Double((rgb>>pair.element)&255)/255
            let l=raw<0.04045 ? raw/12.92 : pow((raw+0.055)/1.055,2.4)
            return sum+l*[0.2126,0.7152,0.0722][pair.offset]
        }
    }
    var body:some View {
        VStack(alignment:.leading){
            CreativeHeader(title:s.advanced){store.secondaryDestination=nil}
            ScrollView {
                VStack(alignment:.leading,spacing:12){
                    Text(s.customPalette).font(.headline)
                    if colors.count == 6 {
                        ForEach(Array([s.background,s.surface,s.text,s.muted,s.accent,s.outline].enumerated()),id:\.offset){index,label in
                            TextField(label,text:$colors[index]).textFieldStyle(.roundedBorder).accessibilityLabel(label)
                        }
                        if colors.allSatisfy(valid), (max(luminance(colors[0]),luminance(colors[2]))+0.05)/(min(luminance(colors[0]),luminance(colors[2]))+0.05)<4.5{Text(s.contrast).foregroundStyle(.red)}
                        HStack{
                            Button(strings.saveAction){store.creative.colors=colors;store.persist()}.disabled(!colors.allSatisfy(valid))
                            Button(strings.followThemeColor){store.creative.colors=[];store.persist();colors=defaults()}
                        }
                    }
                    Text(s.lyricsSize).font(.headline)
                    ForEach(Array([s.original,s.translation,s.romaji].enumerated()),id:\.offset){index,label in
                        Text(label+" · \(sizes[index])")
                        Slider(value:Binding(get:{Double(sizes[index])},set:{value in var result=sizes;result[index]=Int(value);store.creative.lyricSizes=result;store.persist()}),in:12...48,step:1)
                    }
                    TextField(s.highlight,text:$highlight).textFieldStyle(.roundedBorder)
                    Button(strings.saveAction){store.creative.highlight=highlight;store.persist()}.disabled(!highlight.isEmpty && !valid(highlight))
                    Toggle(s.vertical,isOn:Binding(get:{store.creative.vertical},set:{value in store.creative.vertical=value;store.persist()}))
                    Toggle(s.reduceMotion,isOn:Binding(get:{store.creative.reduceMotion},set:{value in store.creative.reduceMotion=value;store.persist()}))
                    Picker(s.titleLanguage,selection:Binding(get:{store.creative.titleLanguage},set:{value in store.creative.titleLanguage=value;store.persist()})){
                        ForEach(Array([s.follow,s.japanese,s.chinese,s.english].enumerated()),id:\.offset){index,label in Text(label).tag(index)}
                    }
                    Text(s.guide).font(.headline);Text(s.guideText)
                    Text(s.about).font(.headline);Text("Yorushika Player · v0.1.7");Text("Lyrics 4U");Text(s.credentialNote)
                    Link(s.repo,destination:URL(string:"https://github.com/Asuka-deer715/yorushika-player")!)
                    Link(s.feedback,destination:URL(string:"https://github.com/Asuka-deer715/yorushika-player/issues")!)
                    Button(s.checkUpdate){
                        checking=true
                        Task {
                            defer{checking=false}
                            if let tag=await ReleaseChecker.latestTag(){release=s.latest+" · "+tag}
                            else{release=s.updateFailed}
                        }
                    }.disabled(checking)
                    if !release.isEmpty {Text(release)}
                }
            }
        }.padding(16).tint(palette.primary)
        .onAppear{colors=store.creative.colors.count==6 ? store.creative.colors:defaults();highlight=store.creative.highlight}
    }
}
