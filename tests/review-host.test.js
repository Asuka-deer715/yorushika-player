import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compileFunction } from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Exercise the real IPC handlers with isolated in-memory OS and Electron boundaries.
function load(name, mocks, proc = {}) {
  const file = fileURLToPath(new URL('../src/main/' + name + '.cjs', import.meta.url));
  const require = createRequire(file);
  const mod = { exports: {} };
  const run = compileFunction(readFileSync(file, 'utf8'), ['require','module','__dirname','process'], { filename: file });
  run(id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), mod, path.dirname(file), proc);
  return mod.exports;
}
const entry = new URL('./mock/index.html', import.meta.url).href;
function ipc() {
  const handlers = {};
  const ipcMain = new EventEmitter();
  ipcMain.handle = (key, fn) => { handlers[key] = fn; };
  const frame = { url: entry };
  const event = { sender: { mainFrame: frame, isDestroyed: () => false }, senderFrame: frame };
  return { ipcMain, event, handlers };
}

const bundled = '/mock/Resources/ffmpeg/ffmpeg';
async function record(mode) {
  const { ipcMain, event, handlers } = ipc();
  const files = new Map(), commands = [];
  const platform = createRequire(import.meta.url)('../dist/main/platform.js');
  const app = { isPackaged: true, getPath: name => '/mock/' + name };
  const { registerSceneRecorderIpc } = load('window/scene-recorder-ipc', {
    electron: { app, ipcMain },
    'node:child_process': {
      execFile(binary, args, options, done) {
        commands.push(binary);
        const target = args.at(-1);
        files.set(target, 'partial');
        if (mode === 'broken') return done(new Error('unknown encoder'));
        files.set(target, 'mp4');
        done(null);
      },
    },
    'node:fs': { constants: {COPYFILE_EXCL:1}, readFileSync() { throw new Error('no settings'); } },
    'node:fs/promises': {
      mkdir: async () => {}, writeFile: async (file, data) => files.set(file, data.toString()),
      unlink: async file => files.delete(file),
      mkdtemp: async prefix => prefix + 'temp',
      copyFile: async (from,to,flag) => { assert.equal(flag,1); files.set(to,files.get(from)); },
      rm: async dir => { for(const file of files.keys()) if(path.dirname(file)===dir) files.delete(file); },
    },
  });
  registerSceneRecorderIpc(null, entry, '/mock/data', { lookup: async () => {
    const [candidate] = platform.ffmpegCandidates({platform:'darwin',isPackaged:true,env:{},resourcesPath:'/mock/Resources'});
    if (mode === 'lookup-error') throw new Error('discovery failed');
    return mode === 'missing' ? null : candidate;
  }});
  const result = await handlers['recorder:save-video'](event, Buffer.from('original'), '春');
  assert.equal(result.saved, true);
  assert.deepEqual([...files.keys()], [result.filePath]);
  assert.equal(files.get(result.filePath), mode === 'ok' ? 'mp4' : 'original');
  return { result, commands };
}
test('recording uses the packaged binary found by optional FFmpeg lookup', async () => {
  const { result, commands } = await record('ok');
  assert.equal(result.format, 'mp4');
  assert.deepEqual(commands, [bundled]);
});
for (const mode of ['missing', 'lookup-error', 'broken']) test('recording preserves WebM when FFmpeg is ' + mode, async () => {
  const { result, commands } = await record(mode);
  assert.deepEqual(commands, mode === 'broken' ? [bundled] : []);
  assert.equal(result.format, 'webm');
  assert.match(result.filePath, /\.webm$/);
});

