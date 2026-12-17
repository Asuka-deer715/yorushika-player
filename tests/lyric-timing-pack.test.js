import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseLyrics} from '../dist/browser/shared/collection.js';
import {lyricsFingerprint, validTimingPack, timingPackProblem, timingOriginals, maxTimingBytes} from '../dist/browser/shared/lyric-timing-pack.js';
import {timingRows, interpolateTiming, matchTimingPack, timingIdentity} from '../dist/browser/desktop/lyrics/timing-model.js';
import {bindTimingPlayer, timingSession, calibratedTimes, checkTimingPack, applyTimingPack, saveTiming} from '../dist/browser/desktop/lyrics/timing-session.js';

const original = () => parseLyrics('[00:01.00]甲乙丙丁戊己庚辛\n[00:09.00]末行\n[00:14.00]<00:14.00>本<00:14.30>字');
const lyrics = () => ({offset: 0, tracks: {original: original(), translation: [], romaji: []}});
const track = {title: '纸面', artist: '测试乐队', durationMs: 20000, lyricsFingerprint: await lyricsFingerprint(original())};
const anchors = [{at: 2, ms: 1800}, {at: 5, ms: 6300}];
const pack = {format: 'yorushika-lyric-timing', version: 1, name: '示例', author: '匿名', track, lines: [{index: 0, anchors}]};

test('歌词指纹：只取带时间的非空原文，同秒稳定排序，NFC、去首尾空白、LF、无尾换行', async () => {
  const lines = [{time: 3, text: ' 乙 '}, {time: null, text: '旁注'}, {time: -1, text: '非法'}, {time: 1, text:' e\u0301 '},
    {time: 3, text: '丙'}, {time: 8, text:' '}, {time: NaN, text: '无效'}];
  assert.equal(await lyricsFingerprint(lines), createHash('sha256').update('é\n乙\n丙').digest('hex'));
  assert.equal(timingOriginals(lines).length, 3);
  assert.equal(lines[0].time, 3);
  await assert.rejects(lyricsFingerprint([{time: 0, text: '甲\n乙'}]));
});

test('严拒多余字段、链接、脚本、错误版本、重复行、越界/倒序点以及超限包', () => {
  assert(validTimingPack(pack));
  const line = pack.lines[0];
  for (const invalid of [
    {version: 2}, {author:'https://example.org'}, {name:'<img>'}, {author:'123456789'}, {lyrics:'不允许夹带'},
    {track:{...track, id: 'local'}}, {track:{...track, lyricsFingerprint:'A'.repeat(64)}},
    {track:{...track,durationMs:NaN}}, {track:{...track,durationMs:21600001}}, {lines:[]},
    {lines:[line,line]}, {lines:[{...line,index:2000}]}, {lines:[{...line,anchors:[]}]},
    ...[[{at:0,ms:1999,text:'原文'}], [{at:512,ms:10}], [{at:1,ms:20000}], [{at:.5,ms:10}],
      [{at:2,ms:0},{at:1,ms:1}], [{at:1,ms:1},{at:2,ms:1}],
      Array.from({length:4},(_,at)=>({at,ms:at+5}))].map(points=>({lines:[{index:0,anchors:points}]})),
  ]) assert(!validTimingPack({...pack,...invalid}),JSON.stringify(invalid));
  assert.equal(timingPackProblem({...pack,lines:Array.from({length:1001},()=>line)}),'lines');
  assert.equal(maxTimingBytes,131072);
});

test('绝对时间点与句首尾分段插值；按 Unicode 码点计数，偏移只加一次', () => {
  const data=lyrics();data.offset=250;
  const [row] = timingRows(data,20000);
  assert.equal(row.start,1250);assert.equal(row.end,9250);
  assert.deepEqual(interpolateTiming(row,anchors),[1.25,1.525,1.8,3.3,4.8,6.3,(6300+2950/3)/1000,(6300+5900/3)/1000]);
  assert.equal(interpolateTiming(row,[]),undefined);
  const [unicode]=timingRows({offset:0,tracks:{...data.tracks,original:[{time:0,text:' 😀e\u0301字  '}]}},3000);
  assert.deepEqual(interpolateTiming(unicode,[{at:0,ms:120},{at:1,ms:600}]),[.12,.6,1.8]);
  assert.equal(interpolateTiming(unicode,[{at:3,ms:500}]),undefined);
});

test('同名异版、句内越界和原生逐字不匹配时拒绝整包，不改原始 LRC', () => {
  const data=lyrics(),rows=timingRows(data,20000),before=structuredClone(data);
  assert.equal(matchTimingPack(pack,track,rows),null);
  for(const diff of [{title:'另一首'},{artist:'另一位'},{durationMs:20001},{lyricsFingerprint:'9'.repeat(64)}])
    assert(matchTimingPack(pack,{...track,...diff},rows));
  for(const [index,at,ms] of [[0,8,1500],[1,0,8999],[0,0,9000],[2,1,14300],[5,1,15400]])
    assert(matchTimingPack({...pack,lines:[{index,anchors:[{at,ms}]}]},track,rows));
  assert.deepEqual(data,before);
  assert.deepEqual(timingIdentity({name:'测试乐队 - 纸面.flac'}),{artist:'测试乐队',title:'纸面'});
});

test('显式应用后本机按曲目和原文版本隔离，拒绝旧会话和被替换的歌词，清空可还原', async t => {
  const stored=new Map();
  const oldWindow=globalThis.window,oldStorage=globalThis.localStorage;
  globalThis.window=new EventTarget();
  globalThis.localStorage={getItem:key=>stored.get(key)??null,setItem:(key,v)=>stored.set(key,v),removeItem:k=>stored.delete(k)};
  t.after(()=>{globalThis.window=oldWindow;globalThis.localStorage=oldStorage});
  const player=Object.assign(new EventTarget(),{current:{id:'local-1',name:'测试乐队 - 纸面.flac'},media:{duration:20}});
  bindTimingPlayer(player);
  const load=async data=>{
    window.dispatchEvent(new CustomEvent('playback-lyrics-ready',{detail:{id:player.current.id,lyrics:data}}));
    return timingSession();
  };
  assert(await checkTimingPack(pack));
  const raw=lyrics(),first=await load(raw);
  assert.equal(await checkTimingPack(pack),null);assert.equal(stored.size,0);
  assert.equal(await applyTimingPack(pack),null);
  assert.equal(calibratedTimes(raw.tracks.original[0])[2],1.8);
  assert.equal(calibratedTimes(raw.tracks.original[2]),undefined);
  const body=[...stored.values()][0];assert(!body.includes('甲乙'));assert(!body.includes('local-1'));
  const changed=lyrics();changed.tracks.original[0].text='其他版本';
  assert.equal((await load(changed)).saved,undefined);
  assert(await applyTimingPack(pack));assert(saveTiming(first,pack));
  player.current={...player.current,id:'local-2'};
  assert.equal((await load(lyrics())).saved,undefined);
  player.current={...player.current,id:'local-1'};
  const fresh=await load(lyrics());assert.deepEqual(fresh.saved,pack);
  assert.equal(saveTiming(fresh),null);assert.equal(stored.size,0);
});

