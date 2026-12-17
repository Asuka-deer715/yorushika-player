import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,mkdtemp,readFile,realpath,rename,rm,symlink,writeFile} from 'node:fs/promises';
import {join,resolve,parse} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const require = createRequire(import.meta.url);
const {LibraryStore} = require('../dist/main/library/library-store.js');
const {LibraryService} = require('../dist/main/library/library-service.js');
const {CollectionStore} = require('../dist/main/collection/collection-store.js');

async function fixture(t) {
  const base = resolve('.runtime','folder-sync-tests');
  await mkdir(base,{recursive:true});
  const dir = await realpath(await mkdtemp(join(base,'test-')));
  const root = join(dir,'Music');
  await mkdir(root);
  const db = join(dir,'library.sqlite');
  const store = new LibraryStore(db), service = new LibraryService(store);
  const collection = new CollectionStore(db);
  const events = [];
  const sync = service.createFolderSync(update=>events.push(update));
  t.after(async()=>{
    sync.close();
    collection.close();
    store.close();
    await rm(dir,{recursive:true,force:true,maxRetries:3});
  });
  return {dir,root,db,store,service,collection,events,sync};
}

async function until(check) {
  for(let i=0;i<100;i++) {
    if(await check()) return;
    await delay(100);
  }
  assert.fail('Timed out waiting for the watcher');
}

test('one-time imports do not opt in; scan only selected music folders and ignore links', async t=>{
  const {root,dir,store,service,sync} = await fixture(t);
  const album = join(root,'Album');
  await mkdir(album);
  await writeFile(join(album,'one.WAV'),'song');
  await writeFile(join(album,'other.mp4'),'video');
  await writeFile(join(album,'being-copied.wav'),'');
  await writeFile(join(dir,'outside.mp3'),'outside');
  await symlink(dir,join(root,'outside'),process.platform==='win32'?'junction':'dir');
  await service.importFiles([join(album,'one.WAV')],'audio','');
  assert.deepEqual(sync.list(),[]);
  await sync.add(root,'');
  await sync.add(root,'');
  assert.equal(sync.list().length,1);
  assert.equal(sync.list()[0].status,'active');
  assert.deepEqual(store.list().map(i=>i.name),['one']);
  await assert.rejects(sync.add(album,''),/子文件夹/);
  await assert.rejects(sync.add(parse(root).root,''),/音乐文件夹/);
  assert.throws(()=>sync.refresh(root),/未找到/);
  assert.throws(()=>sync.stop({id:root}),/未找到/);
});

test('native events coalesce; new files in new subfolders appear, and manual removal stays removed',async t=>{
  const {root,sync,events,store} = await fixture(t);
  await sync.add(root,'suis');
  const [{id}] = sync.list();
  const album = join(root,'新专辑');
  await mkdir(album);
  const song = join(album,'01. 歌.wav');
  await writeFile(song,'data');
  await writeFile(song,'updated');
  await until(()=>store.list().length===1);
  assert.equal(store.list()[0].name,'suis - 歌');
  assert.equal(events.filter(e=>e.mediaChanged).length,1);
  store.removeMedia(store.list()[0].id);
  await sync.refresh(id);
  assert.equal(store.list().length,0);
  await writeFile(join(album,'two.aac'),'second');
  await until(()=>store.list().length===1);
  assert.equal(store.list()[0].name,'suis - two');
  sync.stop(id);
  assert.deepEqual(sync.list(),[]);
  await writeFile(join(album,'three.opus'),'third');
  await delay(1000);
  assert.equal(store.list().length,1);
  assert.equal(await readFile(song,'utf8'),'updated');
});

test('rename, move, removal, disconnect and reconnect retain media IDs, playlists and likes',async t=>{
  const {dir,root,sync,service,store,collection,events} = await fixture(t);
  const a = join(root,'one.wav'), b = join(root,'two.wav');
  await writeFile(a,'first');
  await sync.add(root,'');
  const [{id}] = sync.list();
  const [original] = await service.list();
  collection.setLikedTrack(original,true);
  collection.add(collection.create('my playlist')[0].id,[original.id]);
  await rename(a,b);
  await until(()=>store.get(original.id).name==='two');
  assert.equal(store.get(original.id).name,'two');
  assert.equal(store.get(original.id).path,b);
  store.rename(original.id,'Custom title');
  await rename(b,join(dir,'outside.wav'));
  await sync.refresh(id);
  assert.equal((await service.list())[0].missing,true);
  const album = join(root,'album'), c = join(album,'new.wav');
  await mkdir(album);
  await rename(join(dir,'outside.wav'),c);
  await sync.refresh(id);
  assert.equal(store.get(original.id).path,c);
  assert.equal(store.get(original.id).name,'Custom title');
  await rename(root,join(dir,'disconnected'));
  await sync.refresh(id);
  assert.equal(sync.list()[0].status,'offline');
  assert.equal((await service.list())[0].missing,true);
  assert.deepEqual(collection.playlists()[0].mediaIds,[original.id]);
  assert.equal(collection.likedTracks()[0].id,original.id);
  await rename(join(dir,'disconnected'),root);
  await sync.refresh(id);
  assert.equal(sync.list()[0].status,'active');
  assert.equal(events.at(-1).mediaChanged,true);
  assert.deepEqual((await service.list()).map(x=>[x.id,x.missing]),[[original.id,false]]);
  assert.equal(await readFile(c,'utf8'),'first');
  sync.stop(id);
  assert.equal(store.get(original.id).path,c);
  assert.deepEqual(collection.playlists()[0].mediaIds,[original.id]);
});

test('reopen reconciles offline moves; distinct files with equal sizes are not a match',async t=>{
  const {root,sync,db,store} = await fixture(t);
  await writeFile(join(root,'one.wav'),'first');
  await writeFile(join(root,'two.wav'),'other');
  await sync.add(root,'');
  const [{id}] = sync.list();
  const original = store.list().find(x=>x.name==='one');
  sync.close();
  await rename(join(root,'one.wav'),join(root,'renamed.wav'));
  await rename(join(root,'two.wav'),join(root,'two.bak'));
  await writeFile(join(root,'another.wav'),'third');
  const second = new LibraryStore(db);
  const restarted = new LibraryService(second).createFolderSync(()=>{});
  try {
    assert.equal(restarted.list()[0].id,id);
    await until(()=>restarted.list()[0].status==='active');
    assert.equal(second.list().length,3);
    assert.equal(second.get(original.id).name,'renamed');
    assert.equal(second.list().filter(m=>m.name==='two').length,1);
  } finally { restarted.close();second.close(); }
});

test('watcher failure reports offline, preserves the library, retries and honors stop during scan',async t=>{
  const {root,sync,store,events} = await fixture(t);
  const fs = require('node:fs');
  const original = fs.watch;
  let watcher;
  const mock = t.mock.method(fs,'watch',(...args)=>watcher=original(...args));
  await writeFile(join(root,'one.wav'),'first');
  await sync.add(root,'');
  mock.mock.restore();
  const [{id}] = sync.list();
  watcher.emit('error',Error('disk offline'));
  assert.equal(sync.list()[0].status,'offline');
  assert.equal(store.list().length,1);
  await sync.refresh(id);
  assert.equal(sync.list()[0].status,'active');
  assert.equal(events.at(-1).mediaChanged,true);
  await writeFile(join(root,'two.wav'),'second');
  const pending = sync.refresh(id);
  sync.stop(id);
  await pending;
  assert.equal(store.list().length,1);
  assert.deepEqual(sync.list(),[]);
});
