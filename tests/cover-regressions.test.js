import test from 'node:test';
import assert from 'node:assert/strict';

test('官方缓存图片无需 fetch(data:) 即可转换 Blob 供画廊收藏', async()=>{
 const {cachedGalleryBlob}=await import('../dist/browser/desktop/gallery/gallery-image-blob.js');
 const previous=globalThis.fetch;globalThis.fetch=()=>{throw Error('CSP blocks fetch(data:)')};
 try{const blob=cachedGalleryBlob('data:image/png;base64,AQID');assert.equal(blob.type,'image/png');assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())],[1,2,3]);assert.throws(()=>cachedGalleryBlob('data:text/html;base64,AQID'));}finally{globalThis.fetch=previous;}
});

test('QQ 专辑封面传入播放缓存，平台相同曲目编号互不串图',async()=>{
 const {rememberOnlineTracks,onlineCover}=await import('../dist/browser/desktop/online/online-cover.js');
 const old=globalThis.window;const saves=[];
 globalThis.window={catalogCoverCache:{get:async()=>'',save:async(key,url)=>{saves.push([key,url]);return 'data:image/png;base64,AQID';}}};
 try{
  rememberOnlineTracks([{id:'42',title:'春泥棒',artist:'ヨルシカ',cover:'https://y.gtimg.cn/cover.jpg'}],'qq');
  rememberOnlineTracks([{id:'42',title:'春泥棒',artist:'ヨルシカ',cover:'https://p1.music.126.net/other.jpg'}],'netease');
  const api={searchPlatformLyrics:async()=>{throw Error('known metadata must not re-search')}};
  assert.match(await onlineCover(api,'42','ヨルシカ - 春泥棒','qq'),/^data:/);
  assert.match(await onlineCover(api,'42','ヨルシカ - 春泥棒','netease'),/^data:/);
  assert.deepEqual(saves.map(x=>x[1]),['https://y.gtimg.cn/cover.jpg','https://p1.music.126.net/other.jpg']);
 }finally{globalThis.window=old;}
});

test('QQ 无预载元数据时按当前曲目 ID 补查封面',async()=>{
 const {onlineCover}=await import('../dist/browser/desktop/online/online-cover.js');const old=globalThis.window;
 globalThis.window={catalogCoverCache:{get:async()=>'',save:async(_key,url)=>url},platformAccounts:{search:async(platform,query)=>{assert.equal(platform,'qq');assert.match(query,/春泥棒/);return [{id:'missing-meta',title:'春泥棒',artist:'ヨルシカ',cover:'https://y.gtimg.cn/right.jpg'},{id:'wrong',title:'春泥棒',artist:'other',cover:'https://y.gtimg.cn/wrong.jpg'}];}}};
 try{assert.equal(await onlineCover({},'missing-meta','ヨルシカ - 春泥棒','qq'),'https://y.gtimg.cn/right.jpg');}finally{globalThis.window=old;}
});

test('Silence 官网不可达时核对独立歌名、专辑与 n-buna 合作歌手，拒绝同名错误歌手',async()=>{
 const {releases}=await import('../dist/browser/desktop/catalog/catalog-data.js');const {releaseCover}=await import('../dist/browser/desktop/catalog/catalog-artwork.js');const old=globalThis.window;
 const attempted=[];
 globalThis.window={catalogCoverCache:{get:async()=>'',save:async(key,url)=>{
  if (new URL(url).hostname==='s3-aop.plusmember.jp') {
    attempted.push(key);
    throw new Error('Official artwork unavailable');
  }
  return url;
 }}};
 const api={searchPlatformLyrics:async(_p,title,artist)=>{assert.equal(title,'Silence');assert.equal(artist,'n-buna');return [{id:'1',title:'Silence',album:'Silence',artist:'other',cover:'https://p1.music.126.net/wrong.jpg'},{id:'2',title:'Silence (feat. Sarah Furukawa)',album:'Silence',artist:'n-buna / Sarah Furukawa',cover:'https://p1.music.126.net/right.jpg'}]}};
 try{
  const items=releases.filter(x=>x.name==='Silence feat. Sarah Furukawa');
  assert.equal(items.length,2);
  for(const item of items)assert.equal(await releaseCover(api,item),'https://p1.music.126.net/right.jpg');
  assert.deepEqual(attempted,items.map(i=>i.id));
 }finally{globalThis.window=old;}
});
