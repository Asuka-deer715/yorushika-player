import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleFirstGuide} from '../dist/browser/desktop/shell/first-guide.js';
import {playSummerPlane} from '../dist/browser/desktop/home/summer-plane.js';

test('首次引导在开场结束后调度，仅在完成或跳过时确认', async () => {
  let scheduled,done,completed=0;
  await scheduleFirstGuide({demo:false,pending:async()=>true,complete:async()=>{completed++;},show:(persist,callback)=>{assert.equal(persist,true);done=callback;},schedule:(f,delay)=>{assert.equal(delay,1800);scheduled=f;}});
  assert.equal(completed,0);scheduled();assert.equal(completed,0);done();await Promise.resolve();assert.equal(completed,1);
});
test('老用户不会弹出引导，录屏演示不修改引导状态', async () => {
  let scheduled=0, shown=0,checked=0;
  const opts={demo:false,pending:async()=>{checked++;return false;},complete:async()=>{throw Error('unexpected');},show:p=>{assert.equal(p,false);shown++;},schedule:f=>{scheduled++;f();}};
  opts.beforeGuide=()=>assert.fail('仅在真实首次引导前播放');
  await scheduleFirstGuide(opts);assert.equal(scheduled,0);
  await scheduleFirstGuide({...opts,demo:true});assert.equal(shown,1);assert.equal(checked,1);
});

test('装饰动画加载失败仍按时显示首次引导', async () => {
  let shown = false;
  await scheduleFirstGuide({
    demo: false, pending: async () => true, complete: async () => {},
    beforeGuide: () => {throw Error('animation unavailable');},
    schedule: (fn, delay) => {assert.equal(delay, 1800); fn();},
    show: () => {shown = true;},
  });
  assert.equal(shown, true);
});

function mockHome(t) {
  const state = new Map();
  const motion = new EventTarget();
  const window = Object.assign(new EventTarget(), {macDesktop: {}});
  const header = {clientWidth: 740, querySelector: () => ({offsetWidth: 80}), append: el => {header.flight = el;}};
  const document = Object.assign(new EventTarget(), {
    querySelector: selector => selector.startsWith('#page') ? header : null,
    createElement: () => ({
      append() {}, setAttribute() {}, style: {setProperty() {}}, remove() {delete header.flight;},
    }),
    createElementNS: () => ({append() {}, setAttribute() {}}),
  });
  const localStorage = {getItem: key => state.get(key), setItem: (key, value) => state.set(key, value)};
  for (const [key, value] of Object.entries({window, document, localStorage, matchMedia: () => motion})) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable:true});
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  return {window, motion, header, state};
}

test('首次飞行只占用原有空档，引导显示前收起，刷新不重播', async t => {
  const {header} = mockHome(t);
  let startGuide;
  await scheduleFirstGuide({
    demo: false, pending: async () => true, complete: async () => {},
    beforeGuide: () => playSummerPlane(true),
    schedule: (fn, delay) => {assert.equal(delay, 1800); startGuide = fn;},
    show: () => assert.equal(header.flight, undefined),
  });
  assert.equal(header.flight.className, 'home-summer-plane');
  startGuide();
  playSummerPlane(true);
  assert.equal(header.flight, undefined);
});

test('非 Mac、跳过片头、减少动态效果和页眉过窄均不飞行', t => {
  const {window, motion, header, state} = mockHome(t);
  window.macDesktop = undefined;
  playSummerPlane(true);
  assert.equal(state.size, 0);
  window.macDesktop = {};
  playSummerPlane(false);
  playSummerPlane(true); // Skipping the intro also consumes this first opening.
  state.clear();
  motion.matches = true;
  playSummerPlane(true);
  state.clear();
  motion.matches = false;
  header.clientWidth = 260;
  playSummerPlane(true);
  assert.equal(header.flight, undefined);
});

test('飞行中按 Esc、调整窗口或开启减少动态效果会立即移除纸飞机', t => {
  const {window, motion, header, state} = mockHome(t);
  const escape = Object.assign(new Event('keydown', {cancelable:true}), {key:'Escape'});
  for (const [target, event] of [[window, escape], [window, new Event('resize')], [motion, new Event('change')]]) {
    state.clear();
    playSummerPlane(true);
    assert.ok(header.flight);
    target.dispatchEvent(event);
    assert.equal(header.flight, undefined);
    assert.equal(event.defaultPrevented, false);
  }
});
