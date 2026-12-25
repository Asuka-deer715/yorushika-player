import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchHistory } from '../dist/browser/desktop/search/search-history.js';
import { mountUnifiedSearch } from '../dist/browser/desktop/shell/unified-search.js';

function memoryStorage() {
  const records = new Map();
  return {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key),
  };
}

test('本机搜索记录保留最近八条，忽略空白、超长词和重复查询', () => {
  const storage = memoryStorage();
  const history = createSearchHistory(() => storage);
  history.remember('  ');
  history.remember('休'.repeat(201));
  assert.deepEqual(history.list(), []);
  history.remember('  Ｎ－ＢＵＮＡ  ');
  history.remember('夏　　草');
  history.remember('n-buna');
  history.remember('夏 草');
  assert.deepEqual(history.list(), ['夏 草', 'n-buna']);
  for (let i = 0; i < 10; i++) history.remember('n-buna ' + i);
  assert.deepEqual(createSearchHistory(() => storage).list(), Array.from({length:8}, (_, i) => 'n-buna ' + (9-i)));
  assert.equal(history.clear(), true);
  assert.deepEqual(history.list(), []);
});

test('存储被禁用、历史已损坏都不阻塞搜索', () => {
  const unavailable = createSearchHistory(() => { throw Error('Storage unavailable'); });
  assert.deepEqual(unavailable.list(), []);
  assert.doesNotThrow(() => unavailable.remember('夜行'));
  assert.equal(unavailable.clear(), false);

  const store = memoryStorage();
  const history = createSearchHistory(() => store);
  history.remember('夜行');
  store.getItem = () => '{';
  assert.deepEqual(history.list(), []);
  store.getItem = () => JSON.stringify([false, null, '  ', '夜行', '夜行', '花に亡霊']);
  assert.deepEqual(history.list(), ['夜行', '花に亡霊']);
});

test('仅提交才记录；点击历史重跑且提到首位，清除后重新打开为空', context => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:memoryStorage()});
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis,'document');
  const node = () => Object.assign(new EventTarget(), {
    children: [], value: '', disabled: false, dataset: {}, focus() { this.focused = true; }, setAttribute() {},
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
  });
  const document = Object.assign(node(), {createElement: node});
  Object.defineProperty(globalThis, 'document', {configurable:true,value:document});
  const submitted = [];
  const field = node();
  const results = node();
  const options = {
    container: node(), toggle: node(), closeButton: node(), field, results,
    getRecords: () => [], onShowResults: query => submitted.push(query),
    onPlayLocal: assert.fail, onPlayOnline: assert.fail, onNotify: assert.fail,
  };
  const search = mountUnifiedSearch(options);
  context.after(() => {
    search.close();
    if (originalStorage) Object.defineProperty(globalThis,'localStorage',originalStorage);
    else delete globalThis.localStorage;
    if (originalDocument) Object.defineProperty(globalThis,'document',originalDocument);
    else delete globalThis.document;
  });

  const first = () => results.children[0];
  const enter = () => field.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Enter' }));
  const type = query => { field.value = query; field.oninput(); };
  const queries = () => first().children.filter(child => child.className === 'search-hit search-history-query');
  const history = createSearchHistory();
  search.open();
  assert.equal(results.hidden,true);
  type('夜');
  assert.deepEqual(history.list(), []);
  field.dispatchEvent(new Event('compositionstart'));
  enter();
  field.dispatchEvent(new Event('compositionend'));
  assert.deepEqual(submitted, []);
  assert.deepEqual(history.list(), []);
  type('夜行');
  enter();
  assert.deepEqual(history.list(), ['夜行']);
  search.open();
  type('春泥棒');
  first().onclick(); // 查看全部搜索结果
  assert.deepEqual(history.list(), ['春泥棒', '夜行']);
  search.open();
  assert.equal(results.hidden,false);
  assert.deepEqual(queries().map(button => button.textContent), ['春泥棒', '夜行']);
  queries()[1].onclick();
  assert.deepEqual(submitted, ['夜行', '春泥棒', '夜行']);
  assert.deepEqual(history.list(), ['夜行', '春泥棒']);
  assert.equal(results.hidden,true);
  search.open();
  type('只是输入');
  type('');
  assert.deepEqual(queries().map(button => button.textContent), ['夜行', '春泥棒']);
  first().children[0].children.find(child => child.className === 'search-history-clear').onclick();
  assert.equal(results.hidden,true);
  assert.equal(field.focused,true);
  assert.deepEqual(history.list(), []);
  search.close();
  search.open();
  assert.equal(results.hidden,true);
  assert.deepEqual(submitted, ['夜行', '春泥棒', '夜行']);
});
