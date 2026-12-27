import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile, readdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import updater from '../src/main/updates/update-service.cjs';

const {createUpdateService, newer, desktopTarget} = updater;
const API = 'https://api.yorushikaa.dpdns.org/v1/';
const CDN = 'https://download.yorushikaa.dpdns.org/';
const win = 'Yorushika-0.1.9-setup.exe';
const files = {
  'windows-x64': [win, Buffer.from('MZ update fixture')],
  'mac-arm64': ['Yorushika-0.1.9-mac-arm64.dmg', Buffer.concat([Buffer.from('koly'), Buffer.alloc(508)])],
  'linux-x64-deb': ['yorushika-player_0.1.9_amd64.deb', Buffer.from('!<arch>\n')],
  'linux-arm64': ['Yorushika-0.1.9-linux-arm64.tar.gz', Buffer.from([31, 139, 8])],
};

// The client test needs only the public HTTP contract and a few local bytes.
function mockApi(target) {
  const [name, bytes] = files[target];
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const info = {target, channel: 'stable', version: '0.1.9', name, size: bytes.length, sha256,
    notes: '更新说明', publishedAt: '2026-12-25T00:00:00Z'};
  const query = '?target=' + target + '&channel=stable';
  const url = CDN + 'releases/' + sha256 + '/' + name;
  const calls = [];
  return {calls, info, async fetch(address, options) {
    calls.push(address);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'manual');
    if (address === API + 'check' + query) return Response.json(info);
    if (address === API + 'download' + query + '&version=' + info.version + '&sha256=' + sha256) {
      return Response.json({url});
    }
    assert.equal(address, url);
    return new Response(bytes, {headers: {'content-length': String(bytes.length)}});
  }};
}

async function fixture(t, target = 'windows-x64', override = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'yoru-update-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const installed = [], states = [];
  const c = mockApi(target);
  const service = createUpdateService({
    target, directory, currentVersion: '0.1.8',
    install: async (file, kind) => installed.push([path.basename(file), kind]),
    onState: s => states.push(s), fetch: (url, o) => c.fetch(url, o), ...override,
  });
  return {service, directory, states, installed, c};
}

test('platform and semver selection, no downgrade, no unsupported target or channel', async t => {
  assert.equal(desktopTarget('win32', 'x64'), 'windows-x64');
  assert.equal(desktopTarget('darwin', 'arm64'), 'mac-arm64');
  assert.equal(desktopTarget('linux', 'x64', true), 'linux-x64-deb');
  assert.equal(desktopTarget('linux', 'arm64', false), 'linux-arm64');
  assert.equal(desktopTarget('darwin', 'ia32'), null);
  assert.ok(newer('v0.1.10', '0.1.9'));
  assert.ok(newer('0.1.5', '0.1.5-rc.2'));
  assert.ok(newer('0.1.5-rc.10', '0.1.5-rc.2'));
  assert.ok(!newer('0.1.5-rc.1', '0.1.5'));
  assert.ok(!newer('../evil', '0.1.4'));
  for (const currentVersion of ['0.1.9', '1.0.0']) {
    const {service} = await fixture(t, 'windows-x64', {currentVersion});
    assert.equal((await service.check()).status, 'idle');
    await assert.rejects(service.download());
    await assert.rejects(service.check('other'));
  }
});

test('desktop check → user approval → download → verify → explicit install, with tamper check', async t => {
  for (const [target, kind, name] of [
    ['windows-x64', 'exe', win], ['mac-arm64', 'dmg', 'Yorushika-0.1.9-mac-arm64.dmg'],
    ['linux-x64-deb', 'deb', 'yorushika-player_0.1.9_amd64.deb'], ['linux-arm64', 'archive', 'Yorushika-0.1.9-linux-arm64.tar.gz'],
  ]) {
    const {service, directory, c, installed, states} = await fixture(t, target);
    await assert.rejects(service.install());
    const info = await service.check();
    assert.equal(info.version, '0.1.9');
    assert.deepEqual(c.calls, [API + 'check?target=' + target + '&channel=stable']);
    assert.equal((await service.download()).status, 'ready');
    assert.ok(c.calls[1].startsWith(API + 'download?target=' + target));
    assert.equal(c.calls[2], CDN + 'releases/' + info.sha256 + '/' + name);
    assert.ok(states.some(s => s.status === 'downloading'));
    assert.deepEqual(installed, []);
    await service.install();
    assert.deepEqual(installed, [[name, kind]]);
    await writeFile(path.join(directory, name), Buffer.alloc(info.size));
    await assert.rejects(service.install(), /校验/);
    assert.equal(installed.length, 1);
  }
});

