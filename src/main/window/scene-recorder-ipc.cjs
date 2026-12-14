/**
 * 沉浸主题视频录制主进程 IPC：
 * - recorder:window-source 返回主窗口自身的 MediaSourceId，精准捕获当前播放器画面；
 * - recorder:save-video    保存录制的视频（若本机有 ffmpeg 且用户选 .mp4 则自动转码为通用 MP4，否则直接保存 .webm）。
 */
const { dialog, ipcMain, app } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const MAX_VIDEO_BYTES = 250 * 1024 * 1024;

/** 检测本机是否可用 ffmpeg（结果缓存一次，避免重复探测）。 */
let cachedHasFfmpeg = null;
async function hasFfmpeg() {
  if (cachedHasFfmpeg !== null) return cachedHasFfmpeg;
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 3000, windowsHide: true });
    cachedHasFfmpeg = true;
  } catch {
    cachedHasFfmpeg = false;
  }
  return cachedHasFfmpeg;
}

function registerSceneRecorderIpc(mainWindow, entryUrl) {
  const auth = event => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  };

  ipcMain.handle('recorder:window-source', event => {
    auth(event);
    if (!mainWindow || mainWindow.isDestroyed()) throw new Error('主窗口不可用');
    return mainWindow.getMediaSourceId();
  });

  ipcMain.handle('recorder:save-video', async (event, rawBytes, suggestedName) => {
    auth(event);
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : Buffer.isBuffer(rawBytes) ? rawBytes : null;
    if (!bytes || !bytes.byteLength || bytes.byteLength > MAX_VIDEO_BYTES) {
      throw new Error('录制的视频为空或超过 250 MB 上限');
    }
    const safeBase =
      (typeof suggestedName === 'string' ? suggestedName : 'yorushika-scene')
        .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
        .trim()
        .slice(0, 80) || 'yorushika-scene';

    const canMp4 = await hasFfmpeg();
    const filters = canMp4
      ? [
          { name: 'MP4 视频（推荐分享）', extensions: ['mp4'] },
          { name: 'WebM 视频（无损原档）', extensions: ['webm'] },
        ]
      : [{ name: 'WebM 视频', extensions: ['webm'] }];

    const selected = await dialog.showSaveDialog(mainWindow, {
      defaultPath: `${safeBase}.${canMp4 ? 'mp4' : 'webm'}`,
      filters,
    });
    if (selected.canceled || !selected.filePath) return { saved: false };

    const target = selected.filePath;
    if (canMp4 && target.toLowerCase().endsWith('.mp4')) {
      const tmp = path.join(app.getPath('temp'), `yorushika-rec-${Date.now()}.webm`);
      await fs.writeFile(tmp, bytes);
      try {
        await execFileAsync(
          'ffmpeg',
          ['-y', '-i', tmp, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', target],
          { timeout: 180000, windowsHide: true },
        );
        return { saved: true, format: 'mp4' };
      } finally {
        await fs.unlink(tmp).catch(() => {});
      }
    }

    await fs.writeFile(target, bytes);
    return { saved: true, format: 'webm' };
  });
}

module.exports = { registerSceneRecorderIpc };
