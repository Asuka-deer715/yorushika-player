import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createPlatformAudio}=require('../src/main/online/platform-audio.cjs');
const {levels,neteaseDelivered,readQuality}=require('../src/main/online/audio-quality.cjs');
test('QQ requests authorized full versions of same track, quality-separated caching and metadata-only probe',async()=>{
 const lookups=[];let upstream=0,session='signed-in';
 const service=createPlatformAudio({sessionKey:()=>session,qq:async(route,p)=>{lookups.push([route,p.songmid,p.quality,p.preview]);return {json:{data:{playUrl:{[p.songmid]:p.quality==='flac'?{source:{kind:'preview'}}:{url:'https://isure.stream.qqmusic.qq.com/music.mp3',source:{kind:'full',quality:p.quality}}}}}};},fetch:async()=>{upstream++;return new Response('audio');}});
 const hit=(qs,method='GET')=>service.stream('qq','abc',new Request('local-media://qq/abc?'+qs,{method}));
 assert.equal((await hit('quality=lossless')).status,200);
 assert.equal((await hit('quality=lossless&probe=quality','HEAD')).headers.get('X-Audio-Quality'),'high');
 assert.equal(upstream,1);
 assert.equal((await hit('quality=standard&probe=quality','HEAD')).headers.get('X-Audio-Quality'),'unknown');
 assert.equal((await hit('quality=standard')).status,200);
 assert.deepEqual(lookups.map(x=>x.slice(1)),[['abc','flac','0'],['abc','320','0'],['abc','128','0']]);
 session='';
 assert.equal((await hit('quality=lossless&probe=quality','HEAD')).status,401);
});
test('cannot infer actual delivered quality from URL suffix, invalid quality is default',()=>{
 assert.deepEqual(levels.lossless,['lossless','exhigh','standard']);
 assert.equal(neteaseDelivered({level:'standard',url:'http://example.test/file.flac'}),'standard');
 assert.equal(neteaseDelivered({url:'test.flac'}),'unknown');
 assert.equal(neteaseDelivered({br:320000}),'high');
 assert.equal(readQuality(new Request('local-media://netease/12?quality=__proto__')),'default');
});
test('renderer changes only next online media URL and retains selected record identity',async()=>{
 const original=globalThis.localStorage;
 globalThis.localStorage={getItem:()=> 'lossless'};
 try{
  const {audioQualityUrl}=await import('../dist/browser/desktop/playback/online-quality.js');
  assert.equal(audioQualityUrl('local-media://netease/123'),'local-media://netease/123?quality=lossless');
  assert.equal(audioQualityUrl('local-media://qq/abc'),'local-media://qq/abc?quality=lossless');
  assert.equal(audioQualityUrl('local-media://kugou/abc'),'local-media://kugou/abc?quality=lossless');
  assert.equal(audioQualityUrl('local-media://library/local'),'local-media://library/local');
 }finally{globalThis.localStorage=original;}
});

