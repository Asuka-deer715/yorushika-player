import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const loadDesktop = () => import('../dist/browser/desktop/shell/mac-desktop.js');
function bridge(platform) {
  const ipc = new EventEmitter();
  const api = {};
  runInNewContext(readFileSync(new URL('../dist/main/preload.js', import.meta.url), 'utf8'), {
    exports: {}, process: { platform, argv: [], env: {} },
    require: name => {
      assert.equal(name, 'electron');
      return { ipcRenderer: ipc, contextBridge: { exposeInMainWorld: (key, value) => {api[key] = value;} } };
    },
  });
  return { ipc, desktop: api.macDesktop };
}

test('only macOS exposes native subscriptions; no arbitrary IPC, event objects or stale handlers', () => {
  for (const os of ['linux', 'win32']) assert.equal(bridge(os).desktop, undefined);
  const { ipc, desktop } = bridge('darwin');
  const events = [];
  const off = desktop.onCommand((...args) => events.push(args));
  const offFull = desktop.onFullScreen((...args) => events.push(args));
  for (const value of ['previous', 'next', 'arbitrary', '__proto__', {}, null]) ipc.emit('window:mac-command', {}, value);
  for (const value of [true, false, 'false', 1]) ipc.emit('window:mac-fullscreen', {}, value);
  off(); offFull();
  assert.deepEqual(events, [['previous'], ['next'], [true], [false]]);
  assert.equal(ipc.listenerCount('window:mac-command'), 0);
  assert.equal(ipc.listenerCount('window:mac-fullscreen'), 0);
});

test('space toggles only once outside editing, native controls, dialogs and composition', async () => {
  const { isPlaybackSpace } = await loadDesktop();
  const plain = { key:' ', target: { closest: () => null } };
  assert.ok(isPlaybackSpace(plain));
  for (const key of ['metaKey','altKey','shiftKey','ctrlKey','repeat','isComposing','defaultPrevented']) {
    assert.equal(isPlaybackSpace({ ...plain, [key]: true }), false, key);
  }
  for (const scope of ['input', 'button', 'textarea', 'select', 'contenteditable', 'dialog', 'tabindex']) {
    assert.equal(isPlaybackSpace({ ...plain, target: { closest: selector => selector.includes(scope) } }), false, scope);
  }
  assert.equal(isPlaybackSpace({ ...plain, key: 'Enter' }), false);
});

async function createSession() {
  const { bindMacMedia } = await loadDesktop();
  const handlers = {};
  const calls = [];
  let video;
  const session = {
    setActionHandler(action, fn) { handlers[action] = fn; },
    setPositionState(state) { this.position = state; },
  };
  const player = Object.assign(new EventTarget(), {
    current: { id:'local', name:'ヨルシカ - 藍二乗.flac', sourcePath:'/private/music.flac', url:'local-media:secret' },
    media: { duration:200, currentTime:12, playbackRate:1, paused:false },
    toggle() { this.media.paused = !this.media.paused; calls.push('toggle'); },
    next(direction) { calls.push(['next', direction]); },
    seek(fraction) { calls.push(['seek', fraction]); },
  });
  const sync = bindMacMedia(player, () => video, (...args) => calls.push(args), session, class {
    constructor(fields) { Object.assign(this, fields); }
  });
  return { session, handlers, calls, player, sync, setVideo(value) { video = value; sync(); } };
}

