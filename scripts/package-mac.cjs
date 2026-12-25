const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const metadata = require('../package.json');
const { electronVersion } = require('./start.cjs');
const { copyFonts } = require('./package-fonts.cjs');

const root = path.resolve(__dirname, '..');
const name = 'Yorushika';
const bundleId = 'io.github.heisenberg0020.yorushika.mac';
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' }).trim();

function releaseOptions(args, nativeArch, suffix) {
  if (args.length && (args.length !== 1 || !/^--arch=(arm64|x64)$/.test(args[0]))) {
    throw new Error('用法 npm run package:mac -- [--arch=arm64|--arch=x64]');
  }
  const arch = args.length ? args[0].slice(7) : nativeArch;
  if (!['arm64', 'x64'].includes(arch)) throw new Error('不支持的 macOS 架构');
  if (suffix && !/^[a-zA-Z0-9.-]+$/.test(suffix)) throw new Error('无效的发行后缀');
  return { arch, base: [name, metadata.version, suffix, 'mac', arch].filter(Boolean).join('-') };
}

function assertArchitecture(arch, slices, file) {
  if (!slices.split(/\s+/).includes(arch === 'x64' ? 'x86_64' : arch)) {
    throw new Error(file + ' 不支持 ' + arch + '，请提供匹配架构的二进制文件');
  }
}

