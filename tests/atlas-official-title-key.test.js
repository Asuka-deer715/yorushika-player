import test from 'node:test';
import assert from 'node:assert/strict';
import { findPage } from '../dist/browser/desktop/story/atlas-editions.js';
import { atlasSpread } from '../dist/browser/desktop/story/song-atlas.js';

test('the atlas index links to the reader using the official or legacy track key', () => {
  const release = 'collab-s-toki';
  const title = '#時をめくる指';
  const page = findPage(release, title);
  assert.equal(page?.track, title);
  assert.equal(findPage(release, '時をめくる指'), page);
  assert.equal(atlasSpread(release, title)?.page, page);
  assert.equal(atlasSpread(release, '時をめくる指')?.page, page);
  assert.equal(findPage('15', title), undefined);
  assert.equal(findPage(release, title + ' (Inst.)'), undefined);
});
