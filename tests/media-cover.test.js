import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {existsSync,readFileSync} from 'node:fs';import vm from 'node:vm';
const require=createRequire(import.meta.url),{MediaCover}=require('../dist/main/collection/media-cover.js');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const image=()=>new Response(png,{headers:{'content-type':'image/png'}});
function store(){const data=new Map();return {cover:id=>data.get(id)??'',setCover:(id,url)=>data.set(id,url)}}
test('网易云jpg地址及JPEG响应头实际返回PNG时按字节存PNG，不误报无效图片',async()=>{
 const db=store(),api=new MediaCover(db,async()=>new Response(png,{headers:{'content-type':'image/jpg'}}));
 await api.set('qq:ABC','https://p1.music.126.net/cover.jpg');assert.equal(db.cover('qq:ABC'),`data:image/png;base64,${png.toString('base64')}`);
 const sampleJpeg=existsSync('src/renderer/yorushika-official-album.jpeg')?readFileSync('src/renderer/yorushika-official-album.jpeg'):Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0x01,0x01,0x00,0x00,0x01,0x00,0x01,0x00,0x00,0xff,0xd9]);
 const jpeg=Buffer.concat([sampleJpeg,Buffer.from([0,0])]);
 await new MediaCover(db,async()=>new Response(jpeg,{headers:{'content-type':'image/png'}})).set('local','https://p1.music.126.net/a.png');assert.match(db.cover('local'),/^data:image\/jpeg;/);
});

test('网易云封面先获取图片再保存本地DataURL，重读/重启服务无需再次访问远程',async()=>{
 const db=store();let calls=0;const api=new MediaCover(db,async(url,options)=>{calls++;assert.equal(url,'https://p2.music.126.net/a.jpg');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');return image()});
 await api.set('qq:ABC','http://p2.music.126.net/a.jpg');assert.match(db.cover('qq:ABC'),/^data:image\/png;base64,/);assert.equal(await api.get('qq:ABC'),db.cover('qq:ABC'));assert.equal(calls,1);
 const restart=new MediaCover(db,()=>assert.fail());assert.equal(await restart.get('qq:ABC'),db.cover('qq:ABC'));
});
test('旧URL懒迁移、失败不覆盖原封面；格式/大小/域名/重定向拒绝',async()=>{
 const db=store();db.setCover('local','https://p1.music.126.net/old');const good=new MediaCover(db,async()=>image());assert.match(await good.get('local'),/^data:/);
 const previous=db.cover('local');for(const response of [()=>new Response(null,{status:403}),()=>new Response('<html>',{headers:{'content-type':'image/png'}}),()=>new Response(png,{headers:{'content-type':'image/png','content-length':'9000000'}})]){
  await assert.rejects(new MediaCover(db,async()=>response()).set('local','https://p1.music.126.net/bad'));assert.equal(db.cover('local'),previous);
 }
 for(const url of ['https://evil.test/a','https://p1.music.126.net.evil/a','https://user:pass@p1.music.126.net/a','file:///C:/secret'])await assert.rejects(good.set('local',url));
 db.setCover('legacy','https://p1.music.126.net/offline');assert.equal(await new MediaCover(db,async()=>{throw Error('offline')}).get('legacy'),'');assert.ok(db.cover('legacy').startsWith('https:'));
});
test('同曲新应用完成后，旧URL读取和旧应用迟到均不能覆盖新封面',async()=>{
 const db=store();let resolveOld;const api=new MediaCover(db,async url=>url.includes('old')?new Promise(r=>resolveOld=r):image());
 db.setCover('track','https://p1.music.126.net/old');const reading=api.get('track');await api.set('track','https://p1.music.126.net/new');const fresh=db.cover('track');resolveOld(image());assert.equal(await reading,fresh);assert.equal(db.cover('track'),fresh);
});
test('真实app刷新函数：同一首歌的旧异步结果不覆盖手动应用后的封面',async()=>{
 const source=readFileSync('src/desktop/app.ts','utf8'),ts=require('typescript');const start=source.indexOf('let coverRevision=0;'),end=source.indexOf("window.addEventListener('cover-changed'",start);assert.ok(start>=0&&end>start);
 const mini={src:'',classList:{toggle(){},remove(){}}},large={...mini};let resolveOld,calls=0;
 const macCovers=[];
 const context={syncMacMedia:(...args)=>macCovers.push(args),OFFICIAL_MARK_DATA_URL:'data:image/svg+xml;charset=utf-8,official-mark',player:{current:{id:'qq:ABC',name:'ヨルシカ - 451',kind:'audio'}},bilibiliState:null,mvOrigin:null,document:{querySelector:s=>s.includes('mini-art')?mini:large},window:{collection:{cover:()=>++calls===1?new Promise(r=>resolveOld=r):Promise.resolve('data:image/png;base64,new')}},onlineCover:()=>assert.fail('手动封面不应被平台缓存替代')};
 vm.createContext(context);vm.runInContext(ts.transpileModule(source.slice(start,end),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 const first=context.updateCover();await context.updateCover();assert.equal(mini.src,'data:image/png;base64,new');resolveOld('https://old-image');await first;assert.equal(mini.src,'data:image/png;base64,new');assert.equal(large.src,mini.src);
 assert.deepEqual(macCovers,[['qq:ABC','data:image/png;base64,new']]);
});
