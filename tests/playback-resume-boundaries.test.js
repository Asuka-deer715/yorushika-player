import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate as tick } from 'node:timers/promises';
import { Player } from '../dist/browser/desktop/playback/player.js';
import { sessionRecord, restoreSessionQueue } from '../dist/browser/desktop/playback/playback-session.js';
import { installAuxiliarySync } from '../dist/browser/desktop/shell/auxiliary-sync.js';
import { BilibiliQueue } from '../dist/browser/desktop/online/bilibili-queue.js';

const song = { id: 'qq:abc123', kind: 'audio', name: '藍二乗', url: 'local-media://qq/abc123' };
const app = readFileSync(new URL('../dist/browser/desktop/app.js', import.meta.url), 'utf8');

class Media extends EventTarget {
  paused = true;
  currentTime = 0;
  readyState = 0;
  duration = 240;
  pause() { this.paused = true; }
  async play() { this.paused = false; this.dispatchEvent(new Event('play')); }
  async fail() { this.error = {code: 4}; this.dispatchEvent(new Event('error')); await tick(); }
}

function fixture(t) {
  const environment = {
    Audio: Media, document: { createElement: () => new Media(), documentElement: {} },
    window: Object.assign(new EventTarget(), { platformAccounts: { playbackError: async () => '失效' } }),
    localStorage: { getItem: () => null },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    MutationObserver: class { observe() {} },
  };
  for (const [name, value] of Object.entries(environment)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => prior ? Object.defineProperty(globalThis, name, prior) : delete globalThis[name]);
    globalThis[name] = value;
  }
  return new Player();
}

test('重启后已经取得时长但未点播放，迟到的流错误仍不能起播', async t => {
  const player = fixture(t);
  let failures = 0;
  player.addEventListener('failure', () => failures++);
  player.restore(song, [song], 63);
  player.media.readyState = 1;
  player.media.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(player.media.currentTime, 63);
  assert.equal(player.restoring, false);
  await player.media.fail();
  assert.equal(failures, 0);
  player.toggle();
  await tick();
  assert.equal(failures, 0);
  assert.match(player.media.src, /[?]retry=/);
  await player.media.fail();
  assert.equal(failures, 1);
});

test('重启后用户在取得时长前点播放，加载失败仍及时通知换源', async t => {
  const player = fixture(t);
  let failures = 0;
  player.addEventListener('failure', () => failures++);
  player.restore(song, [song], 63);
  player.toggle();
  await player.media.fail();
  assert.equal(failures, 1);
  assert.equal(player.startPosition, 63);
});

test('恢复时切到不可用歌曲，原曲元数据晚到后仍能保存新进度', async t => {
  const player = fixture(t);
  player.restore(song, [song], 63);
  player.prepare = async () => null;
  await player.play({id:'catalog-audio:2', missing:true}, []);
  player.media.readyState = 1;
  player.media.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(player.current, song);
  assert.equal(player.media.currentTime, 63);
  assert.equal(player.restoring, false);
  player.toggle();
  player.media.currentTime = 119;
  let saved;
  const save = runInNewContext(app.slice(app.indexOf('let sessionSaveFailed'), app.indexOf("window.addEventListener('theme-451-unlocked'")) + '\nsaveSession', {
    player, sessionRecord, localStorage: {setItem(_key, value) { saved = JSON.parse(value); }},
  });
  save();
  assert.equal(saved.position, 119);
});

test('恢复时发起的旧请求晚到不能覆盖新曲及其断点', async t => {
  const player = fixture(t);
  const newer = {...song, id:'qq:new', url:'local-media://qq/new'};
  player.restore(song, [song], 63);
  const pending = Promise.withResolvers();
  player.prepare = () => pending.promise;
  const old = player.play({id:'catalog-audio:2', missing:true}, []);
  await player.play(newer, [newer], 21);
  pending.resolve(song);
  await old;
  player.media.readyState = 1;
  player.media.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(player.current, newer);
  assert.equal(player.media.currentTime, 21);
  assert.equal(player.restoring, false);
});

test('长队列保留有效重复项，拒绝损坏地址和缺失本地曲目', () => {
  const local = { id: 'music-a', missing: false };
  const encoded = Array(3000).fill(local.id);
  encoded.push(null, { id: 'qq:../bad', name: 'x' }, 'missing', sessionRecord(song));
  const queue = restoreSessionQueue(encoded, [local, {id:'missing', missing:true}]);
  assert.equal(queue.length, 3001);
  assert.equal(queue.at(-2), local);
  assert.equal(queue.at(-1).url, song.url);
});

