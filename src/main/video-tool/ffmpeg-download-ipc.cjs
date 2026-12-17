'use strict';

const { build, createFfmpegInstaller, supportsDownload } = require('./ffmpeg-download.cjs');

function registerFfmpegDownloadIpc({
  ipcMain, dialog, app, mainWindow, getMainWindow = () => mainWindow, entryUrl, dataRoot, activate,
  localize = text => text, supported = supportsDownload(), makeInstall = createFfmpegInstaller,
}) {
  const install = makeInstall({dataRoot, supported});
  let state = {phase:supported?'idle':'unsupported',bytes:0,total:build.bytes,version:build.version};
  let controller, confirming = false;
  const authorize = event => {
    const window = getMainWindow();
    if (!window || event.sender !== window.webContents || event.senderFrame !== event.sender.mainFrame || event.senderFrame?.url !== entryUrl) {
      throw Error('不允许的调用来源');
    }
    return window;
  };
  ipcMain.handle('ffmpeg-download:state',event=>{authorize(event);return state;});
  ipcMain.handle('ffmpeg-download:cancel',event=>{authorize(event);if(state.phase!=='activate')controller?.abort();return state;});
  ipcMain.handle('ffmpeg-download:start',async event=>{
    const window = authorize(event);
    if (!supported || controller || confirming) return state;
    confirming = true;
    try {
      const answer = await dialog.showMessageBox(window,{
        type:'question', noLink:true, defaultId:1, cancelId:1,
        title:localize('下载 FFmpeg 视频处理组件','下載 FFmpeg 影片處理元件'),
        message:localize('下载约 114 MiB 的可选组件？','下載約 114 MiB 的選用元件？'),
        detail:localize('组件来自 FFmpeg 官网列出的 Windows 构建方 Gyan。只保存到播放器的组件目录，不执行系统安装，也不上传素材。','元件來自 FFmpeg 官網列出的 Windows 建置提供者 Gyan。只儲存到播放器的元件目錄，不執行系統安裝，也不上傳素材。'),
        buttons:[localize('下载组件','下載元件'),localize('取消','取消')],
      });
      if (answer.response !== 0 || window.isDestroyed()) return state;
      controller = new AbortController();
      state = {...state,phase:'download',bytes:0,failure:undefined};
      try {
        await install({signal:controller.signal,activate,onProgress:progress=>{state={...state,...progress};}});
        state = {...state,phase:'done',bytes:build.bytes};
      } catch (error) {
        const msg=String(error?.message??'');
        const failure = /hash|size|incomplete|architecture/.test(msg) ? 'verification' :
          /unexpected response|fetch|network/i.test(msg) ? 'network' : 'unavailable';
        state = {...state,phase:controller.signal.aborted?'cancelled':'error',failure};
      } finally { controller = undefined; }
      return state;
    } finally { confirming = false; }
  });
  const cancel = () => controller?.abort();
  app.on('before-quit',cancel);
  return {cancel};
}

module.exports = {registerFfmpegDownloadIpc};
