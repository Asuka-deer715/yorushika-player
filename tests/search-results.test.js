import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountUnifiedSearch, searchOnlineByPriority } from '../dist/browser/desktop/shell/unified-search.js';
import { artistReleases, searchArtist, searchCatalog, searchLocalSongs } from '../dist/browser/desktop/search/catalog-index.js';
import { mergeOnlinePage } from '../dist/browser/desktop/search/results-view.js';

test('艺人只认完整署名或别名，先展示本人作品，不把合作名或部分歌名认成歌手', () => {
  const cases = [
    ['band',['ヨルシカ','Yorushika','夜鹿'], '70'],
    ['nbuna',['n-buna','nbuna','ナブナ','拿不拿'], '9'],
    ['suis',['suis','suis from ヨルシカ'], 'suis-猫日'],
  ];
  for (const [key, aliases, first] of cases) {
    for (const name of aliases) {
      const artist = searchArtist(name);
      assert.equal(artist.key, key);
      const works = artistReleases(artist);
      assert.ok(works.every(work => work.category === key));
      assert.equal(works[0].id, first);
      assert.equal(searchCatalog(name)[0].page.album.category, key);
    }
  }
  for (const name of ['春泥棒','夜','sui','ヨルシカ 春泥棒','TK from 凛として時雨','n-buna remix']) {
    assert.equal(searchArtist(name), undefined);
  }
  const item = {kind:'audio', name:'ヨルシカ - 春泥棒'};
  assert.deepEqual(searchLocalSongs([item],'夜鹿'),[item]);
});

test('回车展开完整搜索，输入法确认和空白不提交，搜索本身不播放', t => {
  const previous = globalThis.document;
  globalThis.document = new EventTarget();
  t.after(() => { globalThis.document = previous; });
  const field = new EventTarget();
  const submitted = [];
  const options = {
    container: Object.assign(new EventTarget(), { dataset: {} }),
    toggle: { setAttribute() {} }, field, closeButton: {}, results: {},
    onShowResults: query => submitted.push(query),
    onPlayLocal: assert.fail, onPlayOnline: assert.fail,
  };
  mountUnifiedSearch(options);
  const enter = extra => field.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Enter' }, extra));
  field.value = '   ';
  enter();
  field.value = '　春泥棒 ';
  field.dispatchEvent(new Event('compositionstart'));
  enter();
  field.dispatchEvent(new Event('compositionend'));
  enter({ isComposing: true });
  enter({ keyCode: 229 });
  assert.deepEqual(submitted, []);
  enter();
  assert.deepEqual(submitted, ['春泥棒']);
  assert.equal(field.disabled, true);
  assert.equal(options.results.hidden, true);
});

test('在线搜索只翻选中平台；无匹配与网络错误分开处理', async t => {
  const previous = globalThis.window;
  const calls = [];
  globalThis.window = { platformAccounts: { search: async (...args) => { calls.push(args); return []; } } };
  t.after(() => { globalThis.window = previous; });
  const collection = { searchPlatformLyrics: async (...args) => { calls.push(args); return []; } };
  for (const source of ['netease', 'qq', 'kugou']) {
    const empty = await searchOnlineByPriority('夜行', collection, [source], 2);
    assert.equal(empty.unavailable, false);
    assert.deepEqual(empty.tracks, []);
  }
  assert.deepEqual(calls, [['netease','夜行','',2], ['qq','夜行',undefined,2], ['kugou','夜行',undefined,2]]);
  collection.searchPlatformLyrics = async () => { throw Error('offline'); };
  assert.equal((await searchOnlineByPriority('夜行', collection, ['netease'])).unavailable, true);
  assert.equal((await searchOnlineByPriority('夜行', collection, ['netease','qq'])).unavailable, false);
});

test('同一平台按歌曲编号去重，同名不同版本保留，重复页和尾页不再追加请求', () => {
  const items = Array.from({length:20}, (_, i) => ({id: String(i), title:'夜行', platform:'qq'}));
  const first = mergeOnlinePage([], items);
  assert.equal(first.more, true);
  assert.equal(first.tracks.length, 20);
  assert.equal(mergeOnlinePage(first.tracks, items).more, false);
  const next = mergeOnlinePage(first.tracks,[...items.slice(-2),{...items[0],id:'20'}, {...items[0],id:'20'}]);
  assert.equal(next.more, false);
  assert.equal(next.tracks.length, 21);
  assert.equal(first.tracks.length, 20);
});

test('top search keeps one labelled close; Escape handles IME without discarding text', t => {
  const previous=globalThis.document;
  globalThis.document=new EventTarget();
  t.after(()=>{globalThis.document=previous;});
  const css=readFileSync(new URL('../src/desktop/search/results-view.css',import.meta.url),'utf8');
  const html=readFileSync(new URL('../src/desktop/index.html',import.meta.url),'utf8');
  assert.match(css,/#title-search-field::-webkit-search-cancel-button\s*\{[^}]*display:\s*none/);
  assert.match(html,/<button id="search-close" type="button" aria-label="关闭搜索"[^>]*>×<\/button>/);
  const field=Object.assign(new EventTarget(),{value:'',focus(){}});
  const container=Object.assign(new EventTarget(),{dataset:{}});
  let focused=false;
  const toggle={setAttribute(){},focus(){focused=true;}};
  const closeButton={};
  const options={field,container,toggle,closeButton,results:{},onShowResults:assert.fail};
  mountUnifiedSearch(options).open();
  field.value='春';
  field.dispatchEvent(new Event('compositionstart'));
  const escape=()=>container.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'}));
  assert.equal(escape(),true);
  assert.equal(field.value,'春');
  assert.equal(container.dataset.open,'true');
  field.dispatchEvent(new Event('compositionend'));
  assert.equal(escape(),false);
  assert.equal(field.value,'');
  assert.equal(container.dataset.open,'false');
  assert.equal(focused,true);
  toggle.onclick();
  field.value='夜行';
  closeButton.onclick();
  assert.equal(field.value,'');
  assert.equal(field.disabled,true);
});
