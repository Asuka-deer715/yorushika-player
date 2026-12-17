import assert from 'node:assert/strict';
import test from 'node:test';
import { toubouOriginalCues, toubouPresentationFor } from '../dist/browser/desktop/playback/toubou-presentation.js';

const record = (name, meta = {}) => ({ id:'track', kind:'audio', name, url:'', missing:false, ...meta });
const data = (original, translation=[], romaji=[]) => ({ offset:0, tracks:{ original, translation, romaji } });
const lyric = (text,time=22) => ({ time, text });

test('Title-only uses renamed local titles, otherwise the real filename stem, or the stream title', () => {
  const path = 'F:\\private\\music\\01. 冬の窓.flac';
  assert.equal(toubouPresentationFor(record('ヨルシカ - 冬の窓',{sourcePath:path})).titleOnly, '冬の窓');
  assert.equal(toubouPresentationFor(record('ヨルシカ - 我的题名.v2',{sourcePath:path})).titleOnly, '我的题名.v2');
  assert.equal(toubouPresentationFor(record('Artist - Online',{actualTrack:{artist:'Artist',title:'Online 8/31'}})).titleOnly, 'Online 8/31');
  assert.equal(toubouPresentationFor(record('C:\\local\\test.wav')).titleOnly, 'test');
  assert.equal(toubouPresentationFor(record('8/31')).titleOnly, '8/31');
  assert.equal(toubouPresentationFor(record('ヨルシカ - 朱夏期、音楽泥棒',{sourcePath:'F:/Music/08 朱夏期、音楽泥棒.flac'})).titleOnly,'朱夏期、音楽泥棒');
  assert.equal(toubouPresentationFor(record('21 Guns',{sourcePath:'F:/Music/21 Guns.flac'})).titleOnly,'21 Guns');
  assert.equal(toubouPresentationFor(record('07 Window',{sourcePath:'F:/Music/07 Window.flac',catalogTags:{title:'07 Window'}})).titleOnly,'07 Window');
  assert.equal(toubouPresentationFor(record('Artist - My custom title',{sourcePath:'F:/Music/08 Window.flac'})).titleOnly,'My custom title');
});

test('Instrumental selection requires an explicit variant of the actual recording, never a stray word or album name', () => {
  for (const title of ['Signal (Instrumental)', 'Signal (Inst.)', 'Signal［off vocal ver.］', 'Signal - Karaoke', 'Signal伴奏版', 'Signal (インスト)']) {
    const p=toubouPresentationFor(record('My Custom Name',{sourcePath:'F:/Music/'+title+'.flac'}));
    assert.equal(p.instrumental, true, title);
    assert.deepEqual(toubouOriginalCues(data([lyric('incorrect vocal version words')]),p.instrumental),[]);
  }
  assert.equal(toubouPresentationFor(record('Name',{actualTrack:{title:'Wind (Instrumental)',album:'Singles'}})).instrumental,true);
  assert.equal(toubouPresentationFor(record('Name',{sourcePath:'F:/Music/Normal.mp3',catalogTags:{title:'Wind (Instrumental)',album:'Singles'}})).instrumental,true);
  assert.equal(toubouPresentationFor(record('Name',{actualTrack:{title:'Wind',album:'Karaoke and songs'},routing:{title:'Wind (Instrumental)'}})).instrumental,false);
  assert.equal(toubouPresentationFor(record('Do not call it (Instrumental)',{sourcePath:'F:/Music/Real vocal lyrics.mp3'})).instrumental,false);
  assert.equal(toubouPresentationFor(record('Artist - Instrumental Lessons')).instrumental,false);
  assert.equal(toubouPresentationFor(record('用情伴奏')).instrumental,false);
});
test('No current timed original, notices, credits and secondary-only lyrics fall back to title without invented cues', () => {
  for (const lyrics of [
    undefined, data([],[lyric('translation')],[lyric('romaji')]),
    data([lyric('纯音乐，请欣赏'),lyric('作曲：测试',28),lyric('歌詞がありません。',40),lyric('♪ …',48)]),
    data([lyric('暂无歌词',1),lyric('[ar:测试]',2),lyric('composer: test',40)]),
    data([{time:null,text:'Original untimed notes'}]),
  ]) assert.deepEqual(toubouOriginalCues(lyrics,false),[]);
  const vocal=toubouOriginalCues(data([lyric('作曲：测试',0),lyric('窓の灯り',5),lyric('Music never leaves',18)]),false);
  assert.deepEqual(vocal.map(c=>c.text), ['窓の灯り','Music never leaves']);
  assert.equal(vocal[0].start,5);
});