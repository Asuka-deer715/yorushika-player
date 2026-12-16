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
  linuxTrayLikelyHidden,
  auxiliaryWindowPlatformOptions,
} = require('../dist/main/platform.js');
const { needsLinuxNoSandbox } = require('../scripts/start.cjs');
const {
  debArchitecture,
  renderControlFile,
  renderDesktopFile,
  renderPostinstScript,
} = require('../scripts/package-deb.cjs');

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

test('linuxTrayLikelyHidden 仅在原生 GNOME 静默无托盘环境返回 true，支持强制开关', () => {
  assert.equal(linuxTrayLikelyHidden('win32', { XDG_CURRENT_DESKTOP: 'GNOME' }), false);
  assert.equal(linuxTrayLikelyHidden('linux', { XDG_CURRENT_DESKTOP: 'GNOME' }), true);
  assert.equal(linuxTrayLikelyHidden('linux', { XDG_CURRENT_DESKTOP: 'ubuntu:GNOME' }), false);
  assert.equal(linuxTrayLikelyHidden('linux', { XDG_CURRENT_DESKTOP: 'KDE' }), false);
  assert.equal(
    linuxTrayLikelyHidden('linux', { XDG_CURRENT_DESKTOP: 'GNOME', YORUSHIKA_LINUX_FORCE_TRAY: '1' }),
    false,
  );
});

test('auxiliaryWindowPlatformOptions 默认透明，Linux 支持 YORUSHIKA_LINUX_OPAQUE_AUX 回退不透明', () => {
  assert.deepEqual(auxiliaryWindowPlatformOptions('win32', { YORUSHIKA_LINUX_OPAQUE_AUX: '1' }), { transparent: true });
  assert.deepEqual(auxiliaryWindowPlatformOptions('linux', {}), { transparent: true });
  assert.deepEqual(auxiliaryWindowPlatformOptions('linux', { YORUSHIKA_LINUX_OPAQUE_AUX: '1' }), {
    transparent: false,
    backgroundColor: '#1f2830',
  });
});

test('package-deb 辅助函数正确生成 Debian 架构、control、desktop 与 postinst', () => {
  assert.equal(debArchitecture('x64'), 'amd64');
  assert.equal(debArchitecture('arm64'), 'arm64');
  assert.throws(() => debArchitecture('riscv64'));

  const control = renderControlFile({ version: '0.1.7', architecture: 'amd64', installedSizeKb: 123456 });
  assert.match(control, /^Package: yorushika-player$/m);
  assert.match(control, /^Version: 0\.1\.7$/m);
  assert.match(control, /^Architecture: amd64$/m);
  assert.match(control, /^Installed-Size: 123456$/m);
  assert.match(control, /^Recommends:.*ffmpeg/m);

  const desktop = renderDesktopFile();
  assert.match(desktop, /^Exec=\/usr\/bin\/yorushika-player %U$/m);
  assert.match(desktop, /^StartupWMClass=yorushika-player$/m);

  const postinst = renderPostinstScript();
  assert.match(postinst, /chown root:root \/opt\/yorushika-player\/chrome-sandbox/);
  assert.match(postinst, /chmod 4755 \/opt\/yorushika-player\/chrome-sandbox/);
});
