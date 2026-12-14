import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const script = ts.transpileModule(readFileSync(new URL('../src/desktop/story/story-axis.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function axis(initial = 0, count = 10, width = 550) {
  const viewport = new EventTarget();
  const selection = [];
  const abort = new AbortController();
  const stops = Array.from({ length: count }, (_, i) => ({
    getBoundingClientRect: () => ({ left: 20 + viewport.clientWidth / 2 + i * 120 - viewport.scrollLeft, width: 80 }),
    setAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; },
    focus() { viewport.focused = i; viewport.ownerDocument.activeElement = this; },
  }));
  Object.assign(viewport, {
    ownerDocument: { activeElement: null },
    clientWidth: width, scrollWidth: width + (count - 1) * 120, scrollLeft: 0, style: {}, classList: { remove() {} },
    getBoundingClientRect: () => ({ left: 60, width: viewport.clientWidth }),
    querySelectorAll: () => stops,
    scrollTo({ left, behavior }) { this.scrollLeft = left; this.behavior = behavior; },
  });
  const { mountStoryAxis } = vm.runInNewContext(script + '\nexports', {
    exports: {}, window: { clearTimeout, setTimeout }, matchMedia: () => ({ matches: false }),
    localStorage: { getItem: () => viewport.skip },
    ResizeObserver: class {
      constructor(callback) { viewport.resize = callback; }
      observe() {}
      disconnect() { viewport.resize = null; }
    },
  });
  const go = mountStoryAxis(viewport, initial, i => selection.push(i), abort.signal);
  const key = value => viewport.dispatchEvent(Object.assign(new Event('keydown'), { key: value }));
  return { viewport, stops, go, key, abort, selection };
}

test('时间轴只选定一章，定位首尾、重复跳转和键盘操作不会溢出或重复回调', () => {
  const { viewport, stops, go, key, selection } = axis(2);
  assert.equal(viewport.scrollLeft, 240);
  assert.deepEqual(selection, []);
  go(2);
  go(-5);
  key('ArrowLeft');
  key('End');
  go(80);
  key('ArrowRight');
  key('Home');
  key('ArrowRight');
  assert.deepEqual(selection, [0, 9, 0, 1]);
  assert.equal(viewport.focused, 1);
  assert.deepEqual(stops.filter(stop => stop.tabIndex === 0), [stops[1]]);
  assert.deepEqual(stops.filter(stop => stop['aria-current'] === 'step'), [stops[1]]);
});

test('滚动结束按距离选择最近章节，隐藏、重新显示与缩放保留阅读位置', () => {
  const { viewport, selection, go } = axis(4, 10, 0);
  assert.equal(viewport.scrollLeft, 0);
  viewport.clientWidth = 670;
  viewport.resize();
  assert.equal(viewport.scrollLeft, 480);
  viewport.scrollLeft = 661;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.deepEqual(selection, [6]);
  viewport.clientWidth = 0;
  viewport.scrollLeft = 0;
  viewport.dispatchEvent(new Event('scrollend'));
  viewport.resize();
  viewport.clientWidth = 412;
  viewport.resize();
  assert.equal(viewport.scrollLeft, 720);
  assert.deepEqual(selection, [6]);
  viewport.skip = 'true';
  go(7);
  assert.equal(viewport.behavior, 'instant');
});

test('平滑跳章时忽略前一次的吸附事件，手动横滑仍能接管', () => {
  const { viewport, go, selection } = axis(1);
  go(2);
  assert.equal(viewport.behavior, 'smooth');
  viewport.scrollLeft = 120;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.deepEqual(selection, [2]);
  const horizontal = Object.assign(new Event('wheel', { cancelable: true }), { deltaX: 240, deltaY: 0 });
  viewport.dispatchEvent(horizontal);
  assert.equal(horizontal.defaultPrevented, false);
  viewport.scrollLeft = 360;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.deepEqual(selection, [2, 3]);
});

test('按下后在边缘移出再松开，下一格滚轮仍可切章', async () => {
  const { viewport, selection } = axis();
  const press = { pointerType: 'mouse', button: 0, clientX: 608, pointerId: 1 };
  viewport.dispatchEvent(Object.assign(new Event('pointerdown'), press));
  viewport.dispatchEvent(Object.assign(new Event('pointerleave'), press, { clientX: 612 }));
  const wheel = Object.assign(new Event('wheel', { cancelable: true }), { deltaX: 0, deltaY: 3, deltaMode: 1 });
  viewport.dispatchEvent(wheel);
  assert.ok(wheel.defaultPrevented);
  await new Promise(resolve => setTimeout(resolve, 180));
  assert.deepEqual(selection, [1]);
  assert.equal(viewport.scrollLeft, 120);
});

test('空轴、单章和卸载后的事件不会误触发切章', () => {
  const empty = axis(0, 0);
  empty.go(5);
  assert.deepEqual(empty.selection, []);
  const one = axis(3, 1);
  one.key('End');
  assert.equal(one.stops[0].tabIndex, 0);
  assert.deepEqual(one.selection, []);
  const { viewport, go, key, abort, selection } = axis();
  abort.abort();
  go(3);
  key('End');
  viewport.scrollLeft = 360;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.equal(viewport.resize, null);
  assert.deepEqual(selection, []);
});

test('触控板横滑时焦点只跟随轴上的选择，阅读正文时不抢焦点', () => {
  const { viewport, stops, key } = axis();
  key('ArrowRight');
  viewport.dispatchEvent(Object.assign(new Event('wheel'), { deltaX: 240, deltaY: 0 }));
  viewport.scrollLeft = 360;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.equal(viewport.ownerDocument.activeElement, stops[3]);
  viewport.ownerDocument.activeElement = null;
  viewport.scrollLeft = 480;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.equal(stops[4].tabIndex, 0);
  assert.equal(viewport.ownerDocument.activeElement, null);
});

test('跨专辑留白后按插画中心吸附，不能按第一个间距推算位置', () => {
  const { viewport, stops, selection } = axis(0, 5);
  for (const stop of stops.slice(2)) {
    const box = stop.getBoundingClientRect;
    stop.getBoundingClientRect = () => ({ ...box(), left: box().left + 34 });
  }
  viewport.scrollLeft = 310;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.deepEqual(selection, [2]);
  viewport.scrollLeft = 338;
  viewport.dispatchEvent(new Event('scrollend'));
  assert.deepEqual(selection, [2, 3]);
});
