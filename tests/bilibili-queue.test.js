import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {BilibiliQueue} from '../dist/browser/desktop/online/bilibili-queue.js';
const require=createRequire(import.meta.url);
const {parseBilibiliQueue,sourceFor,readQueueScript,locationSource}=require('../src/main/online/bilibili-queue.cjs');
const bvid='BV1VV4y1U7Kn',seed=sourceFor(bvid,1,'old');
const pages=[{page:1,part:'P1 初识电脑',cid:1148327463,duration:659},{page:2,part:'P2 鼠标基础使用',cid:1148329565,duration:875},{page:3,part:'P3 windows操作系统（上）',cid:1150147330,duration:760}]; // observed public metadata
test('official page data selects all parts in order and preserves the explicitly clicked P',()=>{
 const raw=vm.runInNewContext(readQueueScript,{window:{__INITIAL_STATE__:{videoData:{bvid,title:'测试视频',pages:[pages[2],pages[0],pages[1]],secret:'not-exported'}}},location:{pathname:'/video/'+bvid+'/'}});assert.equal(raw.secret,undefined);
 const rows=parseBilibiliQueue(raw,sourceFor(bvid,2,'p2'));assert.deepEqual(rows.map(x=>x.part),[1,2,3]);assert.equal(rows[1].cid,pages[1].cid);assert.equal(rows[1].title,pages[1].part);assert.match(rows[1].url,/p=2$/);
 assert.deepEqual(parseBilibiliQueue({...raw,bvid:'BV1xx411c7mD'},seed),[]);
 assert.equal(locationSource('https://www.bilibili.com.evil/video/'+bvid+'/?p=2'),null);
});
test('season includes exact declared parts across BVs, rejects ambiguous or malicious episodes',()=>{
 const other='BV1xx411c7mD';
 const data={bvid,pages,episodes:[{bvid,cid:pages[0].cid,title:'第一集',pages},{bvid:other,cid:10010,title:'第二集',videos:1},{bvid:'malicious',videos:1},{bvid:'BV1B7411m7LV',cid:9,videos:2}]};
 const rows=parseBilibiliQueue(data,seed);assert.deepEqual(rows.map(x=>x.key),[seed.key,'bilibili:'+other+':1']);
 assert.equal(rows[1].title,'第二集');
 assert.deepEqual(parseBilibiliQueue({...data,episodes:[{bvid:other,videos:1,title:'其他'}]},seed).map(x=>x.part),[1,2,3]);
});
test('queue isolates old events, supports selecting and auto advancing once, and stops at end',()=>{
 const q=new BilibiliQueue();q.reset(seed);
 const rows=parseBilibiliQueue({bvid,pages},seed);assert.equal(q.update(seed.key,rows),true);
 assert.equal(q.canStep(-1),false);assert.equal(q.canStep(1),true);
 const ended=key=>({active:true,key,ready:true,ended:true,paused:true,position:659,duration:659});
 assert.equal(q.ended(ended(rows[0].key)),undefined);q.ended({...ended(rows[0].key),ended:false,paused:false,position:10});
 assert.equal(q.ended(ended(rows[0].key)).key,rows[1].key);
 assert.equal(q.ended(ended(rows[0].key)),undefined);
 assert.equal(q.ended({...ended(rows[1].key),ready:false}),undefined);
 assert.equal(q.ended(ended(rows[1].key)),undefined);q.ended({...ended(rows[1].key),ended:false,paused:false,position:10});
 assert.equal(q.ended(ended(rows[1].key)).key,rows[2].key);
 assert.equal(q.canStep(1),false);assert.equal(q.ended(ended(rows[2].key)),undefined);
 assert.equal(q.step(-1).key,rows[1].key);assert.equal(q.select('missing'),undefined);
 q.reset();assert.equal(q.entries.length,0);assert.equal(q.update(seed.key,rows),false);
});
