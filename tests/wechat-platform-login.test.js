import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import path from 'node:path';
const require=createRequire(import.meta.url), Module=require('node:module');
const originalLoad=Module._load;
const {parseWechatPoll,wechatQr}=require('../src/main/online/wechat-login.cjs');

test('微信轮询只解析数据，不执行返回脚本；二维码限制格式',()=>{
  assert.deepEqual(parseWechatPoll("window.wx_errcode=405;window.wx_code='safe_code';"),{status:405,code:'safe_code'});
  assert.deepEqual(parseWechatPoll({wx_errcode:404}),{status:404,code:''});
  assert.equal(parseWechatPoll("window.wx_errcode=405;window.wx_code='evil;code';").code,'');
  assert.match(wechatQr({uuid:'abc=',qrcode:{qrcodebase64:'/9j/AA=='}}).image,/^data:image\/jpeg;base64,/);
  assert.throws(()=>wechatQr({uuid:'../bad',qrcode:{qrcodebase64:'/9j/AA=='}}));
});

test('两平台微信登录仅返回二维码和状态，凭据加密并拒绝取消后的迟到授权',async()=>{
  const handlers=new Map(),calls=[];let status=408, blocked,finish;
  const electron={ipcMain:{handle:(n,f)=>handlers.set(n,f)},safeStorage:{isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('enc:'+s),decryptString:b=>b.toString().slice(4)}};
  const kugou={
    login_wx_create:async()=>({body:{uuid:'wx-uuid=',qrcode:{qrcodebase64:'/9j/AA=='}}}),
    login_wx_check:async()=>blocked ? new Promise(r=>{finish=r;}) : ({body:{wx_errcode:status,wx_code:status===405?'wx-auth-code':undefined}}),
    login_openplat:async p=>{calls.push(p.code);return {body:{status:1,data:{token:'private-kugou-token',userid:123}}};},
  };
  const qq={handleRequest:async request=>{const u=new URL(request.url);if(u.pathname==='/login/qr/key'){calls.push(u.searchParams.get('channel'));return Response.json({data:{unikey:'qq-key'}});}if(u.pathname==='/login/qr/create')return Response.json({data:{qrimg:'data:image/png;base64,QQ=='}});if(u.pathname==='/login/qr/check')return new Response(JSON.stringify({code:803}),{headers:{'set-cookie':'qqmusic_session=private-qq-session; Path=/'}});return Response.json({});}};
  const base=path.resolve('.runtime');mkdirSync(base,{recursive:true});const root=mkdtempSync(path.join(base,'wechat-login-'));
  const frame={url:'file:///app'}, event={senderFrame:frame,sender:{mainFrame:frame}};
  Module._load=function(request){if(request==='electron')return electron;if(request==='kugoumusicapi')return kugou;if(request==='@yakult-green-tea/qq-music-api/serverless')return qq;return originalLoad.apply(this,arguments);};
  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    require('../src/main/online/platform-accounts.cjs').registerAccounts(root,'file:///app');
    const qr=handlers.get('platform:qr'),poll=handlers.get('platform:poll'),cancel=handlers.get('platform:cancel-qr');
    assert.equal(await qr(event,'qq','wechat'),'data:image/png;base64,QQ==');
    assert.equal(await poll(event,'qq'),803);assert.ok(calls.includes('wechat'));
    assert.match((await qr(event,'kugou','wechat')),/^data:image\/jpeg;base64,/);
    assert.equal(await poll(event,'kugou'),801);status=404;assert.equal(await poll(event,'kugou'),802);
    status=403;assert.equal(await poll(event,'kugou'),804);
    await qr(event,'kugou','wechat');status=405;assert.equal(await poll(event,'kugou'),803);assert.deepEqual(calls.slice(-1),['wx-auth-code']);
    assert.match(readFileSync(path.join(root,'platform-accounts.enc'),'utf8'),/^enc:/);
    await qr(event,'kugou','wechat');blocked=true;const pending=poll(event,'kugou');await Promise.resolve();
    await cancel(event,'kugou');finish({body:{wx_errcode:405,wx_code:'late-code'}});
    await assert.rejects(pending);assert.ok(!calls.includes('late-code'));
    await assert.rejects(qr(event,'qq','invalid'));
    assert.throws(()=>cancel({senderFrame:{url:'https://evil'},sender:{mainFrame:frame}},'qq'));
  } finally {Module._load=originalLoad;rmSync(root,{recursive:true,force:true});}
});
