import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {createPlatformVideo,videoUrl}=createRequire(import.meta.url)('../src/main/online/platform-video.cjs');
const hash='a'.repeat(32),vid='b'.repeat(32);
test('QQ 独立视频搜索仅返回同歌手同版本的唯一 MV',async()=>{
 const {searchQqMv}=createRequire(import.meta.url)('../src/main/online/qq-mv-search.cjs');
 const song={title:'BYE BYE',singer:[{name:'chilldspot'}]};let rows=[{v_id:'MV123',mv_name:'BYE BYE',singer_list:[{name:'chilldspot'}]},{v_id:'WRONG',mv_name:'BYE BYE',singer_list:[{name:'其他'}]}];
 const fetcher=async()=>Response.json({req:{data:{body:{mv:{list:rows}}}}});
 assert.equal(await searchQqMv(song,fetcher),'MV123');rows=[{v_id:'LIVE',mv_name:'BYE BYE (Live)',singer_list:[{name:'chilldspot'}]}];assert.equal(await searchQqMv(song,fetcher),null);
 rows=[{v_id:'UGC',mv_name:'BYE BYE',singer_list:[{name:'chilldspot'}],uploader_uin:'123'}];assert.equal(await searchQqMv(song,fetcher),null);
 rows=[{v_id:'A',mv_name:'BYE BYE',singer_list:[{name:'chilldspot'}]},{v_id:'B',mv_name:'BYE BYE',singer_list:[{name:'chilldspot'}]}];assert.equal(await searchQqMv(song,fetcher),null);
});
test('QQ 歌曲无直连 MV 时只接受相关列表中同歌手同版本的唯一结果',async()=>{
 let candidates=[{vid:'MATCH1',title:'BYE BYE (Official Music Video)',singers:[{name:'chilldspot'}]},{vid:'OTHER',title:'BYE BYE',singers:[{name:'其他歌手'}]}];
 const service=createPlatformVideo({sessionKey:()=> 'session',qq:async route=>route.startsWith('/getSongInfo/')?{json:{response:{songinfo:{data:{track_info:{id:372117197,title:'BYE BYE',singer:[{name:'chilldspot'}],mv:{vid:''}}}}}}}:{json:{mvs:candidates}}});
 assert.equal(await service.songMv('qq','0027RBHY2XGcGY','chilldspot BYE BYE'),'MATCH1');
 candidates=[{vid:'LIVE',title:'BYE BYE (Live)',singers:[{name:'chilldspot'}]}];assert.equal(await service.songMv('qq','0027RBHY2XGcGY','q'),null);
 candidates=[{vid:'A',title:'BYE BYE',singers:[{name:'chilldspot'}]},{vid:'B',title:'BYE BYE',singers:[{name:'chilldspot'}]}];assert.equal(await service.songMv('qq','0027RBHY2XGcGY','q'),null);
});
test('酷狗歌曲未挂载 MV 时查询同歌同歌手视频并拒绝翻唱和现场版',async()=>{
 let results=[{MvHash:vid,MvName:'BYE BYE',SingerName:'chilldspot',IsUgc:0,Isshort:0},{MvHash:'c'.repeat(32),MvName:'BYE BYE',SingerName:'其他',IsUgc:0}];
 const service=createPlatformVideo({sessionKey:()=> 'session',getKugouSession:async()=>({}),kugouCall:async(_method,params)=>params.type==='song'?{body:{data:{lists:[{FileHash:hash,SongName:'BYE BYE',SingerName:'chilldspot'}]}}}:{body:{data:{lists:results}}}});
 assert.equal(await service.songMv('kugou',hash,'BYE BYE chilldspot'),vid);
 results=[{MvHash:vid,MvName:'BYE BYE (Live)',SingerName:'chilldspot'}];assert.equal(await service.songMv('kugou',hash,'q'),null);
 results=[{MvHash:vid,MvName:'BYE BYE',SingerName:'chilldspot',IsUgc:1}];assert.equal(await service.songMv('kugou',hash,'q'),null);
});
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
test('MV按QQ→酷狗→网易云顺位，失败排除后尝试下一平台，耗尽转音频',async()=>{
 const item={id:'missing',name:'ヨルシカ - 春泥棒',kind:'mv',missing:true,url:''};const calls=[];
 const deps={records:()=>[],order:()=>['qq','kugou','netease'],connected:async()=>true,search:async p=>[{id:p==='qq'?'SONG':p==='kugou'?hash:'123',title:'春泥棒',artist:'ヨルシカ'}],mv:async p=>{calls.push(p);return p==='qq'?'MV1':p==='kugou'?vid:'456'},prefetch:()=>{}};
 assert.equal((await recoverSource(item,deps)).id,'qq-mv:MV1');assert.deepEqual(calls,['qq']);
 assert.equal((await recoverSource(item,deps,new Set(['qq-mv:MV1']))).id,'kugou-mv:'+vid);
 assert.equal((await recoverSource(item,deps,new Set(['qq-mv:MV1','kugou-mv:'+vid,'netease-mv:456']))).id,'qq:SONG');
});
function setup(){let key='session',denied=false;const seen=[];const service=createPlatformVideo({sessionKey:()=>key,getKugouSession:async()=>({token:'not-exposed'}),qq:async(route)=>route.startsWith('/getSongInfo/')?{json:{response:{songinfo:{data:{track_info:{mv:{vid:'MV1'}}}}}}}:{json:{code:200,files:[{quality:10,urls:['http://mv.music.tc.qq.com/full.mp4']},{quality:30,urls:['http://mv6.music.tc.qq.com/full.mp4']}]}}
 ,kugouCall:async method=>method==='search'?{body:{data:{lists:[{FileHash:hash,MvHash:vid}]}}}:method==='video_privilege'?{body:{status:1,data:[{hash:vid,status:1,fail_process:0,pay_type:denied?1:0,privilege:0}]}}:{body:{status:1,privileges:{[vid]:0},data:{[vid]:{downurl:'https://fsmvpc.kugou.com/full.mp4'}}}},fetch:async(url,options)=>{seen.push({url,options});return new Response(options.method==='HEAD'?null:'video',{status:206,headers:{'Content-Type':'video/mp4','Content-Range':'bytes 20-24/100','Set-Cookie':'private'}})}});return {service,seen,setKey:v=>key=v,deny:()=>denied=true};}
