import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import vm from 'node:vm';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { CollectionStore } from '../dist/main/collection/collection-store.js';
import { onlineAudioRecord, recoverSource } from '../dist/browser/desktop/online/source-recovery.js';
import { onlineCover, catalogCoverForName } from '../dist/browser/desktop/online/online-cover.js';
import { sessionRecord, restoreSessionRecord } from '../dist/browser/desktop/playback/playback-session.js';
import { Player } from '../dist/browser/desktop/playback/player.js';
import { savedTrackLabel } from '../dist/browser/desktop/playlists/liked-tracks.js';
import { createPlaybackMore } from '../dist/browser/desktop/playback/playback-more.js';
import { LyricsDisplay } from '../dist/browser/desktop/lyrics/lyrics-display.js';
import { bookmarks } from '../dist/browser/desktop/lyrics/bookmarks.js';
import { bookmarkMedia, resolveBookmarkMedia } from '../dist/browser/desktop/lyrics/bookmark-playback.js';
import { playingAtlas, listeningPage } from '../dist/browser/desktop/story/song-atlas.js';

const recent = { title:'ヒッチコック', artist:'ヨルシカ', album:'二人称' };
const original = { ...recent, album:'負け犬にアンコールはいらない' };
const sample = (platform='qq', id='ABC', credit=recent) => ({
  ...onlineAudioRecord(platform, { ...credit, id }), routing:original,
});

function environment(t) {
  const storage = new Map(), elements = [];
  class Media extends EventTarget {
    currentTime=0; readyState=1; duration=120;
    pause() {} async play() {}
  }
  class Element extends EventTarget {
    children=[]; dataset={}; style={}; classList={ toggle(){} };
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children=items; }
    setAttribute() {} querySelectorAll() { return []; } querySelector() { return null; }
    after() {} remove() {}
  }
  const document = Object.assign(new EventTarget(), {body:new Element(), createElement(tag) {
    const el=tag==='video'?new Media():new Element();
    elements.push(el);
    return el;
  }});
  const globals = { Audio:Media, window:new EventTarget(), document, localStorage:{
    getItem:key=>storage.get(key)??null, setItem:(key,val)=>storage.set(key,val),
  }};
  for(const [key,value] of Object.entries(globals)) {
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  return {elements,storage};
}

function checkEdition(item, expected) {
  assert.equal(playingAtlas(item,[])?.album.id,expected);
  assert.equal(listeningPage(item,[])?.album.id,expected);
}

test('我喜欢和歌单只为同名不同发行补充实播专辑，不用找源请求给旧记录补标签',()=>{
  const name='ヨルシカ - ヒッチコック';
  const first={name,id:'qq:first',actualTrack:{album:'負け犬にアンコールはいらない'}};
  const second={name,id:'qq:second',actualTrack:{album:'二人称'},routing:first.actualTrack};
  const legacy={name,id:'qq:legacy',routing:second.actualTrack};
  const label=savedTrackLabel([first,second,legacy]);
  assert.equal(label(first),name+' · 負け犬にアンコールはいらない');
  assert.equal(label(second,'ヒッチコック'),'ヒッチコック · 二人称');
  assert.equal(label(legacy),name);
  assert.equal(savedTrackLabel([second])(second),name);
  assert.equal(savedTrackLabel([first,{...first,id:'netease:1'}])(first),name);
  assert.equal(second.name,name);
});

