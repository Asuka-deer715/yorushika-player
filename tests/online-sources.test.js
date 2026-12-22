import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {parseSource}=require('../dist/shared/online-sources.js');
const {OnlineSourceStore}=require('../dist/main/online/online-source-store.js');
test('platform links normalize only allowed song and video destinations',()=>{
 assert.equal(parseSource('https://music.163.com/#/song?id=123&foo=bar').remoteId,'123');
 assert.equal(parseSource('https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV').platform,'qq');
 assert.equal(parseSource('https://www.bilibili.com/video/BV1B7411m7LV?p=2').part,2);
 assert.equal(parseSource('BV1B7411m7LV').platform,'bilibili');
 for(const input of ['javascript:alert(1)','https://music.163.com.evil.test/song?id=1','https://user@music.163.com/song?id=1','https://music.163.com/playlist?id=1','https://www.bilibili.com/video/BV1B7411m7LV?p=-1','https://b23.tv/abc'])assert.throws(()=>parseSource(input));
});
test('source store deduplicates normalized links without modifying local music',()=>{
 const store=new OnlineSourceStore(':memory:');
 try{store.add('BV1B7411m7LV','first');store.add('https://www.bilibili.com/video/BV1B7411m7LV','second');assert.equal(store.list().length,1);assert.equal(store.list()[0].title,'second');store.remove(store.list()[0].key);assert.deepEqual(store.list(),[]);}finally{store.close();}
});

test('rename saved online links, keeping URL, key, metadata, category and other parts intact',()=>{
 const store=new OnlineSourceStore(':memory:');try{
 const a=parseSource('https://www.bilibili.com/video/BV1B7411m7LV?p=1'),b=parseSource('https://www.bilibili.com/video/BV1B7411m7LV?p=2');
 store.add(a.url,'first');store.add(b.url,'second');
 store.rememberBilibiliQueue([{...a,title:'real MV',cid:42,duration:58},{...b,title:'another part'}]);
 store.setBilibiliCategory(a.key,'live');
 const rows=store.rename(a.key,'  A new name  ');
 assert.equal(rows.find(s=>s.key===a.key).title,'A new name');
 assert.equal(store.get(a.key).url,a.url);
 store.rememberBilibili({...a,title:'updated real MV',cid:42,duration:58});
 const entry=store.bilibiliLibrary().find(s=>s.source.key===a.key);
 assert.equal(entry.customTitle,'A new name');assert.equal(entry.source.title,'updated real MV');assert.equal(entry.source.cid,42);assert.equal(entry.category,'live');
 assert.equal(store.get(b.key).title,'second');assert.equal(store.bilibiliLibrary().find(s=>s.source.key===b.key).customTitle,undefined);
 assert.throws(()=>store.rename(a.key,' '));assert.throws(()=>store.rename(a.key,'x'.repeat(201)));assert.throws(()=>store.rename('missing','x'));
 store.add('https://music.163.com/song?id=123','old');const song=store.list().find(s=>s.platform==='netease');store.rename(song.key,'new');assert.equal(store.get(song.key).title,'new');assert.equal(store.get(song.key).url,song.url);
 }finally{store.close();}
});