test('audio quality select is next to provider but outside the player-opening and like buttons', async t=>{
 const {mountPlayerOnlineQuality,qualityLabel}=await import('../dist/browser/desktop/playback/online-quality.js');
 const beforeDocument=globalThis.document,beforeStorage=globalThis.localStorage,beforeWindow=globalThis.window;
 class Node{
  children=[];dataset={};attributes={};title='';textContent='';hidden=false;value='';className='';
  constructor(tag){this.tag=tag;}
  get classList(){return {contains:(v)=>this.className.split(/\s+/).includes(v)};}
  append(...nodes){ for(const node of nodes) {
   if(node.parentElement)node.parentElement.children=node.parentElement.children.filter(x=>x!==node);
   this.children.push(node);node.parentElement=this;
  }}
  before(node){const parent=this.parentElement;parent.children.splice(parent.children.indexOf(this),0,node);node.parentElement=parent;}
  setAttribute(key,value){this.attributes[key]=value;}
  focus(){globalThis.document.activeElement=this;}
  addEventListener(){}
 }
 globalThis.document={createElement(tag){return new Node(tag);},addEventListener(){}};
 const prefs=new Map();
 globalThis.localStorage={getItem:key=>prefs.get(key)??null,setItem:(key,value)=>prefs.set(key,value)};
 t.after(()=>{globalThis.document=beforeDocument;globalThis.localStorage=beforeStorage;globalThis.window=beforeWindow;});
 const wrap=new Node('div');wrap.className='player-current-wrap';
 const open=new Node('button'),like=new Node('button'),provider=new Node('small');provider.textContent='QQ 音乐';
 open.append(provider);wrap.append(open,like);
 const sync=mountPlayerOnlineQuality(open,provider);
 assert.deepEqual(wrap.children.slice(0,2),[open,like]);
 assert.equal(open.children.length,0);
 const [platform,picker,status]=wrap.children[2].children,[trigger,menu]=picker.children;
 assert.equal(platform,provider);
 assert.equal(trigger.tag,"button");
 assert.deepEqual(menu.children.map(option=>option.dataset.quality),["default","standard","high","lossless"]);
 assert.equal(trigger.attributes["aria-haspopup"],"menu");
 sync(true,qualityLabel('lossless','high'));
 assert.equal(status.hidden,false);
 sync(true,qualityLabel('lossless','unknown'));
 assert.equal(picker.hidden,false);
 assert.equal(status.hidden,true);
 assert.equal(status.textContent,'');
 assert.equal(status.title,'');
 assert.equal(status.attributes.role,"status");
 trigger.onclick();
 assert.equal(menu.hidden,false);
 assert.equal(globalThis.document.activeElement,menu.children[0]);
 menu.children[3].onclick();
 assert.equal(prefs.get("online-audio-quality"),"lossless");
 assert.equal(menu.children[3].attributes["aria-checked"],"true");
 assert.equal(trigger.attributes["aria-expanded"],"false");
 assert.equal(globalThis.document.activeElement,trigger);
 sync(false);
 assert.equal(picker.hidden,true);assert.equal(status.hidden,true);
 assert.equal(provider.title,'QQ 音乐');
 // app.ts mounts quality before favorites. Both must share one wrapper.
 const {mountPlayerLikeButton}=await import('../dist/browser/desktop/playlists/liked-tracks.js');
 globalThis.window=new EventTarget();
 const footer=new Node('footer'),freshOpen=new Node('button'),freshProvider=new Node('small');
 freshOpen.append(freshProvider);footer.append(freshOpen);
 const refresh=mountPlayerOnlineQuality(freshOpen,freshProvider);
 const player=new EventTarget();player.current={id:'kugou:fixture',kind:'audio'};
 mountPlayerLikeButton(freshOpen,player,{likedTracks:async()=>[],setLikedTrack:async()=>{}},()=>{},()=>false);
 refresh(true,'');
 const shared=footer.children[0];
 assert.equal(footer.children.length,1);
 assert.equal(shared.className,'player-current-wrap');
 assert.equal(shared.children[0],freshOpen);
 assert.equal(shared.children[1].className,'player-current-meta');
 assert.equal(shared.children[2].className,'icon-button player-like-btn');
 assert.equal(freshOpen.parentElement,shared);
 assert.equal(freshProvider.parentElement,shared.children[1]);
 assert.equal(shared.children[1].children[1].hidden,false);
});

test('renderer quality probes may connect to the three internal authorized audio hosts only',()=>{
 const html=readFileSync(new URL('../src/desktop/index.html',import.meta.url),'utf8');
 const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
 assert.ok(policy);
 const directives=policy.split(';').map(d=>d.trim().split(/\s+/));
 assert.deepEqual(directives.filter(d=>d[0]==='connect-src'),[['connect-src',"'self'",'local-media://qq','local-media://netease','local-media://kugou']]);
 assert.deepEqual(directives.filter(d=>d[0]==='media-src'),[['media-src',"'self'",'blob:','local-media:']]);
 assert.deepEqual(directives.filter(d=>d[0]==='default-src'),[['default-src',"'self'"]]);
});

test('provider readout names the actual quality, not the selected preference or a lower enum index',async t=>{
 const {qualityLabel}=await import('../dist/browser/desktop/playback/online-quality.js');
 const previous=globalThis.localStorage;
 let locale='zh-CN';globalThis.localStorage={getItem:key=>key==='desktop-language'?locale:null};
 t.after(()=>{globalThis.localStorage=previous;});
 assert.equal(qualityLabel('standard','standard'),'平台返回: 标准');
 assert.equal(qualityLabel('high','high'),'平台返回: 高音质');
 assert.equal(qualityLabel('lossless','lossless'),'平台返回: 无损');
 assert.equal(qualityLabel('lossless','unknown'),'');
 assert.equal(qualityLabel('lossless','high'),'平台返回: 高音质 · 已降低音质');
 assert.equal(qualityLabel('default','standard'),'平台返回: 标准');
 locale='ja';assert.equal(qualityLabel('high','high'),'配信元の情報: 高音質');
 locale='en';assert.equal(qualityLabel('lossless','standard'),'Provider reports: Standard · Reduced quality');
});

