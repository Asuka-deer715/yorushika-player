import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  appIconPath,
  ffmpegExecutableName,
  resolveFfmpegBinary,
  biliCacheCandidateRoots,
  mainWindowFrameOptions,
} = require('../dist/main/platform.js');
const { needsLinuxNoSandbox } = require('../scripts/start.cjs');

test('appIconPath 在 Windows 使用 elma.ico，在 Linux/macOS 使用 elma.png', () => {
  const assets = '/app/src/desktop/assets';
  assert.equal(appIconPath('win32', assets), path.join(assets, 'elma.ico'));
  assert.equal(appIconPath('linux', assets), path.join(assets, 'elma.png'));
  assert.equal(appIconPath('darwin', assets), path.join(assets, 'elma.png'));
});

test('ffmpegExecutableName 与 resolveFfmpegBinary 正确区分 Windows 与 Linux 打包/开发路径', () => {
  assert.equal(ffmpegExecutableName('win32'), 'ffmpeg.exe');
  assert.equal(ffmpegExecutableName('linux'), 'ffmpeg');

  assert.equal(
    resolveFfmpegBinary({ isPackaged: false, env: {}, platform: 'linux' }),
    'ffmpeg',
  );
  assert.equal(
    resolveFfmpegBinary({ isPackaged: false, env: { YORUSHIKA_FFMPEG: '/usr/local/bin/ffmpeg' }, platform: 'linux' }),
    '/usr/local/bin/ffmpeg',
  );
  assert.equal(
    resolveFfmpegBinary({ isPackaged: true, resourcesPath: '/opt/yorushika/resources', env: {}, platform: 'win32' }),
    path.join('/opt/yorushika/resources', 'ffmpeg', 'ffmpeg.exe'),
  );
  assert.equal(
    resolveFfmpegBinary({
      isPackaged: true,
      resourcesPath: '/opt/yorushika/resources',
      env: {},
      platform: 'linux',
      fileExists: target => target === path.join('/opt/yorushika/resources', 'ffmpeg', 'ffmpeg'),
    }),
    path.join('/opt/yorushika/resources', 'ffmpeg', 'ffmpeg'),
  );
  assert.equal(
    resolveFfmpegBinary({
      isPackaged: true,
      resourcesPath: '/opt/yorushika/resources',
      env: {},
      platform: 'linux',
      fileExists: () => false,
    }),
    'ffmpeg',
  );
});

test('biliCacheCandidateRoots 在 Linux 不包含 Windows 盘符路径并包含 Linux 候选路径', () => {
  const fakeApp = {
    getPath(name) {
      if (name === 'appData') return '/home/user/.config';
      if (name === 'downloads') return '/home/user/Downloads';
      return '/home/user';
    },
  };
  const linuxRoots = biliCacheCandidateRoots(fakeApp, 'linux');
  assert.ok(linuxRoots.includes(path.join('/home/user/Downloads', 'bilibili')));
  assert.ok(linuxRoots.includes(path.join('/home/user/.config', 'bilibili', 'download')));
  assert.ok(linuxRoots.every(dir => !dir.startsWith('G:')));

  const winRoots = biliCacheCandidateRoots(fakeApp, 'win32');
  assert.ok(winRoots.some(dir => dir.includes('Bilibili')));
});

test('needsLinuxNoSandbox 仅在 Linux 受限 userns 且 chrome-sandbox 非 root 4755 时返回 true', () => {
  const bin = '/opt/electron/electron';
  assert.equal(needsLinuxNoSandbox(bin, { platform: 'win32' }), false);

  assert.equal(
    needsLinuxNoSandbox(bin, {
      platform: 'linux',
      statSync: () => ({ uid: 0, mode: 0o104755 }),
      readFileSync: () => '1',
    }),
    false,
  );

  assert.equal(
    needsLinuxNoSandbox(bin, {
      platform: 'linux',
      statSync: () => ({ uid: 1000, mode: 0o100755 }),
      readFileSync: file => (file.includes('apparmor_restrict_unprivileged_userns') ? '1' : '1'),
    }),
    true,
  );

  assert.equal(
    needsLinuxNoSandbox(bin, {
      platform: 'linux',
      statSync: () => ({ uid: 1000, mode: 0o100755 }),
      readFileSync: file => (file.includes('apparmor_restrict_unprivileged_userns') ? '0' : '1'),
    }),
    false,
  );
});

test('mainWindowFrameOptions 在 Linux 默认使用系统原生标题栏，Windows 保留自定义标题栏', () => {
  const linuxDefault = mainWindowFrameOptions('linux', {});
  assert.equal(linuxDefault.useTitleBarOverlay, false);
  assert.equal(linuxDefault.titleBarStyle, 'default');
  assert.equal(linuxDefault.titleBarOverlay, undefined);

  const linuxCustom = mainWindowFrameOptions('linux', { YORUSHIKA_LINUX_CUSTOM_TITLEBAR: '1' });
  assert.equal(linuxCustom.useTitleBarOverlay, true);
  assert.equal(linuxCustom.titleBarStyle, 'hidden');
  assert.ok(linuxCustom.titleBarOverlay);

  const winDefault = mainWindowFrameOptions('win32', {});
  assert.equal(winDefault.useTitleBarOverlay, true);
  assert.equal(winDefault.titleBarStyle, 'hidden');
  assert.ok(winDefault.titleBarOverlay);
});
