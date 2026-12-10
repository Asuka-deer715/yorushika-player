import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {PlatformChorus,normalizeChorus}=require('../dist/main/online/platform-chorus.js');
const reply=body=>new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});

test('毫秒转秒、严格大于3秒、有限非负边界、去重排序及非法ID零网络',async()=>{
 assert.deepEqual(normalizeChorus([{startTime:32060,endTime:56270},{startTime:0,endTime:3000},{startTime:-1,endTime:8000},{startTime:Infinity,endTime:Infinity},{startTime:'10',endTime:9000},{startTime:32060,endTime:56270},{startTime:1000,endTime:6000}]),[{start:1,end:6},{start:32.06,end:56.27}]);
 const service=new PlatformChorus(()=>assert.fail('不得请求网络'));
 for(const id of ['local-id','netease-mv:12','kugou:abc','qq:../secret','netease:12?x=1','qq:'+ 'x'.repeat(81),null,{},'https://evil'])assert.deepEqual(await service.get(id),[]);
});

test('网易云读取匹配曲目副歌毫秒区间；QQ仅读详情字段，不触发播放/试听/鉴权请求',async()=>{
 const calls=[];const service=new PlatformChorus(async(url,opts)=>{
  calls.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.ok(opts.signal instanceof AbortSignal);assert.equal(opts.headers,undefined);
  if(url.startsWith('https://music.163.com/')){assert.deepEqual(JSON.parse(new URL(url).searchParams.get('ids')),['123']);return reply({code:200,chorus:[{id:123,startTime:15000,endTime:35000},{id:999,startTime:0,endTime:9000}]});}
  assert.equal(new URL(url).hostname,'u.y.qq.com');const payload=JSON.parse(new URL(url).searchParams.get('data'));assert.equal(payload.songinfo.method,'get_song_detail_yqq');assert.equal(payload.songinfo.param.song_mid,'ABC');
  return reply({code:0,songinfo:{code:0,data:{track_info:{mid:'ABC',interval:200,file:{try_begin:32060,try_end:56270}}}}});
 });
 assert.deepEqual(await service.get('netease:123'),[{start:15,end:35}]);assert.deepEqual(await service.get('qq:ABC'),[{start:32.06,end:56.27}]);assert.equal(calls.length,2);
 assert.ok(calls.every(url=>!url.includes('getMusicPlay')&&!url.includes('vkey')));
});

test('并发合并/缓存隔离/返回防篡改/网络失败短冷却后重试',async()=>{
 let calls=0,time=0,fail=false;
 const service=new PlatformChorus(async()=>{calls++;if(fail)throw Error('offline');return reply({code:200,chorus:[{id:123,startTime:10000,endTime:20000}]});},()=>time);
 const [a,b]=await Promise.all([service.get('netease:123'),service.get('netease:123')]);assert.equal(calls,1);a[0].start=999;assert.equal(b[0].start,10);assert.equal((await service.get('netease:123'))[0].start,10);
 time=86400001;fail=true;assert.deepEqual(await service.get('netease:123'),[]);assert.equal(calls,2);await service.get('netease:123');assert.equal(calls,2);time+=30001;fail=false;assert.equal((await service.get('netease:123'))[0].start,10);assert.equal(calls,3);
});

test('异常/缺失时间/空数据/越出曲长/错MID/过大响应安静返回空数组',async()=>{
 for(const body of [{code:0,songinfo:{code:0,data:{track_info:{mid:'ABC',file:{try_begin:0,try_end:0}}}}},{code:0,songinfo:{code:0,data:{track_info:{mid:'WRONG',file:{try_begin:10000,try_end:20000}}}}},{code:0,songinfo:{code:0,data:{track_info:{mid:'ABC',interval:15,file:{try_begin:10000,try_end:20000}}}}},{code:500}])assert.deepEqual(await new PlatformChorus(async()=>reply(body)).get('qq:ABC'),[]);
 for(const factory of [()=>new Response('bad-json'),()=>new Response(null,{status:500}),()=>new Response('x',{headers:{'Content-Length':'2000000'}}),()=>new Response('x'.repeat(1024*1024+1))])assert.deepEqual(await new PlatformChorus(async()=>factory()).get('qq:ABC'),[]);
});

test('collection:chorus严守主frame/entryUrl鉴权，合法本地ID空结果，preload暴露契约',async()=>{
 const Module=require('node:module'),original=Module._load,handlers=new Map();
 Module._load=function(name){if(name==='electron')return {ipcMain:{handle:(key,fn)=>handlers.set(key,fn)},net:{},dialog:{}};return original.apply(this,arguments)};
 try{
  const {registerCollectionIpc}=require('../dist/main/collection/collection-ipc.js');registerCollectionIpc({},'file:///app');
  const frame={url:'file:///app'},event={senderFrame:frame,sender:{mainFrame:frame}};
  assert.deepEqual(await handlers.get('collection:chorus')(event,'local-song'),[]);
  assert.throws(()=>handlers.get('collection:chorus')({senderFrame:{url:'file:///app'},sender:{mainFrame:frame}},'qq:ABC'));
  const other={url:'https://evil'};assert.throws(()=>handlers.get('collection:chorus')({senderFrame:other,sender:{mainFrame:other}},'netease:123'));
  const source=require('node:fs').readFileSync('src/main/preload.ts','utf8');assert.match(source,/chorus:id=>ipcRenderer.invoke\('collection:chorus',id\)/);
 }finally{Module._load=original;}
});
