import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const file = require.resolve('../src/main/online/platform-accounts.cjs');

// A synthetic previously connected installation. No OS storage or sockets.
function fixture(t, {locked = false, platform = 'darwin'} = {}) {
  const ipc = new Map();
  const frame = {url: 'file:///app'};
  const event = {senderFrame: frame, sender: {mainFrame: frame}};
  const calls = {reads: 0, probes: 0, decrypts: 0, writes: 0, queries: 0, locked};
  const blocked = () => assert.fail('unexpected request');
  const mocks = {
    'node:fs': {
      readFileSync() { calls.reads++; return Buffer.from('fixture'); },
      writeFileSync() { calls.writes++; },
      mkdirSync() {},
    },
    electron: {
      ipcMain: {handle: (name, fn) => ipc.set(name, fn)}, net: {fetch: blocked},
      safeStorage: {
        isEncryptionAvailable() { calls.probes++; return true; },
        decryptString() {
          calls.decrypts++;
          if (calls.locked) throw Error('denied');
          return JSON.stringify({secret: 'fixture', qq: 'qq-stub', kugou: {userid: '1', token: 'kg-stub'}});
        },
        encryptString: blocked,
      },
    },
    '@yakult-green-tea/qq-music-api/serverless': {
      async handleRequest(request, options) {
        calls.queries++;
        assert.equal(options.QQ_SESSION_SECRET, 'fixture');
        const route = new URL(request.url).pathname;
        assert.equal(request.headers.get('X-QQ-Session'), route.startsWith('/login/qr/') ? null : 'qq-stub');
        if (route === '/login/qr/key') return Response.json({data: {unikey: 'stub'}});
        if (route === '/login/qr/create') return Response.json({data: {qrimg: 'data:image/png;base64,QQ=='}});
        if (route === '/search') return Response.json({code: 200, items: [{mid: 'track', title: '花'}]});
        return Response.json({code: 200, data: {profile: {nick: 'fixture'}}});
      },
    },
  };
  t.mock.method(globalThis, 'fetch', blocked);
  const load = Module._load;
  t.mock.method(Module, '_load', function(id, ...args) {
    return Object.hasOwn(mocks, id) ? mocks[id] : load.call(this, id, ...args);
  });
  delete require.cache[file];
  const {registerAccounts} = require(file);
  const os = Object.getOwnPropertyDescriptor(process, 'platform');
  try {
    Object.defineProperty(process, 'platform', {value: platform});
    registerAccounts('/simulated', frame.url);
  } finally {
    Object.defineProperty(process, 'platform', os);
  }
  return {calls, call: (name, ...args) => ipc.get('platform:' + name)(event, ...args)};
}

test('saved QQ and Kugou remain sealed during Mac boot and artwork lookup, then share one restore', async t => {
  const {calls, call} = fixture(t);
  assert.equal(calls.probes, 0);
  for (const id of ['qq', 'kugou']) assert.deepEqual(await call('search', id, '花', 'background'), []);
  assert.throws(() => call('has-session', 'invalid'), /无效请求/);
  assert.deepEqual([calls.reads, calls.decrypts, calls.queries], [0, 0, 0]);
  assert.equal(call('has-session', 'kugou'), true);
  assert.equal(call('has-session', 'qq'), true);
  assert.equal((await call('search', 'qq', '花', 'background'))[0].id, 'track');
  assert.deepEqual([calls.decrypts, calls.queries, calls.writes], [1, 1, 0]);
});

test('manual Mac search can restore a saved login without visiting the profile', async t => {
  const {calls, call} = fixture(t);
  assert.equal((await call('search', 'qq', '花'))[0].id, 'track');
  assert.deepEqual([calls.decrypts, calls.queries], [1, 1]);
});

test('Mac profile fan-out cannot repeat a denied prompt or write accounts and explicit login recovers', async t => {
  const {calls, call} = fixture(t, {locked: true});
  for (const id of ['qq', 'kugou']) {
    await assert.rejects(call('status', id, true), /无法读取已保存/);
    assert.throws(() => call('has-session', id), /无法读取已保存/);
    assert.deepEqual(await call('search', id, '花', 'background'), []);
  }
  assert.deepEqual([calls.decrypts, calls.writes, calls.queries], [1, 0, 0]);
  calls.locked = false;
  await call('qr', 'qq');
  assert.equal((await call('status', 'qq', true)).loggedIn, true);
  assert.equal(call('has-session', 'kugou'), true);
  assert.deepEqual([calls.decrypts, calls.writes], [2, 0]);
});

test('non-Mac account registration preserves eager session restore', t => {
  const {calls} = fixture(t, {platform: 'win32'});
  assert.equal(calls.decrypts, 1);
});

test('A decorative MV can reuse, but never unlock, an account', async t => {
  const {calls, call} = fixture(t);
  assert.equal(call('has-session', 'qq', 'background'), false);
  assert.equal(calls.probes, 0);
  assert.equal(call('has-session', 'qq'), true);
  assert.equal(call('has-session', 'qq', 'background'), true);
  assert.equal(calls.decrypts, 1);
});
