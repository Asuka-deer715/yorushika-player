import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url);const Module=require('node:module');
test('catalog artwork survives restart without another network request',async()=>{const root=resolve('.runtime/tests');mkdirSync(root,{recursive:true});const dir=mkdtempSync(join(root,'artwork-'));const handlers=new Map();let requests=0;const original=Module._load;Module._load=function(name,...args){if(name==='electron')return {ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},net:{fetch:async()=>{requests++;return new Response(Buffer.from('image-bytes'),{headers:{'content-type':'image/jpg'}})}}};return original.call(this,name,...args)};let register;try{register=require('../src/main/catalog/catalog-cover-cache.cjs').registerCatalogCoverCache;}finally{Module._load=original;}const frame={url:'file:///app'};const event={senderFrame:frame,sender:{mainFrame:frame}};try{register(dir,frame.url);assert.equal(await handlers.get('catalog-cover:get')(event,'release'),'');const saved=await handlers.get('catalog-cover:save')(event,'release','https://p1.music.126.net/image');assert.match(saved,/^data:image\/jpeg;base64,/);handlers.clear();register(dir,frame.url);assert.equal(await handlers.get('catalog-cover:get')(event,'release'),saved);assert.equal(requests,1);await assert.rejects(handlers.get('catalog-cover:save')(event,'release','https://example.com/image'));
 const {verifiedReleaseCovers} = await import('../dist/browser/desktop/catalog/verified-release-covers.js');
 const save = handlers.get('catalog-cover:save');
 for (const [id,url] of Object.entries(verifiedReleaseCovers)) {
  assert.equal(await save(event,id,url),saved,id);
 }
 const count=requests;
 for (const url of ['https://is1-ssl.mzstatic.com/other','https://yorushika.com/news/detail/5/',
   'https://yorushika.com.example.com/static2/prod/public/yorushika/contents/information/00000000000000000000000000000000.png']) {
  await assert.rejects(save(event,'wrong',url));
 }
 assert.equal(requests,count);
}finally{rmSync(dir,{recursive:true,force:true});}});
