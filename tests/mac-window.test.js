import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { mainWindowFrameOptions, playerDataRoot } = require('../dist/main/platform.js');
const { setNativeInterfaceLanguage } = require('../dist/main/window/interface-language.js');
const { CloseBehavior } = require('../src/main/window/close-behavior.cjs');

test('macOS keeps native traffic lights in the 58px header without Windows overlay', () => {
  assert.deepEqual(mainWindowFrameOptions('darwin', {}), {
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 15, y: 22 },
    useTitleBarOverlay: false,
  });
});

test('packaged Mac data is isolated, including from development and explicit profiles', () => {
  const app = { isPackaged: true, getPath: name => name };
  assert.equal(playerDataRoot(app, 'darwin', {}), path.join('appData', 'Yorushika Mac'));
  for (const platform of ['linux', 'win32']) assert.equal(playerDataRoot(app, platform, {}), 'userData');
  for (const packaged of [true, false]) {
    app.isPackaged = packaged;
    assert.equal(playerDataRoot(app, 'darwin', { YORUSHIKA_DATA_DIR: 'chosen' }), 'chosen');
  }
  assert.equal(path.basename(playerDataRoot(app, 'darwin', {})), '.runtime');
});

test('closing the Mac player hides it, allows Quit and respects previously saved choices', t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'yorushika-close-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, 'preferences.json');
  const app = new EventEmitter();
  const window = new EventEmitter();
  const actions = [];
  window.hide = () => actions.push('hide');
  const close = () => window.emit('close', { preventDefault: () => actions.push('prevent') });
  assert.equal(new CloseBehavior(app, file).get(), 'ask');
  const behavior = new CloseBehavior(app, file, 'tray');
  behavior.attach(window);
  close();
  assert.deepEqual(actions, ['prevent', 'hide']);
  app.emit('before-quit');
  close();
  assert.deepEqual(actions, ['prevent', 'hide']);
  for (const mode of ['ask', 'quit']) {
    behavior.set(mode);
    assert.equal(new CloseBehavior(app, file, 'tray').get(), mode);
  }
});

function setup() {
  const { installMacMenus } = require('../src/main/window/mac-menu.cjs');
  const app = new EventEmitter();
  const window = new EventEmitter();
  const url = 'file:///test/desktop/index.html';
  const actions = [];
  let menu, dock;
  const Menu = {
    buildFromTemplate: template => template,
    setApplicationMenu: template => { menu = template.flatMap(item => item.submenu); },
  };
  app.dock = { setMenu: items => { dock = items; } };
  Object.assign(window, {
    isDestroyed: () => false,
    isMinimized: () => true,
    webContents: { send: (...args) => actions.push(args), getURL: () => url },
    restore: () => actions.push('restore'),
    show: () => actions.push('show'),
    focus: () => actions.push('focus'),
  });
  setNativeInterfaceLanguage('zh-CN');
  const controller = installMacMenus({ app, Menu }, window, url);
  return { app, window, actions, controller, menu: () => menu, dock: () => dock };
}

test('Dock activation and relaunch target the same main player even when auxiliary windows exist', () => {
  const { app, actions, dock, window } = setup();
  app.emit('activate');
  app.emit('second-instance');
  dock().find(item => item.id === 'show-player').click();
  assert.deepEqual(actions, Array(3).fill(['restore', 'show', 'focus']).flat());
  window.emit('closed');
  app.emit('activate');
  assert.equal(actions.length, 9);
});

test('Mac menu uses native editing, window and quit roles, without intercepting text navigation', () => {
  const { menu } = setup();
  const roles = menu().map(item => item.role);
  for (const role of ['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll', 'close', 'minimize', 'togglefullscreen', 'quit']) {
    assert.ok(roles.includes(role), role);
  }
  const keys = menu().map(item => item.accelerator).filter(Boolean);
  assert.equal(new Set(keys).size, keys.length);
  for (const direction of ['Left', 'Right', 'Up', 'Down']) {
    assert.ok(keys.includes('Command+Option+' + direction));
    assert.ok(!keys.includes('Command+' + direction));
  }
});

test('Mac app and Dock menus share localized playback actions and never reveal the player for transport', () => {
  const { actions, controller, menu, dock, app } = setup();
  for (const [lang, title] of [['zh-CN', '下一首'], ['zh-TW', '下一首'], ['ja', '次の曲'], ['en', 'Next Track']]) {
    setNativeInterfaceLanguage(lang);
    controller.refreshMenu();
    for (const items of [menu(), dock()]) {
      const next = items.find(item => item.id === 'next');
      assert.equal(next.label, title);
      next.click();
      assert.deepEqual(actions.splice(0), [['window:mac-command', 'next']]);
    }
    assert.equal(app.listenerCount('activate'), 1);
  }
  for (const id of ['search', 'settings', 'open-folder', 'mini', 'lyrics', 'play-pause', 'previous', 'volume-up', 'volume-down']) {
    menu().find(item => item.id === id).click();
    const expected = ['search', 'settings', 'open-folder'].includes(id) ? ['restore', 'show', 'focus'] : [];
    assert.deepEqual(actions.splice(0), [...expected, ['window:mac-command', id]]);
  }
});

test('Mac full-screen notifications and menu commands only reach the trusted player', () => {
  const { actions, menu, window } = setup();
  window.emit('enter-full-screen');
  window.emit('leave-full-screen');
  assert.deepEqual(actions.splice(0), [['window:mac-fullscreen', true], ['window:mac-fullscreen', false]]);
  window.webContents.getURL = () => 'https://example.invalid/';
  window.emit('enter-full-screen');
  menu().find(item => item.id === 'settings').click();
  assert.deepEqual(actions, []);
});

test('locked desktop can omit show even after a ready window becomes visible', async () => {
  const { presentWhenReady } = require('../src/main/window/first-launch.cjs');
  const window = new EventEmitter();
  let shows = 0;
  window.show = () => { shows++; }; // No native show notification while locked.
  const firstPaint = presentWhenReady(window);
  let ready = false;
  firstPaint.then(() => { ready = true; });
  await Promise.resolve();
  assert.equal(ready, false);
  window.emit('ready-to-show');
  await firstPaint;
  assert.equal(ready, true);
  window.emit('ready-to-show');
  assert.equal(shows, 1);
  assert.equal(window.listenerCount('show'), 0);
});
