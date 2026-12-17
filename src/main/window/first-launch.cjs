const fs = require('node:fs');
const path = require('node:path');

// 老用户已有数据库时不重新打断；新用户中断引导后，下次启动继续提示。
function createFirstLaunch(root, packaged) {
  const marker = path.join(root, 'first-guide-pending');
  try {
    if (packaged && !fs.existsSync(marker) && !fs.existsSync(path.join(root, 'library.sqlite'))) {
      fs.mkdirSync(root, {recursive:true});
      fs.writeFileSync(marker, 'pending', {flag:'wx'});
    }
  } catch (error) { console.warn('无法保存首次引导状态', error.code); }
  return {
    pending: () => packaged && fs.existsSync(marker),
    complete: () => { try { fs.unlinkSync(marker); } catch (error) { if (error.code !== 'ENOENT') throw error; } },
  };
}
// macOS can suppress the native 'show' event when the display is locked.
// Resolve the renderer's startup wait after our own first show request.
function presentWhenReady(window) {
  return new Promise(resolve => {
    window.once('ready-to-show', () => {
      window.show();
      resolve();
    });
  });
}

module.exports = {createFirstLaunch, presentWhenReady};
