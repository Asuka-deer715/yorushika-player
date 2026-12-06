import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { createCoverReader, pngBytes, suggestedName, COVER_LIMIT, PNG_LIMIT } = require('../src/main/sharing/lyric-card-assets.cjs');
const { registerSharing, PROJECT_LINKS } = require('../src/main/sharing/sharing-ipc.cjs');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=', 'base64');
const pngUrl = 'data:image/png;base64,' + png.toString('base64');
async function fixture() {
  const base = path.resolve('.runtime/sharing-tests'); await mkdir(base, { recursive: true });
  const root = await mkdtemp(path.join(base, 'case-'));
  const desktop = path.join(root, 'src/desktop');
  await mkdir(path.join(desktop, 'assets'), { recursive: true }); await mkdir(path.join(root, 'src/renderer'));
  await writeFile(path.join(desktop, 'index.html'), 'test');
  await writeFile(path.join(desktop, 'assets/cover.png'), png);
  return { root, desktop, entryUrl: pathToFileURL(path.join(desktop, 'index.html')).href };
}

test('读取已有 PNG DataURL 与随包图片；拒绝任意路径、媒体流、SVG 和目录穿越', async () => {
  const f = await fixture(), reader = createCoverReader(f);
  try {
    assert.equal(await reader(pngUrl), pngUrl);
    assert.equal(await reader('assets/cover.png'), pngUrl);
    assert.equal(await reader(pathToFileURL(path.join(f.desktop, 'assets/cover.png')).href), pngUrl);
    for (const source of [null, '', 'file:///C:/Windows/win.ini', '../private.png', 'assets/../index.html', 'local-media://file/private', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,%%%%', 'https://evil.test/cover.png']) await assert.rejects(reader(source));
    await writeFile(path.join(f.desktop, 'assets/fake.png'), '<html>not an image</html>');
    await assert.rejects(reader('assets/fake.png'), /PNG/);
    await assert.rejects(reader('data:image/png;base64,' + Buffer.alloc(COVER_LIMIT + 1).toString('base64')), /8MB/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('随包目录中的链接不能逃逸到其他文件目录', async t => {
  const f = await fixture();
  try {
    const outside = path.join(f.root, 'private'); await mkdir(outside); await writeFile(path.join(outside, 'secret.png'), png);
    try { await symlink(outside, path.join(f.desktop, 'assets/escape'), process.platform === 'win32' ? 'junction' : 'dir'); }
    catch (error) { if (error.code === 'EPERM') { t.skip('系统不允许测试链接'); return; } throw error; }
    await assert.rejects(createCoverReader(f)('assets/escape/secret.png'), /不允许/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('五个封面 CDN 无 Cookie 读取，无重定向，返回可画 Canvas 的 DataURL', async () => {
  const f = await fixture(); let calls = 0;
  const reader = createCoverReader({ ...f, fetcher: async (url, options) => {
    calls++; assert.equal(new URL(url).protocol, 'https:'); assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error'); assert.ok(options.signal instanceof AbortSignal);
    assert.deepEqual(Object.keys(options.headers), ['Accept']);
    return new Response(png, { headers: { 'content-type': 'image/png; charset=binary' } });
  } });
  try {
    for (const host of ['p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net','y.gtimg.cn']) assert.equal(await reader(`https://${host}/cover.png`), pngUrl);
    for (const source of ['http://p1.music.126.net/a', 'https://p1.music.126.net.evil.test/a', 'https://u:p@p1.music.126.net/a', 'https://p1.music.126.net:8080/a']) await assert.rejects(reader(source), /地址/);
    assert.equal(calls, 5);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('在线封面拒绝错误 MIME、伪造格式、过大 Content-Length、流式溢出和网络异常', async () => {
  const f = await fixture(), url = 'https://y.gtimg.cn/cover.png';
  try {
    for (const response of [new Response(png, { headers: { 'content-type': 'text/html' } }), new Response('<html>', { headers: { 'content-type': 'image/png' } }), new Response(png, { headers: { 'content-type': 'image/jpeg' } }), new Response(png, { headers: { 'content-type': 'image/png', 'content-length': String(COVER_LIMIT + 1) } }), new Response(null, { status: 302, headers: { location: 'https://evil.test/' } })]) {
      await assert.rejects(createCoverReader({ ...f, fetcher: async () => response })(url));
    }
    let sent = 0, cancelled = false;
    const stream = new ReadableStream({ pull(controller) { sent++; controller.enqueue(new Uint8Array(4 * 1024 * 1024)); }, cancel() { cancelled = true; } });
    await assert.rejects(createCoverReader({ ...f, fetcher: async () => new Response(stream, { headers: { 'content-type': 'image/png' } }) })(url), /8MB/);
    assert.ok(sent >= 3); assert.equal(cancelled, true);
    await assert.rejects(createCoverReader({ ...f, fetcher: async () => { throw Error('private request headers'); } })(url), error => !error.message.includes('private') && /超时/.test(error.message));
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('PNG 导出校验魔数/体积/像素/完整分块，文件名不允许路径与设备名', () => {
  assert.deepEqual(pngBytes(new Uint8Array(png)), png);
  for (const value of [png.buffer, 'base64', new Uint8Array(0), new Uint8Array(PNG_LIMIT + 1), Buffer.from('not png'), png.subarray(0, 40), Buffer.concat([png, Buffer.from('tail')])]) assert.throws(() => pngBytes(value));
  const bomb = Buffer.from(png); bomb.writeUInt32BE(50000, 16); assert.throws(() => pngBytes(bomb), /尺寸/);
  assert.equal(suggestedName('CON'), '歌词分享卡片.png');
  assert.equal(suggestedName('../hello.png'), '.._hello.png');
  assert.equal(suggestedName('歌词:歌名.png'), '歌词_歌名.png');
});

test('IPC 只开放四个固定外链，检验主 frame 来源并避免连点打开浏览器', async () => {
  const f = await fixture(), handlers = new Map(), opened = [];
  const electron = { ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, shell: { openExternal: async url => opened.push(url) } };
  const Module = require('node:module'), original = Module._load;
  Module._load = function(name, ...args) { return name === 'electron' ? electron : original.call(this, name, ...args); };
  try { registerSharing(f.entryUrl); } finally { Module._load = original; }
  const event = () => { const frame = { url: f.entryUrl }; return { senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => false } }; };
  try {
    assert.deepEqual(handlers.get('project-links:list')(event()), PROJECT_LINKS);
    for (const key of Object.keys(PROJECT_LINKS)) await handlers.get('project-links:open')(event(), key);
    assert.deepEqual(opened, Object.values(PROJECT_LINKS));
    for (const key of ['__proto__', 'constructor', 'https://github.com/Asuka-deer715/yorushika-player', 'file:///G:/x']) await assert.rejects(handlers.get('project-links:open')(event(), key));
    const same = event(); await handlers.get('project-links:open')(same, 'repo'); await assert.rejects(handlers.get('project-links:open')(same, 'issues'), /重复/);
    const subframe = event(); subframe.senderFrame = { url: f.entryUrl };
    assert.throws(() => handlers.get('project-links:list')(subframe), /来源/);
    const foreign = event(); foreign.senderFrame.url = 'https://evil.test'; assert.throws(() => handlers.get('project-links:list')(foreign), /来源/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('原生保存取消不写文件；合法 PNG 原子保存/覆盖，非 PNG 与销毁窗口不写文件', async () => {
  const f = await fixture(), handlers = new Map(); let result = { canceled: true }, dialogs = 0, dead = false, captured;
  const output = path.join(f.root, 'export.png');
  const electron = { ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, BrowserWindow: { fromWebContents: () => ({ isDestroyed: () => false }) }, app: { getPath: () => f.root },
    dialog: { showSaveDialog: async (_window, options) => { dialogs++; captured = options; return result; } } };
  const Module = require('node:module'), original = Module._load;
  Module._load = function(name, ...args) { return name === 'electron' ? electron : original.call(this, name, ...args); };
  try { registerSharing(f.entryUrl); } finally { Module._load = original; }
  const frame = { url: f.entryUrl }, event = { senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => dead } };
  const save = (...args) => handlers.get('lyric-card:save-png')(event, ...args);
  try {
    await assert.rejects(save(Buffer.from('bad'), 'song'), /PNG/); assert.equal(dialogs, 0);
    assert.deepEqual(await save(png, '曲名'), { canceled: true }); assert.equal((await readdir(f.root)).includes('export.png'), false);
    assert.equal(path.basename(captured.defaultPath), '曲名.png'); assert.ok(captured.properties.includes('showOverwriteConfirmation'));
    result = { canceled: false, filePath: path.join(f.root, 'bad.exe') }; await assert.rejects(save(png), /\.png/);
    await writeFile(output, 'old'); result = { canceled: false, filePath: output };
    assert.deepEqual(await save(png, '歌名'), { canceled: false, filePath: output }); assert.deepEqual(await readFile(output), png);
    assert.equal((await readdir(f.root)).some(name => name.endsWith('.tmp')), false);
    electron.dialog.showSaveDialog = async () => { dead = true; return result; };
    await assert.rejects(save(png), /来源/);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('封面读取与保存对话框限制并发，避免重复导出占用资源', async () => {
  const f = await fixture(), handlers = new Map(); let release;
  const electron = { ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, BrowserWindow: { fromWebContents: () => ({ isDestroyed: () => false }) }, app: { getPath: () => f.root },
    dialog: { showSaveDialog: () => new Promise(resolve => release = resolve) } };
  const Module = require('node:module'), original = Module._load;
  Module._load = function(name, ...args) { return name === 'electron' ? electron : original.call(this, name, ...args); };
  try { registerSharing(f.entryUrl); } finally { Module._load = original; }
  const frame = { url: f.entryUrl }, event = { senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => false } };
  try {
    const first = handlers.get('lyric-card:save-png')(event, png);
    await assert.rejects(handlers.get('lyric-card:save-png')(event, png), /已打开/);
    while (!release) await new Promise(resolve => setImmediate(resolve));
    release({ canceled: true }); await first;
    const a = handlers.get('lyric-card:read-cover')(event, 'assets/cover.png');
    await assert.rejects(handlers.get('lyric-card:read-cover')(event, 'assets/cover.png'), /正在读取/);
    assert.equal(await a, pngUrl);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});
