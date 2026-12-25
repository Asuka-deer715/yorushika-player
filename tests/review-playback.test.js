import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate as tick } from 'node:timers/promises';
import { Player, replaceQueueSource } from '../dist/browser/desktop/playback/player.js';
import * as sessions from '../dist/browser/desktop/playback/playback-session.js';
import { serializeMvOrigin, restoreMvOrigin } from '../dist/browser/desktop/playback/mv-origin-session.js';
import { onlineAudioRecord, recoverSource, prepareSelectedSource } from '../dist/browser/desktop/online/source-recovery.js';
import { sourceNames, routingReason } from '../dist/browser/desktop/online/routing-status.js';
import { atlasSourcePage } from '../dist/browser/desktop/story/atlas-playback.js';
import { installAuxiliarySync } from '../dist/browser/desktop/shell/auxiliary-sync.js';

class Media extends EventTarget {
  paused = true;
  plays = 0;
  duration = 240;
  readyState = 0;
  currentTime = 0;
  pause() { this.paused = true; }
  async play() { this.plays++; this.paused = false; this.dispatchEvent(new Event('play')); }
  metadata() { this.readyState = 1; this.dispatchEvent(new Event('loadedmetadata')); }
  async fail() { this.error = { code: 4 }; this.dispatchEvent(new Event('error')); await tick(); }
}

function fixture(t) {
  const env = {
    Audio: Media, document: { createElement: () => new Media(), documentElement: {} },
    window: Object.assign(new EventTarget(), { platformAccounts: { playbackError: async () => '会话过期' } }),
    localStorage: { getItem: () => null },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    MutationObserver: class { observe() {} },
  };
  for (const [name, value] of Object.entries(env)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => prior ? Object.defineProperty(globalThis, name, prior) : delete globalThis[name]);
    globalThis[name] = value;
  }
  return new Player();
}

// Exercise the actual app listeners, isolating the DOM, file system and online providers.
const app = readFileSync(new URL('../dist/browser/desktop/app.js', import.meta.url), 'utf8');
function section(start, end) {
  const from = app.indexOf(start), to = app.indexOf(end, from);
  assert.ok(from >= 0 && to > from, 'missing desktop entry point ' + start);
  return app.slice(from, to);
}

