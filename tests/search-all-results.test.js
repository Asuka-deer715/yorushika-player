import test from 'node:test';
import assert from 'node:assert/strict';
import { SearchResultsView } from '../dist/browser/desktop/search/results-view.js';
import { catalogAlbumArtwork, onlineAlbumArtwork } from '../dist/browser/desktop/search/result-artwork.js';

const qqAlbum = 'https://y.gtimg.cn/music/photo_new/T002R500x500M0000123ABC.jpg';
const portrait = 'https://y.gtimg.cn/music/photo_new/T001R300x300M0000123ABC.jpg';
const neteaseAlbum = 'http://p2.music.126.net/example/123.jpg';

test('只使用明确归属的专辑图；QQ 的艺人头像和未经核实的封面不会代替唱片', () => {
  assert.equal(onlineAlbumArtwork({platform:'qq',cover:qqAlbum}),qqAlbum);
  assert.equal(onlineAlbumArtwork({platform:'netease',cover:neteaseAlbum}),neteaseAlbum.replace('http:','https:'));
  for(const [platform, cover] of [
    ['qq',portrait], ['qq',neteaseAlbum], ['qq','http://a@'+qqAlbum.slice(8)],
    ['qq',qqAlbum.replace('y.gtimg.cn','y.gtimg.cn.example.com')],
    ['qq',qqAlbum.replace('y.gtimg.cn','y.gtimg.cn:8080')],
    ['netease','data:image/png;base64,AAAA'], ['kugou','https://img.kugou.com/album/example.jpg'],
  ]) assert.equal(onlineAlbumArtwork({platform,cover}),'');
});

test('全部页展示 20 首 QQ 歌，继续同源分页并保留切换标签后的结果', async context => {
  function node(tag) {
    return {
      tag, children:[], dataset:{}, className:'', isConnected:true,
      classList:{add(){}}, focus(){}, setAttribute(){},
      closest(){return null;}, querySelector(){return null;},
      append(...children){this.children.push(...children);},
      replaceChildren(...children){this.children=children;},
      hasChildNodes(){return Boolean(this.children.length || this.textContent);},
    };
  }
  function* tree(root) {
    yield root;
    for(const item of root.children || []) yield* tree(item);
  }
  const globals = new Map();
  const mock = (key,value) => {
    globals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,value});
  };
  const calls = [];
  const images = [];
  mock('document',{createElement:node});
  mock('window',{
    platformAccounts:{search:async(...args)=>{
      calls.push(args);
      return [{id:'21',title:'追加歌曲',artist:'chilldspot'}];
    }},
    catalogCoverCache:{
      get:async(id)=>{images.push(['get',id]);return '';},
      save:async(id,source)=>{images.push(['save',id,source]);return 'data:image/png;base64,test';},
    },
  });
  context.after(()=>{for(const [key,descriptor] of globals) {
    if(descriptor) Object.defineProperty(globalThis,key,descriptor);
    else delete globalThis[key];
  }});
  const page = node('main');
  const tracks = Array.from({length:20},(_,i)=>({
    id:String(i+1),title:['music','愛哀','Storm','line'][i]??String(i+1),artist:'chilldspot',
    album:'发行名',platform:'qq', ...(i===0?{cover:qqAlbum}:i===1?{cover:portrait}:{}),
  }));
  const results = new SearchResultsView('chilldspot',{
    getRecords:()=>[],
    collection:{searchPlatformLyrics:assert.fail},
    onPlayOnline:assert.fail,
  },assert.fail,Promise.resolve({platform:'qq',tracks,skipped:[],skippedReasons:{},order:['qq']}));
  results.mount(page);
  const settle=async()=>{for(let i=0;i<8;i++) await Promise.resolve();};
  const online=()=>[...tree(page)].find(el=>el.dataset?.section==='online');
  const rows=()=>online().children.filter(el=>el.className==='result-entry');
  const loadButton=()=>[...tree(online())].find(el=>el.tag==='button'&&el.textContent==='加载更多');
  const selectTab=key=>[...tree(page)].find(el=>el.dataset?.tab===key).onclick();

  await settle();
  assert.equal(rows().length,20);
  assert.match(online().children[0].children[1].textContent,/20/);
  assert.deepEqual([...tree(rows()[0])].filter(el=>el.tag==='img').map(el=>[el.src,el.loading]),[[qqAlbum,'lazy']]);
  assert.equal([...tree(rows()[1])].filter(el=>el.tag==='img').length,0);
  assert.equal([...tree(page)].some(el=>el.className==='result-artist'),false);
  const catalog=[...tree(page)].find(el=>el.dataset?.section==='catalog');
  assert.ok([...tree(catalog)].some(el=>el.tag==='img'&&el.src.startsWith('data:image/')));
  assert.deepEqual(images.map(x=>x.slice(0,2)),[['get','collab-n-your-trip'],['save','collab-n-your-trip']]);
  assert.match(images[1][2],/is1-ssl\.mzstatic\.com.*PCSP_04030_A/);
  assert.equal(await catalogAlbumArtwork('no-verified-work'),'');
  assert.equal(images.length,2);

  loadButton().onclick();
  await settle();
  assert.deepEqual(calls,[['qq','chilldspot',undefined,2]]);
  assert.equal(rows().length,21);
  assert.match(online().children[0].children[1].textContent,/21/);
  assert.equal(loadButton(),undefined);
  selectTab('online');
  assert.equal(rows().length,21);
  selectTab('all');
  assert.equal(rows().length,21);
  assert.equal(calls.length,1);
  await settle();
});
