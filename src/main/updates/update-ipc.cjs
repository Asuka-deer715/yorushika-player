const {app, ipcMain, BrowserWindow, net, shell} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const {createUpdateService, desktopTarget} = require('./update-service.cjs');

function registerUpdates(root, entry) {
  let installing = false;
  const target = desktopTarget(process.platform, process.arch, fs.existsSync('/etc/debian_version'));
  const service = createUpdateService({
    currentVersion: app.getVersion(), target, directory: path.join(root, 'updates'),
    fetch: (url, options) => net.fetch(url, options),
    onState(state) {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed() && win.webContents.getURL() === entry) win.webContents.send('updates:state', state);
      }
    },
    async install(file, kind, sha256, size) {
      if (kind === 'archive') return shell.showItemInFolder(file);
      if (kind === 'dmg' || kind === 'deb') {
        const message = await shell.openPath(file);
        if (message) {
          shell.showItemInFolder(file);
          throw Error('无法打开安装包，请在文件管理器中手动安装');
        }
        return;
      }
      if (kind !== 'exe' || process.platform !== 'win32' || !app.isPackaged) throw Error('请在 Windows 安装版中更新');
      if (installing) throw Error('正在准备安装');
      installing = true;
      try {
        await new Promise((resolve, reject) => {
          const env = {...process.env, ELECTRON_RUN_AS_NODE: '1'};
          const args = [path.join(__dirname, 'install-update.cjs'), String(process.pid), file, path.dirname(app.getPath('exe')), sha256, String(size)];
          const child = spawn(process.execPath, args, {env, detached: true, stdio: 'ignore', windowsHide: true, shell: false});
          child.once('error', reject);
          child.once('spawn', () => { child.unref(); resolve(); });
        });
        app.quit();
      } catch (e) { installing = false; throw e; }
    },
  });
  for (const name of ['state', 'check', 'download', 'cancel', 'install']) {
    ipcMain.handle('updates:' + name, (event, channel) => {
      if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entry) throw Error('不允许的调用来源');
      return name === 'check' ? service.check(channel) : service[name]();
    });
  }
  app.on('before-quit', () => { void service.cancel(); });
  return service;
}
module.exports = {registerUpdates};
