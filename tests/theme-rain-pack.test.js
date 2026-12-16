import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodePack, samePack, validPack} from '../dist/browser/shared/theme-pack.js';
import {ThemeManager, presets} from '../dist/browser/desktop/settings/theme.js';
import {seedPacks} from '../dist/browser/desktop/theme-hub/theme-seeds.js';
import {mountRainCity} from '../dist/browser/desktop/playback/rain-city.js';
import {createHash} from 'node:crypto';
function sample(params,paused=false,reduce=false){
  globalThis.devicePixelRatio=1;
  let callback;
  globalThis.requestAnimationFrame=fn=>{callback=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{};
  globalThis.matchMedia=()=>({matches:reduce});
  const ops=[];
  const gradient={addColorStop(...a){ops.push(['stop',...a]);}};
  const ctx=new Proxy({},{
    get(_,key){return (...a)=>{ops.push([key,...a]);if(key==='createLinearGradient')return gradient;};},
    set(_,key,val){ops.push([key,val]);return true;},
  });
  const canvas={remove(){},setAttribute(){},getContext:()=>ctx,getBoundingClientRect:()=>({width:960,height:450})};
  globalThis.document={documentElement:{dataset:{theme:'rain'}},hidden:false,createElement:()=>canvas};
  const stop=mountRainCity({prepend(){}},{media:{paused}},params);
  const output=[];
  for(const t of [100,150]) {
    ops.length=0;callback(t);
    output.push(createHash('sha256').update(JSON.stringify(ops)).digest('hex'));
  }
  stop();
  return output;
}

const data=readFileSync('src/desktop/theme-hub/rain-city.yoru-theme.json','utf8');
const pack=decodePack(data);

test('雨城迁移：同一几何尺寸、时刻和随机种子的 Canvas 绘制操作逐项相同',()=>{
  // 迁移前的真实 rain-city.ts，960×450，DPR 1，100ms / 150ms。
  const reference=["f3baa5c57d050e09676ef04204b73ba449c146d9c668d2f4c383264ed402eab3","693aeeb2c86f6ef8e1c75cd4847d1aaf09ac8286da619f133ba42ae10a3e34eb"];
  const params=pack.playback.params;
  assert.deepEqual(sample(params),reference);
  assert.deepEqual(sample(params,true),[reference[0],reference[0]]);
  assert.deepEqual(sample(params,false,true),[reference[0],reference[0]]);
  const slow=sample({...params,rainSpeed:40});
  assert.equal(slow[0],reference[0]);
  assert.notEqual(slow[1],reference[1]);
});

test('v2 只允许 rain-city@1 和限定参数，不接受脚本、外部路径或旧版本/内置 ID',()=>{
  assert.equal(pack.version,2);
  assert.deepEqual(presets.find(p=>p.id==='rain').pack,pack);
  assert.deepEqual(decodePack(JSON.stringify(seedPacks[0])),seedPacks[0]);
  for(const invalid of [
    {id:'451'},{id:'rain'},{id:'http://example.invalid'},{revision:0},
    {format:'yorushika-palette'},{requires:{desktopThemeApi:3}},{assets:[]},
    {playback:{...pack.playback,template:'451'}},{playback:{...pack.playback,template:'rain-city@2'}},
    {playback:{...pack.playback,script:'x'}},
  ])assert.equal(validPack({...pack,...invalid}),false);
  for(const invalid of [
    {drops:801},{drops:10},{drops:500.5},{rainSpeed:Infinity},{nearSpeed:-1},{farSpeed:'4'},
    {sky:pack.colors.text},{sky:'url(x)'},{far:'red'},{near:'#000'},{css:'x'},{shader:'x'},
  ])assert.equal(validPack({...pack,playback:{...pack.playback,params:{...pack.playback.params,...invalid}}}),false);
});

test('旧 rain 选择、只预览、安装、应用、离线重启、上一套和 v1 切换',()=>{
  const prefs=new Map([['desktop-theme','rain']]);
  globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k)};
  const root={style:{setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}},dataset:{}};
  globalThis.document={documentElement:root};
  const create=()=>new ThemeManager(async()=>{});
  const manager=create();
  assert.equal(manager.current.id,'rain');
  assert.equal(root.dataset.rainCity,'1');
  assert.equal(root.style['--rain-sky'],'231,221,212');
  assert.deepEqual(manager.rain,pack.playback.params);
  const variant=structuredClone(pack);
  variant.playback.params.drops=150;
  assert.equal(samePack(pack,variant),false);
  manager.preview(variant);
  assert.equal(prefs.get('desktop-theme'),'rain');
  manager.preview(null);
  const saved=manager.install(variant);
  assert.match(saved.id,/^custom-/);
  assert.equal(manager.current.id,'rain');
  assert.equal(manager.install(variant),saved);
  assert.notEqual(manager.install(pack).id,saved.id);
  manager.apply(saved);
  const reopened=create();
  assert.equal(reopened.current.id,saved.id);
  assert.equal(reopened.rain.drops,150);
  assert.equal(reopened.previous.id,'rain');
  reopened.apply(reopened.install(seedPacks[0]));
  assert.equal(root.dataset.rainCity,undefined);
  assert.equal(reopened.rain,undefined);
  assert.equal(root.style['--rain-sky'],undefined);
  reopened.apply(reopened.previous);
  assert.equal(reopened.rain.drops,150);
});
