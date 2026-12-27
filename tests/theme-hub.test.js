import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {decodePack,validPack,validCatalog} from '../dist/browser/shared/theme-pack.js';
import {seedPacks} from '../dist/browser/desktop/theme-hub/theme-seeds.js';
import {ThemeManager,presets} from '../dist/browser/desktop/settings/theme.js';
import {syncThemes} from '../src/main/catalog/theme-hub.cjs';

test('调色板只接受六种可读颜色与明确授权；不收代码、地址、资源和保留字段', async()=>{
  const pack=seedPacks[0];
  for(const p of seedPacks)assert.deepEqual(decodePack(JSON.stringify(p)),p);
  assert.deepEqual(decodePack(await readFile('docs/developer/midnight-radio.yoru-theme.json','utf8')), seedPacks[1]);
  for(const invalid of [
    {id:'451'},{version:2},{author:''},{author:'https://example.invalid'},{license:'unknown'},
    {name:'<svg>'},{name:'x'.repeat(41)},{colors:{...pack.colors,text:pack.colors.bg}},
    {colors:{...pack.colors,text:['#000000']}},{colors:{...pack.colors,line:'url(x)'}},
    {colors:{...pack.colors,css:'body{}'}},{image:'https://example.invalid'},{script:'x'},
    {fonts:[]},{layout:'451'},{format:'zip'},
  ])assert.equal(validPack({...pack,...invalid}),false);
  assert.throws(()=>decodePack(' '.repeat(8192)+JSON.stringify(pack)));
  assert.equal(validCatalog({version:1,revision:1,themes:[{...pack,license:'personal'}]}),false);
});

test('试色不写入，安装不换肤，应用及上一套跨重启，锁定主题标识不从文件导入',()=>{
  const data=new Map();
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  globalThis.document={documentElement:{style:{setProperty(){}},dataset:{}}};
  const create=()=>new ThemeManager(async()=>{});
  const manager=create(), pack=seedPacks[0];
  const before=[...data];
  manager.preview(pack);
  assert.deepEqual([...data],before);
  manager.preview(null);
  assert.equal(document.documentElement.dataset.theme,'paper');
  const saved=manager.install(pack);
  assert.equal(manager.install(pack),saved);
  assert.match(saved.id,/^custom-/);
  assert.equal(manager.current.id,'paper');
  assert.equal(data.has('theme-discovery-hint'),false);
  assert.throws(()=>manager.install({...pack,id:'451'}));
  manager.apply(presets[1]);
  manager.apply(saved);
  const reopened=create();
  assert.equal(reopened.findPack(pack).id,saved.id);
  assert.equal(reopened.current.id,saved.id);
  assert.equal(reopened.previous.id,presets[1].id);
  reopened.apply(reopened.previous);
  assert.equal(reopened.current.id,presets[1].id);
  reopened.apply(presets[0]);
  reopened.remove(saved.id);
  assert.equal(create().custom.length,0);
});

test('只读固定 GitHub 签名索引，拒绝无签名、超限、重定向和旧版本，离线复验缓存',async t=>{
  const root=await mkdtemp(join(tmpdir(),'theme-hub-'));
  const file=join(root,'index.json');
  t.after(()=>rm(root,{recursive:true,force:true}));
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  const envelope=payload=>({payload,signature:sign(null,Buffer.from(JSON.stringify(payload)),privateKey).toString('base64')});
  const index={version:1,revision:3,themes:seedPacks};
  const raw=envelope(index);
  const load=(data,extra={})=>syncThemes(file,async(url,init)=>{
    assert.ok(['https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/theme-catalog.json','https://raw.githubusercontent.com/Yorushika-Player/yorushika-player/main/theme-catalog.json'].includes(url));
    assert.equal(init.credentials,'omit');
    assert.equal(init.redirect,'error');
    return {ok:true,url,body:new Response(JSON.stringify(data)).body,...extra};
  }, publicKey);
  assert.equal((await syncThemes(file,()=>assert.fail(),null)).source,'disabled');
  assert.equal((await load(raw)).source,'network');
  const seen=[];
  assert.equal((await syncThemes(file, async (url,init)=>{
    seen.push(url);
    assert.equal(init.redirect,'error');
    if(url.includes('/Yorushika-Player/'))return {ok:false};
    return {ok:true,url,body:new Response(JSON.stringify(raw)).body};
  }, publicKey)).source,'network');
  assert.equal(seen.length,2);
  assert.match(seen[1],/Asuka-deer715/);
  const good=await readFile(file,'utf8');
  const offline={source:'cache',catalog:index};
  for(const [input,extra] of [
    [{payload:index}],[{...raw,payload:{...index,revision:4}}],[envelope({...index,revision:1})],
    [envelope({...index,themes:[]})],[envelope({...index,revision:4,themes:[{...seedPacks[0],js:'x'}]})],
    ['x'.repeat(270000)],[raw,{redirected:true}],[raw,{url:'https://example.invalid'}],[raw,{ok:false}],
  ])assert.deepEqual(await load(input,extra),offline);
  assert.equal(await readFile(file,'utf8'),good);
  const down=()=>syncThemes(file,async()=>{throw Error('offline');},publicKey);
  assert.deepEqual(await down(),offline);
  await writeFile(file,'{}');
  assert.equal((await down()).source,'offline');
});
