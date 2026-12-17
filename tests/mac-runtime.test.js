import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const {resolveFfmpegBinary} = require('../dist/main/platform.js');
const {electronVersion} = require('../scripts/start.cjs');

test('Mac launches from Finder can resolve FFmpeg without a shell PATH, preserving bundled and explicit choices', () => {
  const options = {platform:'darwin', isPackaged:true, resourcesPath:'/app', env:{}};
  const bundled = path.join('/app','ffmpeg','ffmpeg');
  const installed = '/opt/homebrew/bin/ffmpeg';
  const find = (available, env = {}) => resolveFfmpegBinary({...options, env, fileExists:f => available.includes(f)});
  assert.equal(find([installed, bundled], {YORUSHIKA_FFMPEG:'/manual'}), bundled);
  assert.equal(find([installed], {YORUSHIKA_FFMPEG:'/manual'}), '/manual');
  assert.equal(find([installed]), installed);
  assert.equal(find(['/usr/local/bin/ffmpeg']), '/usr/local/bin/ffmpeg');
  assert.equal(find([]), 'ffmpeg');
});

test('Electron version check reads the real Mac app bundle, including outside node_modules', () => {
  const mac = path.resolve('portable/Electron.app/Contents/MacOS/Electron');
  const plists = [];
  assert.equal(electronVersion(mac, p => { plists.push(p); return '44.7.0'; }), '44.7.0');
  assert.deepEqual(plists, [path.resolve('portable/Electron.app/Contents/Info.plist')]);
  assert.equal(electronVersion(path.resolve('portable/electron'), () => assert.fail()), undefined);
});

test('Mac font choices have local sources on a clean checkout', () => {
  const css = readFileSync('src/desktop/desktop.css','utf8');
  for (const family of ['Source', 'SourceJP', 'GenRyu', 'GenWan', 'Mincho', 'Pearl', 'Zhuque']) {
    assert.match(css, new RegExp('@font-face\\{font-family:' + family + ';src:local\\('));
  }
});

test('first launch does not request keychain access to read nonexistent sessions', t => {
  const module = require('node:module');
  const fs = require('node:fs');
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'player-clean-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const original = module._load;
  let probes = 0;
  const electron = {
    ipcMain: {handle() {}},
    safeStorage: {isEncryptionAvailable() { probes++; return false; }},
  };
  t.mock.method(module, '_load', function(request, ...args) {
    return request === 'electron' ? electron : original.call(this, request, ...args);
  });
  require('../src/main/online/platform-accounts.cjs').registerAccounts(root,'file:///app');
  require('../src/main/online/netease-account.cjs').createNetease(root,'file:///app');
  assert.equal(probes, 0);
});
