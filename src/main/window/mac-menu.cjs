const { nativeInterfaceText: text } = require('../../../dist/main/window/interface-language.js');

function installMacMenus({ app, Menu }, window, entryUrl) {
  const isPlayer = () => !window.isDestroyed() && window.webContents.getURL() === entryUrl;
  function showPlayer() {
    if (window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  }

  // Reopen the player even if lyrics, a mini player or a sign-in window is still visible.
  app.on('activate', showPlayer);
  app.on('second-instance', showPlayer);
  window.once('closed', () => {
    app.off('activate', showPlayer);
    app.off('second-instance', showPlayer);
  });
  function sendFullscreen(active) {
    if (isPlayer()) window.webContents.send('window:mac-fullscreen', active);
  }
  window.on('enter-full-screen', () => sendFullscreen(true));
  window.on('leave-full-screen', () => sendFullscreen(false));

  function command(id, label, accelerator) {
    return {
      id, label, accelerator,
      click() {
        if (!isPlayer()) return;
        if (['search', 'settings', 'open-folder'].includes(id)) showPlayer();
        window.webContents.send('window:mac-command', id);
      },
    };
  }

  function refreshMenu() {
    const name = app.name;
    const show = { id: 'show-player', label: text('显示播放器', '顯示播放器', 'プレーヤーを表示', 'Show Player'), click: showPlayer };
    const transport = [
      command('play-pause', text('播放或暂停', '播放或暫停', '再生／一時停止', 'Play / Pause'), 'Command+Enter'),
      command('previous', text('上一首', '上一首', '前の曲', 'Previous Track'), 'Command+Option+Left'),
      command('next', text('下一首', '下一首', '次の曲', 'Next Track'), 'Command+Option+Right'),
    ];
    const menu = Menu.buildFromTemplate([
      {
        label: name,
        submenu: [
          { role: 'about', label: text('关于 ' + name, '關於 ' + name, name + ' について', 'About ' + name) },
          { type: 'separator' },
          command('settings', text('设置…', '設定…', '設定…', 'Settings…'), 'Command+,'),
          { type: 'separator' },
          { role: 'services', label: text('服务', '服務', 'サービス', 'Services') },
          { type: 'separator' },
          { role: 'hide', label: text('隐藏 ' + name, '隱藏 ' + name, name + ' を隠す', 'Hide ' + name) },
          { role: 'hideOthers', label: text('隐藏其他应用', '隱藏其他 App', 'ほかを隠す', 'Hide Others') },
          { role: 'unhide', label: text('全部显示', '全部顯示', 'すべてを表示', 'Show All') },
          { type: 'separator' },
          { role: 'quit', label: text('退出 ' + name, '結束 ' + name, name + ' を終了', 'Quit ' + name), accelerator: 'Command+Q' },
        ],
      },
      {
        label: text('文件', '檔案', 'ファイル', 'File'),
        submenu: [
          command('open-folder', text('导入音乐文件夹…', '匯入音樂資料夾…', '音楽フォルダを読み込む…', 'Import Music Folder…'), 'Command+O'),
          { type: 'separator' },
          { role: 'close', label: text('关闭窗口', '關閉視窗', 'ウインドウを閉じる', 'Close Window'), accelerator: 'Command+W' },
        ],
      },
      {
        label: text('编辑', '編輯', '編集', 'Edit'),
        submenu: [
          { role: 'undo', label: text('撤销', '還原', '取り消す', 'Undo') },
          { role: 'redo', label: text('重做', '重做', 'やり直す', 'Redo') },
          { type: 'separator' },
          { role: 'cut', label: text('剪切', '剪下', 'カット', 'Cut') },
          { role: 'copy', label: text('拷贝', '拷貝', 'コピー', 'Copy') },
          { role: 'paste', label: text('粘贴', '貼上', 'ペースト', 'Paste') },
          { role: 'selectAll', label: text('全选', '全選', 'すべてを選択', 'Select All') },
          { type: 'separator' },
          command('search', text('搜索', '搜尋', '検索', 'Search'), 'Command+F'),
        ],
      },
      {
        label: text('播放', '播放', '再生', 'Playback'),
        submenu: [
          ...transport,
          { type: 'separator' },
          command('volume-up', text('调高音量', '提高音量', '音量を上げる', 'Volume Up'), 'Command+Option+Up'),
          command('volume-down', text('调低音量', '降低音量', '音量を下げる', 'Volume Down'), 'Command+Option+Down'),
        ],
      },
      {
        label: text('窗口', '視窗', 'ウインドウ', 'Window'),
        role: 'windowMenu',
        submenu: [
          { role: 'minimize', label: text('最小化', '縮到最小', 'しまう', 'Minimize'), accelerator: 'Command+M' },
          { role: 'zoom', label: text('缩放', '縮放', '拡大／縮小', 'Zoom') },
          { role: 'togglefullscreen', label: text('切换全屏', '切換全螢幕', 'フルスクリーンを切り替える', 'Toggle Full Screen'), accelerator: 'Control+Command+F' },
          { type: 'separator' },
          show,
          command('mini', text('迷你播放器', '迷你播放器', 'ミニプレーヤー', 'Mini Player'), 'Command+Shift+M'),
          command('lyrics', text('桌面歌词', '桌面歌詞', 'デスクトップ歌詞', 'Desktop Lyrics'), 'Command+L'),
          { type: 'separator' },
          { role: 'front', label: text('前置全部窗口', '將所有視窗移至最前', 'すべてを手前に移動', 'Bring All to Front') },
        ],
      },
    ]);
    Menu.setApplicationMenu(menu);
    app.dock.setMenu(Menu.buildFromTemplate([show, { type: 'separator' }, ...transport.map(({ id, label, click }) => ({ id, label, click }))]));
  }

  refreshMenu();
  return { refreshMenu };
}

module.exports = { installMacMenus };