// The illustrated singles and 晴る load files outside assets/. Only ship artwork the atlas references.
const atlasArt = new Set();
for (const moduleName of ['atlas-postmarks.ts', 'song-atlas.ts']) {
  const source = fs.readFileSync(path.join(root, 'src/desktop/story', moduleName), 'utf8');
  for (const [, file] of source.matchAll(/['"]([a-z0-9-]+\.webp)['"]/g)) atlasArt.add('src/desktop/story/art/' + file);
}

function includeSource(file) {
  if (file.split('/').some(part => part.startsWith('.'))) return false;
  if (file.startsWith('src/main/')) return file.endsWith('.cjs');
  if (!file.startsWith('src/desktop/')) return false;
  if (file.startsWith('src/desktop/story/art/')) return atlasArt.has(file);
  if (file.startsWith('src/desktop/assets/')) {
    return !/^src\/desktop\/assets\/(story-local|tram-prototype)\//.test(file)
      && (/\.(png|webp|svg)$/.test(file) || /\/(petal-meshes\.json|manifest\.json|SOURCES\.txt)$/.test(file));
  }
  return /\.(css|html|js)$/.test(file) || /\/(LICENSE|THIRD_PARTY_NOTICES)\.txt$/.test(file);
}

function includeDependency(item) {
  return item !== 'node_modules' && !item.startsWith('.') && !/\.(key|pem|crt|db|sqlite|exe|dll)$/i.test(item);
}

function checkFfmpeg(file, arch) {
  if (!path.isAbsolute(file)) throw new Error('YORUSHIKA_FFMPEG 需要指定绝对路径');
  assertArchitecture(arch, run('lipo', '-archs', file), file);
  // The bundle copies one executable. Do not silently rely on the build machine's Homebrew.
  const libs = run('otool', '-arch', arch === 'x64' ? 'x86_64' : arch, '-L', file).split('\n').slice(1);
  const external = libs.find(line => !/^\s*\/(usr\/lib|System\/Library)\//.test(line));
  if (external) throw new Error('请使用独立版 FFmpeg，检测到外部动态库 ' + external.trim());
}

// Compile in an empty tree so an old dist, debug builds and local data cannot leak into the package.
function stageApplication(temp, app, reviewBuild) {
  const build = path.join(temp, 'build');
  fs.mkdirSync(path.join(build, 'scripts'), { recursive: true });
  for (const item of ['src', 'node_modules']) fs.symlinkSync(path.join(root, item), path.join(build, item));
  fs.copyFileSync(path.join(root, 'scripts/build.cjs'), path.join(build, 'scripts/build.cjs'));
  execFileSync(process.execPath, ['scripts/build.cjs'], { cwd: build, stdio: 'inherit' });
  fs.cpSync(path.join(build, 'dist'), path.join(app, 'dist'), { recursive: true });

  for (const folder of ['src/main', 'src/desktop']) {
    fs.cpSync(path.join(root, folder), path.join(app, folder), {
      recursive: true,
      filter(source) {
        const stat = fs.lstatSync(source);
        if (stat.isDirectory()) return !['story-local', 'tram-prototype'].includes(path.basename(source)) && !path.basename(source).startsWith('.');
        return stat.isFile() && includeSource(path.relative(root, source));
      },
    });
  }
  require('./verify-tousaku-assets.cjs').verifyTousakuAssets(app);
  for (const file of atlasArt) {
    if (!fs.existsSync(path.join(app, file))) throw new Error('应用包缺少图录插画 ' + file);
  }
  if (process.env.YORUSHIKA_REQUIRE_FONTS === '1' || fs.existsSync(path.join(root, 'font-candidates'))) copyFonts(root, app);
  fs.copyFileSync(path.join(root, 'LICENSE'), path.join(app, 'LICENSE'));
  fs.mkdirSync(path.join(app, 'docs/licenses'), { recursive: true });
  for (const file of ['historical-mit.txt', 'notice.md']) fs.copyFileSync(path.join(root, 'docs/licenses', file), path.join(app, 'docs/licenses', file));
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({
    name: metadata.name, productName: name, version: metadata.version, main: metadata.main, type: metadata.type, license: metadata.license, reviewBuild,
  }));

  for (const [folder, pkg] of Object.entries(require('../package-lock.json').packages)) {
    if (!folder || pkg.dev) continue;
    const source = path.join(root, folder);
    if (!folder.startsWith('node_modules/') || path.normalize(folder) !== folder || fs.realpathSync(source) !== source) {
      throw new Error('不安全的依赖路径 ' + folder);
    }
    if (require(path.join(source, 'package.json')).version !== pkg.version) throw new Error('依赖版本不匹配 ' + folder);
    fs.cpSync(source, path.join(app, folder), {
      recursive: true,
      filter: item => includeDependency(path.basename(item)) && !fs.lstatSync(item).isSymbolicLink(),
    });
  }
  const resolve = require('node:module').createRequire(path.join(app, 'package.json')).resolve;
  for (const dep of Object.keys(metadata.dependencies)) {
    if (!resolve(dep).startsWith(app + '/node_modules/')) throw new Error('应用包缺少运行依赖 ' + dep);
  }
}

function makeIcon(temp, resources) {
  const iconset = path.join(temp, 'Yorushika.iconset');
  fs.mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const file = 'icon_' + size + 'x' + size + (scale === 2 ? '@2x' : '') + '.png';
      const pixels = String(size * scale);
      run('sips', '-s', 'format', 'png', '-z', pixels, pixels, path.join(root, 'src/desktop/assets/elma.svg'), '--out', path.join(iconset, file));
    }
  }
  run('iconutil', '-c', 'icns', '-o', path.join(resources, name + '.icns'), iconset);
}

function configureBundle(bundle, oldName, newName, identifier, isMain = false) {
  const contents = path.join(bundle, 'Contents');
  const plist = path.join(contents, 'Info.plist');
  const info = JSON.parse(run('plutil', '-convert', 'json', '-o', '-', plist));
  Object.assign(info, {
    CFBundleIdentifier: identifier, CFBundleName: newName, CFBundleDisplayName: newName,
    CFBundleExecutable: newName, CFBundleShortVersionString: metadata.version, CFBundleVersion: metadata.version,
  });
  if (isMain) {
    delete info.ElectronAsarIntegrity;
    info.CFBundleIconFile = name + '.icns';
    info.LSApplicationCategoryType = 'public.app-category.music';
  }
  fs.writeFileSync(plist, JSON.stringify(info));
  run('plutil', '-convert', 'xml1', plist);
  fs.renameSync(path.join(contents, 'MacOS', oldName), path.join(contents, 'MacOS', newName));
}

// Frameworks have several symlinks to each binary. Never sign a linked path or follow it outside the app.
function* bundleFiles(bundle, directory = bundle) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name);
    if (item.isDirectory()) yield* bundleFiles(bundle, file);
    else if (item.isFile()) yield file;
    else if (item.isSymbolicLink() && !fs.realpathSync(file).startsWith(bundle + '/')) {
      throw new Error('应用内链接越界 ' + file);
    }
  }
}

function signAndVerify(bundle, arch) {
  const frameworks = path.join(bundle, 'Contents/Frameworks');
  const sign = file => run('codesign', '--force', '--sign', '-', '--timestamp=none', file);
  for (const file of bundleFiles(bundle)) {
    if (/\.(node|dylib)$/.test(file) || path.basename(file) === 'ffmpeg' ||
        (file.startsWith(frameworks + '/') && (fs.statSync(file).mode & 0o111))) {
      assertArchitecture(arch, run('lipo', '-archs', file), file);
      sign(file);
    }
  }
  for (const item of fs.readdirSync(frameworks)) {
    if (item.endsWith('.app') || item.endsWith('.framework')) sign(path.join(frameworks, item));
  }
  sign(bundle);
  run('codesign', '--verify', '--deep', '--strict', bundle);
}

