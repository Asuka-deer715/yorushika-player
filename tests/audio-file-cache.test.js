import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm,readdir,mkdir} from 'node:fs/promises';
import path from 'node:path';
const {createAudioFileCache}=createRequire(import.meta.url)('../src/main/online/audio-file-cache.cjs');

async function fixture(run) {
 await mkdir(path.resolve('.runtime'), {recursive:true});
 const dir=await mkdtemp(path.resolve('.runtime/audio-cache-test-'));
 const caches=[];
 const make=(network,options)=>{const cache=createAudioFileCache(network,dir,options);caches.push(cache);return cache;};
 try{await run(dir,make);}
 finally{
  await Promise.all(caches.map(cache=>cache.waitForIdle()));
  // Windows may briefly retain a read handle after consuming the stream.
  await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50});
 }
}

test('完整音频落盘后跨实例Range/HEAD复用；不同文件不串缓存，权限失败不缓存',async()=>fixture(async(dir,make)=>{
 let count=0;
 const network=async()=>{count++;return new Response('0123456789',{headers:{'content-type':'audio/mpeg','content-length':'10'}})};
 const fetch=make(network);assert.equal(await(await fetch('https://cdn/file')).text(),'0123456789');
 await fetch.waitForIdle();
 assert.equal((await readdir(dir)).filter(n=>n.endsWith('.json')).length,1);
 const reload=make(network);const range=await reload('https://cdn/file',{headers:{Range:'bytes=5-'}});
 assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 5-9/10');assert.equal(await range.text(),'56789');assert.equal(count,1);
 assert.equal((await reload('https://cdn/file',{method:'HEAD'})).headers.get('content-length'),'10');assert.equal(count,1);
 assert.equal(await(await reload('https://cdn/other')).text(),'0123456789');assert.equal(count,2);
 await reload.waitForIdle();
 const files=await readdir(dir);
 assert.equal(files.filter(n=>n.endsWith('.bin')).length,2);
 assert.equal(files.filter(n=>n.endsWith('.json')).length,2);
 assert.equal(files.some(n=>n.endsWith('.part')),false);
 const denied=make(async()=>new Response(null,{status:403}));assert.equal((await denied('https://cdn/denied')).status,403);
 await denied.waitForIdle();assert.deepEqual((await readdir(dir)).sort(),files.sort());
}));

test('非完整Range和中断流不登记整曲缓存，取消请求不使用缓存',async()=>fixture(async(dir,make)=>{
 let calls=0;
 const fetch=make(async()=>{calls++;return new Response('56789',{status:206,headers:{'content-range':'bytes 5-9/10','content-length':'5'}})});
 await(await fetch('https://cdn/partial')).text();await(await fetch('https://cdn/partial')).text();assert.equal(calls,2);assert.equal((await readdir(dir)).length,0);
 await assert.rejects(fetch('https://cdn/partial',{signal:AbortSignal.abort()}));
}));

test('waitForIdle 等待后台写入而非固定延时，截断后清理临时文件',async()=>fixture(async(dir,make)=>{
 let controller;
 const stream=new ReadableStream({start(c){controller=c;}});
 const fetch=make(async()=>new Response(stream,{headers:{'content-type':'audio/mpeg','content-length':'10'}}));
 const response=await fetch('https://cdn/truncated');
 let idle=false;
 const waiting=fetch.waitForIdle().then(()=>{idle=true;});
 try{
  controller.enqueue(new TextEncoder().encode('12345'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(idle,false);
 }finally{controller.close();}
 assert.equal(await response.text(),'12345');
 await waiting;
 assert.deepEqual(await readdir(dir),[]);
}));
