import test from 'node:test';import assert from 'node:assert/strict';
import {releaseCover} from '../dist/browser/desktop/catalog/catalog-artwork.js';
test('已核对官方发行封面直接保存，不依赖搜歌且不借用同名原版封面',async()=>{
 const old=globalThis.window;const saved=[];globalThis.window={catalogCoverCache:{get:async()=>'',save:async(id,url)=>{saved.push({id,url});return 'official-data'}}};
 try{for(const id of ['collab-n-kiken-remix','collab-n-dinosaur'])assert.equal(await releaseCover({searchPlatformLyrics:()=>assert.fail('不应搜索')},{id,name:'发行作品',tracks:[],category:'collab-n'}),'official-data');assert.match(saved[0].url,/creephyp/);assert.match(saved[1].url,/ldandk/);}finally{globalThis.window=old;}
});
test('网易云无封面时QQ同版本补图并保存，已有缓存不再搜索',async()=>{
 const old=globalThis.window;let searches=0,saves=0;
 globalThis.window={catalogCoverCache:{get:async id=>id==='cached-test'?'data:image/png;base64,AA==':'',save:async(_id,url)=>{saves++;assert.match(url,/y.gtimg.cn/);return 'saved-data'}},platformAccounts:{search:async()=>{searches++;return [{id:'ash',title:'ASH (n-buna from ヨルシカ Remix)',artist:'Nulbarich / Vaundy',cover:'https://y.gtimg.cn/ash.jpg',album:'ASH feat. Vaundy'}]}}};
 const api={searchPlatformLyrics:async()=>[]},release={id:'ash-test',name:'ASH feat. Vaundy (n-buna from ヨルシカ Remix)',tracks:['ASH feat. Vaundy (n-buna from ヨルシカ Remix)'],artist:'Nulbarich',category:'collab-n'};
 try{assert.equal(await releaseCover(api,release),'saved-data');assert.equal(searches,1);assert.equal(saves,1);assert.equal(await releaseCover(api,{...release,id:'cached-test'}),'data:image/png;base64,AA==');assert.equal(searches,1);}finally{globalThis.window=old;}
});
