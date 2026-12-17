import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasPlayback, listeningPage } from '../dist/browser/desktop/story/song-atlas.js';
import { findPage } from '../dist/browser/desktop/story/atlas-editions.js';
import { onlineAudioRecord } from '../dist/browser/desktop/online/source-recovery.js';
import { applyStoryDiscovery, canReadChapter, loadStoryUnlockState } from '../dist/browser/desktop/story/story-unlock.js';

test('the official QQ single can unlock 夜行 and reuse its already-playing stream', context => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const stored = new Map();
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: key => stored.delete(key),
  }});
  context.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : delete globalThis.localStorage);
  const page = findPage('15', '夜行');
  const credit = { id: 'testNightJourney', title: '夜行', artist: 'ヨルシカ', album: '夜行' };
  const media = onlineAudioRecord('qq', credit);
  assert.ok(page.chapterKey);
  assert.equal(listeningPage(media, []), page);
  assert.equal(atlasPlayback(page, media, new Map()), media);
  assert.equal(canReadChapter(loadStoryUnlockState(), page.chapterKey), false);
  assert.ok(applyStoryDiscovery(page.track, new Date(), page.album.id));
  assert.equal(canReadChapter(loadStoryUnlockState(), page.chapterKey), true);
  for (const variant of [
    { album: '夜行（伴奏）' }, { album: '盗作 LIVE' }, { album: 'Unrelated' },
    { title: '夜行 (Live)' }, { title: '夜行 (Instrumental)' }, { artist: 'Cover Artist' },
  ]) {
    const wrong = onlineAudioRecord('qq', { ...credit, ...variant });
    assert.equal(listeningPage(wrong, []), undefined);
    assert.ok(!atlasPlayback(page, wrong, new Map()));
  }
});
