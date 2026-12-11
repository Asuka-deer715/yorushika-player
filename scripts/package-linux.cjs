const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const metadata = require('../package.json');
const { fontFiles, copyFonts } = require('./package-fonts.cjs');

if (process.platform !== 'linux') {
  throw new Error('package:linux 仅支持在 Linux 环境中执行');
}

const local = path.join(root, '.local-electron.json');
const executable = process.env.ELECTRON_BINARY
  || (fs.existsSync(path.join(root, 'node_modules/electron'))
    ? require(path.join(root, 'node_modules/electron'))
    : JSON.parse(fs.readFileSync(local, 'utf8')).electronBinary);

const build = spawnSync(process.execPath, [path.join(__dirname, 'build.cjs')], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);

const ffmpeg = process.env.YORUSHIKA_FFMPEG;
if (ffmpeg && (!path.isAbsolute(ffmpeg) || !fs.existsSync(ffmpeg))) {
  throw new Error('YORUSHIKA_FFMPEG 必须指向有效的 ffmpeg 绝对路径');
}

const suffix = process.env.YORUSHIKA_RELEASE_SUFFIX || '';
if (suffix && !/^[a-zA-Z0-9.-]+$/.test(suffix)) throw new Error('Invalid release suffix');

const arch = process.arch;
const destination = path.join(root, 'release', `Yorushika-${metadata.version}${suffix ? '-' + suffix : ''}-linux-${arch}`);
if (fs.existsSync(destination)) throw new Error(`Output already exists: ${destination}`);

const hasFontCandidates = fs.existsSync(path.join(root, 'font-candidates'));
if (hasFontCandidates || process.env.YORUSHIKA_REQUIRE_FONTS === '1') {
  fontFiles(root); // Fail before creating an incomplete release if approved fonts are missing.
}

fs.cpSync(path.dirname(executable), destination, { recursive: true, verbatimSymlinks: true });
const targetBin = path.join(destination, 'yorushika-player');
fs.renameSync(path.join(destination, 'electron'), targetBin);
fs.chmodSync(targetBin, 0o755);

const app = path.join(destination, 'resources', 'app');
fs.mkdirSync(app, { recursive: true });
for (const folder of ['dist/main', 'dist/shared', 'dist/desktop/catalog', 'dist/browser', 'src/main', 'src/desktop']) {
  fs.cpSync(path.join(root, folder), path.join(app, folder), {
    recursive: true,
    filter: source => source !== path.join(root, 'src/desktop/assets/tram-prototype'),
  });
}

// The optional online account integration runs locally and needs its production dependencies.
const dependencies = spawnSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
});
if (dependencies.status !== 0) throw new Error('无法读取在线服务运行依赖，请检查本地依赖安装');

const modulesRoot = path.resolve(root, 'node_modules');
for (const line of dependencies.stdout.split(/\r?\n/).slice(1).filter(Boolean)) {
  const source = path.resolve(line.trim());
  const relative = path.relative(modulesRoot, source);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('无效的依赖路径');
  const target = path.join(app, 'node_modules', relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true, verbatimSymlinks: true });
}

if (ffmpeg) {
  const ffmpegDir = path.join(destination, 'resources', 'ffmpeg');
  fs.mkdirSync(ffmpegDir, { recursive: true });
  const targetFfmpeg = path.join(ffmpegDir, 'ffmpeg');
  fs.copyFileSync(ffmpeg, targetFfmpeg);
  fs.chmodSync(targetFfmpeg, 0o755);
  for (const name of ['NOTICE.txt', 'COPYING.GPLv3']) {
    const file = path.join(path.dirname(ffmpeg), name);
    if (fs.existsSync(file)) fs.copyFileSync(file, path.join(ffmpegDir, name));
  }
} else {
  console.log('未指定 YORUSHIKA_FFMPEG，Linux 发行包将默认调用系统 PATH 中的 ffmpeg。');
}

fs.copyFileSync(path.join(root, 'dist/package.json'), path.join(app, 'dist/package.json'));
fs.writeFileSync(
  path.join(app, 'package.json'),
  JSON.stringify({ name: metadata.name, productName: 'Yorushika', version: metadata.version, main: metadata.main, type: 'module' }),
);

// Keep the approved visual assets in the application bundle when present.
const assets = path.join(app, 'src/renderer');
fs.mkdirSync(assets, { recursive: true });
for (const name of ['yorushika-official-mark.svg', 'yorushika-official-album.jpeg']) {
  const source = path.join(root, 'src/renderer', name);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(assets, name));
}

if (hasFontCandidates) {
  copyFonts(root, app);
} else {
  console.log('未发现 font-candidates/，Linux 发行包将使用系统 CJK 字体回退。');
}

fs.copyFileSync(path.join(root, 'src/desktop/assets/elma.png'), path.join(destination, 'yorushika-player.png'));
fs.copyFileSync(path.join(root, 'README.md'), path.join(destination, 'README.md'));

const launcherScript = `#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
EXTRA_ARGS=("--class=yorushika-player")
SANDBOX="$DIR/chrome-sandbox"
NEED_NO_SANDBOX=0
if [ -f "$SANDBOX" ] && { [ ! -u "$SANDBOX" ] || [ "$(stat -c '%u' "$SANDBOX" 2>/dev/null || echo 1)" != "0" ]; }; then
  if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)" = "1" ] || \\
     [ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null || echo 1)" = "0" ]; then
    NEED_NO_SANDBOX=1
  fi
fi
if [ "$NEED_NO_SANDBOX" = "1" ]; then
  EXTRA_ARGS+=("--no-sandbox")
fi
exec "$DIR/yorushika-player" "\${EXTRA_ARGS[@]}" "$@"
`;
const launcherPath = path.join(destination, 'yorushika-player.sh');
fs.writeFileSync(launcherPath, launcherScript, 'utf8');
fs.chmodSync(launcherPath, 0o755);

const desktopEntry = `[Desktop Entry]
Type=Application
Name=Yorushika Player
Comment=Local-first Yorushika desktop music player
Exec=yorushika-player.sh %U
Icon=yorushika-player
Terminal=false
Categories=AudioVideo;Audio;Player;
StartupWMClass=yorushika-player
`;
fs.writeFileSync(path.join(destination, 'yorushika-player.desktop'), desktopEntry, 'utf8');

console.log(destination);
