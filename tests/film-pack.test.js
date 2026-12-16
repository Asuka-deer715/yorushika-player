import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const test=require('node:test');
const {createFilmPack,parsePack}=require('../src/main/video-tool/film-pack.cjs');
const {createSongVideoBackgrounds}=require('../src/main/video-tool/song-video-background.cjs');
const tiny=Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==','base64').subarray(0,42);
const img={title:'Test',sha256:crypto.createHash('sha256').update(tiny).digest('hex'),data:tiny.toString('base64')};
const make=(images)=>Buffer.from(JSON.stringify({format:'yorushika-film-pack',version:1,images}));
test('rejects noncanonical, nonstatic and wrong hash inputs',()=>{
 assert.equal(parsePack(make([img])).size,1);
 for(const bad of [{...img,data:img.data+' '},{...img,sha256:'0'.repeat(64)}, {...img,title:'../\nimage'}])assert.throws(()=>parsePack(make([bad])));
 const b=Buffer.from(tiny);b.write('ANIM',12,'ascii');
 assert.throws(()=>parsePack(make([{...img,sha256:crypto.createHash('sha256').update(b).digest('hex'),data:b.toString('base64')}])));
});
test('pack stays opt-in, atomic on mixed input, dedups, resolves assignments and guards protocol',async()=>{
 const dir=await fs.mkdtemp(path.join(process.env.YORU_TEST_ROOT||require('node:os').tmpdir(),'film-pack-'));
 try{
  const backgrounds=createSongVideoBackgrounds(dir),pack=createFilmPack(dir,backgrounds),file=path.join(dir,'smoke.yoru-film-pack.json');
  assert.deepEqual(await pack.list(),[]);
  await fs.writeFile(file,make([img,{...img,sha256:'1'.repeat(64)}]));
  await assert.rejects(pack.install(file));assert.deepEqual(await pack.list(),[]);
  await fs.writeFile(file,make([img,img]));await pack.install(file);await pack.install(file);
  assert.equal((await pack.list()).length,1);
  assert.deepEqual((await fs.readdir(path.join(dir,'film-pack'))).sort(),[img.sha256+'.webp','index.json']);
  assert.equal((await pack.apply('song',img.sha256)).kind,'image');
  assert.equal((await backgrounds.get('song')).kind,'image');
  assert.equal((await pack.response(img.sha256,{method:'POST'})).status,405);
  assert.equal((await pack.response('../secret',{method:'GET'})).status,404);
  const head=await pack.response(img.sha256,{method:'HEAD'});
  assert.equal(head.headers.get('access-control-allow-origin'),'null');assert.equal(head.headers.get('content-type'),'image/webp');assert.equal((await head.arrayBuffer()).byteLength,0);
  assert.deepEqual(Buffer.from(await (await pack.response(img.sha256,{method:'GET'})).arrayBuffer()),tiny);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});