import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {classifyBilibiliVideo} from '../dist/browser/desktop/online/bilibili-classification.js';
const require=createRequire(import.meta.url);
const {OnlineSourceStore}=require('../dist/main/online/online-source-store.js');
const {CollectionStore}=require('../dist/main/collection/collection-store.js');
const {parseSource}=require('../dist/shared/online-sources.js');
const source=(title,part=1)=>({...parseSource('https://www.bilibili.com/video/BV1bA411N7Uk?p='+part),title});
test('真实B站标题严格匹配歌名并区分Live/MV，非音乐内容待分类',()=>{
 const live=classifyBilibiliVideo(source('〖ヨルシカ/夜鹿〗真人Live「春泥棒」'),[]);
 assert.equal(live.category,'live');assert.equal(live.match?.title,'春泥棒');
 const official=classifyBilibiliVideo(source('ヨルシカ - 春泥棒（OFFICIAL VIDEO）'),[]);
 assert.equal(official.category,'official');assert.equal(official.match?.title,'春泥棒');
 const tutorial=classifyBilibiliVideo(source('P1 初识电脑'),[]);assert.equal(tutorial.category,'unclassified');assert.equal(tutorial.match,undefined);
 const cover=classifyBilibiliVideo(source('ヨルシカ - 春泥棒 翻唱版本'),[]);assert.equal(cover.category,'unclassified');assert.equal(cover.match,undefined);
 const ambiguous=classifyBilibiliVideo(source('声'),[]);assert.equal(ambiguous.category,'unclassified');assert.equal(ambiguous.match,undefined);
});
test('本地唯一同曲关联，匹配不把用户其他版本混作同一首',()=>{
 const records=[{id:'local-song-1',kind:'audio',name:'ヨルシカ - 春泥棒',url:'',missing:false},{id:'local-live',kind:'audio',name:'ヨルシカ - 春泥棒 (LIVE)',url:'',missing:false}];
 const result=classifyBilibiliVideo(source('ヨルシカ - 春泥棒（OFFICIAL VIDEO）'),records);assert.equal(result.match?.audioId,'local-song-1');
});
test('真实SQLite保存B站分P元数据及分类；手动覆盖后不被自动重写',()=>{
 const store=new OnlineSourceStore(':memory:');try{
 const a=source('春泥棒 MV'),b=source('春泥棒 LIVE',2);
 store.rememberBilibiliQueue([a,b]);assert.equal(store.bilibiliLibrary().length,2);
 assert.equal(store.get(b.key).part,2);
 store.classifyBilibili([{key:a.key,category:'official',match:{title:'春泥棒',artist:'ヨルシカ'}},{key:b.key,category:'live'}]);
 store.setBilibiliCategory(a.key,'live');store.classifyBilibili([{key:a.key,category:'official'}]);
 const row=store.bilibiliLibrary().find(x=>x.source.key===a.key);assert.equal(row.manual,true);assert.equal(row.category,'live');assert.equal(row.match.title,'春泥棒');
 store.add(a.url,'custom');assert.equal(store.bilibiliLibrary().find(x=>x.source.key===a.key).source.title,a.title);
 }finally{store.close()}
});
test('B站各分P歌词及偏移写入独立在线表，不覆盖其他平台原歌词',()=>{
 const store=new CollectionStore(':memory:');try{
 const a=source('P1'),b=source('P2',2);store.saveLyrics(a.key,'original',[{time:1,text:'A'}]);store.saveLyrics(b.key,'original',[{time:2,text:'B'}]);store.saveLyrics('qq:test','original',[{time:3,text:'C'}]);store.setOffset(a.key,2000);
 assert.equal(store.lyrics(a.key).tracks.original[0].text,'A');assert.equal(store.lyrics(a.key).offset,2000);
 assert.equal(store.lyrics(b.key).tracks.original[0].text,'B');assert.equal(store.lyrics(b.key).offset,0);assert.equal(store.lyrics('qq:test').tracks.original[0].text,'C');
 }finally{store.close()}
});