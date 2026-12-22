import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import fonts from '../src/main/video-tool/room-afterglow-font.cjs';
const bytes=Buffer.from('fixed demo font payload');
const url='https://example.invalid/fixed';
const catalog={shippori:{url,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}};
test('optional room font is only fetched on install and can be reused offline',async t=>{
 const dir=await fs.mkdtemp(path.join(tmpdir(),'yoru-test-font-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 let downloads=0;
 const store=fonts.createRoomFonts(dir,async(u,opts)=>{
  assert.equal(u,url);assert.equal(opts.redirect,'error');downloads++;return new Response(bytes);
 },catalog);
 assert.equal(await store.get('shippori'),null);assert.equal(downloads,0);
 await assert.rejects(async()=>store.install('../foreign'),/字体/);
 const [a,b]=await Promise.all([store.install('shippori'),store.install('shippori')]);
 assert.deepEqual(a,bytes);assert.deepEqual(b,bytes);assert.equal(downloads,1);
 const reopened=fonts.createRoomFonts(dir,()=>{throw Error('offline');},catalog);
 assert.deepEqual(await reopened.get('shippori'),bytes);
});
test('short, oversized and wrong bytes do not replace requested font cache',async t=>{
 const dir=await fs.mkdtemp(path.join(tmpdir(),'yoru-test-font-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 for(const bad of [Buffer.alloc(bytes.length),Buffer.alloc(bytes.length+1),Buffer.alloc(bytes.length-1)]){
  const store=fonts.createRoomFonts(dir,async()=>new Response(bad),catalog);
  await assert.rejects(store.install('shippori'),/字体/);
  assert.equal(await store.get('shippori'),null);
 }
});
test('cancel is not committed and only the app main frame may trigger network',async t=>{
 const dir=await fs.mkdtemp(path.join(tmpdir(),'yoru-test-font-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const store=fonts.createRoomFonts(dir,async(_,opts)=>new Response(new ReadableStream({
  start(){setTimeout(()=>store.cancel('shippori'),4);},
 })),catalog);
 await assert.rejects(store.install('shippori'),{name:'AbortError'});
 assert.equal(await store.get('shippori'),null);
 const frame={url:'file:///app/index.html'},sender={mainFrame:frame},map=new Map();
 fonts.registerRoomFontIpc({ipcMain:{handle:(n,f)=>map.set(n,f)},entryUrl:frame.url,fonts:store});
 assert.throws(()=>map.get('room-afterglow-font:install')({sender,senderFrame:{...frame}},'shippori'),/不允许/);
});
test('domestic mirror list prefers China-accessible mirrors and falls back cleanly on error',async t=>{
 for(const id of ['shippori','yuji','wenkai']){
  const spec=fonts.declarations[id];
  assert.ok(Array.isArray(spec.urls)&&spec.urls.length>=2);
  assert.ok(spec.urls[0].startsWith('https://gh-proxy.com/'));
  assert.equal(spec.urls.at(-1),spec.url);
 }
 const dir=await fs.mkdtemp(path.join(tmpdir(),'yoru-test-font-mirror-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const seen=[];
 const mirrorCatalog={shippori:{
  url:'https://raw.example/font.ttf',
  urls:['https://mirror-a.example/font.ttf','https://mirror-b.example/font.ttf','https://raw.example/font.ttf'],
  bytes:bytes.length,
  sha256:createHash('sha256').update(bytes).digest('hex'),
 }};
 const store=fonts.createRoomFonts(dir,async(u)=>{
  seen.push(u);
  if(u.includes('mirror-a'))throw Error('timeout');
  if(u.includes('mirror-b'))return new Response(Buffer.alloc(bytes.length)); // 校验失败应继续回退
  return new Response(bytes);
 },mirrorCatalog);
 assert.deepEqual(await store.install('shippori'),bytes);
 assert.deepEqual(seen,['https://mirror-a.example/font.ttf','https://mirror-b.example/font.ttf','https://raw.example/font.ttf']);
});
