import test from 'node:test';
import assert from 'node:assert/strict';
import {mountNeteaseAccount} from '../dist/browser/desktop/online/netease-account-view.js';

test('网易云使用官网登录，成功后刷新账号与外层状态', async () => {
  class Element {
    constructor() { this.children = []; this.isConnected = true; this.textContent = ''; }
    setAttribute() {} append(...nodes) { this.children.push(...nodes); } replaceChildren(...nodes) { this.children = nodes; }
  }
  const oldDocument = globalThis.document, oldWindow = globalThis.window, oldStorage = globalThis.localStorage;
  let loggedIn = false, webCalls = 0, changed = 0;
  try {
    globalThis.localStorage = {getItem: () => 'zh-CN'};
    globalThis.document = {createElement: () => new Element()};
    globalThis.window = {netease:{status:async()=>({loggedIn}),loginWeb:async()=>{webCalls++;loggedIn=true;return {loggedIn:true};}}};
    const host = new Element(); mountNeteaseAccount(host,()=>changed++);
    await new Promise(resolve => setImmediate(resolve));
    const [, , status, actions] = host.children;
    assert.equal(actions.children.length,1);
    assert.equal(actions.children[0].textContent,'打开网易云官网登录');
    actions.children[0].onclick();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(webCalls,1); assert.match(status.textContent,/已连接/);
    assert.equal(actions.children[0].textContent,'退出登录'); assert.equal(changed,1);
  } finally {globalThis.document=oldDocument; globalThis.window=oldWindow; globalThis.localStorage=oldStorage;}
});