const track = { id: 'abc123', title: '藍二乗', artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた' };
const original = onlineAudioRecord('qq', track);
function withRecovery(t, connected = true, notify = () => {}) {
  const player = fixture(t);
  const recoverySources = {
    records: () => [], order: () => ['netease'], connected: async () => connected,
    search: async () => [{ ...track, id: '31337' }], prefetch() {},
  };
  runInNewContext(section('let recoveryTicket', 'function updateBilibiliBar'), {
    player, atlasSourcePage, recoverySources, sourceNames, routingReason, recoverSource, prepareSelectedSource, replaceQueueSource, CustomEvent,
    connectedPlatforms: new Set(), playbackFailures: new Map(), notify, uiTextTW: s => s,
  });
  return player;
}

test('图录点播取流失败且没有替换音源时，将失败曲目通知给当前阅读页', async t => {
  const p = withRecovery(t, false);
  const song = { ...original, atlas: { releaseId: '6', exactAlbum: false } };
  let failed;
  p.addEventListener('source-unavailable', event => { failed = event.detail; });
  await p.play(song, [song]);
  await p.media.fail();
  assert.equal(failed, song);
  assert.equal(p.media.paused, true);
});

test('恢复正常时保留暂停位置，用户点播放后才起播', t => {
  const p = withRecovery(t);
  p.restore(original, [original], 63);
  p.media.metadata();
  assert.equal(p.media.currentTime, 63);
  assert.equal(p.media.plays, 0);
  p.toggle();
  assert.equal(p.media.plays, 1);
});

test('冷启动原音源失效时不擅自播放，主动继续后才换源并恢复 63 秒', async t => {
  const p = withRecovery(t);
  p.restore(original, [original], 63);
  await p.media.fail();
  assert.equal(p.media.plays, 0);
  assert.equal(p.media.paused, true);
  p.toggle();
  await tick();
  assert.equal(p.current.id, original.id);
  assert.match(p.media.src, /[?]retry=/);
  await p.media.fail();
  assert.equal(p.current.id, 'netease:31337');
  p.media.metadata();
  assert.equal(p.media.currentTime, 63);
  assert.equal(p.media.paused, false);
});

test('用户明确点播失败时仍可回退并保留起播位置', async t => {
  const p = withRecovery(t);
  await p.play(original, [original], 63);
  await p.media.fail();
  assert.equal(p.current.id, 'netease:31337');
  p.media.metadata();
  assert.equal(p.media.currentTime, 63);
  assert.equal(p.media.paused, false);
});

const library = Array.from({length: 1210}, (_,i) => ({
  id: 'song-' + i, kind: 'audio', name: '本地曲目 ' + i, url: 'local-media://library/' + i, missing: false,
}));

test('重启后第 1201 首仍在队列，下一首不会跳回第一首', async t => {
  const player = fixture(t);
  const saved = JSON.stringify({item: library[1200].id, queue: library.map(sessions.sessionRecord), position: 63});
  await runInNewContext(section('async function load()', 'const metadataInFlight') + '\nload()', {
    player, ...sessions, records: [], window: {library: {list: async () => library}},
    localStorage: {getItem: () => saved, removeItem: assert.fail}, clearMvOrigin() {}, render() {},
    notify: assert.fail, formatText: (_, message) => message,
  });
  assert.equal(player.current.id, 'song-1200');
  assert.equal(player.queue.length, 1210);
  player.next(1);
  assert.equal(player.current.id, 'song-1201');
});

test('切到 MV 再重启，保留原始队列尾部和顺序', () => {
  const saved = serializeMvOrigin(library[1200], library, 63);
  const restored = restoreMvOrigin(JSON.parse(JSON.stringify(saved)), library);
  assert.equal(restored.queue.length, library.length);
  assert.equal(restored.queue[1200].id, restored.origin.id);
  assert.equal(restored.position, 63);
});

async function auxiliary(t, tracks) {
  const player = fixture(t);
  player.current = library[0];
  player.queue = library;
  const calls = [];
  let state, action, video;
  window.auxWindows = {
    publish: value => { state = value; }, onAction: cb => { action = cb; }, onRequest() {}, onClosed() {},
  };
  window.sources = { bilibiliVideoControl: async key => { calls.push(key); return true; } };
  const api = {
    lyrics: async () => ({offset: 0, tracks: tracks??{original: [{text:'原曲歌词', time: 0}], translation: [], romaji: []}}),
    cover: async () => '旧封面', setOffset: async () => { calls.push('offset'); },
  };
  installAuxiliarySync(player, api, () => undefined, () => video);
  await tick();
  return { player, calls, action, read: () => state, setVideo(value) { video = value; player.dispatchEvent(new Event('change')); } };
}

const clip = { active: true, ready: true, paused: false, key: 'sunflower', title: '向日葵' };
test('B 站播放时迷你窗不残留旧歌曲和歌词，退出后恢复原曲', async t => {
  const a = await auxiliary(t);
  assert.equal(a.read().original, '原曲歌词');
  a.setVideo(clip);
  assert.equal(a.read().title, '向日葵');
  assert.equal(a.read().paused, false);
  assert.equal(a.read().original, '');
  assert.notEqual(a.read().cover, '旧封面');
  a.setVideo(null);
  assert.equal(a.read().title, library[0].name);
  assert.equal(a.read().original, '原曲歌词');
});

test('迷你窗和桌面歌词控制当前视频，不能误播、切换或调整后台歌曲', async t => {
  const a = await auxiliary(t);
  a.setVideo(clip);
  for (const key of ['toggle','earlier','later','next','previous']) a.action(key);
  assert.deepEqual(a.calls, ['toggle']);
  assert.equal(a.player.media.plays, 0);
  a.setVideo(null);
  a.action('toggle');
  assert.equal(a.player.media.plays, 1);
});

test('QQ 付费提示在网易云切源失败后仍保留在最终通知',async t=>{
 const messages=[];
 const p=withRecovery(t,true,message=>messages.push(message));
 window.platformAccounts.playbackError=async()=> '此曲属于付费数字专辑，平台未返回完整音源，请在 QQ 音乐核对播放权益。';
 window.netease={playbackError:async()=> '网易云没有返回可播放音源，请检查歌曲权限或登录状态。'};
 await p.play(original,[original]);
 await p.media.fail();
 assert.equal(p.current.id,'netease:31337');
 await p.media.fail();
 assert.match(messages.at(-1),/QQ 音乐：此曲属于付费数字专辑.*网易云/);
 assert.doesNotMatch(messages.at(-1),/QQ 音乐接口或网络暂不可用/);
});

test('auxiliary lyrics align slightly offset translation and preserve neighboring rows for taskbar', async t => {
  const a=await auxiliary(t,{
    original:[{time:0,text:'line 1'},{time:5,text:'line 2'},{time:9,text:'line 3'}],
    translation:[{time:.15,text:'translation 1'},{time:5.10,text:'translation 2'}],
    romaji:[]
  });
  assert.equal(a.read().original,'line 1');
  assert.equal(a.read().translation,'translation 1');
  assert.equal(a.read().nextLine1,'line 2');
  assert.equal(a.read().nextLine2,'line 3');
  a.player.media.currentTime=5.25;
  a.player.dispatchEvent(new Event('change'));
  assert.equal(a.read().original,'line 2');
  assert.equal(a.read().translation,'translation 2');
  assert.equal(a.read().prevLine,'line 1');
  assert.equal(a.read().nextLine1,'line 3');
});
