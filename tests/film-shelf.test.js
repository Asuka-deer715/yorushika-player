import test from 'node:test';
import assert from 'node:assert/strict';
import { albumForSong, filmShelf } from '../dist/browser/desktop/video/film-shelf.js';
import { excludeCatalogMatch } from '../dist/browser/desktop/catalog/catalog-exclusions.js';

const audio = (id, name, routing) => ({ id, name, kind: 'audio', routing, missing: false, url: '' });
const video = (id, name) => ({ id, name, kind: 'mv', missing: false, url: 'local-media://library/' + id });
const song = { releaseId: '18', track: '春泥棒' };
const catalogAudio = audio('catalog-audio:春泥棒', '春泥棒', { artist: 'ヨルシカ', title: '春泥棒', album: '創作' });
const local = audio('local', '夜鹿 - Spring Thief');
const files = [video('link', '个人收藏'), video('album', '春泥棒'), video('wrong', 'ヨルシカ - 春泥棒')];
const ids = result => result.films.map(film => film.record.id);

function fixture(t, assignments = []) {
  const saved = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: k => saved.get(k), setItem: (k, v) => saved.set(k, v) },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return {
    catalogAssignments: async () => assignments,
    catalogVideos: async () => [
      { ...song, videoId: 'album' }, { releaseId: '2', track: '雨とカプチーノ', videoId: 'wrong' },
    ],
    videos: async id => { assert.equal(id, local.id); return ['link']; },
  };
}

test('发行索引只接受唯一署名和版本，重发歌曲按专辑区分', () => {
  assert.deepEqual(albumForSong(local), song);
  assert.deepEqual(albumForSong(audio('a', '春泥棒 - Yorushika')), song);
  assert.deepEqual(albumForSong(catalogAudio), song);
  for (const name of ['春泥棒', '別人 - 春泥棒', '夜鹿 - 春泥棒 (LIVE)', 'ヨルシカ - ヒッチコック']) {
    assert.equal(albumForSong(audio('a', name)), undefined);
  }
  assert.deepEqual(albumForSong(audio('a', '', {
    artist: 'ヨルシカ', title: 'ヒッチコック', album: '負け犬にアンコールはいらない',
  })), { releaseId: '7', track: 'ヒッチコック' });
  assert.equal(albumForSong(audio('a', local.name, { artist: '', title: '春泥棒' })), undefined);
  assert.equal(albumForSong(audio('a', local.name, { artist: 'ヨルシカ', title: '春泥棒', album: '盗作' })), undefined);
});

test('无本地歌曲仍能浏览专辑，只有唯一同曲才继承关联，显式排除有效', async t => {
  const api = fixture(t);
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, files, song)), ['album']);
  const cover = audio(local.id, 'ヨルシカ - 春泥棒（翻唱）');
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, [...files, cover], song)), ['album']);
  const records = [...files, local, audio('other', '別人 - 春泥棒'), audio('unknown', '春泥棒')];
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, records)), ['link', 'album']);
  const duplicate = [...records, audio('duplicate', 'ヨルシカ - 春泥棒')];
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, duplicate)), ['album']);
  excludeCatalogMatch(local.id, song.releaseId, song.track);
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, records)), ['album']);
  assert.deepEqual(ids(await filmShelf(api, local, records)), ['link']);
});

test('手动归类优先于文件名，不能用旧歌名重新吸附其他专辑的 MV', async t => {
  const api = fixture(t, [{ mediaId: local.id, releaseId: '2', track: '雨とカプチーノ' }]);
  const records = [...files, local, video('old', 'Yorushika - Spring Thief')];
  assert.deepEqual(ids(await filmShelf(api, catalogAudio, records)), ['album', 'old']);
  const shelf = await filmShelf(api, local, records);
  assert.deepEqual(ids(shelf), ['link', 'wrong']);
  assert.deepEqual(shelf.onlineTarget.routing, { title:'雨とカプチーノ', artist:'ヨルシカ', album:'エルマ' });
  assert.equal(local.name, '夜鹿 - Spring Thief');
  excludeCatalogMatch(local.id, '2', '雨とカプチーノ');
  assert.equal((await filmShelf(api, local, records)).onlineTarget, undefined);
});
