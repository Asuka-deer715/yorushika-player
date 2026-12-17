/**
 * 沉浸主题视频录制主进程 IPC：
 * - recorder:window-source 返回主窗口自身的 MediaSourceId，精准捕获当前播放器画面；
 * - recorder:get-dir / choose-dir / open-dir 管理用户在「设置 → 常规」自定义的录制视频保存目录；
 * - recorder:save-video    自动保存至设定目录（本机有 ffmpeg 时转码为通用 MP4，否则保存 .webm）并返回实际保存路径。
 */
const { dialog, ipcMain, app, shell } = require('electron');
const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const MAX_VIDEO_BYTES = 600 * 1024 * 1024;

function defaultSaveDir() {
  try {
    return app.getPath('videos');
  } catch {
    return app.getPath('downloads');
  }
}

function registerSceneRecorderIpc(mainWindow, entryUrl, dataRoot, ffmpeg) {
  const configFile = path.join(dataRoot || app.getPath('userData'), 'recorder-settings.json');
  const auth = event => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  };

  // 使用 WebFrameMain 内部渲染管线授权 getDisplayMedia：天然不包含操作系统鼠标指针与窗口外框
  if (mainWindow?.webContents?.session?.setDisplayMediaRequestHandler) {
    mainWindow.webContents.session.setDisplayMediaRequestHandler((request, callback) => {
      if (mainWindow.isDestroyed() || request.frame !== mainWindow.webContents.mainFrame) {
        callback({});
        return;
      }
      callback({ video: mainWindow.webContents.mainFrame });
    });
  }

  const readSaveDir = () => {
    try {
      const parsed = JSON.parse(fsSync.readFileSync(configFile, 'utf8'));
      if (typeof parsed?.saveDir === 'string' && parsed.saveDir.trim()) return parsed.saveDir.trim();
    } catch {
      /* 使用系统默认视频目录 */
    }
    return defaultSaveDir();
  };

  const writeSaveDir = dir => {
    fsSync.mkdirSync(path.dirname(configFile), { recursive: true });
    fsSync.writeFileSync(configFile, JSON.stringify({ saveDir: dir }, null, 2), 'utf8');
  };

  ipcMain.handle('recorder:window-source', event => {
    auth(event);
    if (!mainWindow || mainWindow.isDestroyed()) throw new Error('主窗口不可用');
    return mainWindow.getMediaSourceId();
  });

  ipcMain.handle('recorder:get-dir', event => {
    auth(event);
    return readSaveDir();
  });

  ipcMain.handle('recorder:choose-dir', async event => {
    auth(event);
    const selected = await dialog.showOpenDialog(mainWindow, {
      defaultPath: readSaveDir(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (selected.canceled || !selected.filePaths[0]) return null;
    writeSaveDir(selected.filePaths[0]);
    return selected.filePaths[0];
  });

  ipcMain.handle('recorder:open-dir', async event => {
    auth(event);
    const dir = readSaveDir();
    await fs.mkdir(dir, { recursive: true });
    await shell.openPath(dir);
  });

  ipcMain.handle('recorder:save-video', async (event, rawBytes, suggestedName) => {
    auth(event);
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : Buffer.isBuffer(rawBytes) ? rawBytes : null;
    if (!bytes || !bytes.byteLength || bytes.byteLength > MAX_VIDEO_BYTES) {
      throw new Error('录制的视频为空或超过 600 MiB 上限');
    }
    const safeBase =
      (typeof suggestedName === 'string' ? suggestedName : 'yorushika-scene')
        .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
        .trim()
        .slice(0, 64) || 'yorushika-scene';

    const saveDir = readSaveDir();
    await fs.mkdir(saveDir, { recursive: true });
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;

    // Preserve the original recording until encoding has actually succeeded.
    const base = path.join(saveDir, `${safeBase}-${stamp}-${randomUUID().slice(0, 12)}`);
    const original = base + '.webm';
    await fs.writeFile(original, bytes, { flag: 'wx' });
    const binary = (await ffmpeg.lookup().catch(() => null))?.path;
    if (binary) {
      const target = base + '.mp4';
      let temporary = '';
      try {
        temporary = await fs.mkdtemp(path.join(app.getPath('temp'), 'yorushika-rec-'));
        const output = path.join(temporary, 'output.mp4');
        await execFileAsync(
          binary,
          ['-nostdin', '-i', original, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', output],
          { timeout: 240000, windowsHide: true },
        );
        await fs.copyFile(output, target, fsSync.constants.COPYFILE_EXCL);
        await fs.unlink(original).catch(() => {});
        return { saved: true, format: 'mp4', filePath: target };
      } catch {
        // A missing codec, changed FFmpeg path, or failed transcode must not lose the recording.
      } finally {
        if (temporary) await fs.rm(temporary, { recursive: true, force: true }).catch(() => {});
      }
    }
    return { saved: true, format: 'webm', filePath: original };
  });
}

module.exports = { registerSceneRecorderIpc };
