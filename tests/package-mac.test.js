import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { releaseOptions, assertArchitecture, includeSource, includeDependency } = require('../scripts/package-mac.cjs');
const metadata = require('../package.json');
const atlasPath = 'src/desktop/story/art/';
const atlasSource = new URL('../' + atlasPath, import.meta.url);
const atlasFiles = fs.readdirSync(atlasSource).filter(name => name.endsWith('.webp')).sort();

test('Mac 图录包含《晴る》和所有单曲插画，不接收未引用的本地图片', () => {
  assert.ok(atlasFiles.includes('haru.webp'));
  assert.ok(atlasFiles.length >= 67);
  assert.deepEqual(atlasFiles.filter(name => !includeSource(atlasPath + name)), []);
  for (const extra of ['private.webp', 'haru.png', 'backup/haru.webp', '.cache/haru.webp', '../haru.webp']) {
    assert.equal(includeSource(atlasPath + extra), false, extra);
  }
  assert.equal(includeSource('src/desktop/assets/story-local/haru.webp'), false);
  assert.equal(includeSource('src/desktop/assets/tram-prototype/haru.webp'), false);
});

test('macOS 打包区分本机架构和显式 Intel 版本，拒绝无效参数和路径', () => {
  assert.equal(releaseOptions([], 'arm64', '').base, 'Yorushika-' + metadata.version + '-mac-arm64');
  assert.equal(releaseOptions(['--arch=x64'], 'arm64', 'rc.1').base, 'Yorushika-' + metadata.version + '-rc.1-mac-x64');
  assert.throws(() => releaseOptions(['--arch=universal'], 'arm64', ''));
  assert.throws(() => releaseOptions(['--arch=x64', '--arch=arm64'], 'arm64', ''));
  assert.throws(() => releaseOptions([], 'arm64', '../unsafe'));
  assert.equal(metadata.scripts['package:mac:x64'], 'node scripts/package-mac.cjs --arch=x64');
});

test('macOS 打包逐个检查可执行文件架构，不能将 arm64 包误标为 x64', () => {
  assert.doesNotThrow(() => assertArchitecture('arm64', 'arm64', 'Electron'));
  assert.doesNotThrow(() => assertArchitecture('x64', 'x86_64', 'Electron'));
  assert.doesNotThrow(() => assertArchitecture('arm64', 'x86_64 arm64', 'ffmpeg'));
  assert.throws(() => assertArchitecture('x64', 'arm64', 'Electron'), /Electron/);
  assert.throws(() => assertArchitecture('arm64', 'x86_64', 'ffmpeg'), /ffmpeg/);
});

test('Mac 包只带运行文件与许可，隔离本地素材和账号数据', () => {
  for (const file of ['src/main/main.cjs', 'src/desktop/index.html', 'src/desktop/auxiliary.js',
    'src/desktop/assets/elma.png', 'src/desktop/assets/home-covers/a.webp',
    'src/desktop/home/toubou-home.css', 'src/desktop/assets/home-covers/tousaku/deck-idle.webp',
    'src/desktop/mac.css', 'src/main/video-tool/room-afterglow-font.cjs',
    'src/desktop/assets/sakura/petal-meshes.json', 'src/desktop/lyrics/card-generator/LICENSE.txt']) {
    assert.ok(includeSource(file), file);
  }
  for (const file of ['src/main/.env', 'src/main/preload.ts', 'src/desktop/notes.txt', 'src/main/session.json',
    'src/desktop/assets/story-local/scan.png', 'src/desktop/assets/tram-prototype/mockup.png',
    'src/desktop/.runtime/users.js', '../src/desktop/index.html', 'src/desktop/assets/../../private.png']) {
    assert.equal(includeSource(file), false, file);
  }
  for (const file of ['.env', '.git', 'node_modules', 'server.key', 'tmp.sqlite', 'winsw.exe', 'cookies.db']) {
    assert.equal(includeDependency(file), false, file);
  }
  for (const file of ['module', 'index.js', 'package.json', 'LICENSE']) assert.ok(includeDependency(file), file);
});

test('夏日来信使用访达图标视图和卷内背景，为标题栏留出高度', () => {
  const layout = fs.readFileSync(new URL('../scripts/mac-installer/layout.dsstore', import.meta.url));
  // Without the view settings version Finder uses the positions but ignores the background.
  for (const field of ['icvltypeicnv', 'vSrnlong\0\0\0\x01', '/.background/summer.jpg', '/Volumes/Yorushika Player']) {
    assert.ok(layout.includes(field), field);
  }
  assert.ok(layout.includes('{736, 492}')); // 736 × 460 pt artwork + 32 pt title bar
  assert.ok(!layout.includes('/Users/'));
});

