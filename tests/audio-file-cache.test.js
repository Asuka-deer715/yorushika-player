import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,rm,readdir,mkdir} from 'node:fs/promises';import path from 'node:path';
const {createAudioFileCache}=createRequire(import.meta.url)('../src/main/online/audio-file-cache.cjs');
test('完整音频落盘后跨实例Range/HEAD复用；不同文件不串缓存，权限失败不缓存',async()=>{
 await mkdir(path.resolve('.runtime'), {recursive:true});
 const dir=await mkdtemp(path.resolve('.runtime/audio-cache-test-'));let count=0;
 const network=async()=>{count++;return new Response('0123456789',{headers:{'content-type':'audio/mpeg','content-length':'10'}})};
 try{
  const fetch=createAudioFileCache(network,dir);assert.equal(await(await fetch('https://cdn/file')).text(),'0123456789');
  for(let i=0;i<100&&!(await readdir(dir)).some(n=>n.endsWith('.json'));i++)await new Promise(r=>setTimeout(r,10));
  const reload=createAudioFileCache(network,dir);const range=await reload('https://cdn/file',{headers:{Range:'bytes=5-'}});
  assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 5-9/10');assert.equal(await range.text(),'56789');assert.equal(count,1);
  assert.equal((await reload('https://cdn/file',{method:'HEAD'})).headers.get('content-length'),'10');assert.equal(count,1);
  await(await reload('https://cdn/other')).text();assert.equal(count,2);
  const denied=createAudioFileCache(async()=>new Response(null,{status:403}),dir);assert.equal((await denied('https://cdn/denied')).status,403);
 }finally{await new Promise(r=>setTimeout(r,50));await rm(dir,{recursive:true,force:true});}
});
test('非完整Range和中断流不登记整曲缓存，取消请求不使用缓存',async()=>{
 await mkdir(path.resolve('.runtime'), {recursive:true});
 const dir=await mkdtemp(path.resolve('.runtime/audio-cache-test-'));let calls=0;
 try{
 const fetch=createAudioFileCache(async()=>{calls++;return new Response('56789',{status:206,headers:{'content-range':'bytes 5-9/10','content-length':'5'}})},dir);
 await(await fetch('https://cdn/partial')).text();await(await fetch('https://cdn/partial')).text();assert.equal(calls,2);assert.equal((await readdir(dir)).length,0);
 await assert.rejects(fetch('https://cdn/partial',{signal:AbortSignal.abort()}));
 }finally{await rm(dir,{recursive:true,force:true});}
});