test('切源后尚未取得时长也保留起播位置，写入配额不足时仅提示一次', t => {
  let stored, errors = 0, exhausted = false;
  const player = fixture(t);
  player.current = song; player.queue = [song]; player.startPosition = 63;
  const save = runInNewContext(app.slice(app.indexOf('let sessionSaveFailed'), app.indexOf("window.addEventListener('theme-451-unlocked'")) + '\nsaveSession', {
    player, sessionRecord, notify: () => errors++, uiTextTW: s => s,
    localStorage: {setItem(_key, value) { if(exhausted)throw new Error('quota'); stored=JSON.parse(value); }},
  });
  save();
  assert.equal(stored.position, 63);
  exhausted = true;
  player.media.readyState = 1;
  player.media.currentTime = 12;
  save(); save();
  assert.equal(errors, 1);
  assert.equal(stored.position, 63);
  exhausted = false;
  save();
  assert.equal(stored.position, 12);
});

test('后台音频原本就暂停，B 站状态事件仍单独刷新小窗，结束时复原', t => {
  const player = fixture(t);
  let state, receive;
  window.auxWindows = {publish: s => {state = s;}, onAction(){}, onClosed(){}, onRequest(){}};
  window.sources = {onBilibiliVideoState: fn => {receive=fn;}, bilibiliVideoControl: async () => true};
  const ctx = {
    player, window, Event, officialSource: null, bilibiliState: null,
    biliQueue: new BilibiliQueue(), biliPlayPending: false, biliIgnoreOrphanStates: false,
    classifyBilibiliRows(){},
    document: {body: {classList: {add(){}, remove(){}}}}, volumePreferences: {state:{volume: 50}},
    syncMacMedia(){}, updateBilibiliBar(){}, updateCover(){}, syncPlayerLike(){}, element: () => ({}),
  };
  ctx.syncAuxiliary = installAuxiliarySync(player, {cover:async()=> './test-cover.svg',lyrics:async()=>({offset:0,tracks:{original:[{time:0,text:'测试歌词'}],translation:[],romaji:[]}})}, () => undefined, () => ctx.bilibiliState);
  const begin = app.indexOf('function clearBilibiliBar()');
  runInNewContext(app.slice(begin, app.indexOf("player.addEventListener('play-request'", begin)), ctx);
  const clip = { key: 'video', active: true, ready: true, title: '向日葵', paused:false };
  receive(clip);
  assert.equal(state.title, clip.title);
  assert.equal(state.paused, false);
  receive({...clip, title:undefined});
  assert.equal(state.title, clip.title);
  receive({...clip, key:'stale-video', title:'旧视频'});
  assert.equal(state.title, clip.title);
  receive({...clip, paused:true});
  assert.equal(state.paused, true);
  receive({...clip, active:false});
  assert.equal(state.title, '');
  assert.equal(player.media.paused, true);
  receive(clip); // 主进程停播前已发出的迟到事件不能恢复旧视频。
  assert.equal(state.title, '');
  const current={key:'bilibili:BV1VV4y1U7Kn:1',platform:'bilibili',remoteId:'BV1VV4y1U7Kn',part:1,title:'新视频'};
  ctx.officialSource=current;ctx.biliQueue.reset(current);ctx.biliIgnoreOrphanStates=false;
  receive(clip);
  assert.equal(state.title, '');
  receive({...clip,key:current.key,title:undefined});
  assert.equal(state.title, current.title);
  // 后台已暂停曲目仍保留；不自动播放或改写歌曲队列。
  player.current=song;player.queue=[song];player.media.currentTime=63;
  receive({...clip,key:current.key,active:false});
  assert.equal(state.title,song.name);assert.equal(player.media.paused,true);
  assert.equal(player.media.currentTime,63);assert.equal(player.queue[0],song);
  assert.equal(ctx.officialSource,null);
});

test('official video has its own back button and never shows the background song controls', () => {
  const start = app.indexOf("if (route !== 'imports') {");
  const end = app.indexOf('function updateRecords(', start);
  assert.ok(start > 0 && end > start);
  const tail = app.slice(start, app.lastIndexOf('}', end));
  for (const officialSource of [{ key: 'BV1uW33zdEps' }, null]) {
    const mounted = [];
    const button = {};
    const closePlayer = () => {};
    runInNewContext(tail, {
      route: 'now', officialSource, player: { current: song }, closePlayer,
      document: { querySelectorAll: () => [], getElementById: () => null, createElement: () => ({}) },
      bindRows() {}, page: { querySelector: () => ({ append() {} }) },
      element: id => id === 'close-player' && !officialSource ? button : null,
      mountStoryCue: () => mounted.push('story'), mountPlayingAtlas: () => mounted.push('atlas'),
      showSongAtlas() {}, mountListeningMode: () => mounted.push('mode'),
    });
    assert.equal(button.onclick, officialSource ? undefined : closePlayer);
    assert.deepEqual(mounted, officialSource ? [] : ['story', 'atlas', 'mode']);
  }
});
