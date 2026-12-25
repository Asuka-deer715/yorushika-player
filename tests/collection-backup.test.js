import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync, readFileSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {collectBackupSettings, mergeBackupSettings} from '../dist/browser/shared/collection-backup.js';
const require=createRequire(import.meta.url);
const {LibraryStore}=require('../dist/main/library/library-store.js');
const {CollectionStore}=require('../dist/main/collection/collection-store.js');
const {parseCollection,portableFiles,maxBackupBytes}=require('../dist/main/collection/backup-format.js');

class MemoryStorage {
  data=new Map();
  get length(){return this.data.size;}
  key(index){return [...this.data.keys()][index]??null;}
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){this.data.set(k,v);}
  removeItem(k){this.data.delete(k);}
}
function fixture(t){
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'yoru-backup-')));
  const opened=[];
  t.after(()=>{
    for(const store of opened)store.close();
    rmSync(dir,{recursive:true,force:true});
  });
  function profile(file){
    const filename=join(dir,file+'.sqlite');
    const library=new LibraryStore(filename),store=new CollectionStore(filename),db=new DatabaseSync(filename);
    opened.push(db,store,library);
    return {db,library,store,backup:store.backup};
  }
  const source=profile('source'),dest=profile('target');
  const root=join(dir,'Music');
  mkdirSync(join(root,'夏草'),{recursive:true});
  const file=join(root,'夏草','カトレア.flac');
  writeFileSync(file,'PRIVATE_AUDIO');
  writeFileSync(join(root,'two.mp3'),'PRIVATE_MP3');
  source.library.add('F:\\Music\\夏草\\カトレア.flac','カトレア','audio');
  source.library.add('F:\\Music\\two.mp3','two','audio');
  source.library.add('C:\\Unrelated\\photo.mov','unreferenced','mv');
  const [a,b]=source.library.list();
  source.library.setCatalogTags(a.path,{artist:'ヨルシカ',album:'夏草',title:a.name});
  const online={kind:'audio',id:'qq:X99',name:'Online',url:'https://PRIVATE_STREAM',cookie:'PRIVATE_COOKIE',
    routing:{title:'test',artist:'test',token:'PRIVATE_TOKEN'}};
  source.store.importPlaylist('合集','中文 description',[{localId:a.id},{track:online},{localId:b.id}]);
  const [p]=source.store.playlists();
  source.store.reorder(p.id,[b.id,online.id,a.id]);
  source.store.setPlaylistCover(p.id,'PRIVATE_COVER');
  source.store.setLikedTrack(a,true);
  source.store.setLikedTrack(online,true);
  source.store.setOffset(b.id,35);
  source.store.setOffset(online.id,-15);
  source.db.exec("CREATE TABLE dummy_auth(token TEXT); INSERT INTO dummy_auth VALUES('PRIVATE_ACCOUNT')");
  const storage=new MemoryStorage();
  const timing={format:'yorushika-lyric-timing',version:1,name:'time',author:'editor',
    track:{title:'song',artist:'singer',durationMs:60000,lyricsFingerprint:'1'.repeat(64)},
    lines:[{index:0,anchors:[{at:0,ms:100}]}]};
  const key=(id)=>'lyric-timing:v1:'+id+':60000:'+timing.track.lyricsFingerprint;
  storage.setItem('private-login','PRIVATE_PASSWORD');
  storage.setItem('lyric-bookmarks',JSON.stringify([{id:a.id,title:a.name,time:null,text:'one'},
    {id:online.id,title:online.name,text:'two',time:5,online}]));
  storage.setItem('catalog-favorite-releases','["summer"]');
  storage.setItem('desktop-theme','toubou');
  storage.setItem('toubou-title-sizes-v1',JSON.stringify([[a.id,76]]));
  storage.setItem('toubou-title-colors-v1',JSON.stringify([[a.id,'#304060']]));
  storage.setItem('inkflow-show-wash','false');
  storage.setItem('desktop-themes',JSON.stringify([{id:'custom-xyz',name:'my theme',bg:'#123456',surface:'#f4f4f4',
    text:'#333333',muted:'#999999',accent:'#202020',line:'#eeeeee'}]));
  storage.setItem('lyric-line-offsets:'+a.id,'{"1.00":0.5}');
  storage.setItem(key(a.id),JSON.stringify(timing));
  const raw=source.backup.export(collectBackupSettings(storage));
  return {dir,source,dest,root,file,a,b,p,online,raw,key};
}

test('portable paths group Windows drives and macOS directories without losing subfolders',()=>{
  const paths=['F:\\Music\\one\\a.flac','F:\\Music\\b.mp3','G:\\CD\\song.mp3',
    '/Users/alex/Music/one/a.flac','/Users/alex/Music/b.mp3'];
  const result=portableFiles(paths.map(path=>({id:randomUUID(),name:'song',path,kind:'audio'})));
  assert.deepEqual(result.roots,['F:\\Music','G:\\CD','/Users/alex/Music']);
  assert.deepEqual(result.media.map(m=>m.relative),['one/a.flac','b.mp3','song.mp3','one/a.flac','b.mp3']);
});

