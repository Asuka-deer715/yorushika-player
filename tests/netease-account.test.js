import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtempSync,rmSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
const require=createRequire(import.meta.url);const Module=require('node:module');const original=Module._load;const handlers=new Map();let trial=false;let called;
const api={login_qr_key:async()=>({body:{data:{unikey:'test-key'}}}),login_qr_create:async()=>({body:{data:{qrimg:'data:image/png;base64,AA=='}}}),login_qr_check:async()=>({body:{code:803,cookie:'MUSIC_U=test-token;'}}),login_status:async()=>({body:{data:{profile:{userId:2,nickname:'listener'}}}}),user_playlist:async()=>({body:{code:200,playlist:[{id:9,name:'歌单',trackCount:1}]}}),playlist_track_all:async()=>({body:{code:200,songs:[{id:8,name:'歌',ar:[{name:'歌手'}]}]}}),song_url_v1:async args=>{called=args;return {body:{data:[{url:'https://m1.music.126.net/song',freeTrialInfo:trial?{}:null}]}}}};
api.login_qr_create=async args=>{assert.equal(args.platform,'web');return {body:{data:{qrimg:'data:image/png;base64,AA=='}}};};
api.captcha_sent=async()=>({body:{code:200}});api.login_cellphone=async()=>({body:{code:200,cookie:'MUSIC_U=test-token;'}});
test('网易云歌曲无直连 MV 时严格匹配平台搜索结果',async()=>{
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try{
  api.song_detail=async args=>({body:{songs:[{id:Number(args.ids),name:'BYE BYE',ar:[{name:'chilldspot'}],mv:0}]}});
  api.search=async()=>({body:{result:{mvs:[{id:456,name:'BYE BYE',artistName:'chilldspot'},{id:789,name:'BYE BYE',artistName:'其他'}]}}});
  createNetease(root,'file:///app');assert.equal(await handler('netease:song-mv')(event,'123'),'456');
  api.search=async()=>({body:{result:{mvs:[{id:456,name:'BYE BYE (Live)',artistName:'chilldspot'}]}}});
  // 使用另一首歌曲验证严格匹配，避免命中同一歌曲 30 分钟的 MV 编号缓存
  assert.equal(await handler('netease:song-mv')(event,'124'),null);
 }finally{delete api.song_detail;delete api.search;Module._load=original;}
});
test('短信登录区分接口失败和缺失会话，不向界面泄露上游内容',async()=>{
 const previous=api.login_cellphone;
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try{
  createNetease(root,'file:///app');
  api.login_cellphone=async()=>{throw Error('secret-number-and-token');};
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_NETWORK');
  api.login_cellphone=async()=>{throw Object.assign(new Error('private'),{code:'ETIMEDOUT'});};
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_NETWORK_ETIMEDOUT');
  api.login_cellphone=async()=>{throw {body:{code:8821,message:'private'}};};
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_SECURITY');
  api.login_cellphone=async()=>{throw {status:400,body:Buffer.from(JSON.stringify({code:8821,message:'安全验证 private 13800000000'}))};};
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_SECURITY');
  api.login_cellphone=async()=>({body:{code:400,message:'secret-number-and-token'}});
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_PLATFORM_400');
  api.login_cellphone=async()=>({status:200,body:{message:'private'}});
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_RESPONSE_OBJECT_200');
  api.login_cellphone=async()=>({body:{code:200,cookie:''}});
  await assert.rejects(handler('netease:login-captcha')(event,'13800000000','123456'),e=>e.message==='NE_PHONE_NO_SESSION');
  const trace = readFileSync(path.join(root,'netease-phone-diagnostics.jsonl'),'utf8');
  assert.doesNotMatch(trace,/13800000000|123456|secret-number-and-token|test-token|private/);
  assert.match(trace,/"reason":"timeout"/);
  assert.match(trace,/"reason":"security-check","bodyType":"buffer"/);
 }finally{api.login_cellphone=previous;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});
const electron={ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},safeStorage:{isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('encrypted:'+s),decryptString:b=>b.toString().replace('encrypted:','')},net:{fetch:async(_url,options)=>new Response('audio',{status:options.headers.Range?206:200,headers:{'Content-Type':'audio/mpeg'}})}};
Module._load=function(request,parent,isMain){if(request==='electron')return electron;if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
const {createNetease}=require('../src/main/online/netease-account.cjs');Module._load=original;
// A reused diagnostics log can rotate halfway through the SMS assertions.
const root=mkdtempSync(path.join(tmpdir(),'yorushika-netease-test-'));
test.after(()=>rmSync(root,{recursive:true,force:true}));
const frame={url:'file:///app'};const event={senderFrame:frame,sender:{mainFrame:frame}};const handler=name=>handlers.get(name);
test('起播会话查询不访问个人资料接口，未登录返回false并拒绝非主frame',()=>{
 createNetease(root,'file:///app');
 assert.equal(handler('netease:has-session')(event),false);
 assert.throws(()=>handler('netease:has-session')({senderFrame:{url:'https://evil'},sender:{mainFrame:frame}}));
});
// Keep interception active for lazy loading during these tests.
test('登录不向渲染进程返回凭证，歌单与音源遵守账号边界',async()=>{Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;if(request==='@neteasecloudmusicapienhanced/api/util/xeapiKey')return {getXeapiPublicKey:async()=>{throw Error('unavailable')}};return original.apply(this,arguments);};try{const service=createNetease(root,'file:///app');const result=await handler('netease:login-captcha')(event,'13800000000','123456');assert.equal(result.loggedIn,true);assert.equal(JSON.stringify(result).includes('test-token'),false);assert.equal((await handler('netease:playlists')(event))[0].name,'歌单');assert.equal((await handler('netease:tracks')(event,'9'))[0].title,'歌');const response=await service.stream('8',new Request('https://example.com',{headers:{range:'bytes=0-10'}}));assert.equal(response.status,206);assert.equal(response.headers.get('access-control-allow-origin'),'*');assert.equal(called.unblock,'false');assert.equal(called.crypto,'weapi');trial=true;assert.equal((await service.stream('9',new Request('https://example.com'))).status,403);await handler('netease:logout')(event);assert.equal((await service.stream('8',new Request('https://example.com'))).status,401);}finally{Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}});
test('短信登录验证输入并且不返回登录凭证',async()=>{Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};try{createNetease(root,'file:///app');await assert.rejects(handler('netease:send-captcha')(event,'123'));await handler('netease:send-captcha')(event,'13800000000');await assert.rejects(handler('netease:send-captcha')(event,'13800000000'));await assert.rejects(handler('netease:login-captcha')(event,'13800000000','bad'));const account=await handler('netease:login-captcha')(event,'13800000000','123456');assert.equal(account.loggedIn,true);assert.equal(JSON.stringify(account).includes('test-token'),false);await handler('netease:logout')(event);}finally{Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}});
test('官网登录确认账号后保存凭证，取消后的验证不保存',async()=>{let open=true;Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;if(request==='./netease-web-login.cjs')return {openNeteaseLogin:validate=>validate('MUSIC_U=test-token;',()=>open)};return original.apply(this,arguments);};try{createNetease(root,'file:///app');const account=await handler('netease:login-web')(event);assert.equal(account.loggedIn,true);assert.equal(JSON.stringify(account).includes('test-token'),false);await handler('netease:logout')(event);open=false;assert.equal(await handler('netease:login-web')(event),null);assert.equal((await handler('netease:status')(event)).loggedIn,false);}finally{Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}});

