#!/bin/bash
# Run after npm ci and npm test on Apple Silicon. No developer credentials required.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -sm)" == "Darwin arm64" ]]
work=$(mktemp -d)
mount="$work/volume"
cleanup() {
  if [[ -d "$mount/Yorushika.app" ]]; then hdiutil detach "$mount" || return 1; fi
  rm -rf "$work"
}
trap cleanup EXIT
# Pin the self-contained arm64 binary. A Homebrew executable needs libraries outside the DMG.
curl -fsSL --retry 3 -o "$work/imageio.whl" \
  https://files.pythonhosted.org/packages/40/5c/f3d8a657d362cc93b81aab8feda487317da5b5d31c0e1fdfd5e986e55d17/imageio_ffmpeg-0.6.0-py3-none-macosx_11_0_arm64.whl
curl -fsSL --retry 3 -o "$work/COPYING.GPLv3" https://raw.githubusercontent.com/FFmpeg/FFmpeg/n7.1/COPYING.GPLv3
(
  cd "$work"
  shasum -a 256 -c <<'HASH'
b1ae3173414b5fc5f538a726c4e48ea97edc0d2cdc11f103afee655c463fa742  imageio.whl
8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903  COPYING.GPLv3
HASH
  unzip -p imageio.whl imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1 > ffmpeg
  chmod +x ffmpeg
  { echo 'imageio-ffmpeg 0.6.0 / https://github.com/FFmpeg/FFmpeg/tree/n7.1'; ./ffmpeg -version; } > NOTICE.txt
)
npm install --prefix "$work" --no-save --ignore-scripts --no-audit --no-fund playwright-core@1.56.1
export YORUSHIKA_RELEASE_SUFFIX="review.$(git rev-parse --short=12 HEAD)"
export YORUSHIKA_FFMPEG="$work/ffmpeg"
export YORUSHIKA_MAC_RELEASE="$PWD/release/Yorushika-$(node -p "require('./package.json').version")-$YORUSHIKA_RELEASE_SUFFIX-mac-arm64"
npm run package:mac
node --test tests/package-mac.test.js
mkdir "$mount"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$YORUSHIKA_MAC_RELEASE"/*.dmg
ditto "$mount/Yorushika.app" "$work/Yorushika.app"
hdiutil detach "$mount"
codesign --verify --deep --strict "$work/Yorushika.app"
unset YORUSHIKA_FFMPEG
NODE_PATH="$work/node_modules" node scripts/mac-gui-smoke.cjs "$work/Yorushika.app"
