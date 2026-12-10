import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {createMediaFetch}=createRequire(import.meta.url)('../src/main/online/media-fetch.cjs');
test('CDN Chromium建连关闭后Node原样传递Range/HEAD，只重试一次且不发送浏览器Cookie',async()=>{
 const signal=new AbortController().signal;let calls=0;
 const fetch=createMediaFetch(async()=>{throw Error('net::ERR_CONNECTION_CLOSED')},async(url,opts)=>{calls++;assert.equal(url,'https://isure.stream.qqmusic.qq.com/451.mp3');assert.equal(opts.headers.Range,'bytes=123-');assert.equal(opts.signal,signal);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'manual');return new Response(null,{status:206,headers:{'Content-Range':'bytes 123-200/201'}})});
 const r=await fetch('https://isure.stream.qqmusic.qq.com/451.mp3',{method:'HEAD',headers:{Range:'bytes=123-'},signal});assert.equal(r.status,206);assert.equal(calls,1);
});
test('HTTP权限拒绝不换网络重试、取消不重试、POST不重试、双栈失败保留失败',async()=>{
 const never=()=>assert.fail('不应重试');assert.equal((await createMediaFetch(async()=>new Response(null,{status:403}),never)('url')).status,403);
 const aborted=AbortSignal.abort();await assert.rejects(createMediaFetch(async()=>{throw Error('aborted')},never)('url',{signal:aborted}),/aborted/);
 await assert.rejects(createMediaFetch(async()=>{throw Error('post')},never)('url',{method:'POST'}),/post/);
 let calls=0;await assert.rejects(createMediaFetch(async()=>{throw Error('chromium')},async()=>{calls++;throw Error('node')})('url'),/node/);assert.equal(calls,1);
});
