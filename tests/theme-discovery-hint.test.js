import test from 'node:test';
import assert from 'node:assert/strict';
import { recordGuideExit, claimThemeHint } from '../dist/browser/desktop/shell/theme-hint.js';
import { scheduleFirstGuide } from '../dist/browser/desktop/shell/first-guide.js';
import { ThemeManager, presets } from '../dist/browser/desktop/settings/theme.js';

function profile(initial = {}) {
  const data = new Map(Object.entries({ 'desktop-theme':'paper', ...initial }));
  return { getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value) };
}
function exit(storage, first, skipped) {
  recordGuideExit(storage, first, skipped);
  storage.setItem('onboarding-complete', 'true');
}

test('仅首次引导明确跳过；完成、普通退出、从设置重看、旧版记录均不推断为跳过', () => {
  for (const [first,skip] of [[true,false],[false,true],[false,false]]) {
    const s = profile();
    exit(s, first, skip);
    assert.equal(claimThemeHint(s), false);
  }
  for (const prior of [{ 'onboarding-complete':'true' },{ 'desktop-theme':'rain' },{ 'desktop-themes':'[{}]' }]) {
    const s = profile(prior);
    assert.equal(claimThemeHint(s), false);
    exit(s, true, true);
    assert.equal(claimThemeHint(s), false);
  }
});

test('跳过当次不追弹；仅下一次正常启动展示，阅读、关闭或打开外观后重载均不重现', async () => {
  const s = profile();
  let shown=0, pending=true;
  const options = {
    demo:false, pending:async()=>pending, complete:async()=>{pending=false;},
    schedule:fn=>fn(), show:(persist,done)=>{if(persist){exit(s,true,true);done();}},
    returning:()=>{if(claimThemeHint(s))shown++;},
  };
  await scheduleFirstGuide(options);
  assert.equal(shown,0);
  await scheduleFirstGuide({...options, demo:true});
  await scheduleFirstGuide({...options, pending:async()=>{throw Error('no state')}});
  assert.equal(shown,0);
  await scheduleFirstGuide(options);
  assert.equal(shown,1);
  await scheduleFirstGuide(options);
  assert.equal(shown,1);
});

test('初始恢复暖白不算更换，实际切换再换回也永久取消提示', () => {
  const oldStore=globalThis.localStorage, oldDocument=globalThis.document;
  try {
    globalThis.document={documentElement:{style:{setProperty(){}},dataset:{}}};
    for (const switched of ['never','before','after']) {
      const s=globalThis.localStorage=profile();
      const themes=new ThemeManager(async()=>{});
      const changeBack=()=>{themes.apply(presets[1]);themes.apply(presets[0]);};
      if(switched==='before')changeBack();
      exit(s,true,true);
      if(switched==='after')changeBack();
      new ThemeManager(async()=>{});
      assert.equal(claimThemeHint(s),switched==='never');
    }
  } finally {globalThis.localStorage=oldStore;globalThis.document=oldDocument;}
});

test('存储写入失败或跳过后完整重看引导均不显示', () => {
  const s=profile();
  exit(s,true,true);
  assert.equal(claimThemeHint({...s,setItem:()=>{throw Error('quota');}}),false);
  exit(s,false,false);
  assert.equal(claimThemeHint(s),false);
});
