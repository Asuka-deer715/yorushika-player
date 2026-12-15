import test from 'node:test';
import assert from 'node:assert/strict';
import * as classic from '../dist/browser/desktop/story/classic-progress.js';
import * as story from '../dist/browser/desktop/story/story-unlock.js';
import { catalogPages } from '../dist/browser/desktop/story/atlas-editions.js';

function storage(t, saved) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  if (saved) data.set(story.STORY_UNLOCK_STORAGE_KEY, JSON.stringify(saved));
  const writes = [];
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) { writes.push(key); data.set(key, value); },
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return writes;
}

test('原版十章及特典在两种阅读方式之间往返，预览不写存档，重置保留 451', t => {
  const stamp = songTitle => ({ songTitle, unlockedAt: '2025.08.31' });
  const chapters = {
    prologue: stamp('蓝二乘'), meeting: stamp('踊ろうぜ'), 'amy-departure': stamp('パレード'),
    'amy-journey': stamp('だから僕は音楽を辞めた'), 'elma-journey': stamp('森の教会'),
    echo: stamp('ノーチラス'), plagiarism: stamp('昼鳶'), 'plagiarism-boy': stamp('逃亡'),
    creation: stamp('春泥棒'), 'creation-moon': stamp('創作'),
  };
  const original = { chapters, keepsakes: { ainijou: chapters.prologue } };
  const writes = storage(t, original);
  assert.deepEqual(classic.loadStoryUnlockState(), original);
  const atlas = story.loadStoryUnlockState();
  assert.deepEqual(atlas.chapters['plagiarism-festival'], chapters['plagiarism-boy']);
  assert.ok(story.canReadChapter(atlas, 'plagiarism-room'));
  assert.equal(atlas.chapters['plagiarism-room'], undefined);
  assert.deepEqual(classic.loadStoryUnlockState(), original);
  assert.deepEqual(writes, []);

  story.applyStoryDiscovery('晴る', new Date(), '70');
  assert.deepEqual(classic.loadStoryUnlockState(), original);
  classic.resetStoryUnlockState();
  assert.equal(story.countUnlockedStoryChapters(), 0);
  assert.deepEqual(classic.loadStoryUnlockState(), { chapters: {}, keepsakes: {} });
  assert.ok(story.is451ThemeUnlocked());
});

test('同名曲区分专辑，同章多次拾得只展示最早一枚，保留同日的收听顺序', t => {
  storage(t);
  const day = new Date(2026, 7, 31);
  story.applyStoryDiscovery('爆弾魔', day, '7');
  assert.deepEqual(classic.loadStoryUnlockState().chapters, {});
  story.applyStoryDiscovery('逃亡', day, '15');
  story.applyStoryDiscovery('爆弾魔', day, '15');
  story.applyStoryDiscovery('夜行', new Date(2026, 8, 1), '15');
  assert.equal(story.countUnlockedStoryChapters(), 4);
  assert.deepEqual(classic.loadStoryUnlockState(), {
    chapters: { 'plagiarism-boy': { songTitle: '逃亡', unlockedAt: '2026.08.31' } }, keepsakes: {},
  });
  assert.equal(story.is451ThemeUnlocked(), false);
});

test('原四张唱片的 47 首歌各自仍点亮原版对应篇章', t => {
  storage(t);
  // Original track numbers, independent of the expanded section keys.
  const albums = {
    6: { prologue: [1, 2], meeting: [3, 4, 5, 6], 'amy-departure': [7, 8, 9, 11], 'amy-journey': [10, 12, 13, 14] },
    2: { 'elma-journey': [1, 2, 3, 4, 9, 10], echo: [5, 6, 7, 8, 11, 12, 13, 14] },
    15: { plagiarism: [1, 2, 3, 5, 9], 'plagiarism-boy': [4, 6, 7, 8, 10, 11, 12, 13, 14] },
    18: { creation: [1, 2, 4], 'creation-moon': [3, 5] },
  };
  for (const [id, groups] of Object.entries(albums)) {
    const pages = catalogPages().filter(page => page.album.id === id);
    assert.equal(pages.length, Object.values(groups).flat().length);
    for (const { track, index } of pages) {
      story.resetStoryUnlockState();
      story.applyStoryDiscovery(track, new Date(), id);
      const expected = Object.keys(groups).find(key => groups[key].includes(index + 1));
      assert.deepEqual(Object.keys(classic.loadStoryUnlockState().chapters), [expected], track);
    }
  }
});
