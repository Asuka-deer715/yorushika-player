import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../dist/browser/desktop/playback/player.js';
import { onlineCover } from '../dist/browser/desktop/online/online-cover.js';
import { releaseCover } from '../dist/browser/desktop/catalog/catalog-artwork.js';

class Media extends EventTarget {
  paused = true;
  currentTime = 0;
  duration = NaN;
  readyState = 0;
  loads = [];
  set src(value) { this.loads.push(value); }
  pause() { this.paused = true; }
  async play() { this.paused = false; this.dispatchEvent(new Event('play')); }
  metadata() {
    this.duration = 240;
    this.readyState = 1;
    this.dispatchEvent(new Event('loadedmetadata'));
  }
}

function setup(t, mac = true) {
  const env = {
    Audio: Media, document: {createElement: () => new Media()},
    localStorage: {getItem: () => null}, window: mac ? {macDesktop: {}} : {}
  };
  for (const [k, v] of Object.entries(env)) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, k);
    t.after(() => prev ? Object.defineProperty(globalThis, k, prev) : delete globalThis[k]);
    globalThis[k] = v;
  }
  return new Player();
}

function track(platform) {
  const id = platform === 'kugou' ? 'a'.repeat(32) : '12345678';
  return {id:platform+':'+id, kind:'audio', name:'藍二乗', url:'local-media://'+platform+'/'+id};
}
for (const source of ['qq', 'netease', 'kugou']) {
  test('Mac: paused ' + source + ' waits for play before loading the stream and keeps the old position', t => {
    const player = setup(t), item = track(source);
    player.restore(item, [item], 63);
    assert.deepEqual(player.media.loads, []);
    assert.equal(player.current, item);
    assert.equal(player.startPosition, 63);
    assert.equal(player.media.paused, true);
    player.toggle();
    assert.deepEqual(player.media.loads, [item.url]);
    player.media.metadata();
    assert.equal(player.media.currentTime, 63);
    assert.equal(player.restoring, false);
    player.toggle();
    player.toggle();
    assert.deepEqual(player.media.loads, [item.url]);
  });
}

test('Mac: moving the saved slider does not start a stream until play', t => {
  const player = setup(t), item = track('qq');
  player.restore(item, [item], 63, 240);
  player.seek(.5);
  assert.deepEqual(player.media.loads, []);
  player.toggle();
  player.media.metadata();
  assert.equal(player.media.currentTime, 120);
});

test('Mac: an unavailable catalog selection preserves the deferred stream and saved position', async t => {
  const player = setup(t), item = track('qq');
  player.restore(item, [item], 63, 240);
  player.seek(.5);
  player.prepare = async () => null;
  await player.play({id:'catalog-audio:unavailable', kind:'audio', missing:true}, []);
  assert.equal(player.current, item);
  assert.equal(player.sessionPosition, 120);
  assert.equal(player.awaitingSource, true);
  assert.deepEqual(player.media.loads, []);
  player.toggle();
  player.media.metadata();
  assert.deepEqual(player.media.loads, [item.url]);
  assert.equal(player.media.currentTime, 120);
});

test('Mac: selecting local audio discards a pending online restore', async t => {
  const player = setup(t), item = track('qq'), local = track('file');
  player.restore(item, [item,local], 63);
  await player.play(local, [local]);
  player.media.metadata();
  player.toggle();
  player.toggle();
  assert.deepEqual(player.media.loads, [local.url]);
  assert.equal(player.media.currentTime, 0);
});

test('Local Mac files and non-Mac online tracks still preload metadata', t => {
  for (const mac of [true, false]) {
    const player = setup(t, mac), item = track(mac ? 'file' : 'qq');
    player.restore(item, [item], 42);
    assert.deepEqual(player.media.loads, [item.url]);
    player.media.metadata();
    assert.equal(player.media.currentTime, 42);
  }
});

test('Automatic cover lookups are marked as background even after public artwork misses', async t => {
  setup(t);
  const calls = [];
  const api = { searchPlatformLyrics: async () => [] };
  window.catalogCoverCache = {get: async () => ''};
  window.platformAccounts = {search: async (p, query, intent) => {calls.push([p,intent]);return [];}};
  await releaseCover(api,{id:'synthetic',name:'Synthetic',artist:'Band',tracks:['Unknown']});
  await onlineCover(api,'12345678','Band - Unknown','qq');
  assert.deepEqual(calls, [['qq','background'],['kugou','background'],['qq','background']]);
});

test('Automatic window videos and explicit MV playback use different session checks', async t => {
  setup(t);
  const {resolveOnlineWindowMv, resolveWindowMvCandidates} = await import('../dist/browser/desktop/playback/window-train-mv.js');
  const requests = [];
  window.collection = {};
  window.netease = {hasSession: async intent => { requests.push(intent); return false; }};
  window.platformAccounts = {songMv: async () => null, hasSession: async (_, intent) => { requests.push(intent); return false; }};
  const item = {...track('file'), name:'ヨルシカ - 藍二乗',routing:{title:'藍二乗',artist:'ヨルシカ'}};
  await resolveWindowMvCandidates(item, []);
  assert.deepEqual(requests.splice(0), Array(3).fill('background'));
  await resolveOnlineWindowMv(item);
  assert.deepEqual(requests, Array(3).fill(undefined));
});

test('Mac: seeking a paused restore and quitting persists the new position without unlocking', async t => {
  const {readFileSync} = await import('node:fs');
  const {runInNewContext} = await import('node:vm');
  const app = readFileSync(new URL('../dist/browser/desktop/app.js',import.meta.url), 'utf8');
  const player = setup(t), item = track('qq');
  player.restore(item,[item],63,240);
  player.seek(.5);
  let saved;
  const save = runInNewContext(app.slice(app.indexOf('let sessionSaveFailed'), app.indexOf("window.addEventListener('theme-451-unlocked'")) + '\nsaveSession', {
    player, sessionRecord: x => x.id, localStorage: {setItem(_key,value){saved = JSON.parse(value);}}
  });
  save();
  assert.equal(saved?.position,120);
  assert.equal(saved.duration,240);
  assert.deepEqual(player.media.loads,[]);
});

test('Mac: a storage refusal stops a catalog lookup before it probes another account', async t => {
  const {recoverSource} = await import('../dist/browser/desktop/online/source-recovery.js');
  setup(t);
  window.interfacePreferences = {defaultLanguage:'zh-CN'};
  const tried = [];
  let message;
  const result = await recoverSource({...track('file'), missing:true, routing:{title:'藍二乗',artist:'ヨルシカ'}}, {
    records:()=>[],order:()=>['netease','qq','kugou'],
    connected:async id=>{tried.push(id);throw Error('无法读取已保存的音乐账号，请检查系统加密存储权限后重试');},
    onFallback:m=>{message=m;}
  });
  assert.equal(result,null);
  assert.deepEqual(tried,['netease']);
  assert.match(message,/钥匙串/);
});
