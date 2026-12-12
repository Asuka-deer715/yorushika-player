import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryTrack,resolveGalleryMedia,GalleryPlayback} from '../dist/browser/desktop/gallery/gallery-playback.js';
import {officialGallery} from '../dist/browser/desktop/gallery/official-gallery.js';
import {exhibitions,collaborations} from '../dist/browser/desktop/gallery/gallery-collections.js';
import {previewGalleryFavorite} from '../dist/browser/desktop/gallery/gallery-favorite.js';
import {galleryStore} from '../dist/browser/desktop/gallery/gallery-store.js';
const official=name=>{const index=officialGallery.findIndex(row=>row.name.includes(name));assert.ok(index>=0,name);return {id:'favorite:official:'+index,name:officialGallery[index].name};};
const song={title:'太陽',artist:'ヨルシカ'};
const local=(id,name='ヨルシカ - 太陽',extra={})=>({id,name,kind:'audio',url:'local-media://file/'+id,missing:false,...extra});
function setup(records=[]){const calls=[];return {calls,sources:{records:()=>records,order:()=>['qq','kugou','netease'],connected:async p=>p!=='kugou',search:async(p,title,artist)=>{calls.push(p);return [{id:p==='qq'?'ABC':'123',title,artist}]},mv:async()=>null,prefetch:(p,t)=>calls.push('lyrics:'+p+':'+t.id)}};}

test('官方单曲/专辑和展览按发行目录关联，收藏原ID复用且演唱者不一律填夜鹿',()=>{
 const cloud=official('雲を抜け風下へ私だけ');assert.deepEqual(galleryTrack(cloud.id,cloud.name),{title:'雲を抜け風下へ私だけ',artist:'ヨルシカ'});
 const ep=official('【EP】「創作」');assert.equal(galleryTrack(ep.id,ep.name).title,'強盗と花束');const silence=official('Silence feat. Sarah Furukawa');assert.deepEqual(galleryTrack(silence.id,silence.name),{title:'Silence feat. Sarah Furukawa',artist:'n-buna'});
 const suis=official('Digital Single「猫日」');assert.deepEqual(galleryTrack(suis.id,suis.name),{title:'猫日',artist:'suis'});
 for(const item of exhibitions){const result=galleryTrack('favorite:curated:'+item.id,item.name);assert.ok(result);assert.equal(result.title,item.id==='gentou-exhibition'?'夏の肖像':'太陽');}
 const album=official('音楽画集「幻燈」');assert.deepEqual(galleryTrack(album.id,album.name),{title:'夏の肖像',artist:'ヨルシカ',album:'幻燈'});
 // 重开收藏使用同一ID/原名，不依赖网络图片URL或Blob内容。
 assert.deepEqual(galleryTrack(cloud.id,cloud.name),galleryTrack(cloud.id,cloud.name));
});

test('未知本地图/同人/联动无明确曲目不猜歌，LIVE和伪造名称不误播',()=>{
 const item=official('LIVE「盗作」');assert.equal(galleryTrack(item.id,item.name),null);
 assert.equal(galleryTrack('random-import','太陽'),null);assert.equal(galleryTrack('favorite:official:999999','太陽'),null);
 const sun=official('Digital Single「太陽」');assert.equal(galleryTrack(sun.id,'别人的同名曲'),null);
 for(const item of collaborations)assert.equal(galleryTrack('favorite:curated:'+item.id,item.name),null);
});

test('有效本地同歌手唯一音频优先，缺失/在线视频/异版记录不抢占',async()=>{
 const target=local('correct');const {sources,calls}=setup([local('missing',undefined,{missing:true}),local('netease:999'),local('live','ヨルシカ - 太陽 (Live)'),local('wrong','其他歌手 - 太陽'),target]);
 assert.equal(await resolveGalleryMedia(song,sources),target);assert.deepEqual(calls,[]);
});

