const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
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

require('./verify-tousaku-assets.cjs').verifyTousakuAssets(app);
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
  JSON.stringify({ name: metadata.name, productName: 'Yorushika', version: metadata.version, main: metadata.main, type: 'module', license: metadata.license }),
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
// Preserve Electron's own LICENSE and keep project notices with the application.
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(app, 'LICENSE'));
fs.mkdirSync(path.join(app, 'docs/licenses'), { recursive: true });
for (const file of ['historical-mit.txt', 'notice.md']) fs.copyFileSync(path.join(root, 'docs/licenses', file), path.join(app, 'docs/licenses', file));

const launcherScript = `#!/usr/bin/env bash
set -euo pipefail
SOURCE="\${BASH_SOURCE[0]}"
if command -v readlink >/dev/null 2>&1; then
  SOURCE="$(readlink -f "$SOURCE")"
fi
DIR="$(cd "$(dirname "$SOURCE")" && pwd)"
EXTRA_ARGS=("--class=yorushika-player")

# 检测 Ubuntu 24.04+ 等受限 user namespace 环境，若 chrome-sandbox 权限不足则给出明确提示（不自动关闭沙盒）
HAS_NO_SANDBOX=0
for arg in "$@"; do
  if [[ "$arg" == "--no-sandbox" ]]; then
    HAS_NO_SANDBOX=1
    break
  fi
done

if [[ "$HAS_NO_SANDBOX" -eq 0 && -e "$DIR/chrome-sandbox" ]]; then
  SANDBOX_UID="$(stat -c '%u' "$DIR/chrome-sandbox" 2>/dev/null || echo 1)"
  SANDBOX_MODE="$(stat -c '%a' "$DIR/chrome-sandbox" 2>/dev/null || echo 0)"
  RESTRICT_APPARMOR="$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)"
  USERNS_CLONE="$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null || echo 1)"
  if [[ "$SANDBOX_UID" != "0" || "$SANDBOX_MODE" != "4755" ]] && [[ "$RESTRICT_APPARMOR" == "1" || "$USERNS_CLONE" == "0" ]]; then
    cat >&2 <<EOF
[Yorushika Player] 检测到当前 Linux 环境限制非特权 user namespace，且 chrome-sandbox 未设置 root 4755 权限。
如果随后启动失败，请二选一处理：
  1) 修复沙盒权限（推荐）：sudo chown root:root "$DIR/chrome-sandbox" && sudo chmod 4755 "$DIR/chrome-sandbox"
  2) 临时禁用沙盒运行："$DIR/yorushika-player.sh" --no-sandbox
EOF
  fi
fi

if [[ -n "\${YORUSHIKA_ELECTRON_ARGS:-}" ]]; then
  read -r -a CUSTOM_ARGS <<< "\${YORUSHIKA_ELECTRON_ARGS}"
  EXTRA_ARGS+=("\${CUSTOM_ARGS[@]}")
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

// 生成桌面快捷方式安装脚本：自动写入当前解压目录的绝对路径与图标，支持 --uninstall 卸载
const installDesktopScript = `#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/256x256/apps"
TARGET_DESKTOP="$APP_DIR/yorushika-player.desktop"
TARGET_ICON="$ICON_DIR/yorushika-player.png"

if [[ "\${1:-}" == "--uninstall" ]]; then
  rm -f "$TARGET_DESKTOP" "$TARGET_ICON"
  echo "已移除 Yorushika Player 桌面快捷方式与图标。"
  exit 0
fi

mkdir -p "$APP_DIR" "$ICON_DIR"
cp "$DIR/yorushika-player.png" "$TARGET_ICON"
cat > "$TARGET_DESKTOP" <<EOF
[Desktop Entry]
Type=Application
Name=Yorushika Player
Comment=Local-first Yorushika desktop music player
Exec="$DIR/yorushika-player.sh" %U
Icon=$TARGET_ICON
Terminal=false
Categories=AudioVideo;Audio;Player;
StartupWMClass=yorushika-player
EOF
chmod 644 "$TARGET_DESKTOP"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
fi
echo "已安装桌面快捷方式：$TARGET_DESKTOP"
`;
const installDesktopPath = path.join(destination, 'install-desktop.sh');
fs.writeFileSync(installDesktopPath, installDesktopScript, 'utf8');
fs.chmodSync(installDesktopPath, 0o755);

// 默认生成可直接作为 GitHub Release 附件分发的 .tar.gz 压缩包与 .sha256 校验文件
if (process.env.YORUSHIKA_SKIP_TARBALL !== '1') {
  const folderName = path.basename(destination);
  const tarballName = `${folderName}.tar.gz`;
  const tarballPath = path.join(path.dirname(destination), tarballName);
  const tar = spawnSync('tar', ['-czf', tarballPath, '-C', path.dirname(destination), folderName], { stdio: 'inherit' });
  if (tar.status !== 0) {
    throw new Error('生成 Linux .tar.gz 归档失败，请确认系统已安装 tar');
  }
  const digest = crypto.createHash('sha256').update(fs.readFileSync(tarballPath)).digest('hex');
  const checksumPath = `${tarballPath}.sha256`;
  fs.writeFileSync(checksumPath, `${digest}  ${tarballName}\n`, 'utf8');
  console.log(tarballPath);
  console.log(checksumPath);
}

console.log(destination);
