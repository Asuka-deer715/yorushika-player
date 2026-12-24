import test from 'node:test';
import assert from 'node:assert/strict';
import {lyricsFingerprint,maxTimingBytes} from '../dist/browser/shared/lyric-timing-pack.js';
import {readTimingFile,readTimingShelf,timingDuration,updateTimingShelf} from '../dist/browser/desktop/theme-hub/timing-shelf.js';

const pack={
  format:'yorushika-lyric-timing',version:1,name:'Quiet Room',author:'Demo',
  track:{title:'Study',artist:'Example',durationMs:30000,lyricsFingerprint:await lyricsFingerprint([{time:2,text:'甲乙'}])},
  lines:[{index:0,anchors:[{at:0,ms:2000},{at:1,ms:2775}]}],
};
const file=(contents,name='study.yoru-timing.json')=>new File([contents],name);
const memory=()=>{
  const data=new Map([['desktop-theme','rain'],['existing-song-calibration','original']]);
  return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
};

test('时间轴只读本地、限制文件长度和编码；严格复用校准格式，拒绝非时间轴或附带正文的文件',async()=>{
  assert.deepEqual(await readTimingFile(file(JSON.stringify(pack))),pack);
  assert.equal(timingDuration(63123),'1:03.123');
  await assert.rejects(readTimingFile({size:maxTimingBytes+1,arrayBuffer:()=>assert.fail('oversize read')}),/size/);
  await assert.rejects(readTimingFile(file(JSON.stringify(pack),'not-a-pack.html')));
  await assert.rejects(readTimingFile(file(new Uint8Array([0xff]))));
  for(const bad of [null,{...pack,version:2},{...pack,text:'x'},{...pack,url:'https://example.invalid'},{...pack,format:'yorushika-theme'},{...pack,lines:[]}])
    await assert.rejects(readTimingFile(file(JSON.stringify(bad))));
});

test('导入、去重、重开、不同版本并存和移出仅影响广场列表，不自动覆盖歌曲或主题',()=>{
  const storage=memory();
  assert.deepEqual(readTimingShelf(storage),[]);
  const initial=[...storage.data];
  updateTimingShelf(storage,pack);
  const duplicate={...pack,lines:[{index:0,anchors:[{ms:2000,at:0},{ms:2775,at:1}]}]};
  assert.equal(updateTimingShelf(storage,duplicate).length,1);
  const other=structuredClone(pack);
  other.lines[0].anchors[1].ms++;
  updateTimingShelf(storage,other);
  assert.deepEqual(readTimingShelf(storage),[other,pack]);
  assert.deepEqual(updateTimingShelf(storage,pack,true),[other]);
  assert.deepEqual([...storage.data].slice(0,2),initial);
  assert.equal(storage.data.size,3);
});

test('容量上限和损坏的本地列表均不覆盖已有数据',()=>{
  const storage=memory();
  for(let i=0;i<32;i++)updateTimingShelf(storage,{...pack,name:'Study '+i});
  const old=[...storage.data];
  assert.throws(()=>updateTimingShelf(storage,pack),/capacity/);
  assert.deepEqual([...storage.data],old);
  const corrupt={getItem:()=>JSON.stringify([{...pack,extra:true}]),setItem:()=>assert.fail('write')};
  assert.throws(()=>updateTimingShelf(corrupt,pack),/storage/);
});
