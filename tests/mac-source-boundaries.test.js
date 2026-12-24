import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {findLocalMvForCatalog} from '../dist/browser/desktop/playback/window-train-mv.js';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const old = {secret:'fixture', qq:'old-qq', kugou:{userid:'111', token:'old-kg'}};

function accounts(t, data, locked = false) {
  const ipc = new Map();
  const frame = {url:'file:///app'};
  const event = {senderFrame:frame, sender:{mainFrame:frame, isDestroyed:()=>false}};
  const disk = {data, locked, writes:0, probes:0};
  const block = () => assert.fail('unexpected network request');
  t.mock.method(globalThis, 'fetch', block);
  const stubs = {
    'node:fs': {
      existsSync: () => disk.data != null,
      mkdirSync() {},
      readFileSync() {
        if (disk.data == null) throw Object.assign(Error('missing'), {code:'ENOENT'});
        return Buffer.from(disk.data);
      },
      writeFileSync(_, bytes) { disk.data = bytes.toString(); disk.writes++; },
    },
    electron: {
      ipcMain: {handle:(key, fn) => ipc.set(key, fn)}, net:{fetch:block},
      safeStorage: {
        isEncryptionAvailable() { disk.probes++; return true; },
        encryptString: s => Buffer.from(s),
        decryptString(bytes) {
          if (disk.locked) throw Error('access denied');
          return bytes.toString();
        },
      },
    },
    '@yakult-green-tea/qq-music-api/serverless': {
      async handleRequest(req) {
        switch (new URL(req.url).pathname) {
          case '/login/qr/key': return Response.json({data:{unikey:'stub'}});
          case '/login/qr/create': return Response.json({data:{qrimg:'data:image/png;base64,QQ=='}});
          case '/login/qr/check': return Response.json({code:803}, {headers:{'set-cookie':'qqmusic_session=new-qq;'}});
          case '/logout': return Response.json({});
          default: return block();
        }
      },
    },
  };
  const load = Module._load;
  t.mock.method(Module, '_load', function(id, ...args) {
    return Object.hasOwn(stubs, id) ? stubs[id] : load.call(this, id, ...args);
  });
  const file = require.resolve('../src/main/online/platform-accounts.cjs');
  delete require.cache[file];
  require(file).registerAccounts('/simulated', frame.url);
  return {disk, call:(name, platform) => ipc.get('platform:' + name)(event, platform)};
}

test('no account file or keychain probe on clean startup and empty logout', async t => {
  const {call, disk} = accounts(t);
  for (const platform of ['qq', 'kugou']) {
    assert.equal(call('has-session', platform), false);
    await call('logout', platform);
  }
  assert.equal(disk.writes, 0);
  assert.equal(disk.probes, 0);
});

test('locked sessions cannot be overwritten, retry keeps the device identity even on last logout', async t => {
  const {call, disk} = accounts(t, JSON.stringify(old), true);
  await assert.rejects(call('qr', 'qq'), /无法读取/);
  await assert.rejects(call('logout', 'kugou'), /无法读取/);
  assert.equal(disk.writes, 0);
  disk.locked = false;
  await call('logout', 'kugou');
  assert.deepEqual(JSON.parse(disk.data), {...old, kugou:null});
  await call('logout', 'qq');
  assert.deepEqual(JSON.parse(disk.data), {...old, qq:'', kugou:null});
});

test('a removed unreadable session file can be recreated only after successful login', async t => {
  const {call, disk} = accounts(t, '{malformed');
  await assert.rejects(call('qr', 'qq'), /无法读取/);
  disk.data = null;
  await call('qr', 'qq');
  assert.equal(disk.writes, 0);
  assert.equal(await call('poll', 'qq'), 803);
  assert.equal(disk.writes, 1);
  const saved = JSON.parse(disk.data);
  assert.equal(saved.qq, 'new-qq');
  assert.equal(saved.kugou, null);
  assert.ok(saved.secret);
});

test('a title match cannot bring back a video bound to another release', async t => {
  const track = 'ヒッチコック';
  const video = id => ({id, name:track, kind:'mv', missing:false, url:'local-media://library/'+id});
  globalThis.window = {collection:{catalogVideos:async()=>[{releaseId:'7', track, videoId:'other'}]}};
  t.after(()=>{delete globalThis.window;});
  assert.equal(await findLocalMvForCatalog(track, [video('other')], '70'), null);
  assert.equal((await findLocalMvForCatalog(track, [video('other'), video('free')], '70'))?.id, 'free');
});

test('QQ share keeps album and version from both legacy and current fields through the installed SDK', async t => {
  const block = () => assert.fail('unexpected socket');
  t.mock.method(require('node:net').Socket.prototype, 'connect', block);
  const singer = [{name:'n-buna'}];
  const songlist = [
    {songmid:'old', songname:'花', albumname:'初版', singer},
    {mid:'new', name:'花', title:'花 (Live)', album:{name:'公演'}, singer},
    {mid:'edit', name:'花', title:'花 (Remix)', album:{title:'再版'}, singer},
  ];
  t.mock.method(globalThis, 'fetch', async input => {
    assert.equal(new URL(input.url ?? input).searchParams.get('disstid'), '1234567');
    return Response.json({code:0, cdlist:[{dissname:'夜鹿', songlist}]});
  });
  const {createPlaylistImporterRegistry} = require('../src/main/online/playlist-importers.cjs');
  const result = await createPlaylistImporterRegistry().parse('https://y.qq.com/n/ryqq/playlist/1234567');
  assert.deepEqual(result.tracks.map(t=>[t.mediaId, t.title, t.artist, t.album]), [
    ['qq:old', '花', 'n-buna', '初版'],
    ['qq:new', '花 (Live)', 'n-buna', '公演'],
    ['qq:edit', '花 (Remix)', 'n-buna', '再版'],
  ]);
});
