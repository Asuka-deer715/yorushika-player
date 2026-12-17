import test from 'node:test';
import assert from 'node:assert/strict';
import { onlineAudioRecord, recoverSource } from '../dist/browser/desktop/online/source-recovery.js';
import { sessionRecord, restoreSessionRecord } from '../dist/browser/desktop/playback/playback-session.js';
import { Player, replaceQueueSource } from '../dist/browser/desktop/playback/player.js';
import { exhibition, atlasArtist, findPage } from '../dist/browser/desktop/story/atlas-editions.js';
import { atlasRequest, atlasPlayback, listenInAtlas, playingAtlas, listeningPage } from '../dist/browser/desktop/story/song-atlas.js';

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

test('图录所有曲目都能按页构造请求，保留合作署名和实际发行，翻页本身不取流', () => {
  for (const page of exhibition()) {
    const item = atlasRequest(page);
    assert.equal(item.id, `catalog-audio:${page.album.id}:${page.index}`);
    assert.equal(item.missing, true);
    assert.equal(item.url, '');
    assert.deepEqual(item.routing, {
      title: page.track, artist: atlasArtist(page.album), album: page.album.album ?? page.album.name,
    });
    assert.equal(listeningPage(item, []), undefined);
  }
});

test('当前本地录音可直接暂停，曲库有多份时不猜；错绑文件不会接管按钮', () => {
  const song = findPage('6', '藍二乗');
  const file = { id: 'a', name: '夜鹿 - 蓝二乘', kind: 'audio', url: 'local-media://library/a', missing: false };
  const ambiguous = new Map([[song, null]]);
  assert.equal(atlasPlayback(song, file, ambiguous), file);
  assert.equal(atlasPlayback(song, null, ambiguous), null);
  const wrong = [{ releaseId: '6', track: song.track, mediaId: file.id }];
  assert.equal(atlasPlayback(song, { ...file, name: 'ヨルシカ - 憂一乗' }, ambiguous, wrong), null);
});

test('图录同名曲跨站找对专辑，失败换源也不串版，普通专辑找源规则不变', async () => {
  const page = findPage('15', '爆弾魔');
  const meta = { title: page.track, artist: 'ヨルシカ' };
  const deps = {
    records: () => [], order: () => ['qq', 'netease'], connected: async () => true, prefetch() {},
    search: async source => source === 'qq'
      ? [{ ...meta, id: 'AAA', album: '負け犬にアンコールはいらない' }, { ...meta, id: 'BBB' }]
      : [{ ...meta, id: '123' }, { ...meta, id: '123', album: '盗作' }],
  };
  const item = await recoverSource(atlasRequest(page), deps);
  assert.equal(item.id, 'netease:123');
  assert.equal(listeningPage(item, []), page);
  assert.equal(await recoverSource(item, deps, new Set([item.id])), null);
  const replacement = onlineAudioRecord('qq', { ...meta, id: 'CCC', album: '盗作' });
  const next = { id: 'next' };
  assert.deepEqual(replaceQueueSource([item, next, replacement], item, replacement), [next, replacement]);
});

test('有同名发行版时不拿平台单曲代播；已有播放请求不会误解锁', async () => {
  const page = findPage('70', '晴る');
  const request = atlasRequest(page);
  const single = { title: page.track, album: page.track, artist: 'ヨルシカ', id: 'ABC' };
  assert.equal(request.atlas.exactAlbum, true);
  assert.equal(await recoverSource(request, {
    records: () => [], order: () => ['qq'], connected: async () => true, prefetch() {},
    search: async () => [single],
  }), null);
  const current = { ...onlineAudioRecord('qq', single), atlas: request.atlas, routing: request.routing };
  assert.equal(atlasPlayback(page, current, new Map()), current);
  assert.equal(atlasPlayback(findPage('6', '藍二乗'), current, new Map()), undefined);
  assert.equal(listeningPage(current, []), undefined);
});

test('在图录中来回切歌不重复插队，找源失败保留当前歌和队列', async t => {
  class AudioStub extends EventTarget {
    paused = true;
    pause() { this.paused = true; }
    async play() { this.paused = false; }
  }
  const globals = { Audio: AudioStub, document: { createElement: () => new AudioStub() } };
  for (const [key, value] of Object.entries(globals)) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => saved ? Object.defineProperty(globalThis, key, saved) : delete globalThis[key]);
  }
  const player = new Player();
  const page = findPage('6', '八月、某、月明かり');
  const song = onlineAudioRecord('qq', { id: 'ABC', title: page.track, artist: 'ヨルシカ', album: page.album.name });
  const other = { id: 'local', kind: 'audio', url: 'local-media://library/local', name: 'other' };
  await player.play(other, [song, other]);
  const originalQueue = player.queue;
  player.prepare = async () => null;
  await listenInAtlas(player, atlasRequest(page));
  assert.equal(player.current, other);
  assert.equal(player.queue, originalQueue);
  assert.equal(player.media.paused, false);
  player.prepare = async () => song;
  await listenInAtlas(player, atlasRequest(page));
  assert.equal(player.current, song);
  assert.deepEqual(player.queue, [song, other]);
  listenInAtlas(player, song);
  assert.equal(player.media.paused, true);
  listenInAtlas(player, song);
  let finish;
  player.prepare = () => new Promise(resolve => { finish = resolve; });
  const lookup = listenInAtlas(player, atlasRequest(findPage('6', '藍二乗')));
  listenInAtlas(player, song);
  assert.equal(player.media.paused, true);
  finish(onlineAudioRecord('qq', { id: 'DEF', title: '藍二乗', artist: 'ヨルシカ' }));
  await lookup;
  assert.equal(player.current, song);
  assert.equal(player.media.paused, true);
  assert.deepEqual(player.queue, [song, other]);
  const retry = atlasRequest(page);
  player.media.error = { code: 4 };
  player.prepare = async () => ({ ...song, atlas: retry.atlas, routing: retry.routing });
  await listenInAtlas(player, retry);
  assert.match(player.media.src, /^local-media:\/\/qq\/ABC\?retry=\d+$/);
  assert.equal(player.current.url, 'local-media://qq/ABC');
  assert.deepEqual(player.queue.map(row => row.id), [song.id, other.id]);
});