// Opt in with YORUSHIKA_MAC_RELEASE=<output directory> after packaging on macOS.
if (process.env.YORUSHIKA_MAC_RELEASE) test('DMG 挂载后包含同一份可独立使用的签名应用和安装链接', () => {
  const path = require('node:path');
  const { execFileSync } = require('node:child_process');
  const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' }).trim();
  const output = fs.realpathSync(process.env.YORUSHIKA_MAC_RELEASE);
  const dmg = path.join(output, path.basename(output) + '.dmg');
  assert.equal(run('shasum', '-a', '256', dmg).split(' ')[0] + '  ' + path.basename(dmg),
    fs.readFileSync(dmg + '.sha256', 'utf8').trim());
  const mount = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'yorushika-volume-'));
  let attached = false;
  try {
    run('hdiutil', 'attach', '-readonly', '-nobrowse', '-mountpoint', mount, dmg);
    attached = true;
    assert.equal(fs.readlinkSync(path.join(mount, 'Applications')), '/Applications');
    assert.deepEqual(fs.readdirSync(mount).filter(name => !name.startsWith('.')).sort(), ['Applications', 'Yorushika.app']);
    for (const [source, installed] of [['layout.dsstore', '.DS_Store'], ['summer.jpg', '.background/summer.jpg']]) {
      const asset = fs.readFileSync(path.join(mount, installed));
      assert.ok(asset.equals(fs.readFileSync(new URL('../scripts/mac-installer/' + source, import.meta.url))), installed);
    }
    const local = path.join(output, 'Yorushika.app');
    const bundle = path.join(fs.realpathSync(mount), 'Yorushika.app');
    for (const item of [local, bundle]) run('codesign', '--verify', '--deep', '--strict', item);
    const signature = '/Contents/_CodeSignature/CodeResources';
    assert.deepEqual(fs.readFileSync(local + signature), fs.readFileSync(bundle + signature));
    const info = JSON.parse(run('plutil', '-convert', 'json', '-o', '-', bundle + '/Contents/Info.plist'));
    assert.equal(info.CFBundleIdentifier, 'io.github.heisenberg0020.yorushika.mac');
    assert.equal(info.CFBundleShortVersionString, metadata.version);
    const arch = path.basename(output).split('-').at(-1);
    const binary = bundle + '/Contents/MacOS/Yorushika';
    assertArchitecture(arch, run('lipo', '-archs', binary), binary);
    const resources = bundle + '/Contents/Resources/';
    assert.equal(fs.readFileSync(resources + info.CFBundleIconFile).toString('ascii', 0, 4), 'icns');
    const app = resources + 'app/';
    const plane = 'src/desktop/assets/summer-plane.svg';
    assert.ok(fs.readFileSync(app + plane).equals(fs.readFileSync(new URL('../' + plane, import.meta.url))));
    const art = app + atlasPath;
    assert.deepEqual(fs.readdirSync(art).filter(name => name.endsWith('.webp')).sort(), atlasFiles);
    for (const file of atlasFiles) {
      const bytes = fs.readFileSync(art + file);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', file);
      assert.ok(bytes.equals(fs.readFileSync(new URL(file, atlasSource))), file);
    }
    const resolve = createRequire(app + 'package.json').resolve;
    for (const dep of Object.keys(metadata.dependencies)) assert.ok(resolve(dep).startsWith(app + 'node_modules/'));
    for (const file of [metadata.main, 'src/desktop/index.html', 'dist/main/preload.js', 'dist/browser/desktop/app.js',
      'dist/desktop/catalog/catalog-data.js', 'dist/browser/desktop/localization/opencc/cn2t.js']) {
      assert.ok(fs.statSync(app + file).size > 0, file);
    }
    for (const file of ['default_app.asar', 'app/.runtime', 'app/dist/main/stale.js', 'app/src/main/.env',
      'app/src/desktop/assets/story-local', 'app/src/desktop/assets/tram-prototype', 'app/node_modules/electron',
      'app/node_modules/typescript']) assert.equal(fs.existsSync(resources + file), false, file);
    const ffmpeg = resources + 'ffmpeg/ffmpeg';
    if (fs.existsSync(ffmpeg) || process.env.YORUSHIKA_FFMPEG) {
      assertArchitecture(arch, run('lipo', '-archs', ffmpeg), ffmpeg);
      fs.accessSync(ffmpeg, fs.constants.X_OK);
    }
  } finally {
    if (attached) run('hdiutil', 'detach', mount);
    if (fs.existsSync(mount)) fs.rmdirSync(mount);
  }
});