const display = { workArea: { x: 0, y: 24, width: 1440, height: 876 } };
test('lyrics restore uses the saved width, including vertical and legacy positions', () => {
  let json;
  const fs = { mkdirSync() {}, writeFileSync(_, data) { json = data; }, readFileSync() { return json; } };
  const { createLyricsPositionStore, visiblePosition } = load('window/lyrics-position', { 'node:fs': fs });
  const store = createLyricsPositionStore('/mock', { getAllDisplays: () => [display] });
  const at = { x: 1100, y: 85 };
  assert.equal(visiblePosition(at, [display]), null); // Legacy width 760.
  store.save({ ...at, width: 300, height: 560 });
  assert.deepEqual(store.load(), at);
  store.save({ x: -310, y: 85, width: 300, height: 560 });
  assert.equal(store.load(), null);
});
test('lyrics keep the unlock button on screen across display removal and orientation changes', t => {
  const { ipcMain, event, handlers } = ipc();
  const screen = new EventEmitter();
  let displays = [display, { workArea: { x: 1440, y: 24, width: 1440, height: 876 } }];
  screen.getAllDisplays = () => displays;
  screen.getPrimaryDisplay = screen.getDisplayMatching = () => display;
  let win;
  class Window extends EventEmitter {
    constructor(options) { super(); win = this; this.bounds = { ...options, x: 1620, y: 50 }; this.webContents = new EventEmitter(); this.webContents.setWindowOpenHandler = () => {}; }
    setSize(width, height) { Object.assign(this.bounds, { width, height }); }
    setPosition(x, y) { Object.assign(this.bounds, { x, y }); }
    getBounds() { return { ...this.bounds }; }
    isDestroyed() { return false; }
    setVisibleOnAllWorkspaces() {} setAlwaysOnTop() {} moveTop() {} setMinimumSize() {} loadFile() {}
  }
  const { registerAuxiliaryWindows } = load('window/auxiliary-windows', {
    electron: { screen, ipcMain, BrowserWindow: Window, app: { getPath: () => '/mock' } },
    './lyrics-position.cjs': load('window/lyrics-position', { 'node:fs': {} }),
  });
  registerAuxiliaryWindows({ webContents: event.sender, isDestroyed: () => true }, 'zh-CN');
  t.after(() => win?.emit('closed'));
  handlers['aux:open'](event, 'lyrics');
  assert.equal(win.bounds.x, 1620);
  displays = [display];
  screen.emit('display-removed');
  const reachable = () => {
    const { x, width, y } = win.bounds;
    assert.ok(x + width / 2 >= 15 && x + width / 2 <= 1425 && y + 6 >= 24 && y + 36 <= 900);
  };
  reachable();
  win.setPosition(-310, 85);
  ipcMain.emit('aux:action', { sender: win.webContents }, 'vertical');
  assert.equal(win.bounds.width, 300);
  reachable();
  win.setPosition(2700, 85);
  screen.emit('display-metrics-changed');
  reachable();
  win.emit('closed');
  for (const event of ['display-removed', 'display-metrics-changed']) assert.equal(screen.listenerCount(event), 0);
});

function boot(code) {
  const steps = [];
  const app = { setPath() {}, getPath: () => '/mock/logs', requestSingleInstanceLock: () => false,
    exit: status => steps.push(status), quit: () => steps.push('quit') };
  load('main', {
    electron: { app, dialog: { showErrorBox: (title, message) => steps.push(title + ' ' + message) } },
    '../../dist/main/platform.js': { playerDataRoot: () => '/mock' },
    '../../dist/main/library/library-ipc.js': {}, '../../dist/main/library/library-store.js': {},
    '../../dist/main/library/library-service.js': {}, './library/media-response.cjs': {},
    './window/diagnostics.cjs': { installDiagnostics: () => steps.push('diagnostics') },
    'node:fs': { mkdirSync() { if (code) throw Object.assign(new Error('private/path'), { code }); } },
  }, { on() {}, platform: 'darwin' });
  return steps;
}
test('writable startup reaches diagnostics before duplicate instance shutdown', () => {
  assert.deepEqual(boot(), ['diagnostics', 'quit']);
});
for (const [code, hint] of [['EACCES', /权限/], ['ENOSPC', /空间/]]) test('startup handles ' + code + ' before logging', () => {
  const [message, status] = boot(code);
  assert.match(message, hint);
  assert.doesNotMatch(message, /private\/path/);
  assert.equal(status, 1);
});
for (const text of ['{"closeBehavior":"quit"}', '{', 'null']) test('startup reads preferences safely ' + text, () => {
  const { CloseBehavior } = load('window/close-behavior', {
    'node:fs': { existsSync: () => true, readFileSync: () => text },
  });
  assert.equal(new CloseBehavior(new EventEmitter(), '/mock/settings', 'tray').get(), text.includes('quit') ? 'quit' : 'tray');
});

async function issue(reviewBuild) {
  const { ipcMain, event, handlers } = ipc();
  let opened;
  const app = { isPackaged: true, getVersion: () => '0.1.7', getPath: () => '/mock/logs' };
  const { registerSharing } = load('sharing/sharing-ipc', {
    electron: { ipcMain, app, shell: { openExternal: url => { opened = new URL(url); } } },
    '../window/diagnostics.cjs': load('window/diagnostics', { 'node:fs': { existsSync: () => false } }),
    '../../../package.json': { reviewBuild },
    'node:os': { release: () => '25.5.0' },
  }, { platform: 'darwin', arch: 'arm64', getSystemVersion: () => '26.5.1' });
  registerSharing(entry);
  await handlers['project-links:open-diagnostic-issue'](event);
  assert.equal(opened.origin, 'https://github.com');
  return opened.searchParams.get('body');
}
test('Mac reports show product OS version and distinguish builds sharing one release version', async () => {
  const first = await issue('review.73ab349');
  const next = await issue('review.f90692a');
  assert.match(first, /26\.5\.1/);
  assert.match(first, /73ab349/);
  assert.match(next, /f90692a/);
  assert.notEqual(first, next);
  assert.doesNotMatch(await issue('/private/hidden?token=SECRET'), /hidden|SECRET/);
});