test('export only includes referred media metadata, curated settings and no auth/cover/stream fields',t=>{
  const {raw}=fixture(t);
  assert.doesNotMatch(raw,/PRIVATE|password|cookie|token|https?:|local-media|Unrelated|private-login/i);
  const data=parseCollection(raw);
  assert.deepEqual(data.roots,['F:\\Music']);
  assert.equal(data.media.length,2);
  assert.equal(data.settings['desktop-theme'],'toubou');
});

test('preview never writes; missing files block apply and cancellation invalidates token',async t=>{
  const {dest,dir,root,raw}=fixture(t);
  const {token}=dest.backup.open(raw);
  assert.throws(()=>dest.backup.commit(token));
  assert.equal((await dest.backup.map(token,0,dir)).roots[0].missing,2);
  await assert.rejects(dest.backup.prepare(token));
  const ok=await dest.backup.map(token,0,root);
  assert.equal(ok.canApply,true);
  assert.deepEqual(dest.library.list(),[]);
  assert.deepEqual(dest.store.playlists(),[]);
  dest.backup.discard(token);
  await assert.rejects(dest.backup.prepare(token));
});

test('new root reuses imported media identity for mixed playlists, likes, bookmarks and timing; repeat is idempotent',async t=>{
  const {dest,raw,root,file,a,b,p,online,key}=fixture(t);
  dest.library.add(file,'existing title','audio');
  const [existing]=dest.library.list();
  dest.store.setOffset(online.id,999);
  const local=new MemoryStorage();
  local.setItem('desktop-theme','paper');
  local.setItem('catalog-favorite-releases','["old"]');
  local.setItem('private-login','DO_NOT_CHANGE');
  for(const applyStyle of [false,true]){
    const preview=dest.backup.open(raw);
    assert.equal(preview.existing,applyStyle?1:0);
    await dest.backup.map(preview.token,0,root);
    const patch=await dest.backup.prepare(preview.token);
    await mergeBackupSettings(local,patch,applyStyle,()=>dest.backup.commit(preview.token));
    assert.equal(local.getItem('desktop-theme'),applyStyle?'toubou':'paper');
    assert.equal(local.getItem('private-login'),'DO_NOT_CHANGE');
    assert.deepEqual(JSON.parse(local.getItem('catalog-favorite-releases')),['old','summer']);
    const bookmarks=JSON.parse(local.getItem('lyric-bookmarks'));
    assert.equal(bookmarks.length,2);
    assert.equal(bookmarks[0].id,existing.id);
    assert.equal(bookmarks[1].online.id,online.id);
    assert.equal(JSON.parse(local.getItem('desktop-themes')).length,1);
    assert.equal(local.getItem('lyric-line-offsets:'+existing.id),'{"1.00":0.5}');
    assert.ok(local.getItem(key(existing.id)));
    assert.deepEqual(JSON.parse(local.getItem('toubou-title-sizes-v1')),[[existing.id,76]]);
    assert.deepEqual(JSON.parse(local.getItem('toubou-title-colors-v1')),[[existing.id,'#304060']]);
    assert.equal(local.getItem('inkflow-show-wash'),'false');
    assert.equal(local.getItem(key(a.id)),null);
    assert.equal(dest.library.list().length,2);
    assert.equal(dest.library.get(existing.id).name,'existing title');
    const [list]=dest.store.playlists();
    assert.equal(list.id,p.id);
    assert.equal(list.description,p.description);
    assert.deepEqual(list.mediaIds,[b.id,online.id,existing.id]);
    assert.deepEqual(list.addedMediaIds,[existing.id,online.id,b.id]);
    assert.equal(list.onlineTracks[0].url,'local-media://qq/X99');
    assert.deepEqual(new Set(dest.store.likedTracks().map(l=>l.id)),new Set([existing.id,online.id]));
    assert.equal(dest.db.prepare('SELECT offset FROM online_lyric_offsets').get().offset,999);
    assert.equal(dest.db.prepare('SELECT offset FROM lyric_offsets').get().offset,35);
  }
  assert.equal(readFileSync(file,'utf8'),'PRIVATE_AUDIO');
});

test('invalid, oversized, partial, tampered and traversal payloads leave both stores untouched',t=>{
  const {raw,dest}=fixture(t);
  for(const change of [
    d=>d.version=99,d=>delete d.settings,d=>d.settings['auth-token']='secret',d=>d.likes[0].url='https://example.com',
    d=>d.media[0].relative='../bad.mp3',d=>d.media[0].relative='/tmp/bad.flac',
    d=>d.media[0].relative='D:\\bad.flac',d=>d.media[0].relative='x.exe',
    d=>d.media[0].relative='x.mp3:alt.mp3',d=>d.playlists[0].mediaIds.push(randomUUID()),
    d=>d.offsets[0].offset=1e9,d=>d.settings['desktop-theme']='javascript:alert(1)',
    d=>d.settings['lyric-bookmarks']='[{"id":"evil"}]',
    d=>d.settings[Object.keys(d.settings).find(k=>k.startsWith('lyric-timing:'))]='{}',
  ]){
    const data=JSON.parse(raw);change(data);
    assert.throws(()=>dest.backup.open(JSON.stringify(data)));
  }
  assert.throws(()=>dest.backup.open(raw.slice(0,-1)));
  assert.throws(()=>dest.backup.open(' '.repeat(maxBackupBytes+1)));
  assert.deepEqual(dest.library.list(),[]);
  assert.deepEqual(dest.store.likedTracks(),[]);
});

