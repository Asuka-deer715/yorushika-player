const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { createCoverReader, pngBytes, suggestedName } = require('./lyric-card-assets.cjs');
const { readSanitizedRecentEvents, buildDiagnosticIssueUrl } = require('../window/diagnostics.cjs');
const PROJECT_LINKS = Object.freeze({
  repo: 'https://github.com/Asuka-deer715/yorushika-player',
  issues: 'https://github.com/Asuka-deer715/yorushika-player/issues',
  releases: 'https://github.com/Asuka-deer715/yorushika-player/releases',
  lyricCardPartner: 'https://github.com/spacedge/lyric-card-generator',
});
const { nativeInterfaceText } = require('../../../dist/main/window/interface-language.js');

function registerSharing(entryUrl) {
  const { ipcMain, shell, dialog, BrowserWindow, app } = require('electron');
  // Node fetch does not use Electron's persistent login session/cookie jar.
  const readCover = createCoverReader({ entryUrl });
  const covers = new Set(), saves = new Set(), lastLink = new WeakMap();
  function auth(event) {
    if (event.sender.isDestroyed() || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) throw Error('不允许的调用来源');
  }
  ipcMain.handle('project-links:list', event => { auth(event); return { ...PROJECT_LINKS }; });
  ipcMain.handle('project-links:open', async (event, key) => {
    auth(event);
    if (typeof key !== 'string' || !Object.hasOwn(PROJECT_LINKS, key)) throw Error('不支持的项目链接');
    const now = Date.now();
    if (now - (lastLink.get(event.sender) || 0) < 500) throw Error('请勿重复打开链接');
    lastLink.set(event.sender, now);
    await shell.openExternal(PROJECT_LINKS[key]);
  });
  // 打开带脱敏环境信息与白名单稳定性事件的 GitHub Issue 预填页，不自动上传，由用户在浏览器核对后决定是否提交。
  ipcMain.handle('project-links:open-diagnostic-issue', async event => {
    auth(event);
    const now = Date.now();
    if (now - (lastLink.get(event.sender) || 0) < 500) throw Error('请勿重复打开链接');
    lastLink.set(event.sender, now);
    const recentEvents = readSanitizedRecentEvents(app.getPath('logs'), 8);
    const url = buildDiagnosticIssueUrl({
      version: app.getVersion(),
      build: app.isPackaged ? require('../../../package.json').reviewBuild : undefined,
      platform: process.platform === 'darwin' ? 'macOS' : process.platform,
      arch: process.arch,
      osRelease: (process.platform === 'darwin' && process.getSystemVersion?.()) || os.release(),
      packaged: app.isPackaged,
      recentEvents,
    });
    await shell.openExternal(url);
  });
  ipcMain.handle('lyric-card:read-cover', async (event, source) => {
    auth(event);
    if (covers.has(event.sender)) throw Error('正在读取封面，请稍后重试');
    covers.add(event.sender);
    try { const value = await readCover(source); auth(event); return value; }
    finally { covers.delete(event.sender); }
  });
  ipcMain.handle('lyric-card:save-png', async (event, input, name) => {
    auth(event);
    if (saves.has(event.sender)) throw Error('已打开保存窗口');
    const bytes = pngBytes(input), window = BrowserWindow.fromWebContents(event.sender);
    if (!window || window.isDestroyed()) throw Error('主窗口已关闭');
    saves.add(event.sender);
    try {
      const preferred = await fs.access('G:\\').then(() => 'G:\\', () => app.getPath('pictures'));
      const result = await dialog.showSaveDialog(window, { title: nativeInterfaceText('保存歌词分享卡片','儲存歌詞分享卡片'),
        defaultPath: path.join(preferred, suggestedName(name)), filters: [{ name: nativeInterfaceText('PNG 图片','PNG 圖片'), extensions: ['png'] }],
        properties: ['showOverwriteConfirmation', 'createDirectory'] });
      auth(event);
      if (result.canceled || !result.filePath) return { canceled: true };
      if (path.extname(result.filePath).toLowerCase() !== '.png') throw Error('请选择 .png 文件名');
      const temporary = path.join(path.dirname(result.filePath), `.${path.basename(result.filePath)}.${randomUUID()}.tmp`);
      try {
        await fs.writeFile(temporary, bytes, { flag: 'wx' });
        await fs.rename(temporary, result.filePath);
      } finally { await fs.rm(temporary, { force: true }).catch(() => {}); }
      return { canceled: false, filePath: result.filePath };
    } finally { saves.delete(event.sender); }
  });
}
module.exports = { PROJECT_LINKS, registerSharing };
