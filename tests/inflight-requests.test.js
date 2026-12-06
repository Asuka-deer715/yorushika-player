import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {InFlightRequests,withinDeadline}=require('../src/main/online/inflight-requests.cjs');
test('并发读只执行一次；失败可重试；旧请求结束不清掉新会话请求',async()=>{
  const cache=new InFlightRequests();let releaseOld,releaseNew,calls=0;
  const old=cache.run('qq',()=>{calls++;return new Promise(resolve=>releaseOld=resolve);});
  assert.equal(cache.run('qq',()=>{throw Error('duplicate');}),old);
  await Promise.resolve();cache.clear('qq');
  const next=cache.run('qq',()=>{calls++;return new Promise(resolve=>releaseNew=resolve);});
  await Promise.resolve();releaseOld('old');await old;
  assert.equal(cache.run('qq',()=>{}),next);releaseNew('new');assert.equal(await next,'new');assert.equal(calls,2);
  await assert.rejects(cache.run('qq',()=>{throw Error('offline');}));
  assert.equal(await cache.run('qq',()=>42),42);
});
test('平台请求有等待上限，超时可读且正常响应不会等待定时器',async()=>{
  await assert.rejects(withinDeadline(new Promise(()=>{}),5),/超时/);
  assert.equal(await withinDeadline(Promise.resolve(42),1000),42);
});