test('我喜欢和歌单重开后，三平台重播、换曲和队列恢复都以实际发行定位',async t=>{
  environment(t);
  const dir=mkdtempSync(path.join(tmpdir(),'recordings-'));
  const file=path.join(dir,'synthetic.sqlite');
  let store=new CollectionStore(file);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const [{id}]=store.create('测试');
  const songs=[sample('netease','123'),sample(),sample('kugou','a'.repeat(32))];
  for(const song of songs) {
    const input={...song,url:'https://untrusted.invalid/private',cookie:'secret',
      actualTrack:{...song.actualTrack,token:'secret'},routing:{...song.routing,cover:'private'}};
    store.setLikedTrack(input,true);
    store.addOnline(id,input);
  }
  store.close();
  const raw=new DatabaseSync(file,{readOnly:true});
  try {
    for(const {track} of raw.prepare('SELECT track FROM liked_tracks UNION ALL SELECT track FROM playlist_online_entries').all())
      assert.doesNotMatch(track,/untrusted|private|secret/);
  } finally { raw.close(); }
  store=new CollectionStore(file);
  const [list]=store.playlists();
  assert.deepEqual(list.mediaIds,songs.map(song=>song.id));
  for(const queue of [store.likedTracks(),list.onlineTracks]) {
    assert.equal(queue.length,3);
    const player=new Player();
    player.prepare=()=>assert.fail('有效的收藏不应触发换源');
    for(const song of queue) {
      await player.play(song,queue);
      assert.deepEqual(player.current.actualTrack,recent);
      assert.deepEqual(player.current.routing,original);
      assert.equal(player.media.src,'local-media://'+song.id.replace(':','/'));
      checkEdition(player.current,'70');
    }
    const restored=JSON.parse(JSON.stringify(queue.map(sessionRecord))).map(x=>restoreSessionRecord(x,[]));
    player.restore(restored[0],restored,0);
    player.next(1);
    assert.equal(player.current.id,queue[1].id);
    checkEdition(player.current,'70');
  }
});

test('旧记录、专辑缺失、损坏署名、现场版和无关本地记录均不得套用找源专辑',t=>{
  environment(t);
  const store=new CollectionStore(':memory:');
  t.after(()=>store.close());
  const [{id}]=store.create('测试');
  const legacy={...sample(),actualTrack:undefined};
  for(const actualTrack of [undefined,null,{...recent,album:undefined},{...recent,artist:''},
    {...recent,artist:'Other'},{...recent,album:'LIVE 2025'},{...recent,album:'x'.repeat(201)}]) {
    const input={...legacy,actualTrack};
    const [liked]=store.setLikedTrack(input,true);
    const [list]=store.addOnline(id,input);
    for(const item of [liked,list.onlineTracks[0]]) {
      assert.equal(item.id,input.id);
      assert.deepEqual(item.routing,original);
      checkEdition(item,undefined);
      if(actualTrack===undefined)assert.equal(Object.hasOwn(item,'actualTrack'),false);
    }
  }
  const [old]=store.setLikedTrack({...legacy,name:'ヨルシカ - 藍二乗'},true);
  checkEdition(old,'6');
  const [local]=store.setLikedTrack({...sample(),id:'11111111-1111-1111-1111-111111111111'},true);
  assert.equal(local.actualTrack,undefined);
});

test('同曲不同发行时，收藏和失败切源不替换请求的录音版本',async t=>{
  environment(t);
  const store=new CollectionStore(':memory:');
  t.after(()=>store.close());
  const order=[];
  const deps={records:()=>[],order:()=>['qq','netease'],connected:async p=>{order.push(p);return true;},
    search:async p=>p==='qq'?[{...recent,id:'WRONG'},{...original,id:'ABC'}]:[{title:recent.title,artist:recent.artist,id:'12'},{...original,id:'13'}],prefetch(){}};
  const first=await recoverSource({id:'request',kind:'audio',missing:true,routing:original},deps);
  const [liked]=store.setLikedTrack(first,true);
  checkEdition(liked,'7');
  const failedOver=await recoverSource(liked,deps,new Set([liked.id]));
  assert.equal(failedOver.id,'netease:13');
  assert.deepEqual(order,['qq','qq','netease']);
  const saved=store.addOnline(store.create('测试')[0].id,failedOver)[0].onlineTracks[0];
  assert.deepEqual(saved.routing,original);
  assert.equal(saved.actualTrack.album,original.album);
  checkEdition(saved,'7');
});

