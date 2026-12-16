const fs = require('node:fs');
const path = require('node:path');

function configuredWindowsFfmpeg(env = process.env) {
  if (env.YORUSHIKA_BUNDLE_FFMPEG !== '1') return null;
  const file = env.YORUSHIKA_FFMPEG;
  if (!file || !path.isAbsolute(file) || !/^ffmpeg\.exe$/i.test(path.basename(file)) ||
      !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('显式随包附带 FFmpeg 时，请让 YORUSHIKA_FFMPEG 指向现有 ffmpeg.exe 的绝对路径');
  }
  return file;
}

function copyWindowsFfmpeg(source, destination) {
  if (!source) return false;
  const directory = path.join(destination, 'resources', 'ffmpeg');
  fs.mkdirSync(directory, { recursive: true });
  fs.copyFileSync(source, path.join(directory, 'ffmpeg.exe'));
  for (const name of ['NOTICE.txt', 'COPYING.GPLv3']) {
    const file = path.join(path.dirname(source), name);
    if (fs.existsSync(file)) fs.copyFileSync(file, path.join(directory, name));
  }
  return true;
}

module.exports = { configuredWindowsFfmpeg, copyWindowsFfmpeg };
