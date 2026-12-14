import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustLineOffset, applyLineOffsets } from '../dist/browser/desktop/lyrics/lyric-line-offsets.js';
import { formatLyricsLrc } from '../dist/browser/shared/collection.js';

test('从当前 MV 的选中句起移动后续歌词、逐字时间和翻译，不改变其他媒体', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem:key=>memory.get(key) ?? null,
    setItem:(key,value)=>memory.set(key,String(value)),
    removeItem:key=>memory.delete(key),
  }});
  try {
    const tracks = {
      original: [
        {time:10,end:12,text:'第一句',words:[{start:10,duration:1,text:'第'}]},
        {time:20,text:'第二句'}, {time:25,text:'第三句'},
      ],
      translation:[{time:9.9,text:'翻译一'},{time:20.1,text:'翻译二'},{time:25,text:'翻译三'}],
      romaji:[],
    };
    for (let i=0;i<32;i++) adjustLineOffset('local-mv:custom',10,0.5,false,tracks);
    const shifted=applyLineOffsets('local-mv:custom',tracks);
    assert.deepEqual(shifted.original.map(line=>line.time),[26,36,41]);
    assert.deepEqual(shifted.translation.map(line=>line.time),[25.9,36.1,41]);
    assert.equal(shifted.original[0].words[0].start,26);
    assert.equal(shifted.original[0].end,28);
    assert.match(formatLyricsLrc({offset:0,tracks:shifted}),/\[00:26\.00\]第一句\n\[00:36\.00\]第二句\n\[00:41\.00\]第三句/);
    for (const id of ['local-audio:original','local-mv:official']) {
      assert.deepEqual(applyLineOffsets(id,tracks).original.map(line=>line.time),[10,20,25]);
    }
    adjustLineOffset('local-mv:custom',20,-30,false,tracks);
    const limited=applyLineOffsets('local-mv:custom',tracks);
    assert.ok(limited.original[1].time>limited.original[0].time);
    assert.equal(limited.original[2].time-limited.original[1].time,5);
    assert.deepEqual(tracks.original.map(line=>line.time),[10,20,25]);
    adjustLineOffset('local-mv:custom',10,0,true,tracks);
    assert.deepEqual(applyLineOffsets('local-mv:custom',tracks).original.map(line=>line.time),[10,10.1,15.1]);
    memory.set('lyric-line-offsets:legacy-mv',JSON.stringify({'20.00':1}));
    assert.deepEqual(applyLineOffsets('legacy-mv',tracks).original.map(line=>line.time),[10,21,25]);
  } finally {
    if (previous) Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  }
});

test('旧版已经错序的 MV 偏移按原歌词顺序恢复，读取时不改写任何记录', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map([
    ['lyric-line-offsets:mv-live', JSON.stringify({'10.00':16,'20.00':-2.5,'25.00':-2.5})],
    ['lyric-line-offsets:mv-official', JSON.stringify({'10.00':2})],
    ['lyric-line-offsets:song', JSON.stringify({'10.00':1})],
  ]);
  const before = [...memory];
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,String(value)),removeItem:key=>memory.delete(key)}});
  try {
    const tracks={original:[{time:10,text:'高架橋'},{time:20,text:'最近'},{time:25,text:'木陰'}],translation:[{time:9.9,text:'一'},{time:20,text:'二'},{time:25,text:'三'}],romaji:[]};
    const restored=applyLineOffsets('mv-live',tracks);
    assert.deepEqual(restored.original.map(line=>[line.text,line.time]),[['高架橋',26],['最近',36],['木陰',41]]);
    assert.deepEqual(restored.translation.map(line=>line.time),[25.9,36,41]);
    assert.deepEqual([...memory],before);
    adjustLineOffset('mv-live',10,0.5,false,tracks);
    assert.deepEqual(applyLineOffsets('mv-live',tracks).original.map(line=>line.time),[26.5,36.5,41.5]);
    assert.equal(memory.get('lyric-line-offsets:mv-official'),before[1][1]);
    assert.equal(memory.get('lyric-line-offsets:song'),before[2][1]);
  } finally {
    if (previous) Object.defineProperty(globalThis,'localStorage',previous); else delete globalThis.localStorage;
  }
});