test('书签的时间轴和纯文本入口保留对应音频的实际署名，换平台后采用新录音',async t=>{
  const {elements,storage}=environment(t);
  const song=sample();
  song.actualTrack.cookie='secret';
  for(const time of [12,null]) {
    elements.length=0;
    storage.clear();
    const lyrics={offset:0,tracks:{original:[{time,text:'一句'}],translation:[],romaji:[]}};
    const view=new LyricsDisplay({lyrics:async()=>lyrics},()=>{},undefined,()=>song);
    await view.mount(document.createElement('section'),time?'qq-mv:123':song.id,time?song.id:undefined,!!time,song.name);
    if(time===null)elements.find(el=>el.title==='选择这句歌词').onclick();
    elements.find(el=>el.title==='收藏这句歌词').onclick({stopPropagation(){}});
    const [bookmark]=bookmarks();
    assert.doesNotMatch(storage.get('lyric-bookmarks'),/cookie|secret|local-media/);
    const direct=bookmarkMedia(bookmark,[]);
    assert.equal(direct.id,song.id);
    checkEdition(direct,'70');
    const changed=bookmarkMedia({...bookmark,audioId:'qq:Other'},[]);
    assert.equal(changed.actualTrack,undefined);
    const recovered=await resolveBookmarkMedia({...bookmark,title:'另一位歌手 - 同名视频'},[],{
      order:['netease','qq'],preferOrder:true,connected:async()=>true,
      search:async(_platform,title,artist)=>[{title,artist,album:original.album,id:'44'},{title,artist,album:recent.album,id:'45'}],
    });
    assert.equal(recovered.id,'netease:45');
    assert.deepEqual(recovered.routing,original);
    checkEdition(recovered,'70');
  }
});

test('LIVE 手动开启关联歌词后，书签保留切入前的在线专辑，不能套用其他歌曲的署名',async t=>{
  const {elements}=environment(t);
  const song=sample();
  let current=song;
  const api={lyrics:async id=>({offset:0,tracks:{
    original:id===song.id?[{time:12,text:'一句'}]:[], translation:[],romaji:[],
  }})};
  const view=new LyricsDisplay(api,()=>{},undefined,()=>current);
  const mount=id=>view.mount(document.createElement('section'),id,song.id,true,'LIVE','live');
  const bookmark=()=>elements.find(el=>el.title==='收藏这句歌词');
  for(const id of ['live-a','live-b']){
    elements.length=0;
    await mount(id);
    assert.equal(bookmark(),undefined);
    const ready=new Promise(resolve=>window.addEventListener('playback-lyrics-ready',resolve,{once:true}));
    elements.find(el=>el.className==='linked-lyrics-toggle').onclick();
    await ready;
    bookmark().onclick({stopPropagation(){}});
    const saved=bookmarks().find(b=>b.id===id);
    assert.equal(saved.audioId,song.id);
    if(id==='live-a')checkEdition(bookmarkMedia(saved,[]),'70');
    else assert.equal(saved.online,undefined);
    current=sample('netease','45');
  }
});

test('从 MV 加入歌单保存对应的在线音频，避免按本地文件 ID 写入',async t=>{
  environment(t);
  const store=new CollectionStore(':memory:');
  t.after(()=>store.close());
  store.create('测试');
  const api={playlists:async()=>store.playlists(),addOnlineToPlaylist:async(id,item)=>store.addOnline(id,item)};
  const button=createPlaybackMore({current:{kind:'mv',id:'qq-mv:123'}},api,()=>sample(),()=>{});
  await button.onclick();
  await document.body.children[0].children.find(el=>el.textContent==='测试').onclick();
  const [song]=store.playlists()[0].onlineTracks;
  assert.equal(song.id,'qq:ABC');
  checkEdition(song,'70');
});

function catalogVideoContext(video) {
  const player=new Player();
  const context={player,mvOrigin:sample(),mvOriginQueue:[sample()],mvOriginPosition:52,records:video?[video]:[],
    findLocalMvForCatalog:async()=>video,open(){}};
  const app=readFileSync(new URL('../dist/browser/desktop/app.js',import.meta.url),'utf8');
  const entry=app.match(/async function playCatalogMv\(.*?\n\}/s)?.[0];
  const clear=app.match(/function clearMvOrigin\(\)\s*\{[^}]+\}/)?.[0];
  assert.ok(entry && clear);
  vm.runInNewContext(clear+'\n'+entry,context);
  return {app,context,player};
}

