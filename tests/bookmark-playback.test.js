import test from 'node:test';
import assert from 'node:assert/strict';
import {bookmarkMedia,resolveBookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';
import {initialSeek} from '../dist/browser/desktop/playback/initial-seek.js';

test('未缓存的三平台书签按原平台构造在线音频，本地有效记录仍优先',()=>{
 for(const id of ['netease:12345','qq:003ABC','kugou:'+'a'.repeat(32)]){
  const bookmark={id,time:42,text:'一句',title:'歌手 - 歌曲'};
  const media=bookmarkMedia(bookmark,[]);
  assert.equal(media.url,'local-media://'+id.replace(':','/'));
  assert.equal(media.name,bookmark.title);assert.equal(media.kind,'audio');assert.equal(media.missing,false);
  const local={...media,url:'local-media://library/local'};
  assert.equal(bookmarkMedia(bookmark,[local]),local);
  assert.equal(bookmarkMedia(bookmark,[{...local,missing:true}]).url,media.url);
 }
 for(const id of ['missing-local','netease:../123','qq:a/b','kugou:short'])assert.equal(bookmarkMedia({id,title:'x'},[]),null);
});

class Media extends EventTarget {
 readyState=0;duration=120;currentTime=0;
 emit(name){this.dispatchEvent(new Event(name));}
}
test('冷流元数据定位被暂时重置为 0 时，在 canplay 补定位；定位完成后不重复拉回',()=>{
 const media=new Media();initialSeek(media,42);
 media.readyState=1;media.emit('loadedmetadata');assert.equal(media.currentTime,42);
 // 模拟 Chromium 在元数据到达、字节范围尚未就绪时撤销第一次定位。
 media.emit('durationchange');media.currentTime=0;media.emit('seeked');media.emit('canplay');
 assert.equal(media.currentTime,42);media.emit('seeked');media.currentTime=48;media.emit('canplay');assert.equal(media.currentTime,48);
});
test('未定长流仍接受书签时间；切歌撤销监听、超长时间夹到时长，非法时间忽略',()=>{
 const media=new Media();media.duration=Infinity;initialSeek(media,30);media.readyState=1;media.emit('loadedmetadata');assert.equal(media.currentTime,30);
 const next=new Media();const cancel=initialSeek(next,80);cancel();next.readyState=1;next.emit('loadedmetadata');assert.equal(next.currentTime,0);
 const short=new Media();short.readyState=1;short.duration=20;initialSeek(short,50);short.emit('loadedmetadata');assert.equal(short.currentTime,20);
 for(const invalid of [0,-1,NaN,Infinity]){const m=new Media();initialSeek(m,invalid);m.readyState=1;m.emit('loadedmetadata');assert.equal(m.currentTime,0);}
});


test('在线 MV 旧书签可原样恢复；新书签优先关联歌曲，不把 MV ID 当歌曲 ID',()=>{
 const item={id:'netease-mv:9876',time:31,text:'一句',title:'ヨルシカ - 春泥棒'};
 const old=bookmarkMedia(item,[]);assert.equal(old.kind,'mv');assert.equal(old.url,'local-media://netease-mv/9876');
 const linked=bookmarkMedia({...item,audioId:'qq:003ABC'},[]);assert.equal(linked.kind,'audio');assert.equal(linked.id,'qq:003ABC');
 const local={id:'local-audio',name:item.title,kind:'audio',url:'local-media://library/local',missing:false};
 assert.equal(bookmarkMedia({...item,audioId:'local-audio'},[local]),local);
});

test('明确带平台的旧包装/来源 key 可以规范化，路径/查询注入及未知编号不直连',()=>{
 const item={title:'ヨルシカ - 春泥棒',time:20,text:'一句'};
 for(const id of ['online:netease:123','local-media://netease/123','netease:123:1',' netease:123 '])assert.equal(bookmarkMedia({...item,id},[]).id,'netease:123');
 for(const id of ['qq:a_b-c','kugou:not-a-hash','online:123','netease:123?x=1','qq:../x','local-media://qq/a?url=evil','https://evil.test/qq/abc'])assert.equal(bookmarkMedia({...item,id},[]),null);
});

test('缺失本地/旧 online/非标准编号按顺位仅查已登录平台并保留书签时间',async()=>{
 for(const id of ['deleted-local','online:old-opaque-id','qq:old_mid-1','kugou:legacy-song-id']){
  const calls=[];const item={id,title:'ヨルシカ - 春泥棒',time:46.5,text:'一句'};
  const media=await resolveBookmarkMedia(item,[{id,name:item.title,kind:'audio',url:'missing',missing:true}],{
   order:['kugou','qq','netease'],linkedAudio:async()=>null,
   connected:async p=>p!=='kugou',
   search:async(p,title,artist)=>{calls.push(p);return p==='qq'?[]:[{id:'123',title:'春泥棒',artist:'ヨルシカ'}];},
  });
  assert.equal(media.id,'netease:123');assert.equal(calls[0],'qq');assert.equal(calls.at(-1),'netease');assert.ok(calls.slice(0,-1).every(p=>p==='qq'));assert.equal(item.time,46.5);
 }
});

test('本地/在线直接命中不探测登录；旧视频关联可找回，错歌手或异版不得自动播放',async()=>{
 const item={id:'old-local',title:'ヨルシカ - 春泥棒',time:12,text:'一句'};
 const forbidden=async()=>{throw Error('must not call');};
 const deps={order:['qq'],connected:async()=>true,search:forbidden,linkedAudio:forbidden};
 assert.equal((await resolveBookmarkMedia({...item,id:'qq:003ABC'},[],deps)).id,'qq:003ABC');
 assert.equal((await resolveBookmarkMedia(item,[],{...deps,linkedAudio:async()=> 'netease:321'})).id,'netease:321');
 for(const candidates of [[{id:'abc',title:'春泥棒',artist:'Other'}],[{id:'abc',title:'春泥棒 (Live)',artist:'ヨルシカ'},{id:'def',title:'春泥棒',artist:'ヨルシカ',album:'Remix'}]]){
  assert.equal(await resolveBookmarkMedia(item,[],{...deps,linkedAudio:async()=>null,connected:async()=>true,search:async()=>candidates}),null);
 }
 assert.equal(await resolveBookmarkMedia({...item,title:'没有歌手'},[],deps),null);
 const restored=await resolveBookmarkMedia({...item,title:'春泥棒'},[{id:item.id,name:item.title,missing:true,kind:'audio',url:'missing'}],{...deps,linkedAudio:async()=>null,connected:async()=>true,search:async()=>[{id:'abc',title:'春泥棒',artist:'ヨルシカ'}]});
 assert.equal(restored.id,'qq:abc');
});

// 使用真实 LyricsDisplay 的收藏按钮验证写入内容，不通过模拟迁移给测试伪造 audioId。
test('在线 MV 时间轴/纯文本收藏都保留原 ID 和关联音频，管理页回调可完整恢复',async()=>{
 const {LyricsDisplay}=await import('../dist/browser/desktop/lyrics/lyrics-display.js');
 const {bookmarks,mountBookmarkManager}=await import('../dist/browser/desktop/lyrics/bookmarks.js');
 const previous={document:globalThis.document,window:globalThis.window,storage:globalThis.localStorage};
 const created=[],values=new Map();
 class Element{
  children=[];dataset={};isConnected=true;classList={toggle(){}};
  append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}
  setAttribute(){}addEventListener(){}querySelectorAll(){return [];}querySelector(){return null;}after(){}remove(){}
 }
 globalThis.document={createElement:()=>{const node=new Element();created.push(node);return node;}};
 globalThis.localStorage={getItem:key=>key==='desktop-language'?'zh-CN':values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 globalThis.window={addEventListener(){},dispatchEvent(){}};
 try{
  for(const time of [12,null]){
   created.length=0;values.clear();const host=new Element();
   const view=new LyricsDisplay({lyrics:async()=>({offset:0,tracks:{original:[{time,text:'一句歌词'}],translation:[],romaji:[]}})},()=>{});
   await view.mount(host,'netease-mv:998','netease:123',false,'ヨルシカ - 春泥棒');
   if(time===null)created.find(node=>node.title==='选择这句歌词').onclick();
   created.find(node=>node.title==='收藏这句歌词').onclick({stopPropagation(){}});
   const saved=bookmarks()[0];assert.equal(saved.id,'netease-mv:998');assert.equal(saved.audioId,'netease:123');assert.equal(saved.time,time);
   let clicked;mountBookmarkManager(new Element(),item=>clicked=item,()=>{});
   created.find(node=>node.className==='bk-action-play'||node.textContent==='播放').onclick();assert.equal(clicked.audioId,'netease:123');assert.equal(bookmarkMedia(clicked,[]).id,'netease:123');
  }
 }finally{globalThis.document=previous.document;globalThis.window=previous.window;globalThis.localStorage=previous.storage;}
});
