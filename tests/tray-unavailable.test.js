import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {CloseBehavior} = require('../src/main/window/close-behavior.cjs');

test('没有托盘时关闭窗口退出，避免隐藏后无法恢复', () => {
  let close, quits = 0, hides = 0;
  const app = {on(){}, quit(){quits++;}};
  const window = {on(_event, fn){close = fn;}, hide(){hides++;}};
  const behavior = new CloseBehavior(app, 'nonexistent-window-preferences-test.json');
  behavior.mode = 'tray';
  behavior.setTrayUnavailable();
  behavior.attach(window);
  close({preventDefault(){}});
  assert.equal(quits, 1);
  assert.equal(hides, 0);
});
