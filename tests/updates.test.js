import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,rm,writeFile,readdir} from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
const require=createRequire(import.meta.url);const {createUpdateService,newer}=require('../src/main/updates/update-service.cjs');
const bytes=Buffer.from('MZ update fixture'),name='Yorushika-0.1.5-setup.exe',url='https://github.com/Asuka-deer715/yorushika-player/releases/download/v0.1.5/'+name;
const release=()=>({tag_name:'v0.1.5',prerelease:false,draft:false,body:'更新说明',assets:[{name,size:bytes.length,digest:'sha256:'+crypto.createHash('sha256').update(bytes).digest('hex'),browser_download_url:url}]});
async function fixture(overrides={}){const directory=await mkdtemp(path.resolve('.runtime/update-test-'));let installed=0;const states=[];const service=createUpdateService({directory,currentVersion:'0.1.4',install:async()=>{installed++},onState:s=>states.push(s),fetch:async(u,opts)=>{assert.equal(opts.credentials,'omit');return u.includes('api.github.com')?Response.json([release()]):new Response(bytes,{headers:{'content-length':String(bytes.length)}})},...overrides});return {service,directory,states,installed:()=>installed,cleanup:()=>rm(directory,{recursive:true,force:true})};}
test('版本比较区分数字/RC/稳定版，不降级；通道过滤草稿与预发布',async()=>{
 assert.ok(newer('v0.1.10','0.1.9'));assert.ok(newer('0.1.5','0.1.5-rc.2'));assert.ok(newer('0.1.5-rc.10','0.1.5-rc.2'));assert.ok(!newer('0.1.5-rc.1','0.1.5'));assert.ok(!newer('../evil','0.1.4'));
 const f=await fixture({fetch:async()=>Response.json([{...release(),prerelease:true}])});try{assert.equal((await f.service.check('stable')).status,'idle');assert.equal((await f.service.check('preview')).status,'available');await assert.rejects(f.service.check('evil'));}finally{await f.cleanup();}
});
test('固定仓库元数据→流式下载/进度/哈希→显式安装；落盘被改动不能执行',async()=>{
 const f=await fixture();try{await assert.rejects(f.service.install());assert.equal((await f.service.check()).version,'0.1.5');assert.equal((await f.service.download()).status,'ready');assert.ok(f.states.some(s=>s.status==='downloading'));assert.equal(f.installed(),0);await f.service.install();assert.equal(f.installed(),1);await writeFile(path.join(f.directory,name),'MZ tampered');await assert.rejects(f.service.install(),/校验/);assert.equal(f.installed(),1);}finally{await f.cleanup();}
});
test('拒绝跨仓库/超大/无digest元数据，禁止恶意重定向和损坏文件',async()=>{
 for(const patch of [{browser_download_url:'https://evil.invalid/setup.exe'},{size:500*1024*1024},{digest:null}]){const r=release();Object.assign(r.assets[0],patch);const f=await fixture({fetch:async()=>Response.json([r])});try{assert.equal((await f.service.check()).status,'idle');}finally{await f.cleanup();}}
 for(const response of [()=>new Response(null,{status:302,headers:{location:'https://evil.invalid/a.exe'}}),()=>new Response('broken')]){const f=await fixture({fetch:async u=>u.includes('api.github.com')?Response.json([release()]):response()});try{await f.service.check();assert.equal((await f.service.download()).status,'error');assert.equal(f.installed(),0);assert.equal((await readdir(f.directory)).length,0);}finally{await f.cleanup();}}
});
test('下载取消结束在途请求并清理临时文件，不触碰用户数据库',async()=>{
 let started;const begun=new Promise(r=>started=r);const f=await fixture({fetch:async(u,o)=>{if(u.includes('api.github.com'))return Response.json([release()]);started();return new Promise((_resolve,reject)=>o.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));}});
 try{await f.service.check();const work=f.service.download();await begun;assert.equal((await f.service.cancel()).status,'available');await work;assert.equal((await readdir(f.directory)).length,0);}finally{await f.cleanup();}
});
test('匿名API限流后同仓库公开feed/资产digest和HEAD大小仍可检查并下载',async()=>{
 const digest=release().assets[0].digest;const f=await fixture({fetch:async(u,o)=>u.includes('api.github.com')?new Response(null,{status:403}):u.endsWith('.atom')?new Response(`<feed><entry><link href="https://github.com/Asuka-deer715/yorushika-player/releases/tag/v0.1.5"/><content>说明</content></entry></feed>`):u.includes('expanded_assets')?new Response(`<li><a href="/Asuka-deer715/yorushika-player/releases/download/v0.1.5/${name}">安装包</a><span>${digest}</span></li>`):new Response(o.method==='HEAD'?null:bytes,{headers:{'content-length':String(bytes.length)}})});
 try{assert.equal((await f.service.check('preview')).status,'available');assert.equal((await f.service.download()).status,'ready');}finally{await f.cleanup();}
});
