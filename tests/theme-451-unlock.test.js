import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleThemePalettes} from '../dist/browser/desktop/settings/theme-settings.js';
import { sections } from '../dist/browser/desktop/story/story-volumes.js';
import {ThemeManager,presets} from '../dist/browser/desktop/settings/theme.js';
import {
  ALL_STORY_CHAPTER_KEYS, STORY_UNLOCK_STORAGE_KEY, THEME_451_UNLOCK_KEY,
  applyStoryDiscovery, countUnlockedStoryChapters, resetStoryUnlockState,
  canReadChapter, is451ThemeUnlocked, loadStoryUnlockState,
} from '../dist/browser/desktop/story/story-unlock.js';
function setup(saved={}){
 const data=new Map(Object.entries(saved));globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.document={documentElement:{style:{setProperty(){}},dataset:{}}};return data;
}
test('新用户看不到 451，直接调用及旧版本提前体验的保存值也不能绕过',()=>{
 const data=setup({'desktop-theme':'451'});const manager=new ThemeManager(async()=>{});assert.equal(manager.current.id,'paper');assert.equal(data.get('desktop-theme'),'paper');manager.apply(presets.find(x=>x.id==='451'));assert.equal(manager.current.id,'paper');
 assert.equal(visibleThemePalettes(manager.all).some(p=>p.id==='451'),false);
 data.set(THEME_451_UNLOCK_KEY,'true');
 assert.equal(visibleThemePalettes(manager.all).some(p=>p.id==='451'),true);
});
// These are the original ten chapters saved by older players, independent of display order.
const original = [
  'prologue', 'meeting', 'amy-departure', 'amy-journey', 'elma-journey', 'echo',
  'plagiarism', 'plagiarism-boy', 'creation', 'creation-moon',
];

function restore(keys) {
  const chapters = Object.fromEntries(keys.map(k => [k, { unlockedAt: 'now', songTitle: 'song' }]));
  return setup({
    'desktop-theme': '451',
    [STORY_UNLOCK_STORAGE_KEY]: JSON.stringify({ chapters, keepsakes: {} }),
  });
}

test('旧版集齐十章即可恢复 451，新增章节不能代替原有章节', () => {
  const theme = () => new ThemeManager(async () => {}).current.id;
  restore(original);
  assert.equal(countUnlockedStoryChapters(), 10);
  assert.equal(theme(), '451');
  restore(ALL_STORY_CHAPTER_KEYS);
  assert.equal(countUnlockedStoryChapters(), 39);
  assert.equal(theme(), '451');
  for (const missing of original) {
    restore(sections.filter(s => s.source !== missing).map(s => s.key));
    assert.equal(theme(), 'paper', missing);
  }
  setup({ 'desktop-theme': '451', [THEME_451_UNLOCK_KEY]: 'true' });
  assert.equal(theme(), '451');
});

test('补齐原有第十章后永久解锁 451，重置听歌进度不收回主题', () => {
  const data = restore(original.filter(key => key !== 'creation-moon'));
  applyStoryDiscovery('晴る', new Date(), '70');
  assert.equal(countUnlockedStoryChapters(), 10);
  assert.equal(data.has(THEME_451_UNLOCK_KEY), false);
  applyStoryDiscovery('嘘月', new Date(), '18');
  assert.equal(data.get(THEME_451_UNLOCK_KEY), 'true');
  resetStoryUnlockState();
  assert.equal(countUnlockedStoryChapters(), 0);
  assert.equal(new ThemeManager(async () => {}).current.id, '451');
});

test('重置旧存档时为集齐原十章的用户补记永久解锁，不为缺章用户补记', () => {
  const incomplete = restore(sections.filter(s => s.source !== 'echo').map(s => s.key));
  resetStoryUnlockState();
  assert.equal(incomplete.has(THEME_451_UNLOCK_KEY), false);
  assert.equal(new ThemeManager(async () => {}).current.id, 'paper');

  const complete = restore(original);
  assert.equal(complete.has(THEME_451_UNLOCK_KEY), false);
  resetStoryUnlockState();
  assert.equal(countUnlockedStoryChapters(), 0);
  assert.equal(complete.get(THEME_451_UNLOCK_KEY), 'true');
  assert.equal(new ThemeManager(async () => {}).current.id, '451');
});

test('拆章后每个原故事任选一节即可获得 451，同一组重复收集不能顶替另一组', () => {
  const selected = original.map(source => sections.find(section => section.source === source).key);
  restore(selected);
  assert.equal(new ThemeManager(async () => {}).current.id, '451');
  restore([...selected.slice(1), 'amy-dance']);
  assert.equal(new ThemeManager(async () => {}).current.id, 'paper');
});

test('上游九章存档升级保留实听日期、特典和设置，补听《創作》后启封 451', () => {
  // The upstream player stored the title after removing the artist and file extension.
  const stamp = songTitle => ({ unlockedAt: '2025.06.11', songTitle });
  const chapters = {
    prologue: stamp('蓝二乘'), meeting: stamp('踊ろうぜ'), 'amy-departure': stamp('パレード'),
    'amy-journey': stamp('所以我放弃了音乐'), 'elma-journey': stamp('森の教会'),
    echo: stamp('海底 - 月明かり'), plagiarism: stamp('青年期 - 空き巣'),
    'plagiarism-boy': stamp('爆弹魔'), creation: stamp('强盗和花束'),
  };
  const keepsakes = { ainijou: chapters.prologue, march14: chapters['amy-journey'], august31: chapters.echo };
  const saved = JSON.stringify({ chapters, keepsakes });
  const data = setup({ [STORY_UNLOCK_STORAGE_KEY]: saved, 'story-animation-skip': 'true', 'desktop-theme': 'paper' });
  const state = loadStoryUnlockState();
  assert.deepEqual(state.chapters, {
    prologue: chapters.prologue, 'amy-dance': chapters.meeting, 'amy-departure': chapters['amy-departure'],
    'amy-piano': chapters['amy-journey'], 'elma-church': chapters['elma-journey'],
    'elma-nautilus': chapters.echo, 'plagiarism-confession': chapters.plagiarism,
    'plagiarism-room': chapters['plagiarism-boy'], creation: chapters.creation,
  });
  assert.ok(canReadChapter(state, 'echo'));
  assert.equal(is451ThemeUnlocked(), false);
  assert.equal(applyStoryDiscovery('海底、月明かり', new Date(), '2'), null);
  assert.equal(data.get(STORY_UNLOCK_STORAGE_KEY), saved);

  assert.deepEqual(applyStoryDiscovery('創作', new Date(), '18').newChapters, ['creation-sounds']);
  assert.equal(data.get(THEME_451_UNLOCK_KEY), 'true');
  const reloaded = loadStoryUnlockState();
  assert.deepEqual(reloaded.keepsakes, keepsakes);
  assert.deepEqual(reloaded.chapters['elma-nautilus'], chapters.echo);
  assert.equal(reloaded.chapters.echo, undefined);
  assert.ok(canReadChapter(reloaded, 'echo'));
  assert.equal(data.get('story-animation-skip'), 'true');
  assert.equal(data.get('desktop-theme'), 'paper');
});
