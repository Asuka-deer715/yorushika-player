import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findLocalMvForCatalog} from '../dist/browser/desktop/playback/window-train-mv.js';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const sqlite = require('node:sqlite');
const fs = require('node:fs');
const {LibraryStore} = require('../dist/main/library/library-store.js');
const frame = {url: 'file:///app'};
const event = {senderFrame: frame, sender: {mainFrame: frame, isDestroyed: () => false}};

// Exercise the production IPC registration, replacing only the system and provider boundaries.
function online(t, name, stubs) {
  const ipc = new Map();
  const block = () => assert.fail('unexpected network request');
  t.mock.method(globalThis, 'fetch', block);
  const electron = {safeStorage: {}, ipcMain: {handle: (key, fn) => ipc.set(key, fn)}, net: {fetch: block}};
  const load = Module._load;
  t.mock.method(Module, '_load', function(id, ...rest) {
    if (id === 'electron') return electron;
    if (Object.hasOwn(stubs, id)) return stubs[id];
    return load.call(this, id, ...rest);
  });
  const file = require.resolve('../src/main/online/' + name + '.cjs');
  delete require.cache[file];
  return {ipc, electron, api: require(file)};
}

const qq = '@yakult-green-tea/qq-music-api/serverless';
const shareUrl = 'https://y.qq.com/n/ryqq/playlist/1234567';
const detail = {cdlist: [{dissname: '夜鹿', songlist: [
  {songmid: 'abc123', songname: 'ヒッチコック', singer: [{name: 'ヨルシカ'}]},
]}]};

test('QQ public playlist provider parses a known response and rejects a non-playlist URL', async t => {
  const {api} = online(t, 'playlist-importers', {});
  const registry = api.createPlaylistImporterRegistry({qqSongListDetail: async () => detail});
  assert.equal((await registry.parse(shareUrl)).tracks[0].mediaId, 'qq:abc123');
  await assert.rejects(registry.parse('https://y.qq.com/n/ryqq/songDetail/abc123'));
});

test('QQ public playlist IPC works without a test-only adapter or a login session', async t => {
  const calls = [];
  const {api, ipc} = online(t, 'playlist-importers', {[qq]: {
    handleRequest: async request => {
      calls.push([new URL(request.url).pathname, request.headers.has('X-QQ-Session'), request.headers.has('cookie')]);
      return Response.json({response: detail});
    },
  }});
  api.registerPlaylistImporters(frame.url);
  const result = await ipc.get('playlist-import:parse')(event, shareUrl);
  assert.deepEqual(calls, [['/getSongListDetail/1234567', false, false]]);
  assert.equal(result.title, '夜鹿');
  assert.equal(result.tracks[0].artist, 'ヨルシカ');
  assert.equal(result.tracks[0].mediaId, 'qq:abc123');
});

for (const mode of ['ok', 'unavailable', 'decrypt-error']) {
  for (const platform of ['qq', 'kugou']) {
    test('re-login on ' + platform + ' preserves the other session after startup storage ' + mode, async t => {
      const old = {qq: 'old-qq', secret: 'fixture', kugou: {userid: '111', token: 'old-kg'}};
      let data = JSON.stringify(old);
      let recovered = false;
      const image = 'data:image/png;base64,QQ==';
      const {api, ipc, electron} = online(t, 'platform-accounts', {
        'node:fs': {
          existsSync: () => true, mkdirSync() {},
          readFileSync: () => Buffer.from(data), writeFileSync: (_, bytes) => { data = bytes.toString(); },
        },
        [qq]: {handleRequest: async req => {
          const route = new URL(req.url).pathname;
          if (route === '/login/qr/key') return Response.json({data: {unikey: 'stub'}});
          if (route === '/login/qr/create') return Response.json({data: {qrimg: image}});
          assert.equal(route, '/login/qr/check');
          return Response.json({code: 803}, {headers: {'set-cookie': 'qqmusic_session=new-qq;'}});
        }},
        kugoumusicapi: {
          login_qr_key: async () => ({body: {data: {qrcode:'stub'}}}),
          login_qr_create: async () => ({body: {data: {base64:image}}}),
          login_qr_check: async () => ({body: {data: {status:4, userid:'222', token:'new-kg'}}}),
        },
      });
      Object.assign(electron.safeStorage, {
        isEncryptionAvailable: () => recovered || mode !== 'unavailable',
        encryptString: s => Buffer.from(s),
        decryptString: bytes => {
          if (!recovered && mode === 'decrypt-error') throw Error('storage locked');
          return bytes.toString();
        },
      });
      api.registerAccounts('/simulated', frame.url);
      assert.deepEqual(JSON.parse(data), old);
      recovered = true;
      await ipc.get('platform:qr')(event, platform);
      assert.equal(await ipc.get('platform:poll')(event, platform), 803);
      const other = platform === 'qq' ? 'kugou' : 'qq';
      const saved = JSON.parse(data);
      assert.deepEqual(saved[other], old[other]);
      assert.equal(saved.secret, old.secret);
      assert.equal(platform === 'qq' ? saved.qq : saved.kugou.token, platform === 'qq' ? 'new-qq' : 'new-kg');
      assert.equal(ipc.get('platform:has-session')(event, other), true);
    });
  }
}

for (const order of [['70'], ['7', '70'], ['70', '7']]) {
  test('catalog MV prefers the selected album for ヒッチコック, links ' + order, async t => {
    const track = 'ヒッチコック';
    const records = order.map(id => ({id, name:'clip-'+id, kind:'mv', missing:false, url:'local-media://library/'+id}));
    globalThis.window = {collection:{
      catalogVideos: async () => order.map(releaseId => ({releaseId, track, videoId:releaseId})),
      catalogAssignments: async () => [],
    }};
    t.after(() => {delete globalThis.window;});
    for (const id of order) {
      assert.equal((await findLocalMvForCatalog(track, records, id))?.id, id);
    }
  });
}

for (const legacy of [false, true]) {
  for (const sensitive of [false, true]) {
    test('media paths preserve volume identity, legacy=' + legacy + ', case-sensitive=' + sensitive, t => {
      const first = '/fixture/Live.mp4', second = '/fixture/live.mp4';
      // Simulate volumes independently of the filesystem used by CI.
      t.mock.method(fs, 'statSync', p => ({dev: 42, ino: sensitive && p === second ? 2 : 1}));
      const db = new sqlite.DatabaseSync(':memory:');
      t.after(() => db.close());
      if (legacy) db.exec(`
        CREATE TABLE media(id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('audio','mv')), path TEXT NOT NULL COLLATE NOCASE UNIQUE);
        INSERT INTO media VALUES('original', 'first', 'mv', '/fixture/Live.mp4');
        CREATE TABLE links(media_id TEXT REFERENCES media(id) ON DELETE CASCADE);
        INSERT INTO links VALUES ('original');
      `);
      t.mock.method(sqlite, 'DatabaseSync', function(){ return db; });
      const store = new LibraryStore(':memory:');
      store.add(first, 'first', 'mv');
      store.add(second, 'second', 'mv');
      store.add(first, 'duplicate', 'mv');
      assert.deepEqual(store.list().map(row => row.path), sensitive ? [first, second] : [first]);
      if (legacy) {
        assert.equal(store.get('original').path, first);
        assert.equal(db.prepare('SELECT media_id FROM links').get().media_id, 'original');
        assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
      }
      assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
    });
  }
}
