import test from 'node:test';
import assert from 'node:assert/strict';
import { onlineAudioRecord, recoverSource } from '../dist/browser/desktop/online/source-recovery.js';
import { sessionRecord, restoreSessionRecord } from '../dist/browser/desktop/playback/playback-session.js';
import { findPage } from '../dist/browser/desktop/story/atlas-editions.js';
import { atlasPlayback, listenInAtlas, playingAtlas, listeningPage } from '../dist/browser/desktop/story/song-atlas.js';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
test.before(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => null },
  });
});
test.after(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
});

function checkEdition(item, releaseId, assignments = []) {
  const page = playingAtlas(item, assignments);
  assert.equal(page?.album.id, releaseId);
  assert.equal(listeningPage(item, assignments), page);
}

test('三家平台直连保留实际专辑，同名歌曲定位和解锁依据一致', () => {
  const track = { artist: 'ヨルシカ', title: 'ヒッチコック' };
  for (const [source, id] of [['netease', '123'], ['qq', 'ABC'], ['kugou', 'a'.repeat(32)]]) {
    for (const [album, expected] of [['負け犬にアンコールはいらない', '7'], ['二人称', '70']]) {
      const item = onlineAudioRecord(source, { ...track, album, id });
      assert.equal(item.id, source + ':' + id);
      assert.equal(item.url, 'local-media://' + source + '/' + id);
      checkEdition(item, expected);
    }
    const unknown = onlineAudioRecord(source, { ...track, id });
    checkEdition(unknown, undefined, [{ mediaId: unknown.id, track: track.title, releaseId: '7' }]);
  }
});

test('换源保留原始请求，图录和故事跟随实际录音，缺少专辑不沿用上一站的版本', async () => {
  const routing = { artist: 'ヨルシカ', title: '爆弾魔', album: '盗作' };
  const request = { id: 'catalog-audio:15:3', kind: 'audio', routing, missing: true, url: '' };
  const deps = {
    records: () => [], order: () => ['qq', 'netease'], connected: async () => true, prefetch() {},
    search: async platform => platform === 'qq'
      ? [{ ...routing, id: 'ABC', album: '負け犬にアンコールはいらない' }]
      : [{ artist: routing.artist, title: routing.title, id: '456' }],
  };
  const first = await recoverSource(request, deps);
  assert.equal(first.id, 'qq:ABC');
  assert.deepEqual(first.routing, routing);
  checkEdition(first, '7');
  const second = await recoverSource(first, deps, new Set([first.id]));
  assert.equal(second.id, 'netease:456');
  assert.deepEqual(second.routing, routing);
  checkEdition(second, undefined);
});

test('仅有歌曲名的在线链接、缺歌手和不同歌手的录音都不能点亮章节', () => {
  const routing = { title: '藍二乗', artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた' };
  const link = { kind: 'audio', id: 'qq:ABC', name: routing.title, url: 'local-media://qq/ABC', routing };
  checkEdition(link, undefined);
  checkEdition({ ...link, name: '夜鹿 - 蓝二乘' }, '6');
  for (const artist of ['', '  ', '—', 'Other Artist']) {
    const item = onlineAudioRecord('qq', { ...routing, artist, id: 'ABC' });
    checkEdition({ ...item, routing }, undefined);
  }
  checkEdition({ ...link, name: 'ヨルシカ - 爆弾魔', routing: { ...routing, title: '爆弾魔', album: '盗作' } }, undefined);
});

test('图录优先控制当前在线录音，翻到另一页时不沿用该流或重建队列', () => {
  const song = findPage('6', '藍二乗');
  const other = findPage('6', '8/31');
  const stream = onlineAudioRecord('qq', {
    id: 'ABC', title: '藍二乗', artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた',
  });
  const local = new Map([[song, { id: 'local-audio' }]]);
  const selected = atlasPlayback(song, stream, local);
  assert.equal(selected, stream);
  assert.equal(atlasPlayback(other, stream, local), undefined);
  assert.equal(atlasPlayback(song, null, local), local.get(song));
  assert.equal(atlasPlayback(song, { ...stream, missing: true }, local), local.get(song));
  let toggles = 0;
  const player = { current: stream, toggle: () => toggles++, play: () => assert.fail('restarted') };
  listenInAtlas(player, selected);
  assert.equal(toggles, 1);
});

test('重启仍按实际在线版本定位，现场版和损坏的专辑信息不误点亮原唱片', () => {
  for (const [title, album, expected] of [
    ['爆弾魔', '盗作', '15'], ['爆弾魔', '負け犬にアンコールはいらない', '7'],
    ['藍二乗', 'LIVE 2025', undefined], ['藍二乗', 'x'.repeat(201), undefined],
  ]) {
    const item = onlineAudioRecord('qq', { id: 'ABC', title, artist: 'ヨルシカ', album });
    item.routing = { title, artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた' };
    item.actualTrack.url = 'https://example.invalid/untrusted';
    const saved = JSON.stringify(sessionRecord(item));
    assert.doesNotMatch(saved, /untrusted/);
    const restored = restoreSessionRecord(JSON.parse(saved), []);
    assert.deepEqual(restored.routing, item.routing);
    checkEdition(restored, expected);
  }
});
