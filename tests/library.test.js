import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { LibraryStore } = require('../dist/main/library/library-store.js');
const { LibraryService } = require('../dist/main/library/library-service.js');
const { CollectionStore } = require('../dist/main/collection/collection-store.js');

for (const damage of [false, true]) test('路径升级保留既有孤立行，拒绝迁移新增的外键损坏 damage=' + damage, t => {
  const sqlite = require('node:sqlite');
  const db = new sqlite.DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys = OFF;
    CREATE TABLE media(id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, path TEXT NOT NULL COLLATE NOCASE UNIQUE);
    INSERT INTO media VALUES ('song', 'A', 'audio', 'a.wav');
    CREATE TABLE playlists(id TEXT PRIMARY KEY);
    CREATE TABLE playlist_entries(playlist_id TEXT REFERENCES playlists(id), media_id TEXT REFERENCES media(id));
    INSERT INTO playlist_entries VALUES ('old', 'song');
    PRAGMA foreign_keys = ON;
  `);
  const before = db.prepare('PRAGMA foreign_key_check').all();
  assert.equal(before.length, 1);
  t.mock.method(sqlite, 'DatabaseSync', function() { return db; });
  if (damage) {
    // Exchange the old orphan for a new violation. The total count stays the same.
    const exec = db.exec.bind(db);
    t.mock.method(db, 'exec', sql => {
      exec(sql);
      if (/RENAME TO media/i.test(sql)) exec("INSERT INTO playlists VALUES ('old'); DELETE FROM media;");
    });
    assert.throws(() => new LibraryStore(':memory:'), /关联完整性/);
  } else {
    assert.equal(new LibraryStore(':memory:').get('song').name, 'A');
  }
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE name='media'").get().sql;
  assert.equal(schema.includes('NOCASE'), damage);
  assert.equal(db.prepare('SELECT id FROM media').get().id, 'song');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), before);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
});

test('默认导入前缀不能代替歌手署名，明确归类后才允许图录播放和解锁', async context => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  context.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const { atlasAudio, listeningPage, playingAtlas } = await import('../dist/browser/desktop/story/song-atlas.js');
  const { catalogMatches } = await import('../dist/browser/desktop/catalog/catalog-matching.js');
  const { findPage } = await import('../dist/browser/desktop/story/atlas-editions.js');
  const page = findPage('6', '藍二乗');
  const root = resolve('.runtime/tests');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'atlas-import-'));
  const filename = join(directory, 'library.sqlite');
  const store = new LibraryStore(filename);
  const collection = new CollectionStore(filename);
  context.after(async () => {
    collection.close();
    store.close();
    await rm(directory, { recursive: true, force: true });
  });
  const service = new LibraryService(store);
  const files = ['02 藍二乗.flac', 'ヨルシカ-藍二乗.wav', '他人 - 藍二乗.mp3', 'ヨルシカ- 藍二乗.ogg'];
  const paths = files.map(name => join(directory, name));
  for (const path of paths) await writeFile(path, 'audio');
  const result = await service.importFiles(paths, 'audio');
  assert.deepEqual(result.failures, []);
  const [bare, compact, other, spaced] = await service.list();
  assert.equal(bare.name, 'ヨルシカ - 藍二乗');
  assert.equal(listeningPage({ ...bare, routing: { artist: 'ヨルシカ', title: '藍二乗' } }, []), undefined);
  for (const item of [bare, other]) {
    assert.equal(catalogMatches(item, page.album, page.track), false);
    assert.equal(playingAtlas(item, []), undefined);
    assert.equal(listeningPage(item, []), undefined);
    assert.equal(atlasAudio([item], []).size, 0);
  }
  for (const item of [compact, spaced]) {
    assert.equal(catalogMatches(item, page.album, page.track), true);
    assert.equal(listeningPage(item, []), page);
  }
  collection.assignCatalog(bare.id, '6', page.track);
  const assigned = collection.assignCatalog(other.id, '6', page.track);
  assert.equal(listeningPage(bare, assigned), page);
  assert.equal(atlasAudio([bare], assigned).get(page), bare);
  assert.equal(listeningPage(other, assigned), undefined);
  assert.equal(listeningPage({ ...compact, name: '他人 - 藍二乗' }, []), undefined);
  assert.equal(listeningPage({ ...bare, sourcePath: 'C:\\music\\02 藍二乗.flac' }, []), undefined);
});

test('扫描音乐文件夹及子文件夹，重复导入时跳过已有歌曲', async () => {
  const root = resolve('.runtime/tests');await mkdir(root,{recursive:true});
  const directory = await mkdtemp(join(root,'audio-folder-'));const music=join(directory,'music');const nested=join(music,'album');await mkdir(nested,{recursive:true});
  const first=join(music,'song.MP3'),second=join(nested,'track.flac');await writeFile(first,'a');await writeFile(second,'b');await writeFile(join(nested,'note.txt'),'not audio');
  const store=new LibraryStore(join(directory,'library.sqlite'));
  try{
    const service=new LibraryService(store);const result=await service.importAudioFolder(music);
    assert.deepEqual(result.scan,{found:2,duplicates:0});assert.equal(result.importedIds.length,2);assert.equal(result.failures.length,0);
    const again=await service.importAudioFolder(music);assert.deepEqual(again.scan,{found:2,duplicates:2});assert.equal(again.importedIds.length,0);
    assert.equal(await readFile(first,'utf8'),'a');assert.equal(await readFile(second,'utf8'),'b');
  }finally{store.close();await rm(directory,{recursive:true});}
});

test('移除视频清理关联并保留原始文件', async () => {
  const root = resolve('.runtime/tests');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'remove-video-'));
  const database = join(directory, 'library.sqlite');
  const video = join(directory, 'video.mp4');
  const audio = join(directory, 'song.mp3');
  await writeFile(video, 'video');
  await writeFile(audio, 'audio');
  const store = new LibraryStore(database);
  const collection = new CollectionStore(database);
  try {
    const service = new LibraryService(store);
    const song = (await service.importFiles([audio], 'audio')).items[0];
    const mv = (await service.importFiles([video], 'mv')).items.find(item => item.kind === 'mv');
    collection.linkVideo(song.id, mv.id);
    collection.addCatalogVideo('release', 'track', mv.id);
    await assert.rejects(service.removeVideo(song.id), /视频/);
    assert.deepEqual((await service.removeVideo(mv.id)).map(item => item.id), [song.id]);
    assert.deepEqual(collection.videos(song.id), []);
    assert.deepEqual(collection.catalogVideos(), []);
    assert.equal(await readFile(video, 'utf8'), 'video');
  } finally {
    collection.close();
    store.close();
    await rm(directory, { recursive: true });
  }
});

test('保存、重复导入、部分失败、重启与失效文件重关联', async () => {
  const root = resolve('.runtime/tests');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'library-'));
  const file = join(directory, '歌曲.mp3');
  const database = join(directory, 'library.sqlite');
  await writeFile(file, 'test fixture');
  let store = new LibraryStore(database);
  try {
    let service = new LibraryService(store);
    const result = await service.importFiles([file, file, join(directory, 'missing.mp3')], 'audio');
    assert.equal(result.items.length, 1);
    assert.equal(result.failures.length, 1);
    const id = result.items[0].id;
    store.close();
    store = new LibraryStore(database);
    service = new LibraryService(store);
    assert.equal((await service.list())[0].id, id);
    await rm(file);
    assert.equal((await service.list())[0].missing, true);
    const replacement = join(directory, 'replacement.mp3');
    await writeFile(replacement, 'replacement');
    const relinked = await service.relink(id, replacement);
    assert.equal(relinked[0].id, id);
    assert.equal(relinked[0].missing, false);
    assert.throws(() => store.get('unknown'), /不存在/);
    await assert.rejects(service.relink(id, join(directory, 'wrong.mp4')), /类型/);
  } finally {
    store.close();
    await rm(directory, { recursive: true });
  }
});