test('从专辑查找在线 MV，查找失败保留原会话，成功后不继承旧队列和进度',async t=>{
  environment(t);
  const {app,context,player}=catalogVideoContext(null);
  const origin=context.mvOrigin;
  const next=sample('netease','125');
  const mv={id:'netease-mv:45',name:next.name,kind:'mv',url:'local-media://netease-mv/45',missing:false};
  let resolved=null;
  Object.assign(context,{recoveryTicket:1,recoverySources:{},attemptedSources:new Set(),recoveryMessage(){},
    recoveryOrigins:new Map([[mv.id,next]]),prepareSelectedSource:async()=>resolved});
  const prepare=app.match(/player\.prepare = async .*?\n\};/s)?.[0];
  assert.ok(prepare);
  vm.runInNewContext(prepare,context);
  await context.playCatalogMv('ヒッチコック','ヨルシカ','7');
  assert.equal(context.mvOrigin,origin);
  assert.equal(context.mvOriginQueue.length,1);
  assert.equal(context.mvOriginPosition,52);
  resolved=mv;
  await context.playCatalogMv('ヒッチコック','ヨルシカ','7');
  assert.equal(player.current.id,mv.id);
  assert.equal(context.mvOrigin,next);
  assert.equal(context.mvOriginQueue.length,0);
  assert.equal(context.mvOriginPosition,0);
});

test('从另一首歌的专辑直接打开本地 MV 时，加入歌单不沿用上一首的在线音频',async t=>{
  environment(t);
  const video={id:'local-mv',kind:'mv',name:'春泥棒',missing:false,url:'local-media://library/local-mv'};
  const {player,context}=catalogVideoContext(video);
  await context.playCatalogMv('春泥棒','ヨルシカ','18');
  assert.equal(player.current.id,video.id);
  assert.equal(context.mvOrigin,null);
  assert.equal(context.mvOriginQueue.length,0);
  assert.equal(context.mvOriginPosition,0);
  let added;
  const api={playlists:async()=>[{id:'tmp',name:'测试',mediaIds:[]}],
    audioForVideo:async id=>id===video.id?'local-audio':null,
    addToPlaylist:async(_id,ids)=>{added=ids;}};
  const button=createPlaybackMore(player,api,()=>context.mvOrigin,()=>{});
  await button.onclick();
  await document.body.children[0].children.find(el=>el.textContent==='测试').onclick();
  assert.deepEqual(added,['local-audio']);
});

test('平台无图时按实际发行取封面，不猜同名专辑或替现场版借图',async t=>{
  environment(t);
  window.catalogCoverCache={get:async key=>['70','7','6'].includes(key)?'cover-'+key:''};
  window.platformAccounts={search:async()=>[{...recent,id:'other'}]};
  const cover=credit=>onlineCover({},'ABC','ヨルシカ - ヒッチコック','qq',credit);
  assert.equal(await cover(original),'cover-7');
  assert.equal(await cover(recent),'cover-70');
  assert.equal(await cover(undefined),'');
  assert.equal(await cover({...recent,album:'LIVE 2025'}),'');
  assert.equal(await onlineCover({},'123','藍二乗','qq'),'');
  assert.equal(await onlineCover({},'123','ヨルシカ - 藍二乗','qq',{title:'藍二乗',artist:'',album:'だから僕は音楽を辞めた'}),'');
  assert.equal(await catalogCoverForName({},'ヨルシカ - ヒッチコック'),'');
});


test('unambiguous fallback replaces provider credit without borrowing the previous album',async t=>{
 environment(t);
 const store=new CollectionStore(':memory:');t.after(()=>store.close());
 const identity={title:'Fixture Song',artist:'Fixture Singer',album:'Requested Album'};
 const opts={records:()=>[],order:()=>['qq','netease'],connected:async()=>true,
  search:async platform=>platform==='qq'?[{...identity,id:'TEST',album:'Provider Album'}]:[{title:identity.title,artist:identity.artist,id:'21'}],prefetch(){}};
 const start=await recoverSource({id:'request',kind:'audio',missing:true,routing:identity},opts);
 assert.equal(start.actualTrack.album,'Provider Album');
 const recovery=await recoverSource(start,opts,new Set(['qq:TEST']));
 assert.equal(recovery?.id,'netease:21');
 const saved=store.addOnline(store.create('fixture')[0].id,recovery)[0].onlineTracks[0];
 assert.deepEqual(saved.routing,identity);
 assert.equal(saved.actualTrack.album,undefined);
});
