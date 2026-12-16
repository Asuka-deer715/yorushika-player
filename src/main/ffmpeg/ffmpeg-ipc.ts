import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import type { FfmpegRuntime } from './optional-ffmpeg';
import { nativeInterfaceText } from '../window/interface-language';

export const ffmpegDownloadPage = 'https://ffmpeg.org/download.html';

export function registerFfmpegIpc(runtime: FfmpegRuntime, entryUrl: string) {
  const authorize = (event: IpcMainInvokeEvent) => {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  };
  let selecting = false;

  ipcMain.handle('ffmpeg:status', event => { authorize(event); return runtime.status(); });
  ipcMain.handle('ffmpeg:choose', async event => {
    authorize(event);
    if (selecting) return null;
    selecting = true;
    try {
      const owner = BrowserWindow.fromWebContents(event.sender);
      if (!owner || owner.isDestroyed()) return null;
      const picked = await dialog.showOpenDialog(owner, {
        title: nativeInterfaceText('选择可信的 FFmpeg（将运行版本检查）', '選擇可信的 FFmpeg（將執行版本檢查）'),
        properties: ['openFile', 'dontAddToRecent'],
        filters: process.platform === 'win32' ? [{ name: 'FFmpeg', extensions: ['exe'] }] : undefined,
      });
      if (picked.canceled || !picked.filePaths[0] || owner.isDestroyed()) return null;
      authorize(event);
      return runtime.useLocalBinary(picked.filePaths[0]);
    } finally { selecting = false; }
  });
  ipcMain.handle('ffmpeg:reset', event => { authorize(event); return selecting ? runtime.status() : runtime.reset(); });
  ipcMain.handle('ffmpeg:open-download', event => { authorize(event); return shell.openExternal(ffmpegDownloadPage); });
}
