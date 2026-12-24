import test from 'node:test';
import assert from 'node:assert/strict';
import {roomCues,roomCueAt,roomLayout,roomOpacity,roomColumnMotion,roomMediaRect,roomFontPx} from '../dist/browser/desktop/playback/room-afterglow-model.js';

const lyric=(original,offset=0)=>({offset,tracks:{original,translation:[{time:0,text:'not an original'}],romaji:[]}});
const phrase=text=>[...text].map(text=>({text}));
const text=layout=>layout.columns.map(col=>col.map(g=>g.text).join(''));

test('Room Afterglow places short lyrics in one vertical column and respects phrase breaks in longer lyrics',()=>{
  assert.deepEqual(text(roomLayout(phrase('道が続く'),8)),['道が続く']);
  const pause=roomLayout(phrase('窓辺の光、消えた花と歩く'),10);
  assert.equal(pause.kind,'vertical');
  assert.deepEqual(text(pause),['窓辺の光、','消えた花と歩く']);
  const three=roomLayout(phrase('光が差して、風が眠って、月が浮かぶ。'),8);
  assert.equal(three.kind,'vertical');assert.equal(three.columns.length,3);
  assert.equal(text(three).join(''),'光が差して、風が眠って、月が浮かぶ。');
  const trouble='a'.repeat(56);
  const fallback=roomLayout(phrase(trouble),13);
  assert.equal(fallback.kind,'horizontal');assert.equal(text(fallback)[0],trouble);
});

test('Only genuine aligned native word timestamps reveal pieces; line-only or uncertain timing fades the complete line',()=>{
  const cues=roomCues(lyric([
    {time:1,text:'窓の光',words:[{text:'窓の',start:1.1,duration:.35},{text:'光',start:1.8,duration:.2}]},
    {time:8,text:'夜の静けさ'},
    {time:20,text:'風と音',words:[{text:'空',start:20.1,duration:.3}]},
  ],200));
  assert.equal(cues[0].timed,true);
  assert.deepEqual(cues[0].glyphs.map(g=>g.at),[1.3,1.3,2]);
  assert.equal(roomOpacity(1.5,cues[0].glyphs[2].at,false),0);
  assert.equal(roomOpacity(2.02,cues[0].glyphs[2].at,true),1);
  assert.equal(cues[1].timed,false);assert(cues[1].glyphs.every(g=>g.at===undefined));
  assert.equal(cues[2].timed,false);assert(cues[2].glyphs.every(g=>g.at===undefined));
});

test('Timed silence is blank; LRC lines stop before lengthy instrumental breaks without word guessing',()=>{
  const cues=roomCues(lyric([{time:2,end:4,text:'風を待つ'},{time:12,text:'また風が来た'},{time:36,text:'エンディング'}]));
  assert.equal(roomCueAt(cues,1),undefined);
  assert.equal(roomCueAt(cues,3)?.text,'風を待つ');
  assert.equal(roomCueAt(cues,4),undefined);
  assert.equal(roomCueAt(cues,14)?.text,'また風が来た');
  assert.equal(roomCueAt(cues,27),undefined);
  assert.equal(roomCueAt(cues,37)?.text,'エンディング');
  assert.ok(roomOpacity(12.14,12,false)>0 && roomOpacity(12.14,12,false)<1);
});

test('Column emphasis is briefly larger, its rule grows, and text wipes upward before the line recedes',()=>{
  const early=roomColumnMotion(1.07,1,3,1.8,false);
  const stable=roomColumnMotion(1.8,1,3,1.8,false);
  const tail=roomColumnMotion(2.96,1,3,1.8,false);
  assert(early.scale>1.15 && early.rule>0 && early.rule<stable.rule);
  assert.equal(stable.scale,1);
  assert.equal(tail.wipe,0);assert(tail.rule>0);
  assert.equal(roomColumnMotion(.99,1,3,1.8,false).opacity,0);
  assert.deepEqual(roomColumnMotion(1.08,1,3,1.8,true),{opacity:1,scale:1,wipe:1,rule:1});
});

test('The 16:9 scene retains the source aspect while typography stays within its real letterboxed or pillarboxed area',()=>{
  const wide=roomMediaRect(1040,585,1058,538);
  assert.equal(wide.width,1040);
  assert.ok(Math.abs(wide.y-28.08)<.05 && wide.x===0);
  assert.ok(Math.abs(wide.width/wide.height-1058/538)<.001);
  assert.equal(roomFontPx(wide.width),23.4);
  const portrait=roomMediaRect(1040,585,540,960);
  assert.equal(portrait.height,585);assert.ok(portrait.x>350);assert.equal(portrait.y,0);
  assert.deepEqual(roomMediaRect(1040,585,960,540),{x:0,y:0,width:1040,height:585});
  assert.deepEqual(roomMediaRect(1040,585,0,0),{x:0,y:0,width:1040,height:585});
});

test('Visual Lyrics can request horizontal while preserving original text and native word timing',()=>{
  const cues=roomCues(lyric([{time:1,end:4,text:'空が明るい、雨のあと。',words:[
    {text:'空が明るい、',start:1.2,duration:.4},{text:'雨のあと。',start:2.2,duration:.5},
  ]}]));
  assert(cues[0].timed);
  const row=roomLayout(cues[0].glyphs,15,'horizontal');
  assert.equal(row.kind,'horizontal');
  assert.equal(text(row)[0],cues[0].text);
  assert.deepEqual(row.columns[0].map(g=>g.at),cues[0].glyphs.map(g=>g.at));
  assert.equal(roomLayout(cues[0].glyphs,15).kind,'vertical');
});