test('Now Playing tracks actual recording, safely handles unavailable duration and clears discarded songs', async () => {
  const { player, session, sync } = await createSession();
  assert.equal(session.metadata.title, '藍二乗');
  assert.equal(session.metadata.artist, 'ヨルシカ');
  assert.doesNotMatch(JSON.stringify(session.metadata), /private|secret/);
  assert.equal(session.playbackState, 'playing');
  assert.deepEqual(session.position, { duration:200, playbackRate:1, position:12 });
  const first = session.metadata;
  player.dispatchEvent(new Event('change'));
  assert.equal(session.metadata, first, 'timeupdate must not replace artwork');
  sync('other', 'data:image/png;base64,YQ==');
  assert.equal(session.metadata, first, 'ignore late covers for a previous track');
  sync('local', 'data:image/png;base64,YQ==');
  assert.equal(session.metadata.artwork[0].src, 'data:image/png;base64,YQ==');
  player.current = { id:'qq:123', name:'Other', routing:{title:'Requested'}, actualTrack:{title:'晴る', artist:'ヨルシカ', album:'二人称'} };
  Object.assign(player.media, { duration:NaN, paused:true });
  player.dispatchEvent(new Event('change'));
  assert.equal(session.metadata.title, '晴る');
  assert.equal(session.metadata.album, '二人称');
  assert.equal(session.metadata.artwork?.length ?? 0, 0);
  assert.equal(session.position, undefined);
  assert.equal(session.playbackState, 'paused');
  player.current = null;
  player.dispatchEvent(new Event('change'));
  assert.equal(session.playbackState, 'none');
  assert.equal(session.metadata, null);
});

test('remote commands are idempotent, clamp seeking, never resume background audio during Bilibili', async () => {
  const { handlers, calls, setVideo, session } = await createSession();
  handlers.play(); handlers.pause(); handlers.pause(); handlers.play();
  handlers.previoustrack(); handlers.nexttrack();
  handlers.seekto({ seekTime: 100 }); handlers.seekto({ seekTime: NaN });
  handlers.seekbackward({ seekOffset: 120 }); handlers.seekforward({ seekOffset: 300 });
  assert.deepEqual(calls, ['toggle','toggle',['next',-1],['next',1],['seek',.5],['seek',0],['seek',1]]);
  calls.length = 0;
  setVideo({ active:true, ready:true, paused:false, title:'MV', position:7, duration:60 });
  assert.equal(session.metadata.title, 'MV');
  assert.equal(session.position.position, 7);
  handlers.pause(); handlers.nexttrack?.(); handlers.previoustrack?.(); handlers.seekto({seekTime:80});
  assert.deepEqual(calls, [['pause'], ['seek',60]]);
  setVideo(null);
  assert.equal(session.metadata.title, '藍二乗');
  handlers.nexttrack();
  assert.deepEqual(calls.at(-1), ['next',1]);
});

test('failed playback stops Now Playing before an online error lookup returns, without pausing the next song', async t => {
  const { Player } = await import('../dist/browser/desktop/playback/player.js');
  const { bindMacMedia } = await loadDesktop();
  class Media extends EventTarget {
    paused = true;
    async play() { this.paused = false; this.dispatchEvent(new Event('play')); }
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  }
  const lookup = Promise.withResolvers();
  const previous = { Audio: globalThis.Audio, document: globalThis.document, localStorage: globalThis.localStorage, window: globalThis.window };
  t.after(() => Object.assign(globalThis, previous));
  Object.assign(globalThis, {
    Audio: Media, document: { createElement: () => new Media() }, localStorage: { getItem: () => null },
    window: { netease: { playbackError: () => lookup.promise } },
  });
  const player = new Player();
  const session = { setActionHandler() {} };
  bindMacMedia(player, () => null, () => {}, session, null);
  const online = { id: 'netease:1', kind: 'audio', name: 'First', url: 'a' };
  const local = { id: 'local', kind: 'audio', name: 'Second', url: 'b' };
  let failures = 0;
  player.addEventListener('failure', () => failures++);
  await player.play(online, [online, local]);
  assert.equal(session.playbackState, 'playing');
  player.audio.error = { code: 4 };
  player.audio.dispatchEvent(new Event('error'));
  assert.equal(session.playbackState, 'paused');
  player.audio.error = null;
  await player.play(local, [local]);
  lookup.resolve('需要登录');
  await lookup.promise;
  assert.equal(session.playbackState, 'playing');
  assert.equal(failures, 0);
});
