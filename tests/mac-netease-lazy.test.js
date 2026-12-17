import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { compileFunction } from 'node:vm';

// Isolate platform, temporary paths and the entire credential store from the host.
const source = new URL('../src/main/online/netease-account.cjs', import.meta.url);
const load = compileFunction(readFileSync(source, 'utf8'), ['module', 'require', 'process']);
const local = createRequire(source);
const frame = { url: 'file:///app' };
const event = { senderFrame: frame, sender: { mainFrame: frame } };
const session = 'MUSIC_U=synthetic;';
const encrypted = 'opaque-fixture';

function start({ platform = 'darwin', access = 'ok' } = {}) {
  const disk = { data: encrypted, reads: 0, probes: 0, decrypts: 0, access };
  const ipc = new Map();
  const isAccount = file => path.basename(file) === 'netease-session.enc';
  const profile = { userId: 2, nickname: 'listener' };
  const api = {
    login_status: async ({ cookie }) => ({ body: { data: { profile: cookie === session ? profile : null } } }),
    lyric_new: async () => ({ body: {} }),
    song_detail: async () => ({ body: { songs: [{ id: 1, mv: 8 }] } }),
    song_url_v1: async ({ cookie }) => ({ body: { data: cookie === session ? [{ url: 'https://m1.music.126.net/song' }] : [] } }),
    playlist_track_all: async ({ cookie }) => ({ body: { code: cookie === session ? 200 : 401, songs: [] } }),
    login_cellphone: async () => ({ body: { code: 200, cookie: 'MUSIC_U=replacement;' } }),
  };
  const stubs = {
    'node:fs': {
      mkdirSync() {},
      existsSync: file => !isAccount(file) || disk.data != null,
      readFileSync(file) {
        if (!isAccount(file)) throw Error('no cache');
        disk.reads++;
        return Buffer.from(disk.data);
      },
      writeFileSync(file, value) { if (isAccount(file)) disk.data = value.toString(); },
      unlinkSync(file) { if (isAccount(file)) disk.data = null; },
    },
    electron: {
      ipcMain: { handle: (key, fn) => ipc.set(key, fn) },
      safeStorage: {
        isEncryptionAvailable() { disk.probes++; return disk.access !== 'unavailable'; },
        decryptString(bytes) {
          disk.decrypts++;
          if (disk.access === 'denied' || String(bytes) !== encrypted) throw Error('synthetic refusal');
          return session;
        },
        encryptString: () => Buffer.from('replacement'),
      },
    },
    './audio-file-cache.cjs': { createAudioFileCache: () => async () => new Response('fixture') },
    './netease-playback-key.cjs': { createPlaybackKeyInitializer: () => async () => {} },
    './netease-web-login.cjs': { openNeteaseLogin: async () => null },
    '../../../dist/shared/collection.js': { parseLyrics: () => [] },
    '@neteasecloudmusicapienhanced/api': api,
  };
  const entry = {};
  load(entry, id => stubs[id] ?? local(id), { platform, env: {} });
  const service = entry.exports.createNetease('/simulated', frame.url);
  return { disk, service, ipc, call: (key, ...args) => ipc.get('netease:' + key)(event, ...args) };
}

test('Mac startup, public metadata and untrusted requests never open an existing session', async () => {
  const { disk, call, ipc } = start();
  await call('lyrics', '1');
  assert.equal(await call('song-mv', '1'), '8');
  assert.throws(() => ipc.get('netease:has-session')({ ...event, senderFrame: {} }), /来源/);
  await assert.rejects(call('tracks', 'invalid'), /编号/);
  assert.deepEqual([disk.probes, disk.reads, disk.decrypts], [0, 0, 0]);
  const result = await Promise.all([call('status'), call('status')]);
  assert.equal(result[0].loggedIn, true);
  assert.equal(call('has-session'), true);
  assert.equal(JSON.stringify(result).includes(session), false);
  assert.equal(disk.decrypts, 1);
});

test('Mac playback, playlists and Listen Together each restore without a prior profile visit', async () => {
  const { service, disk } = start();
  assert.equal((await service.stream('1', new Request('https://example.invalid'))).status, 200);
  assert.equal(disk.decrypts, 1);
  assert.deepEqual(await start().call('tracks', '9'), []);
  assert.equal((await start().service.togetherAccount.openSession()).userId, '2');
});

for (const access of ['denied', 'unavailable']) {
  test('Mac preserves an inaccessible NetEase session and can retry after ' + access, async () => {
    const { disk, call } = start({ access });
    await assert.rejects(call('status'), /无法读取|加密不可用/);
    const attempts = disk.probes;
    await assert.rejects(call('status'), /无法读取|加密不可用/);
    await assert.rejects(call('login-web'), /无法读取|加密不可用/);
    await assert.rejects(call('login-captcha', '13800000000', '123456'), /无法读取|加密不可用/);
    assert.throws(() => call('logout'), /无法读取|加密不可用/);
    assert.equal(disk.data, encrypted);
    assert.equal(disk.probes, attempts);
    disk.access = 'ok';
    assert.throws(() => call('has-session'), /无法读取|加密不可用/);
    assert.equal((await call('status', true)).loggedIn, true);
    assert.equal(call('has-session'), true);
    assert.equal((await call('status')).loggedIn, true);
    call('logout');
    assert.equal(call('has-session'), false);
    assert.equal(disk.data, null);
  });
}

test('other desktop platforms keep their existing initialization', () => {
  const { disk, call } = start({ platform: 'linux' });
  assert.equal(disk.decrypts, 1);
  assert.equal(call('has-session'), true);
});

test('NetEase decorative MV checks only sessions opened by the user', () => {
  const {disk, call} = start();
  assert.equal(call('has-session', 'background'), false);
  assert.equal(disk.probes, 0);
  assert.equal(call('has-session'), true);
  assert.equal(call('has-session', 'background'), true);
  assert.equal(disk.decrypts, 1);
});