test('Kugou exact hash quality requests, authorized downgrade and metadata-only probe',async()=>{
 const hash='a'.repeat(32),calls=[],fetched=[];
 const service=createPlatformAudio({sessionKey:()=> 'session',getKugouSession:async()=>({token:'fixture'}),
  kugouCall:async(method,p)=>{calls.push([method,p.hash,p.quality,p.free_part]);return {body:p.quality==='flac'?{status:1,data:{hash,url:'https://fs.w.kugou.com/preview.flac',preview:true,is_free_part:1}}:{status:1,data:{hash,url:'https://fs.w.kugou.com/full/song.mp3',is_free_part:0,priv_status:1,bitRate:p.quality==='320'?320:128,extName:'mp3'}}};},
  fetch:async(url)=>{fetched.push(url);return new Response('fixture');}});
 const hit=(mode,probe=false)=>service.stream('kugou',hash,new Request('local-media://kugou/'+hash+'?quality='+mode+(probe?'&probe=quality':''),{method:probe?'HEAD':'GET'}));
 assert.equal((await hit('lossless')).status,200);
 assert.equal((await hit('lossless',true)).headers.get('X-Audio-Quality'),'high');
 assert.equal(fetched.length,1);
 assert.equal((await hit('standard',true)).headers.get('X-Audio-Quality'),'unknown');
 assert.equal((await hit('standard')).status,200);
 assert.equal((await hit('standard',true)).headers.get('X-Audio-Quality'),'standard');
 assert.deepEqual(calls,[['song_url',hash,'flac',false],['song_url',hash,'320',false],['song_url',hash,'128',false]]);
});
test('Kugou rejects a different recording, previews and rights denial; no quality guessed from URL',async()=>{
 const {kugouDelivered}=require('../src/main/online/audio-quality.cjs');
 assert.equal(kugouDelivered({url:'https://fs.w.kugou.com/full/example.flac'}),'unknown');
 assert.equal(kugouDelivered({extName:'flac'}),'lossless');
 assert.equal(kugouDelivered({quality:'flac',extName:'mp3',bitRate:128}),'standard');
 const hash='a'.repeat(32);
 for(const data of [{hash:'b'.repeat(32),is_free_part:0},{hash,preview:true,is_free_part:1},{hash,priv_status:0,is_free_part:0}]){
  let fetched=0;
  const service=createPlatformAudio({sessionKey:()=> 'session',getKugouSession:async()=>({token:'fixture'}),
   kugouCall:async()=>({body:{status:1,data:{url:'https://fs.w.kugou.com/full/example.flac',...data}}}),fetch:async()=>{fetched++;return new Response('fixture');}});
  assert.equal((await service.stream('kugou',hash,new Request('local-media://kugou/'+hash+'?quality=lossless'))).status,403);
  assert.equal(fetched,0);
 }
});

test('Kugou returns explicit lossless metadata or hides unknown tier without guessing',async()=>{
 const {qualityLabel}=await import('../dist/browser/desktop/playback/online-quality.js');
 const hash='a'.repeat(32);
 for(const [metadata,expected] of [[{extName:'flac'},'lossless'],[{},'unknown']]){
  const service=createPlatformAudio({sessionKey:()=> 'session',getKugouSession:async()=>({}),
   kugouCall:async()=>({body:{status:1,data:{hash,url:'https://fs.w.kugou.com/full/test.flac',is_free_part:0,priv_status:1,...metadata}}}),fetch:async()=>new Response('fixture')});
  const hit=(probe=false)=>service.stream('kugou',hash,new Request('local-media://kugou/'+hash+'?quality=lossless'+(probe?'&probe=quality':''),{method:probe?'HEAD':'GET'}));
  assert.equal((await hit()).status,200);
  const delivered=(await hit(true)).headers.get('X-Audio-Quality');
  assert.equal(delivered,expected);
  if(expected==='unknown')assert.equal(qualityLabel('lossless',delivered),'');
  else assert.ok(qualityLabel('lossless',delivered));
 }
});
