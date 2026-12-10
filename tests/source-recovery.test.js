import test from 'node:test';import assert from 'node:assert/strict';
import {trackIdentity} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
import {resolveBookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';
const audio={id:'missing',name:'ヨルシカ-春泥棒 [Official MV]',kind:'audio',url:'',missing:true};
function setup(){const calls=[];const deps={records:()=>[],order:()=>['qq','kugou','netease'],connected:async p=>p!=='kugou',search:async(p,title,artist)=>{calls.push(p);return [{id:p==='qq'?'ABC':'123',title,artist}]},mv:async(p)=>p==='netease'?'999':null,prefetch(){}};return {deps,calls};}
test('书签标题清洗支持纯目录曲名、反向歌手、无空格连字符和视频标签',async()=>{
 for(const name of ['春泥棒','ヨルシカ-春泥棒','春泥棒 / ヨルシカ','ヨルシカ — 春泥棒 [Official MV]','春泥棒 (Official Video)','n-buna-花降らし'])assert.ok(trackIdentity(name),name);
 assert.equal(trackIdentity('未知曲目'),null);
 const {deps}=setup();for(const title of ['春泥棒','ヨルシカ-春泥棒','春泥棒 [Official MV]']){const item={id:'deleted',title,time:42,text:'一句'};const result=await resolveBookmarkMedia(item,[],{order:deps.order(),connected:deps.connected,search:deps.search,linkedAudio:async()=>null});assert.equal(result.id,'qq:ABC');assert.equal(item.time,42);}
});
test('原在线书签不以登录探测否决，真实缺失本地音频仍可恢复',async()=>{
 const {deps,calls}=setup();const result=await resolveBookmarkMedia({id:'kugou:'+'a'.repeat(32),title:'春泥棒',time:31},[],{order:deps.order(),connected:deps.connected,search:deps.search,linkedAudio:async()=>null});assert.equal(result.id,'kugou:'+'a'.repeat(32));
 assert.equal((await recoverSource(audio,deps)).id,'qq:ABC');assert.ok(!calls.includes('kugou'));
});
test('MV遵循本地→已登录网易云MV→已登录音频，排除失败流并最终停止',async()=>{
 const {deps}=setup(),mv={...audio,kind:'mv'};const local={...mv,id:'local',missing:false};deps.records=()=>[local];deps.relatedIds=async()=>['local'];assert.equal((await recoverSource(mv,deps)).id,'local');
 deps.records=()=>[];assert.equal((await recoverSource(mv,deps)).id,'netease-mv:999');
 assert.equal((await recoverSource(mv,deps,new Set(['netease-mv:999']))).id,'qq:ABC');
 assert.equal((await recoverSource(audio,deps,new Set(['qq:ABC']))).id,'netease:123');
 assert.equal(await recoverSource(audio,deps,new Set(['qq:ABC','netease:123'])),null);
 deps.connected=async()=>false;assert.equal(await recoverSource(mv,deps),null);
});
test('同名错误歌手不冒充，坏平台请求不阻断后续',async()=>{
 const {deps}=setup();deps.search=async(p,title)=>p==='qq'?[{id:'ABC',title,artist:'Other'}]:[{id:'123',title,artist:'ヨルシカ'}];assert.equal((await recoverSource(audio,deps)).id,'netease:123');
 deps.search=async(p,title,artist)=>{if(p==='qq')throw Error('no rights');return [{id:'123',title,artist}]};assert.equal((await recoverSource(audio,deps)).id,'netease:123');
});
test('同专辑重复歌曲可选择，异歌手和不同版本继续拒绝',async()=>{
 const {matchRecoveryTrack}=await import('../dist/browser/desktop/online/track-identity.js');const a={id:'A',title:'春泥棒',artist:'ヨルシカ',album:'創作'};
 assert.equal(matchRecoveryTrack([a,{...a,id:'B'}],'春泥棒','ヨルシカ').id,'A');
 assert.equal(matchRecoveryTrack([a,{...a,id:'B',album:'春泥棒'}],'春泥棒','ヨルシカ').id,'A');
});
test('Player准备阶段恢复缺失条目仍保留队列和书签起播时间，迟到准备不覆盖切歌',async()=>{
 const previous={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage};
 class Media extends EventTarget{duration=120;currentTime=0;readyState=1;pause(){}play(){return Promise.resolve();}}
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null};
 try{const {Player}=await import('../dist/browser/desktop/playback/player.js');const p=new Player();const restored={...audio,id:'qq:ABC',url:'local-media://qq/ABC',missing:false};p.prepare=async()=>restored;await p.play(audio,[audio],42);p.audio.dispatchEvent(new Event('loadedmetadata'));assert.equal(p.current.id,'qq:ABC');assert.equal(p.audio.currentTime,42);assert.equal(p.queue[0].id,'qq:ABC');
 let release;p.prepare=item=>item.id==='slow'?new Promise(r=>release=r):Promise.resolve(item);const slow=p.play({...audio,id:'slow'},[]);await p.play(restored,[restored],20);release(audio);await slow;assert.equal(p.current.id,'qq:ABC');
 }finally{Object.assign(globalThis,previous);}
});
test('有效网易云/QQ/酷狗及MV和本地文件直接保留原对象，不调用prepare、登录/匹配/缓存读取',async()=>{
 const {prepareSelectedSource}=await import('../dist/browser/desktop/online/source-recovery.js');const {Player}=await import('../dist/browser/desktop/playback/player.js');
 const forbidden=()=>assert.fail('有效源不允许预先探测或换源');const deps={records:forbidden,order:forbidden,connected:forbidden,search:forbidden,mv:forbidden,prefetch:forbidden};
 const previous={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage};
 class Media extends EventTarget{duration=120;currentTime=0;readyState=1;pause(){}play(){return Promise.resolve();}}
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null};
 try{const p=new Player();p.prepare=forbidden;
 for(const [id,kind] of [['netease:123','audio'],['qq:ABC','audio'],['kugou:'+'a'.repeat(32),'audio'],['netease-mv:999','mv'],['local-original','audio']]){
  const selected={id,kind,name:'无歌手无元数据也应直播',url:'local-media://chosen/'+id,missing:false};assert.equal(await prepareSelectedSource(selected,deps),selected);assert.equal(await recoverSource(selected,deps),selected);
  await p.play(selected,[selected],23);assert.equal(p.current,selected);assert.equal(p.media.src,selected.url);p.media.dispatchEvent(new Event('loadedmetadata'));assert.equal(p.media.currentTime,23);
 }
 }finally{Object.assign(globalThis,previous);}
});
test('ヒッチコック在线点播及原源真实失败均不吸附同名旧本地缓存',async()=>{
 const {prepareSelectedSource}=await import('../dist/browser/desktop/online/source-recovery.js');
 const selected={id:'qq:chosen',name:'ヨルシカ - ヒッチコック',url:'local-media://qq/chosen',kind:'audio',missing:false};
 const oldCache={...selected,id:'old-cache',url:'local-media://library/old-cache'};
 const {deps}=setup();deps.records=()=>[oldCache];deps.search=async(p,title,artist)=>[{id:p==='qq'?'chosen':'123',title,artist}];
 assert.equal(await prepareSelectedSource(selected,deps),selected);
 assert.equal((await recoverSource(selected,deps,new Set(['qq:chosen']))).id,'netease:123');
 assert.equal((await recoverSource({...selected,id:'missing-local',missing:true},deps)).id,'qq:chosen');
});
test('在线书签恢复不读取登录状态或同名缓存，真实取流失败由统一失败链处理',async()=>{
 const forbidden=()=>assert.fail('有效书签不应查账号或缓存');
 const selected=await resolveBookmarkMedia({id:'netease:123',title:'ヨルシカ - ヒッチコック',time:44},[],{order:[],connected:forbidden,search:forbidden,linkedAudio:forbidden});assert.equal(selected.id,'netease:123');assert.equal(selected.url,'local-media://netease/123');
});
test('缺失/失败MV只使用明确关联的本地替代，不按相同歌名串到旧视频版本',async()=>{
 const {deps}=setup(),mv={id:'missing-mv',name:'ヨルシカ - ヒッチコック',url:'',kind:'mv',missing:true};const old={...mv,id:'old-live-cache',missing:false};deps.records=()=>[old];
 assert.equal((await recoverSource(mv,deps)).id,'netease-mv:999');deps.relatedIds=async()=>['old-live-cache'];assert.equal((await recoverSource(mv,deps)).id,'old-live-cache');
});
test('浏览器NotAllowedError不当作音源故障，不触发恢复；仍保留已选ID',async()=>{
 const {Player}=await import('../dist/browser/desktop/playback/player.js');const previous={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage};
 class Media extends EventTarget{pause(){}play(){return Promise.reject(Object.assign(Error('blocked'),{name:'NotAllowedError'}));}}
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null};
 try{const p=new Player();let failures=0,blocked=0;p.addEventListener('failure',()=>failures++);p.addEventListener('playback-blocked',()=>blocked++);const item={id:'qq:chosen',name:'ヒッチコック',kind:'audio',url:'chosen',missing:false};await p.play(item,[item]);assert.equal(p.current,item);assert.equal(failures,0);assert.equal(blocked,1);}finally{Object.assign(globalThis,previous);}
});
test('真实流错误发生后才查询登录/恢复，实际回退仍不选ヒッチコック旧缓存',async()=>{
 const {Player}=await import('../dist/browser/desktop/playback/player.js');const previous={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage,window:globalThis.window};
 class Media extends EventTarget{duration=120;currentTime=0;readyState=1;pause(){}play(){return Promise.resolve();}}
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null};globalThis.window={platformAccounts:{playbackError:async()=> '音源真实失败'}};
 try{const p=new Player();const selected={id:'qq:chosen',name:'ヨルシカ - ヒッチコック',kind:'audio',url:'local-media://qq/chosen',missing:false};let checks=0;
 const {deps}=setup();deps.records=()=>[{...selected,id:'old-local',url:'old-cache'}];deps.connected=async()=>{checks++;return true};deps.search=async(platform,title,artist)=>[{id:platform==='qq'?'chosen':platform==='netease'?'123':'a'.repeat(32),title,artist}];
 await p.play(selected,[selected],42);assert.equal(checks,0);assert.equal(p.current,selected);
 const recovered=new Promise((resolve,reject)=>p.addEventListener('failure',()=>{void recoverSource(selected,deps,new Set([selected.id])).then(item=>p.play(item,[item],42)).then(resolve,reject);},{once:true}));
 p.audio.dispatchEvent(new Event('error'));await recovered;assert.ok(checks>0);assert.notEqual(p.current.id,'old-local');assert.notEqual(p.current.id,selected.id);p.audio.dispatchEvent(new Event('loadedmetadata'));assert.equal(p.audio.currentTime,42);
 }finally{Object.assign(globalThis,previous);}
});
test('唯一候选是LIVE/混音/伴奏时也不冒充普通版；明确点选版本仍直播',async()=>{
 const {matchRecoveryTrack}=await import('../dist/browser/desktop/online/track-identity.js');const {prepareSelectedSource}=await import('../dist/browser/desktop/online/source-recovery.js');
 for(const album of ['LIVE 2024','Acoustic','Remix','Instrumental'])assert.equal(matchRecoveryTrack([{id:'a',title:'ヒッチコック',artist:'ヨルシカ',album}],'ヒッチコック','ヨルシカ'),null);
 const selected={id:'qq:live',name:'ヨルシカ - ヒッチコック (LIVE)',kind:'audio',url:'chosen-live',missing:false};assert.equal(await prepareSelectedSource(selected,{}),selected);
});
