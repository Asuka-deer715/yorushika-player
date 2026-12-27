import test from 'node:test';
import assert from 'node:assert/strict';
import {mountUpdateSettings} from '../dist/browser/desktop/settings/update-settings.js';

function element(tag) {
  return {
    tag, children: [], style: {}, isConnected: true, dataset: {},
    setAttribute() {}, getAttribute() { return 'Updates'; }, addEventListener() {}, dispatchEvent() {},
    before() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    append(...items) { this.children.push(...items); },
    get options() { return this.children; },
    get selectedOptions() { return this.children.filter(c => c.value === this.value); },
  };
}

test('settings and channel selection are offline until check, download and open require separate clicks', async t => {
  const previous = {window: globalThis.window, document: globalThis.document};
  t.after(() => Object.assign(globalThis, previous));
  const calls = [];
  const initial = {status: 'idle', supported: true, currentVersion: '0.1.8'};
  const info = {...initial, version: '0.1.9', kind: 'dmg', size: 1024};
  globalThis.document = {createElement: element};
  globalThis.window = {updates: {
    state: async () => initial, onState: () => () => {},
    check: async channel => { calls.push(channel); return {...info, channel, status: 'available'}; },
    download: async () => { calls.push('download'); return {...info, status: 'ready'}; },
    install: async () => { calls.push('open'); },
  }};
  const host = element('div');
  const dispose = mountUpdateSettings(host);
  await new Promise(resolve => setImmediate(resolve));
  const [channel, action] = host.children[0].children[1].children;
  channel.value = 'preview';
  channel.onchange();
  assert.deepEqual(calls, []);
  assert.equal(action.textContent, '检查更新');
  await action.onclick();
  assert.deepEqual(calls, ['preview']);
  assert.equal(action.textContent, '下载更新');
  await action.onclick();
  assert.deepEqual(calls, ['preview', 'download']);
  assert.equal(action.textContent, '打开安装包');
  await action.onclick();
  assert.deepEqual(calls, ['preview', 'download', 'open']);
  dispose();
});
