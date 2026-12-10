import test from 'node:test';
import assert from 'node:assert/strict';
import {VolumePreferences} from '../dist/browser/desktop/playback/volume-preferences.js';
import {loadPlaybackLyrics} from '../dist/browser/desktop/lyrics/playback-lyrics.js';
import {collapseHomeGreeting,mountHomeGreeting} from '../dist/browser/desktop/home/home-greeting.js';
import {VideoSubtitles} from '../dist/browser/desktop/video/video-subtitles.js';

function storage(initial){const values=new Map(initial?[['desktop-volume-state',initial]]:[]);return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};}
test('音量、静音与静音前音量重启恢复；滑到0不是缺省75%',()=>{
 const disk=storage();let prefs=new VolumePreferences(disk);assert.equal(prefs.state.volume,75);
 prefs.setVolume(32);prefs=new VolumePreferences(disk);assert.equal(prefs.state.volume,32);
 prefs.toggleMute();prefs=new VolumePreferences(disk);assert.deepEqual(prefs.state,{volume:0,muted:true,previousVolume:32});
 assert.equal(prefs.toggleMute().volume,32);prefs.setVolume(0);prefs=new VolumePreferences(disk);assert.equal(prefs.state.volume,0);assert.equal(prefs.toggleMute().volume,32);
 prefs.toggleMute();prefs.setVolume(18);assert.equal(prefs.state.muted,false);assert.equal(new VolumePreferences(disk).state.volume,18);
});
test('音量损坏数据/存储失败安全回退，范围钳制0~100，非法数值不写入',()=>{
 for(const raw of ['bad','null','{}','{"volume":"50"}','{"volume":null}'])assert.equal(new VolumePreferences(storage(raw)).state.volume,75);
 const prefs=new VolumePreferences(storage('{"volume":999,"previousVolume":-1}'));assert.equal(prefs.state.volume,100);assert.equal(prefs.state.previousVolume,100);
 assert.equal(prefs.setVolume(-5).volume,0);assert.equal(prefs.setVolume(150).volume,100);
 for(const bad of [NaN,Infinity,-Infinity])assert.equal(prefs.setVolume(bad).volume,100);
 const unavailable=new VolumePreferences({getItem(){throw Error('blocked')},setItem(){throw Error('full')}});assert.equal(unavailable.setVolume(42).volume,42);
 const zero=new VolumePreferences(storage('{"volume":0,"previousVolume":0}'));assert.equal(zero.state.volume,0);assert.equal(zero.toggleMute().volume,75);
});
const lyrics=(text,offset=0,offsetSet)=>({offset,offsetSet,tracks:{original:text?[{time:12,text}]:[],translation:[],romaji:[]}});
test('本地/在线MV以关联歌曲歌词为准，MV独立校准覆盖；无校准保留歌曲偏移',async()=>{
 const calls=[];let calibrated=false;
 const api={audioForVideo:async()=> 'local-song',lyrics:async id=>{calls.push(id);return id==='local-song'?lyrics('歌曲歌词',500,true):lyrics('旧视频字幕',calibrated?0:0,calibrated?true:undefined);}};
 let result=await loadPlaybackLyrics(api,'local-video','歌手 - 歌',undefined,true);
 assert.equal(result.audioId,'local-song');assert.equal(result.lyrics.tracks.original[0].text,'旧视频字幕');assert.equal(result.lyrics.offset,500);assert.deepEqual(calls,['local-video','local-song']);
 calibrated=true;result=await loadPlaybackLyrics(api,'local-video','歌手 - 歌','local-song',true);assert.equal(result.lyrics.offset,0);
});
test('本地MV关联网易云/QQ/酷狗歌曲：本地未缓存时调用歌曲原平台歌词，MV号不当歌曲号',async()=>{
 for(const source of ['netease:123','qq:ABC','kugou:'+'a'.repeat(32)]){
  const calls=[];const api={audioForVideo:async()=>source,lyrics:async()=>lyrics('')};
  const services={netease:async id=>{calls.push('netease:'+id);return lyrics('在线歌词');},platform:async(p,id,title,artist)=>{assert.equal(title,'歌曲');assert.equal(artist,'歌手');calls.push(p+':'+id);return lyrics('在线歌词');}};
  for(const [id,hint] of [['local-video',undefined],['netease-mv:999',source]]){
   const result=await loadPlaybackLyrics(api,id,'歌手 - 歌曲',hint,true,services);assert.equal(result.lyrics.tracks.original[0].text,'在线歌词');assert.equal(result.audioId,source);
  }
  assert.deepEqual(calls,[source,source]);
 }
});
test('已有歌曲手动歌词优先于在线抓取；无关联MV可用手动歌词，不提取字幕',async()=>{
 const forbidden=async()=>{throw Error('unexpected network/subtitle access')};
 const api={audioForVideo:async()=>null,lyrics:async()=>lyrics('已保存')};
 const services={netease:forbidden,platform:forbidden};
 assert.equal((await loadPlaybackLyrics(api,'netease:123','歌',undefined,false,services)).lyrics.tracks.original[0].text,'已保存');
 assert.equal((await loadPlaybackLyrics(api,'netease-mv:999','歌',undefined,true,services)).lyrics.tracks.original[0].text,'已保存');
});
test('首次听歌持久化缓存歌词，后续从留住那一句跳网易云在线MV无需重抓也能直接显示歌词',async()=>{
 const store=new Map();
 const prev=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 try{
  let neteaseCalls=0;
  const api={audioForVideo:async()=>null,lyrics:async()=>lyrics('')};
  const services={
   netease:async id=>{neteaseCalls++;return id==='1303027499'?lyrics('雲と幽霊の歌詞'):lyrics('');},
   platform:async()=>lyrics(''),
  };
  // 1. 第一次听网易云歌曲，拉取并自动缓存歌词
  const first=await loadPlaybackLyrics(api,'netease:1303027499','ヨルシカ - 雲と幽霊',undefined,false,services);
  assert.equal(first.lyrics.tracks.original[0].text,'雲と幽霊の歌詞');
  assert.equal(neteaseCalls,1);
  // 2. 后续通过「留住那一句」跳入网易云在线 MV（无 audioId），直接命中缓存，零额外网络请求
  const fromBookmarkMv=await loadPlaybackLyrics(api,'netease-mv:10790257','ヨルシカ - 雲と幽霊',undefined,true,services);
  assert.equal(fromBookmarkMv.lyrics.tracks.original[0].text,'雲と幽霊の歌詞');
  assert.equal(neteaseCalls,1);
  // 3. 冷缓存下的旧在线 MV 书签也能按歌名+歌手唯一匹配补抓并写入缓存
  store.clear();
  const coldApi={
   audioForVideo:async()=>null,
   lyrics:async()=>lyrics(''),
   searchPlatformLyrics:async()=>[{id:'1303027499',title:'雲と幽霊',artist:'ヨルシカ',album:'負け犬にアンコールはいらない'}],
  };
  const recovered=await loadPlaybackLyrics(coldApi,'netease-mv:10790257','ヨルシカ - 雲と幽霊',undefined,true,services);
  assert.equal(recovered.lyrics.tracks.original[0].text,'雲と幽霊の歌詞');
  assert.equal(recovered.audioId,'netease:1303027499');
  assert.equal(neteaseCalls,2);
 }finally{
  if(prev===undefined)delete globalThis.localStorage;else globalThis.localStorage=prev;
 }
});
test('MV歌词模式关闭自动字幕探测：本地/在线切换均不调用subtitleTracks',()=>{
 let probes=0;const player=new EventTarget();player.current=null;player.video=new EventTarget();
 const library={onSubtitleProgress(){},subtitleTracks(){probes++;throw Error('must not extract')}};
 new VideoSubtitles(player,library,()=>assert.fail('unexpected subtitle warning'),false);
 for(const id of ['local-video','netease-mv:999']){player.current={id,kind:'mv'};player.dispatchEvent(new Event('change'));}
 assert.equal(probes,0);
});
test('问候语高度/间距与透明度同动画折叠，完成前不移除；减少动态效果直接收起',async()=>{
 const previous={matchMedia:globalThis.matchMedia,getComputedStyle:globalThis.getComputedStyle};let reduced=false,resolve;let frames,options,removed=0;
 const node={style:{},classList:{add(){}},getBoundingClientRect:()=>({height:72}),remove:()=>removed++,animate:(f,o)=>{frames=f;options=o;return {finished:new Promise(r=>resolve=r)}}};
 globalThis.matchMedia=()=>({matches:reduced});globalThis.getComputedStyle=()=>({marginTop:'4px',marginBottom:'12px',paddingTop:'2px',paddingBottom:'2px',borderTopWidth:'0px',borderBottomWidth:'0px'});
 try{
  const work=collapseHomeGreeting(node);assert.equal(removed,0);assert.equal(frames[0].height,'72px');assert.equal(frames[1].height,'0px');assert.equal(frames[1].marginBottom,'0px');assert.equal(frames[1].transform,'translateY(-6px)');assert.equal(options.fill,'forwards');
  resolve();await work;assert.equal(removed,1);reduced=true;await collapseHomeGreeting({...node,animate:()=>assert.fail('reduced motion animated')});assert.equal(removed,2);
 }finally{globalThis.matchMedia=previous.matchMedia;globalThis.getComputedStyle=previous.getComputedStyle;}
});
test('问候语4秒计时只挂一次，已离开页面的节点不执行折叠',()=>{
 const previous={document:globalThis.document,window:globalThis.window};let ticks=0,callback;const node={isConnected:false};
 globalThis.document={querySelector:()=>node};globalThis.window={setTimeout:(fn,delay)=>{ticks++;callback=fn;assert.ok(delay>0&&delay<=4000)}};
 try{mountHomeGreeting();mountHomeGreeting();assert.equal(ticks,1);callback();}finally{globalThis.document=previous.document;globalThis.window=previous.window;}
});

test('MV手动选网易云歌词优先于关联QQ歌词与缓存，保留罗马音与歌曲偏移',async()=>{
 const saved={offset:0,tracks:{original:[{time:5,text:'网易云原文'}],translation:[],romaji:[{time:5,text:'romaji'}]}};
 const api={audioForVideo:async()=> 'qq:123',lyrics:async id=>id==='netease-mv:88'?saved:lyrics('QQ旧歌词',300,true)};
 const result=await loadPlaybackLyrics(api,'netease-mv:88','ヨルシカ - ただ君に晴れ','qq:123',true,{netease:async()=>{throw Error('不应请求')},platform:async()=>{throw Error('不应请求')}});
 assert.equal(result.lyrics.tracks.original[0].text,'网易云原文');assert.equal(result.lyrics.tracks.romaji[0].text,'romaji');assert.equal(result.lyrics.offset,300);
});
