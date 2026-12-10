import test from 'node:test';import assert from 'node:assert/strict';
import {loadSourceOrder} from '../dist/browser/desktop/online/source-routing.js';
import {canTryPlatform} from '../dist/browser/desktop/online/routing-status.js';
import {recoverSource,prepareSelectedSource} from '../dist/browser/desktop/online/source-recovery.js';
import {GalleryPlayback,galleryTrack} from '../dist/browser/desktop/gallery/gallery-playback.js';
import {officialGallery} from '../dist/browser/desktop/gallery/official-gallery.js';
import {resolveBookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';
import {searchOnlineByPriority} from '../dist/browser/desktop/shell/unified-search.js';
import {Player} from '../dist/browser/desktop/playback/player.js';
import {readFileSync} from 'node:fs';
const order=['qq','netease','kugou'];
const title='雲を抜け風下へ私だけ';
test('真实app起播使用本机会话IPC而非网络status；专辑提示不再被丢弃',()=>{
 const app=readFileSync(new URL('../src/desktop/app.ts',import.meta.url),'utf8');
 const catalog=app.slice(app.indexOf('async function playCatalogOnline'),app.indexOf('async function playCatalogMv'));
 assert.match(catalog,/routing:\{title,artist,album:albumHint\}/);assert.doesNotMatch(catalog,/void albumHint/);
 const start=app.slice(app.indexOf('const recoverySources:'),app.indexOf('const galleryPlayback='));
 assert.match(start,/netease.hasSession/);assert.match(start,/platformAccounts.hasSession/);assert.doesNotMatch(start,/\.status\(/);
});

test('专辑/画廊的指定发行优先且切源不丢身份，歌词预取失败不阻止播放',()=>env(async()=>{
 const {deps}=setup();deps.search=async()=>[{id:'wrongAlbum',title:'春泥棒',artist:'ヨルシカ',album:'創作'},{id:'chosenAlbum',title:'春泥棒',artist:'ヨルシカ',album:'春泥棒'}];deps.prefetch=()=>{throw Error('lyric failed')};
 const source={id:'catalog',name:'ヨルシカ - 春泥棒',routing:{title:'春泥棒',artist:'ヨルシカ',album:'春泥棒'},missing:true,kind:'audio',url:''};
 const first=await recoverSource(source,deps);assert.equal(first.id,'qq:chosenAlbum');assert.deepEqual(first.routing,source.routing);
 const second=await recoverSource(first,deps,new Set([first.id]));assert.equal(second.id,'qq:wrongAlbum');assert.deepEqual(second.routing,source.routing);
}));
function setup(){const calls=[],messages=[];return {calls,messages,deps:{records:()=>[],order:loadSourceOrder,connected:async p=>{calls.push('status:'+p);return p!=='kugou'},search:async(p,t,a)=>{calls.push('search:'+p);return [{id:p==='qq'?'001UsFL62ogT42':'123',title:t,artist:a,album:t}]},mv:async()=>null,prefetch(){},onFallback:m=>messages.push(m)}};}
async function env(run){const old={localStorage:globalThis.localStorage,window:globalThis.window,Audio:globalThis.Audio,document:globalThis.document};globalThis.localStorage={getItem:key=>key==='online-source-priority'?JSON.stringify(order):null};try{await run()}finally{Object.assign(globalThis,old)}}

test('目录缺失项与美术馆都实时读取QQ首位，成功后不探测较低平台',()=>env(async()=>{
 const {deps,calls}=setup();assert.equal((await prepareSelectedSource({id:'catalog',name:'ヨルシカ - '+title,kind:'audio',url:'',missing:true},deps)).id,'qq:001UsFL62ogT42');
 assert.deepEqual(calls,['status:qq','search:qq']);
 const artIndex=officialGallery.findIndex(a=>a.name.includes(title));const track=galleryTrack('favorite:official:'+artIndex,officialGallery[artIndex].name);
 const player=new EventTarget();let selected;player.play=async item=>{selected=item;player.dispatchEvent(new CustomEvent('play-request',{detail:item}))};
 const gallery=new GalleryPlayback(player,deps,assert.fail);assert.equal(await gallery.play(track,()=>true),true);assert.equal(selected.id,'qq:001UsFL62ogT42');
 assert.ok(!calls.includes('status:netease'));
}));

test('QQ状态暂不可确认但本机有会话仍尝试，搜索异常回退会说明原因且不泄漏原始异常',()=>env(async()=>{
 assert.equal(canTryPlatform({loggedIn:false,hasSession:true,statusError:'timeout'}),true);
 assert.equal(canTryPlatform({loggedIn:false}),false);assert.equal(canTryPlatform({loggedIn:false,hasSession:true}),false);
 const {deps,messages}=setup();deps.search=async p=>{if(p==='qq')throw Error('timeout private-token');return [{id:'123',title,artist:'ヨルシカ'}]};
 const item=await recoverSource({id:'missing',name:'ヨルシカ - '+title,kind:'audio',missing:true,url:''},deps);
 assert.equal(item.id,'netease:123');assert.match(messages[0],/QQ 音乐请求超时.*网易云/);assert.ok(!messages[0].includes('private-token'));
}));

test('历史网易云书签按当前QQ优先检索，本地和已点选的有效在线源仍保持原对象',()=>env(async()=>{
 const {deps}=setup(),book={id:'netease:123',title:'ヨルシカ - '+title,time:42};
 const settings={order:loadSourceOrder(),preferOrder:true,connected:deps.connected,search:deps.search,linkedAudio:async()=>null};
 assert.equal((await resolveBookmarkMedia(book,[],settings)).id,'qq:001UsFL62ogT42');
 settings.search=async()=>[];assert.equal((await resolveBookmarkMedia(book,[],settings)).id,'netease:123');
 const original={id:'netease:123',name:book.title,url:'local-media://netease/123',kind:'audio',missing:false};assert.equal(await prepareSelectedSource(original,deps),original);
}));

test('搜索栏按用户顺位调用QQ，异常后的跳过原因保留',()=>env(async()=>{
 const calls=[];globalThis.window={platformAccounts:{search:async(p)=>{calls.push(p);return [{id:'ABC',title,artist:'ヨルシカ'}]}}};
 const collection={searchPlatformLyrics:async()=>{calls.push('netease');return [{id:'123',title,artist:'ヨルシカ'}]}};
 assert.equal((await searchOnlineByPriority(title,collection)).platform,'qq');assert.deepEqual(calls,['qq']);
 window.platformAccounts.search=async()=>{throw Error('QQ目录暂不可用')};const fallback=await searchOnlineByPriority(title,collection);assert.equal(fallback.platform,'netease');assert.match(fallback.skippedReasons.qq,/目录暂不可用/);
}));

test('真实Player：凝视QQ起播后连续流错误保留已尝试ID，转网易云并保留42秒，耗尽不循环',()=>env(async()=>{
 class Media extends EventTarget{duration=200;readyState=1;currentTime=0;pause(){}play(){return Promise.resolve()}}
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.window={platformAccounts:{playbackError:async()=> '试听'},netease:{playbackError:async()=> '无权限'}};
 const player=new Player(),{deps}=setup();let attempted=new Set(),planned='',finish;let exhausted=false;
 player.addEventListener('play-request',e=>{if(planned!==e.detail.id)attempted=new Set();planned='';attempted.add(e.detail.id)});
 player.addEventListener('failure',()=>{const current=player.current;attempted.add(current.id);void recoverSource(current,deps,attempted).then(async next=>{if(next){planned=next.id;await player.play(next,[next],42);}else exhausted=true;finish();})});
 const gallery=new GalleryPlayback(player,deps,assert.fail);await gallery.play({title,artist:'ヨルシカ'},()=>true);assert.equal(player.current.id,'qq:001UsFL62ogT42');
 const fail=async()=>{const done=new Promise(r=>finish=r);player.media.dispatchEvent(new Event('error'));await done;};
 await fail();assert.equal(player.current.id,'netease:123');player.media.dispatchEvent(new Event('loadedmetadata'));assert.equal(player.media.currentTime,42);
 assert.deepEqual([...attempted],['qq:001UsFL62ogT42','netease:123']);await fail();assert.equal(exhausted,true);
}));
