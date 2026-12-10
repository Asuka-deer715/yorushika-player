const { TogetherRoom } = require('./room.cjs');
function registerListenTogether(entry, account) {
  const { ipcMain, app } = require('electron');
  const room = new TogetherRoom(account);
  let owner = null, windowStart = 0, count = 0, quitting = false;
  function auth(event) {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entry) throw Error('不允许的调用来源');
    const now = Date.now();
    if (now - windowStart > 1000) { count = 0; windowStart = now; }
    if (++count > 30) throw Error('请求过于频繁');
    if (owner && owner !== event.sender) throw Error('一起听已由其他窗口管理');
  }
  function bind(event) {
    if (owner) return;
    owner = event.sender;
    const current = owner;
    current.once('destroyed', () => {
      if (owner === current) { owner = null; void room.leave().catch(() => {}); }
    });
  }
  const handlers = {
    create: (event, options) => { bind(event); return room.create(options); },
    join: (event, input) => { bind(event); return room.join(input); },
    attach: event => { bind(event); return room.attachCurrentRoom(); },
    status: () => room.checkStatus(),
    leave: async () => { await room.leave(); owner = null; },
    state: () => room.snapshot(),
    command: (_event, input) => room.reportCommand(input),
    playlist: (_event, ids) => room.syncPlaylist(ids),
    sync: (_event, input) => room.sync(input),
    sample: (_event, input) => room.sample(input),
    ready: (_event, revision, value) => room.ready(revision, value),
    reaction: () => room.reaction(),
    advice: (_event, position, ready) => room.advice(position, ready),
  };
  for (const [name, handler] of Object.entries(handlers)) {
    ipcMain.handle('listen-together:' + name, (event, ...args) => { auth(event); return handler(event, ...args); });
  }
  room.on('event', event => { if (owner && !owner.isDestroyed()) owner.send('listen-together:event', event); });
  // Allow a bounded upstream end request to finish before Electron tears down networking.
  app.on('before-quit', event => {
    if (quitting || (!room.state.roomId && !room.queued)) return;
    event.preventDefault();
    if (room.closing) return;
    room.closing = true;
    void room.leave().catch(() => {}).finally(() => { quitting = true; app.quit(); });
  });
  return room;
}
module.exports = { registerListenTogether };
