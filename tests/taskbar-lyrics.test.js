import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { computeTaskbarBounds } = require('../src/main/window/auxiliary-windows.cjs');

test('taskbar lyrics pill docks at bottom-left inside Windows taskbar height and expands upward with anchored bottom', () => {
  const display = {
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1032 }, // 48px 任务栏
  };
  const pill = computeTaskbarBounds(display, false, 'win32');
  const card = computeTaskbarBounds(display, true, 'win32');
  assert.equal(pill.x, 14);
  assert.equal(card.x, 14);
  assert.equal(pill.height, 42);
  assert.equal(card.height, 272);
  // 展开前后窗口底边坐标必须完全一致，保证胶囊不抖动、卡片向上弹出
  assert.equal(pill.y + pill.height, card.y + card.height);
  assert.ok(pill.y >= display.workArea.y + display.workArea.height);
});

test('taskbar lyrics falls back to floating above bottom edge when taskbar auto-hides', () => {
  const display = {
    bounds: { x: 0, y: 0, width: 1440, height: 900 },
    workArea: { x: 0, y: 0, width: 1440, height: 900 },
  };
  const pill = computeTaskbarBounds(display, false, 'win32');
  assert.equal(pill.height, 40);
  assert.equal(pill.y + pill.height, 890);
});

test('macOS keeps lyrics above the Dock and anchors both sizes to the visible desktop', () => {
  for (const workArea of [
    { x: 0, y: 34, width: 1470, height: 856 },
    { x: 64, y: 34, width: 1406, height: 922 },
  ]) {
    const display = { bounds: { x: 0, y: 0, width: 1470, height: 956 }, workArea };
    for (const expanded of [false, true]) {
      const rect = computeTaskbarBounds(display, expanded, 'darwin');
      assert.equal(rect.x, workArea.x + 14);
      assert.equal(rect.y + rect.height, workArea.y + workArea.height - 10);
    }
  }
});
