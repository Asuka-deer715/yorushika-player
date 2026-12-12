import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import Module, { createRequire } from 'node:module';
import { setNativeInterfaceLanguage } from '../dist/main/window/interface-language.js';

const require = createRequire(import.meta.url);

test('tray labels follow the interface language and still restart and quit', () => {
  let template;
  let restarts = 0;
  let quits = 0;
  class Tray extends EventEmitter {
    setToolTip() {}
    setContextMenu(value) { template = value; }
    isDestroyed() { return false; }
    destroy() {}
  }
  const load = Module._load;
  Module._load = function (name, ...args) {
    return name === 'electron' ? { Tray, Menu: { buildFromTemplate: value => value } } : load.call(this, name, ...args);
  };
  try {
    const { PlayerTray } = require('../src/main/window/tray.cjs');
    const window = new EventEmitter();
    const tray = new PlayerTray('icon', window, () => quits++, () => restarts++);
    assert.ok(template.some(item => item.label === '重启播放器'));
    assert.ok(template.some(item => item.label === '退出播放器'));

    setNativeInterfaceLanguage('zh-TW');
    tray.refreshMenu();
    template.find(item => item.label === '重新啟動播放器').click();
    assert.equal(restarts, 1);
    assert.equal(quits, 0);
    template.find(item => item.label === '結束播放器').click();
    assert.equal(quits, 1);
  } finally {
    setNativeInterfaceLanguage('zh-CN');
    Module._load = load;
  }
});
