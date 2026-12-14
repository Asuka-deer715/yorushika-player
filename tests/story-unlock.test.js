import test from 'node:test';
import assert from 'node:assert/strict';
import * as mod from '../dist/browser/desktop/story/story-unlock.js';
import { storyGroups } from '../dist/browser/desktop/story/story-material-groups.js';
import { listeningPage } from '../dist/browser/desktop/story/song-atlas.js';

test('按已确认的曲目解锁章节，空白特典不写入进度', () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k),
    clear: () => storage.clear(),
    key: () => null,
    get length() {
      return storage.size;
    },
  };


  mod.resetStoryUnlockState();

  // 初始状态应完全为空
  assert.deepEqual(mod.loadStoryUnlockState(), { chapters: {}, keepsakes: {} });

  // 中文别名《蓝二乘》只解锁可读的序章
  const r1 = mod.resolveStoryDiscovery('ヨルシカ - 02 蓝二乘.flac');
  assert.deepEqual(r1.chapters, ['prologue']);
  assert.equal(storyGroups.ainijou.materials.length, 0);
  assert.deepEqual(r1.keepsakes, []);

  // 首次听歌触发解锁，二次听同一首歌不再重复触发
  const ev1 = mod.applyStoryDiscovery('ヨルシカ - 02 蓝二乘.flac', new Date('2026-11-27T12:00:00Z'));
  assert.ok(ev1);
  assert.deepEqual(ev1.newChapters, ['prologue']);
  assert.deepEqual(ev1.newKeepsakes, []);
  assert.equal(mod.applyStoryDiscovery('ヨルシカ - 蓝二乘'), null);

  // 听《雨とカプチーノ》只解锁《エルマ》开篇
  const ev2 = mod.applyStoryDiscovery('ヨルシカ - 雨とカプチーノ');
  assert.ok(ev2);
  assert.deepEqual(ev2.newChapters, ['elma-journey']);
  assert.deepEqual(ev2.newKeepsakes, []);
  assert.deepEqual(mod.loadStoryUnlockState().keepsakes, {});

  // 听一首歌只解锁对应章节
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 五月は花緑青の窓辺から').chapters, ['amy-departure']);
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 思想犯').chapters, ['plagiarism-festival']);
  assert.deepEqual(mod.resolveStoryDiscovery('ヨルシカ - 嘘月').chapters, ['creation-moon']);

  // 听《春泥棒》应解锁《創作》第一节；无关曲目不解锁任何内容
  const ev3 = mod.applyStoryDiscovery('ヨルシカ - 春泥棒');
  assert.ok(ev3);
  assert.deepEqual(ev3.newChapters, ['creation']);
  assert.equal(mod.applyStoryDiscovery('Someone - Unrelated Song'), null);

  // 重置后恢复空白
  mod.resetStoryUnlockState();
  assert.deepEqual(mod.loadStoryUnlockState(), { chapters: {}, keepsakes: {} });
});

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const values = new Map();
  let modal, toast;
  const globals = {
    localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
    window: new EventTarget(),
    document: {
      querySelector: selector => selector === '.story-unlock-toast' ? toast : modal,
      createElement: () => ({
        append(...items) { this.textContent = items.map(item => item.textContent).join(' '); },
        remove() { this.isConnected = false; if (toast === this) toast = undefined; },
        classList: { add() {} },
      }),
      body: { append(el) { toast = el; toast.isConnected = true; } },
    },
  };
  const previous = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  t.after(() => {
    mod.resetStoryUnlockState();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return {
    get toast() { return toast; },
    open() { modal = new EventTarget(); },
    close() { const last = modal; modal = undefined; last.dispatchEvent(new Event('close')); },
  };
}

test('同一文件确认归类后重新播放会再次识别，暂停续播保留已听时长', async t => {
  const ui = setup(t);
  const audio = Object.assign(new EventTarget(), { duration: 210, paused: false });
  const player = Object.assign(new EventTarget(), { audio, video: new EventTarget(), media: audio,
    current: { id: 'a', name: 'ヨルシカ - ヒッチコック', kind: 'audio' } });
  let assignments = [];
  mod.installStoryUnlockTracker(player, () => {}, async item => listeningPage(item, assignments));
  async function listen(seconds) {
    audio.dispatchEvent(new Event('timeupdate'));
    for (let i = 0; i < seconds; i++) {
      t.mock.timers.tick(1000);
      audio.dispatchEvent(new Event('timeupdate'));
    }
    await Promise.resolve();
  }
  player.dispatchEvent(new Event('play-session'));
  await listen(31);
  assert.equal(ui.toast, undefined);
  assignments = [{ mediaId: 'a', releaseId: '70', track: 'ヒッチコック' }];
  player.dispatchEvent(new Event('play-session'));
  await listen(17);
  audio.paused = true;
  audio.dispatchEvent(new Event('pause'));
  t.mock.timers.tick(60000);
  audio.paused = false;
  audio.dispatchEvent(new Event('play'));
  await listen(12);
  assert.equal(ui.toast, undefined);
  await listen(1);
  assert.equal(mod.loadStoryUnlockState().chapters['second-person']?.songTitle, 'ヒッチコック');
  assert.match(ui.toast.textContent, /ヒッチコック/);
});

test('图录关闭后逐条提示，点击重开后继续等待，重置撤回当前和待显示提示', t => {
  const ui = setup(t);
  const opened = [];
  const unlock = name => mod.showStoryKeepsakeToast(mod.applyStoryDiscovery('ヨルシカ - ' + name), location => {
    opened.push(location);
    ui.open();
  });
  ui.open();
  unlock('藍二乗');
  unlock('春泥棒');
  unlock('嘘月');
  assert.equal(ui.toast, undefined);
  t.mock.timers.tick(30000);
  ui.close();
  assert.match(ui.toast.textContent, /藍二乗/);
  ui.toast.onclick();
  assert.deepEqual(opened, [{ chapter: 'prologue', songTitle: '藍二乗' }]);
  t.mock.timers.tick(30000);
  assert.equal(ui.toast, undefined);
  ui.close();
  assert.match(ui.toast.textContent, /春泥棒/);
  mod.resetStoryUnlockState();
  assert.equal(ui.toast, undefined);
  ui.open();
  unlock('嘘月');
  mod.resetStoryUnlockState();
  ui.close();
  t.mock.timers.tick(30000);
  assert.equal(ui.toast, undefined);
  assert.equal(opened.length, 1);
});

test('关闭图录时重新核对进度，跳过失效篇章，提示定时结束后显示下一条', t => {
  const ui = setup(t);
  ui.open();
  for (const title of ['藍二乗', '春泥棒', '嘘月']) {
    mod.showStoryKeepsakeToast(mod.applyStoryDiscovery('ヨルシカ - ' + title), () => {});
  }
  const state = mod.loadStoryUnlockState();
  delete state.chapters.prologue;
  mod.saveStoryUnlockState(state);
  ui.close();
  assert.match(ui.toast.textContent, /春泥棒/);
  ui.open();
  t.mock.timers.tick(7000);
  t.mock.timers.tick(260);
  assert.equal(ui.toast, undefined);
  ui.close();
  assert.match(ui.toast.textContent, /春泥棒/);
  t.mock.timers.tick(7000);
  t.mock.timers.tick(260);
  assert.match(ui.toast.textContent, /嘘月/);
  t.mock.timers.tick(7000);
  t.mock.timers.tick(260);
  assert.equal(ui.toast, undefined);
});