test('QQ/酷狗按精确歌曲ID关联MV；Range/HEAD与来源错误使用视频链，凭据不透传',async()=>{
 const f=setup();assert.equal(await f.service.songMv('qq','SONG','song artist'),'MV1');assert.equal(await f.service.songMv('kugou',hash,'song artist'),vid);
 for(const [p,id]of [['qq','MV1'],['kugou',vid]]){const r=await f.service.stream(p,id,new Request('local-media://'+p+'-mv/'+id,{headers:{Range:'bytes=20-24'}}));assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 20-24/100');assert.equal(r.headers.get('set-cookie'),null);assert.equal(await r.text(),'video');assert.equal(f.seen.at(-1).options.headers.Range,'bytes=20-24');assert.equal((await f.service.stream(p,id,new Request('local-media://x',{method:'HEAD'}))).status,206);}
 assert.match(f.seen[0].url,/mv6.music/);
});
test('拒绝未登录、未知/收费权限、试听地址、非白名单及非法范围，拒绝时不读视频',async()=>{
 const f=setup();f.deny();assert.equal((await f.service.stream('kugou',vid,new Request('local-media://x'))).status,502);assert.equal(f.seen.length,0);f.setKey('');await assert.rejects(f.service.songMv('qq','SONG','q'),/登录/);assert.equal((await f.service.stream('qq','MV1',new Request('local-media://x'))).status,401);
 for(const url of ['https://evil.invalid/v.mp4','https://x.kugou.com.evil.invalid/v.mp4','https://u:p@fsmvpc.kugou.com/v.mp4','https://fsmvpc.kugou.com/preview.mp4'])assert.throws(()=>videoUrl('kugou',url));
 assert.equal((await f.service.stream('kugou',vid,new Request('local-media://x',{headers:{range:'bytes=-'}}))).status,416);
});
