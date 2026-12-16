const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const metadata = require('../package.json');

const ARCH_MAP = {
  x64: 'amd64',
  arm64: 'arm64',
  arm: 'armhf',
  ia32: 'i386',
};

function debArchitecture(nodeArch = process.arch) {
  const mapped = ARCH_MAP[nodeArch];
  if (!mapped) throw new Error(`不支持的 Debian 目标架构：${nodeArch}`);
  return mapped;
}

function directorySizeKb(targetDir) {
  let bytes = 0;
  const stack = [targetDir];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else {
        try {
          bytes += fs.lstatSync(fullPath).size;
        } catch {
          // Ignore unreadable entries during size estimation.
        }
      }
    }
  }
  return Math.max(1, Math.ceil(bytes / 1024));
}

function renderControlFile({ version, architecture, installedSizeKb }) {
  return [
    'Package: yorushika-player',
    `Version: ${version}`,
    'Section: sound',
    'Priority: optional',
    `Architecture: ${architecture}`,
    `Installed-Size: ${installedSizeKb}`,
    'Maintainer: Yorushika Player Contributors <https://github.com/Asuka-deer715/yorushika-player>',
    'Homepage: https://github.com/Asuka-deer715/yorushika-player',
    'Depends: libgtk-3-0 | libgtk-3-0t64, libnotify4, libnss3, libxss1, libxtst6, xdg-utils, libatspi2.0-0 | libatspi2.0-0t64, libuuid1, libsecret-1-0',
    'Recommends: ffmpeg, libappindicator3-1 | libayatana-appindicator3-1',
    'Description: Local-first Yorushika desktop music player',
    ' A local-first desktop music player centered on Yorushika and your own collection.',
    '',
  ].join('\n');
}

function renderDesktopFile() {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Yorushika Player',
    'Comment=Local-first Yorushika desktop music player',
    'Exec=/usr/bin/yorushika-player %U',
    'Icon=yorushika-player',
    'Terminal=false',
    'Categories=AudioVideo;Audio;Player;',
    'StartupWMClass=yorushika-player',
    '',
  ].join('\n');
}

function renderPostinstScript() {
  return `#!/bin/sh
set -e
if [ -f /opt/yorushika-player/chrome-sandbox ]; then
  chown root:root /opt/yorushika-player/chrome-sandbox
  chmod 4755 /opt/yorushika-player/chrome-sandbox
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
`;
}

function main() {
  if (process.platform !== 'linux') {
    throw new Error('package:deb 仅支持在 Linux 环境中执行');
  }
  const dpkgCheck = spawnSync('dpkg-deb', ['--version'], { stdio: 'ignore' });
  if (dpkgCheck.error || dpkgCheck.status !== 0) {
    throw new Error('未找到 dpkg-deb，请先安装 dpkg 工具链（如 sudo apt install dpkg）');
  }

  const suffix = process.env.YORUSHIKA_RELEASE_SUFFIX || '';
  if (suffix && !/^[a-zA-Z0-9.-]+$/.test(suffix)) throw new Error('Invalid release suffix');

  const nodeArch = process.arch;
  const debArch = debArchitecture(nodeArch);
  const debVersion = `${metadata.version}${suffix ? '-' + suffix : ''}`;
  const releaseDir = path.join(root, 'release');
  const linuxDir = process.env.YORUSHIKA_LINUX_DIR
    ? path.resolve(process.env.YORUSHIKA_LINUX_DIR)
    : path.join(releaseDir, `Yorushika-${debVersion}-linux-${nodeArch}`);

  if (!fs.existsSync(linuxDir)) {
    const linuxBuild = spawnSync(process.execPath, [path.join(__dirname, 'package-linux.cjs')], {
      stdio: 'inherit',
      env: { ...process.env, YORUSHIKA_SKIP_TARBALL: '1' },
    });
    if (linuxBuild.status !== 0) process.exit(linuxBuild.status || 1);
  }
  if (!fs.existsSync(path.join(linuxDir, 'yorushika-player'))) {
    throw new Error(`无效的 Linux 构建目录：${linuxDir}`);
  }

  fs.mkdirSync(releaseDir, { recursive: true });
  const debName = `yorushika-player_${debVersion}_${debArch}.deb`;
  const outputDeb = path.join(releaseDir, debName);
  if (fs.existsSync(outputDeb)) throw new Error(`Output already exists: ${outputDeb}`);

  const stageDir = fs.mkdtempSync(path.join(releaseDir, '.deb-stage-'));
  try {
    const optDir = path.join(stageDir, 'opt', 'yorushika-player');
    fs.mkdirSync(path.dirname(optDir), { recursive: true });
    fs.cpSync(linuxDir, optDir, { recursive: true, verbatimSymlinks: true });

    const binDir = path.join(stageDir, 'usr', 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const binWrapper = path.join(binDir, 'yorushika-player');
    fs.writeFileSync(binWrapper, '#!/bin/sh\nexec /opt/yorushika-player/yorushika-player.sh "$@"\n', 'utf8');
    fs.chmodSync(binWrapper, 0o755);

    const appsDir = path.join(stageDir, 'usr', 'share', 'applications');
    fs.mkdirSync(appsDir, { recursive: true });
    fs.writeFileSync(path.join(appsDir, 'yorushika-player.desktop'), renderDesktopFile(), 'utf8');

    const iconDir = path.join(stageDir, 'usr', 'share', 'icons', 'hicolor', '256x256', 'apps');
    fs.mkdirSync(iconDir, { recursive: true });
    fs.copyFileSync(path.join(root, 'src/desktop/assets/elma.png'), path.join(iconDir, 'yorushika-player.png'));

    const debianDir = path.join(stageDir, 'DEBIAN');
    fs.mkdirSync(debianDir, { recursive: true });
    const installedSizeKb = directorySizeKb(stageDir);
    fs.writeFileSync(
      path.join(debianDir, 'control'),
      renderControlFile({ version: debVersion, architecture: debArch, installedSizeKb }),
      'utf8',
    );
    const postinstPath = path.join(debianDir, 'postinst');
    fs.writeFileSync(postinstPath, renderPostinstScript(), 'utf8');
    fs.chmodSync(postinstPath, 0o755);

    const buildDeb = spawnSync('dpkg-deb', ['--root-owner-group', '--build', stageDir, outputDeb], {
      stdio: 'inherit',
    });
    if (buildDeb.status !== 0) {
      throw new Error('dpkg-deb 打包失败');
    }

    const digest = crypto.createHash('sha256').update(fs.readFileSync(outputDeb)).digest('hex');
    const checksumPath = `${outputDeb}.sha256`;
    fs.writeFileSync(checksumPath, `${digest}  ${debName}\n`, 'utf8');
    console.log(outputDeb);
    console.log(checksumPath);
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  debArchitecture,
  directorySizeKb,
  renderControlFile,
  renderDesktopFile,
  renderPostinstScript,
};
