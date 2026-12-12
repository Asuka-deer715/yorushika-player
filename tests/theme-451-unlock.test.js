import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ThemeManager,presets} from '../dist/browser/desktop/settings/theme.js';
import {ALL_STORY_CHAPTER_KEYS,STORY_UNLOCK_STORAGE_KEY,THEME_451_UNLOCK_KEY} from '../dist/browser/desktop/story/story-unlock.js';
function setup(saved={}){
 const data=new Map(Object.entries(saved));globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.document={documentElement:{style:{setProperty(){}},dataset:{}}};return data;
}
test('新用户看不到 451，直接调用及旧版本提前体验的保存值也不能绕过',()=>{
 const data=setup({'desktop-theme':'451'});const manager=new ThemeManager(async()=>{});assert.equal(manager.current.id,'paper');assert.equal(data.get('desktop-theme'),'paper');manager.apply(presets.find(x=>x.id==='451'));assert.equal(manager.current.id,'paper');
 const source=readFileSync('src/desktop/settings/theme-settings.ts','utf8');assert.match(source,/if\(p\.id==='451'&&!unlocked451\)continue/);
});
test('集齐全部故事或已永久解锁时允许恢复 451，未集齐不可',()=>{
 const chapters=Object.fromEntries(ALL_STORY_CHAPTER_KEYS.map(k=>[k,{unlockedAt:'now',songTitle:'song'}]));
 setup({'desktop-theme':'451',[STORY_UNLOCK_STORAGE_KEY]:JSON.stringify({chapters,keepsakes:{}})});assert.equal(new ThemeManager(async()=>{}).current.id,'451');
 delete chapters[ALL_STORY_CHAPTER_KEYS[0]];setup({'desktop-theme':'451',[STORY_UNLOCK_STORAGE_KEY]:JSON.stringify({chapters,keepsakes:{}})});assert.equal(new ThemeManager(async()=>{}).current.id,'paper');
 setup({'desktop-theme':'451',[THEME_451_UNLOCK_KEY]:'true'});assert.equal(new ThemeManager(async()=>{}).current.id,'451');
});