test('junction or symlink escape cannot bind external media',async t=>{
  const {raw,root,dest,dir}=fixture(t);
  const outside=join(dir,'other');
  mkdirSync(outside);
  writeFileSync(join(outside,'カトレア.flac'),'external');
  symlinkSync(outside,join(root,'link'),process.platform==='win32'?'junction':'dir');
  const data=JSON.parse(raw);
  data.media[0].relative='link/カトレア.flac';
  const {token}=dest.backup.open(JSON.stringify(data));
  assert.equal((await dest.backup.map(token,0,root)).canApply,false);
  await assert.rejects(dest.backup.prepare(token));
});

test('SQL abort rolls back media, lists, favorites, offsets and renderer writes',async t=>{
  const {raw,dest,root}=fixture(t);
  dest.db.exec("CREATE TRIGGER fail BEFORE INSERT ON lyric_offsets BEGIN SELECT RAISE(ABORT,'simulate full disk'); END;");
  const {token}=dest.backup.open(raw);
  await dest.backup.map(token,0,root);
  const settings=await dest.backup.prepare(token), local=new MemoryStorage();
  local.setItem('desktop-theme','charcoal');
  await assert.rejects(mergeBackupSettings(local,settings,true,()=>dest.backup.commit(token)),/simulate full disk/);
  assert.deepEqual(dest.library.list(),[]);
  assert.deepEqual(dest.store.playlists(),[]);
  assert.deepEqual(dest.store.likedTracks(),[]);
  assert.deepEqual([...local.data],[['desktop-theme','charcoal']]);
});

test('existing media through an alternate directory spelling keeps its ID and references',async t=>{
  const {dest,dir,root,raw,a}=fixture(t);
  const alias=join(dir,'alternate-root');
  symlinkSync(root,alias,process.platform==='win32'?'junction':'dir');
  const path=join(alias,'夏草','カトレア.flac');
  dest.library.add(path,'existing title','audio');
  const [existing]=dest.library.list();
  const preview=dest.backup.open(raw);
  await dest.backup.map(preview.token,0,root);
  const settings=await dest.backup.prepare(preview.token);
  dest.backup.commit(preview.token);
  assert.equal(dest.library.list().length,2);
  assert.equal(dest.library.get(existing.id).path,path);
  assert.equal(dest.library.list().some(row=>row.id===a.id),false);
  assert.equal(JSON.parse(settings['lyric-bookmarks'])[0].id,existing.id);
  assert.equal(dest.store.likedTracks().filter(x=>x.id===existing.id).length,1);
});
test('same library moves disconnected paths without overwriting playlist edits',async t=>{
  const {raw,source,dir,root,a,p,file}=fixture(t);
  source.db.prepare('UPDATE media SET path=?||id').run(join(dir,'nonexistent'));
  source.store.renamePlaylist(p.id,'Kept');
  const {token}=source.backup.open(raw);
  await source.backup.map(token,0,root);
  await source.backup.prepare(token);
  source.backup.commit(token);
  assert.equal(source.library.get(a.id).path,realpathSync.native(file));
  assert.equal(source.store.playlists()[0].name,'Kept');
  assert.deepEqual(source.store.playlists()[0].mediaIds,[p.mediaIds[2],p.mediaIds[1],p.mediaIds[0]]);
});

test('online-only collection needs no root mapping; credentials and optional artwork stay local',async t=>{
  const {dest,source,online}=fixture(t);
  dest.store.setLikedTrack(online,true);
  const json=dest.backup.export({'desktop-theme':'paper'});
  assert.deepEqual(JSON.parse(json).roots,[]);
  const p=source.backup.open(json);
  assert.ok(p.canApply);
  await source.backup.prepare(p.token);
  source.backup.commit(p.token);
  assert.equal(source.store.likedTracks().length,2);
  assert.equal(source.store.playlists()[0].cover,'PRIVATE_COVER');
  assert.throws(()=>source.backup.commit(p.token));
});

test('storage quota failure rolls back earlier writes without attempting SQL',async()=>{
  const local=new MemoryStorage();
  let called=false;
  local.setItem=function(k,v){if(k==='desktop-font')throw Error('quota');this.data.set(k,v);};
  await assert.rejects(mergeBackupSettings(local,{'desktop-theme':'toubou','desktop-font':'serif'},true,async()=>{called=true;}),/quota/);
  assert.equal(called,false);
  assert.equal(local.length,0);
});