test('本地同名旧缓存有歧义不选第一条，仅已登录平台按顺位精确匹配并预取歌词',async()=>{
 const {sources,calls}=setup([local('old-one'),local('old-two')]);
 sources.search=async(p,title,artist)=>{calls.push(p);return p==='qq'?[{id:'WRONG',title,artist:'其他歌手'}]:[{id:'123',title,artist}]};
 const result=await resolveGalleryMedia(song,sources);assert.equal(result.id,'netease:123');assert.equal(result.url,'local-media://netease/123');
 assert.equal(calls[0],'qq');assert.deepEqual(calls.slice(-2),['netease','lyrics:netease:123']);assert.ok(calls.slice(0,-2).every(p=>p==='qq'));
 const missing=setup([local('missing',undefined,{missing:true})]);assert.equal((await resolveGalleryMedia(song,missing.sources)).id,'qq:ABC');
});

test('未登录/错误歌手/不同版本均不播，单平台异常继续下一已登录平台',async()=>{
 const {sources}=setup();sources.connected=async()=>false;sources.search=()=>assert.fail('未登录不搜索');assert.equal(await resolveGalleryMedia(song,sources),null);
 sources.connected=async()=>true;sources.search=async()=>[{id:'123',title:'太陽',artist:'其他歌手'},{id:'124',title:'太陽 (Live)',artist:'ヨルシカ'}];assert.equal(await resolveGalleryMedia(song,sources),null);
 sources.search=async p=>{if(p==='qq')throw Error('timeout');return [{id:'123',title:'太陽',artist:'ヨルシカ'}]};sources.connected=async p=>p!=='kugou';assert.equal((await resolveGalleryMedia(song,sources)).id,'netease:123');
});

test('凝视起播复用播放器；用户切歌/关闭凝视/新检索使迟到结果作废',async()=>{
 const player=new EventTarget(),played=[];player.play=async(media,queue)=>{played.push(media);assert.deepEqual(queue,[media]);player.dispatchEvent(new Event('play-request'));};
 const target=local('local');const {sources}=setup([target]);const reports=[];const service=new GalleryPlayback(player,sources,m=>reports.push(m));
 assert.equal(await service.play(song,()=>true),true);assert.equal(played[0],target);
 assert.equal(await service.play(song,()=>false),false);assert.equal(played.length,1);
 const pending=service.play(song,()=>true);player.dispatchEvent(new Event('play-request'));assert.equal(await pending,false);
 const first=service.play(song,()=>true),second=service.play(song,()=>true);assert.equal(await first,false);assert.equal(await second,true);assert.equal(played.length,2);assert.deepEqual(reports,[]);
});

test('凝视动作区与收藏复用同一播放回调，未知画作不显示按钮',async()=>{
 const previous={document:globalThis.document,localStorage:globalThis.localStorage},savedList=galleryStore.list;const dialogs=[];
 class Element {children=[];isConnected=true;open=false;append(...items){this.children.push(...items)}setAttribute(){}showModal(){this.open=true;dialogs.push(this)}close(){this.open=false;this.onclose?.()}remove(){this.isConnected=false;}}
 globalThis.localStorage={getItem:key=>key==='desktop-language'?'zh-CN':null};globalThis.document={createElement:()=>new Element(),body:new Element()};galleryStore.list=async()=>[];
 const all=root=>[root,...root.children.flatMap(all)];
 try{
  const art=official('Digital Single「太陽」');let calls=0;
  for(const saved of [false,true]){
   previewGalleryFavorite('data:image/png;base64,AA',art.name,art.id,assert.fail,saved,undefined,'',async(track,active)=>{calls++;assert.deepEqual(track,song);assert.equal(active(),true);return true;});
   const dialog=dialogs.at(-1),actions=all(dialog).find(e=>e.className==='gallery-gaze-actions');const button=actions.children.find(e=>e.textContent==='▶ 播放关联曲目');assert.ok(button);button.onclick();assert.equal(button.disabled,true);await new Promise(r=>setImmediate(r));assert.equal(button.disabled,false);dialog.close();
  }
  assert.equal(calls,2);previewGalleryFavorite('blob:local','太陽','random',assert.fail,false,undefined,'',async()=>assert.fail());assert.ok(!all(dialogs.at(-1)).some(e=>e.textContent==='▶ 播放关联曲目'));await new Promise(r=>setImmediate(r));
 }finally{globalThis.document=previous.document;globalThis.localStorage=previous.localStorage;galleryStore.list=savedList;}
});