test('网易云歌单逐曲保留实际专辑，缺失时不借用同名曲或歌单信息',async()=>{
 const previous=api.playlist_track_all;
 let calls=0;
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try {
  createNetease(root,'file:///app');
  await handler('netease:login-captcha')(event,'13800000000','123456');
  api.playlist_track_all=async()=>{
   calls++;
   return {body:{code:200,songs:[
    {id:1,name:'ヒッチコック',ar:[{name:'ヨルシカ'}],al:{name:'二人称',picUrl:'private'}},
    {id:2,name:'ヒッチコック',artists:[{name:'ヨルシカ'}],album:{name:'負け犬にアンコールはいらない'}},
    {id:3,name:'ヒッチコック',ar:[{name:'ヨルシカ'}]},
    {id:4,name:'ヒッチコック',ar:[],al:{name:'  '}},
   ]}};
  };
  assert.deepEqual(await handler('netease:tracks')(event,'9'),[
   {id:'1',title:'ヒッチコック',artist:'ヨルシカ',album:'二人称'},
   {id:'2',title:'ヒッチコック',artist:'ヨルシカ',album:'負け犬にアンコールはいらない'},
   {id:'3',title:'ヒッチコック',artist:'ヨルシカ'},
   {id:'4',title:'ヒッチコック',artist:''},
  ]);
  assert.equal(calls,1);
 }finally{api.playlist_track_all=previous;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});

test('网易云并发刷新合并为一次请求，登出后的旧歌单响应被丢弃',async()=>{
 const originalPlaylists=api.user_playlist;let release,calls=0;
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try{
  createNetease(root,'file:///app');await handler('netease:login-captcha')(event,'13800000000','123456');
  const pending=new Promise(resolve=>release=resolve);
  api.user_playlist=async()=>{calls++;await pending;return {body:{code:200,playlist:[{id:9,name:'旧账号歌单',trackCount:1}]}};};
  const a=handler('netease:playlists')(event,true),b=handler('netease:playlists')(event,true);
  const results=Promise.allSettled([a,b]);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
  await handler('netease:logout')(event);release();
  const settled=await results;assert.ok(settled.every(item=>item.status==='rejected'));
  assert.match(settled[0].reason.message,/账号已切换/);
 }finally{api.user_playlist=originalPlaylists;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});


test('一起听内部会话复用加密登录，禁止任意模块，登出以旧凭证退房且拦截后续控播', async () => {
 const seen=[];
 api.listentogether_status=async args=>{seen.push(args);return {body:{code:200,data:{inRoom:false}}};};
 api.listentogether_end=async args=>{seen.push(args);return {body:{code:200,data:{success:true}}};};
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try {
  const service=createNetease(root,'file:///app');
  await assert.rejects(service.togetherAccount.openSession(),/请先登录/);
  await handler('netease:login-captcha')(event,'13800000000','123456');
  let changed=0;const unsubscribe=service.togetherAccount.onChange(()=>changed++);
  const session=await service.togetherAccount.openSession();
  assert.equal(session.userId,'2');assert.equal(JSON.stringify(session).includes('test-token'),false);
  await session.call('listentogether_status');
  assert.equal(seen[0].cookie,'MUSIC_U=test-token;');assert.equal(seen[0].timeout,7000);
  await assert.rejects(session.call('logout'),/不允许/);
  await handler('netease:logout')(event);assert.equal(changed,1);
  await assert.rejects(session.call('listentogether_status'),/账号已切换/);
  await session.call('listentogether_end',{roomId:'test-room'});
  assert.equal(seen.at(-1).cookie,'MUSIC_U=test-token;');
  unsubscribe();
 } finally {Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});

test('一起听建房在登出后才返回仍可补偿退房；原始网络错误不会暴露 Cookie',async()=>{
 let release;
 api.listentogether_room_create=async()=>{await new Promise(resolve=>release=resolve);return {body:{code:200,data:{roomInfo:{roomId:'late'}}}};};
 api.listentogether_status=async()=>{throw {body:{code:502},message:'MUSIC_U=test-token; request failed'};};
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;return original.apply(this,arguments);};
 try{
  const service=createNetease(root,'file:///app');await handler('netease:login-captcha')(event,'13800000000','123456');
  const session=await service.togetherAccount.openSession();
  await assert.rejects(session.call('listentogether_status'),error=>!error.message.includes('test-token')&&/请求失败/.test(error.message));
  api.listentogether_status=async()=>{throw {body:{code:'NOT_IN_ROOM'}};};
  assert.equal((await session.call('listentogether_status')).code,'NOT_IN_ROOM');
  const pending=session.call('listentogether_room_create');await new Promise(resolve=>setImmediate(resolve));
  await handler('netease:logout')(event);release();
  assert.equal((await pending).data.roomInfo.roomId,'late');
  await session.call('listentogether_end',{roomId:'late'});
 }finally{Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});


test('网易云冷流首个 GET 与后续非零 Range 共用直链，透传分段/416/HEAD 且刷新过期缓存',async()=>{
 rmSync(path.join(root,'audio-cache'),{recursive:true,force:true});
 const oldFetch=electron.net.fetch,oldUrl=api.song_url_v1;let lookups=0;const seen=[];let expire=false;
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;if(request==='@neteasecloudmusicapienhanced/api/util/xeapiKey')return {getXeapiPublicKey:async()=>{throw Error('offline')}};return original.apply(this,arguments);};
 try{
  api.song_url_v1=async()=>{lookups++;return {body:{data:[{url:'https://m1.music.126.net/full.mp3',freeTrialInfo:null}]}};};
  electron.net.fetch=async(url,options)=>{
   seen.push(options);const range=options.headers.Range;
   if(expire){expire=false;return new Response(null,{status:410});}
   if(range==='bytes=100-')return new Response(null,{status:416,headers:{'Content-Range':'bytes */10'}});
   const partial=Boolean(range);return new Response(options.method==='HEAD'?null:partial?'56789':'0123456789',{status:partial?206:200,headers:{'Cache-Control':'no-store','Content-Type':'audio/mpeg','Content-Length':partial?'5':'10',...(partial?{'Content-Range':'bytes 5-9/10'}:{}),'Set-Cookie':'private'}});
  };
  const service=createNetease(root,'file:///app');await handler('netease:login-captcha')(event,'13800000000','123456');
  const req=(range,method='GET')=>new Request('local-media://netease/321',{method,headers:range?{Range:range}:{}});
  assert.equal(await (await service.stream('321',req())).text(),'0123456789');
  const partial=await service.stream('321',req('bytes=5-'));
  assert.equal(partial.status,206);assert.equal(await partial.text(),'56789');assert.equal(partial.headers.get('content-range'),'bytes 5-9/10');assert.equal(partial.headers.get('accept-ranges'),'bytes');assert.equal(partial.headers.get('content-length'),'5');assert.equal(partial.headers.get('set-cookie'),null);assert.equal(seen[1].headers.Range,'bytes=5-');assert.equal(lookups,1);
  const head=await service.stream('321',req('bytes=5-','HEAD'));assert.equal(head.status,206);assert.equal(await head.text(),'');
  const invalid=await service.stream('321',req('bytes=100-'));assert.equal(invalid.status,416);assert.equal(invalid.headers.get('content-range'),'bytes */10');
  const before=seen.length;assert.equal((await service.stream('321',req('bytes=-'))).status,416);assert.equal(seen.length,before);
  expire=true;assert.equal((await service.stream('321',req('bytes=5-'))).status,206);assert.equal(lookups,2);
  await handler('netease:logout')(event);assert.equal((await service.stream('321',req('bytes=5-'))).status,401);assert.match(await handler('netease:playback-error')(event,'321'),/登录/);
 }finally{electron.net.fetch=oldFetch;api.song_url_v1=oldUrl;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});


test('网易云元数据/定位并发取链合并；登出后迟到结果不发起 CDN 请求',async()=>{
 const oldFetch=electron.net.fetch,oldUrl=api.song_url_v1;let release,lookups=0,fetches=0;
 Module._load=function(request,parent,isMain){if(request==='@neteasecloudmusicapienhanced/api')return api;if(request==='@neteasecloudmusicapienhanced/api/util/xeapiKey')return {getXeapiPublicKey:async()=>{throw Error('offline')}};return original.apply(this,arguments);};
 try{
  const service=createNetease(root,'file:///app');await handler('netease:login-captcha')(event,'13800000000','123456');
  const pending=new Promise(resolve=>release=resolve);
  api.song_url_v1=async()=>{lookups++;await pending;return {body:{data:[{url:'https://m1.music.126.net/full.mp3'}]}};};
  electron.net.fetch=async()=>{fetches++;return new Response('must not fetch');};
  const first=service.stream('456',new Request('local-media://netease/456'));
  const seek=service.stream('456',new Request('local-media://netease/456',{headers:{Range:'bytes=500-'}}));
  await new Promise(resolve=>setImmediate(resolve));assert.equal(lookups,1);
  await handler('netease:logout')(event);release();
  assert.deepEqual((await Promise.all([first,seek])).map(response=>response.status),[401,401]);assert.equal(fetches,0);
 }finally{electron.net.fetch=oldFetch;api.song_url_v1=oldUrl;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});
test('NetEase quality retries only authorized representations of the same recording',async()=>{
 const oldFetch=electron.net.fetch,oldUrl=api.song_url_v1,requests=[];let fetches=0;
 Module._load=function(request){if(request==='@neteasecloudmusicapienhanced/api')return api;if(request==='@neteasecloudmusicapienhanced/api/util/xeapiKey')return {getXeapiPublicKey:async()=>{throw Error('offline')}};return original.apply(this,arguments);};
 try{
  api.song_url_v1=async args=>{requests.push([args.id,args.level,args.unblock]);return {body:{data:[{id:876543,level:args.level,url:'https://m1.music.126.net/test',freeTrialInfo:args.level==='lossless'?{}:null}]}};};
  electron.net.fetch=async()=>{fetches++;return new Response('media',{headers:{'Cache-Control':'no-store'}});};
  const service=createNetease(root,'file:///app');await handler('netease:login-captcha')(event,'13800000000','123456');
  const get=(params,method='GET')=>service.stream('876543',new Request('local-media://netease/876543?'+params,{method}));
  assert.equal((await get('quality=lossless')).status,200);
  assert.equal((await get('quality=lossless&probe=quality','HEAD')).headers.get('X-Audio-Quality'),'high');
  assert.equal(fetches,1);
  assert.equal((await get('quality=standard')).status,200);
  assert.deepEqual(requests,[['876543','lossless','false'],['876543','exhigh','false'],['876543','standard','false']]);
  await handler('netease:logout')(event);
  assert.equal((await get('quality=standard&probe=quality','HEAD')).status,401);
 }finally{electron.net.fetch=oldFetch;api.song_url_v1=oldUrl;Module._load=original;rmSync(path.join(root,'netease-session.enc'),{force:true});}
});