function packageMac() {
  if (process.platform !== 'darwin') throw new Error('请在 macOS 上运行 package:mac');
  const { arch, base } = releaseOptions(process.argv.slice(2), process.arch, process.env.YORUSHIKA_RELEASE_SUFFIX);
  const release = path.join(root, 'release');
  const output = path.join(release, base);
  if (fs.existsSync(output)) throw new Error('输出目录已存在，请设置 YORUSHIKA_RELEASE_SUFFIX ' + output);

  const electron = fs.realpathSync(process.env.ELECTRON_BINARY || require('electron'));
  const source = path.resolve(electron, '../../..');
  assertArchitecture(arch, run('lipo', '-archs', electron), electron);
  const version = electronVersion(electron);
  if (version !== metadata.devDependencies.electron) throw new Error('Electron 版本不匹配 ' + version);
  const ffmpeg = process.env.YORUSHIKA_FFMPEG;
  if (ffmpeg) checkFfmpeg(ffmpeg, arch);

  fs.mkdirSync(release, { recursive: true });
  const temp = fs.mkdtempSync(path.join(release, '.mac-'));
  try {
    const volume = path.join(temp, 'volume');
    const bundle = path.join(volume, name + '.app');
    const resources = path.join(bundle, 'Contents/Resources');
    const frameworks = path.join(bundle, 'Contents/Frameworks');
    fs.mkdirSync(volume);
    run('ditto', '--norsrc', '--noextattr', '--noacl', source, bundle);
    for (const file of ['default_app.asar', 'electron.icns']) fs.unlinkSync(path.join(resources, file));
    for (const file of ['LICENSE', 'LICENSES.chromium.html']) {
      fs.copyFileSync(path.join(path.dirname(source), file), path.join(resources, file));
    }
    configureBundle(bundle, 'Electron', name, bundleId, true);
    for (const app of fs.readdirSync(frameworks).filter(file => file.endsWith('.app'))) {
      const old = path.basename(app, '.app');
      const helper = old.replace(/^Electron/, name);
      const suffix = old.match(/\((\w+)\)$/)?.[1];
      configureBundle(path.join(frameworks, app), old, helper, bundleId + '.helper' + (suffix ? '.' + suffix : ''));
      fs.renameSync(path.join(frameworks, app), path.join(frameworks, helper + '.app'));
    }
    makeIcon(temp, resources);
    const label = process.env.YORUSHIKA_RELEASE_SUFFIX;
    stageApplication(temp, path.join(resources, 'app'), /^review\.[a-f0-9]{7,40}$/.test(label) ? label : undefined);
    if (ffmpeg) {
      const dir = path.join(resources, 'ffmpeg');
      fs.mkdirSync(dir);
      fs.copyFileSync(ffmpeg, path.join(dir, 'ffmpeg'));
      fs.chmodSync(path.join(dir, 'ffmpeg'), 0o755);
      for (const file of ['NOTICE.txt', 'COPYING.GPLv3']) {
        const notice = path.join(path.dirname(ffmpeg), file);
        if (fs.existsSync(notice)) fs.copyFileSync(notice, path.join(dir, file));
      }
    }
    signAndVerify(bundle, arch);
    const result = path.join(temp, 'result');
    fs.mkdirSync(result);
    const dmg = path.join(result, base + '.dmg');
    fs.symlinkSync('/Applications', path.join(volume, 'Applications'));
    // Finder resolves the postcard relative to the volume name stored in layout.dsstore.
    const artwork = path.join(__dirname, 'mac-installer');
    fs.mkdirSync(path.join(volume, '.background'));
    fs.copyFileSync(path.join(artwork, 'summer.jpg'), path.join(volume, '.background/summer.jpg'));
    fs.copyFileSync(path.join(artwork, 'layout.dsstore'), path.join(volume, '.DS_Store'));
    run('hdiutil', 'create', '-srcfolder', volume, '-volname', 'Yorushika Player', '-fs', 'HFS+', '-format', 'UDZO', dmg);
    run('hdiutil', 'verify', dmg);
    const hash = createHash('sha256').update(fs.readFileSync(dmg)).digest('hex');
    fs.writeFileSync(dmg + '.sha256', hash + '  ' + path.basename(dmg) + '\n');
    fs.renameSync(bundle, path.join(result, name + '.app'));
    fs.renameSync(result, output);
    console.log('已生成并校验本地临时签名版 ' + output);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

if (require.main === module) packageMac();
module.exports = { releaseOptions, assertArchitecture, includeSource, includeDependency };
