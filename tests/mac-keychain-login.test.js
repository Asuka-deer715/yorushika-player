import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as settle } from 'node:timers/promises';
import { mountPlatformAccount } from '../dist/browser/desktop/shell/platform-account-view.js';
import { mountNeteaseAccount } from '../dist/browser/desktop/online/netease-account-view.js';

const unavailable = '系统加密不可用，无法安全保存登录状态';
const unreadable = '无法读取已保存的音乐账号，请检查系统加密存储权限后重试';
class Element {
  isConnected = true;
  children = [];
  setAttribute() {}
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
}

async function login(t, platform, {mac = true, stage = 'open', detail = unavailable, language = 'zh-CN'} = {}) {
  const previous = { document: globalThis.document, window: globalThis.window };
  t.after(() => Object.assign(globalThis, previous));
  const status = stage === 'restore' ? () => fail() : async () => ({loggedIn: false});
  const fail = async () => { throw Error('Error invoking remote method: ' + detail + ' [private diagnostic]'); };
  const cancel = t.mock.fn(async () => {});
  globalThis.document = { createElement: () => new Element() };
  globalThis.window = {
    macDesktop: mac ? {} : undefined, interfacePreferences: { defaultLanguage: language },
    platformAccounts: { status, qr: stage === 'poll' ? async () => 'mock-qr' : fail, poll: fail, cancelQr: cancel },
    netease: { status, loginWeb: fail }
  };
  const host = new Element();
  const web = platform === 'netease';
  if (web) mountNeteaseAccount(host);
  else mountPlatformAccount(host, platform);
  await settle();
  const [message, actions] = host.children.slice(web ? 2 : 1);
  if (stage !== 'restore') actions.children[0].onclick();
  await settle();
  assert.doesNotMatch(message.textContent, /private diagnostic/);
  return { message: message.textContent, actions, cancel };
}

for (const source of ['qq', 'kugou', 'netease']) {
  test(source + ' distinguishes locked sessions from network and logout on status checks', async t => {
    const {message, actions} = await login(t, source, {stage: 'restore', detail: unreadable});
    assert.match(message, /钥匙串/);
    assert.doesNotMatch(message, /网络|尚未登录/);
    assert.equal(actions.children.length, 0);
  });

  test(source + ' explains Mac Keychain denial before sign-in without urging an immediate retry', async t => {
    const {message, actions} = await login(t, source);
    for (const marker of ['钥匙串', '⌘Q', '重', 'Yorushika', 'Safe Storage', '自行决定', '无需', '密码']) {
      assert.ok(message.includes(marker), message);
    }
    assert.doesNotMatch(message, /密钥环|网络|始终允许/);
    assert.equal(actions.children.length, 0);
  });
}

test('Mac QR save failure retires the stale QR and gives restart instructions', async t => {
  const {message, actions, cancel} = await login(t, 'kugou', {stage: 'poll'});
  assert.match(message, /钥匙串/);
  assert.equal(actions.children.length, 0);
  assert.deepEqual(cancel.mock.calls.map(c => c.arguments), [['kugou']]);
});

test('Mac cannot restore encrypted accounts before a fresh QR request', async t => {
  const {message} = await login(t, 'qq', {detail: unreadable});
  assert.match(message, /⌘Q/);
  assert.doesNotMatch(message, /网络/);
});

for (const [language, expected] of [['zh-TW', /鑰匙圈/], ['ja', /キーチェーン/], ['en', /Keychain/]]) {
  test(language + ' localizes the Mac recovery advice', async t => {
    const {message} = await login(t, 'netease', {language});
    assert.match(message, expected);
    assert.match(message, /⌘Q/);
  });
}

test('non-Mac encryption error keeps the keyring advice and retry button', async t => {
  const {message, actions} = await login(t, 'qq', {mac: false});
  assert.match(message, /系统密钥环/);
  assert.equal(actions.children[0].textContent, '重试');
});

test('ordinary Mac network failure still permits a fresh login attempt', async t => {
  const {message, actions} = await login(t, 'netease', {detail: 'network timeout'});
  assert.match(message, /网络/);
  assert.equal(actions.children[0].disabled, false);
});
