import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {createPlatformVideo,videoUrl}=createRequire(import.meta.url)('../src/main/online/platform-video.cjs');
const hash='a'.repeat(32),vid='b'.repeat(32);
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