test('reject invalid metadata, wrong domain, redirect, and corrupted binaries', async t => {
  const c = mockApi('windows-x64');
  const {info} = c;
  for (const patch of [{target: 'mac-arm64'}, {channel: 'preview'}, {size: 500 * 1024 * 1024}, {sha256: null}, {name: '../bad.exe'}]) {
    const {service} = await fixture(t, 'windows-x64', {fetch: async () => Response.json({...info, ...patch})});
    assert.equal((await service.check()).status, 'error');
    await assert.rejects(service.download());
  }
  for (const [prefix, response] of [
    [API + 'download', Response.json({url: 'https://example.org/setup.exe'})],
    [CDN, Response.redirect('https://example.org/other')], [CDN, new Response(Buffer.alloc(info.size))],
  ]) {
    const {service, installed, directory} = await fixture(t, 'windows-x64', {
      fetch: async (u, o) => u.startsWith(prefix) ? response : c.fetch(u, o),
    });
    await service.check();
    assert.equal((await service.download()).status, 'error');
    assert.equal(installed.length, 0);
    assert.deepEqual(await readdir(directory), []);
  }
});

test('cancel aborts the download, leaves no partial file and never runs the installer', async t => {
  const c = mockApi('windows-x64');
  const {promise, resolve} = Promise.withResolvers();
  const {service, directory} = await fixture(t, 'windows-x64', {
    fetch: async (u, o) => {
      if (!u.startsWith(CDN)) return c.fetch(u, o);
      return new Response(new ReadableStream({pull() { resolve(); }}));
    },
  });
  await service.check();
  const work = service.download();
  await promise;
  assert.equal((await service.cancel()).status, 'available');
  await work;
  assert.deepEqual(await readdir(directory), []);
});

test('parallel HTTP Range download with chunk retry and 200 fallback', async t => {
  // 构造 64 KiB 测试安装包（以 MZ 开头），拆成 4 个 16 KiB 分块测试并发下载与重试
  const payload = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(64 * 1024 - 2, 0x5a)]);
  const sha256 = createHash('sha256').update(payload).digest('hex');
  const info = {
    target: 'windows-x64', channel: 'stable', version: '0.1.9', name: win,
    size: payload.length, sha256, notes: 'range test', publishedAt: '2026-12-25T00:00:00Z',
  };
  const url = CDN + 'releases/' + sha256 + '/' + win;
  const rangeHeaders = [];
  let failedOnce = false;
  const {service, installed} = await fixture(t, 'windows-x64', {
    parallelThreshold: 32 * 1024,
    chunkSize: 16 * 1024,
    concurrency: 3,
    fetch: async (address, options) => {
      if (address.startsWith(API + 'check')) return Response.json(info);
      if (address.startsWith(API + 'download')) return Response.json({url});
      assert.equal(address, url);
      const range = options.headers?.Range;
      rangeHeaders.push(range);
      const m = /^bytes=(\d+)-(\d+)$/.exec(range || '');
      assert.ok(m, 'expected valid Range header');
      const start = Number(m[1]), end = Number(m[2]);
      // 模拟第二块首次瞬断，验证单块自动重试恢复
      if (start === 16 * 1024 && !failedOnce) {
        failedOnce = true;
        return new Response('temporary error', {status: 503});
      }
      const slice = payload.subarray(start, end + 1);
      return new Response(slice, {
        status: 206,
        headers: {
          'content-length': String(slice.length),
          'content-range': `bytes ${start}-${end}/${payload.length}`,
        },
      });
    },
  });
  await service.check();
  assert.equal((await service.download()).status, 'ready');
  assert.ok(failedOnce, 'chunk retry should have been exercised');
  assert.equal(rangeHeaders.length, 5); // 4 个分块 + 1 次瞬断重试
  await service.install();
  assert.deepEqual(installed, [[win, 'exe']]);

  // 服务端不支持 Range 返回 200 时，应自动平滑回退到单流下载
  const fallback = await fixture(t, 'windows-x64', {
    parallelThreshold: 32 * 1024,
    chunkSize: 16 * 1024,
    concurrency: 3,
    fetch: async (address) => {
      if (address.startsWith(API + 'check')) return Response.json(info);
      if (address.startsWith(API + 'download')) return Response.json({url});
      return new Response(payload, {status: 200, headers: {'content-length': String(payload.length)}});
    },
  });
  await fallback.service.check();
  assert.equal((await fallback.service.download()).status, 'ready');
});
