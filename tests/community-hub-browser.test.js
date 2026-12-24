import test from 'node:test';
import assert from 'node:assert/strict';
import {browseThemes,hubMatches,themeEntries,timingSongCandidate} from '../dist/browser/desktop/theme-hub/hub-browser.js';
import {seedPacks} from '../dist/browser/desktop/theme-hub/theme-seeds.js';
import {presets} from '../dist/browser/desktop/settings/theme.js';

test('catalog filtering preserves provenance and distinguishes real compatible static and dynamic content',()=>{
  const [a,b,c]=seedPacks;
  const rain=presets.find(row=>row.id==='rain').pack;
  const entries=themeEntries([['bundled',[...seedPacks,rain]],['community',[b]],['installed',[a,b]],['imported',[c,{...a,script:'no'}]]]);
  assert.equal(entries.length,4);
  assert.deepEqual(entries[1].sources,['bundled','community','installed']);
  assert.deepEqual(entries[2].sources,['bundled','imported']);
  const label=p=>p.name;
  assert.deepEqual(browseThemes(entries,'community','palette','YORUSHIKA CC0',label).map(x=>x.pack),[b]);
  assert.deepEqual(browseThemes(entries,'all','scene','',label).map(x=>x.pack),[rain]);
  assert.deepEqual(browseThemes(entries,'bundled','palette','随附',label,e=>e.sources.map(()=> '随附')).map(x=>x.pack),[a,b,c]);
  assert.deepEqual(browseThemes(entries,'installed','scene','',label),[]);
  assert.deepEqual(themeEntries([['bundled',seedPacks],['community',[]]]).flatMap(x=>x.sources),['bundled','bundled','bundled']);
});

test('multi-token search is width/case safe; a timing candidate is not a compatibility result',()=>{
  assert(hubMatches(' ＹＯＲＵＳＨＩＫＡ　Ｎｏｔｅ ','Yorushika Player','Field Note'));
  assert(!hubMatches('雨 nonexistent','雨城动态主题'));
  assert(timingSongCandidate({title:'Ａｏ',artist:'歌手'}, {title:'ao',artist:'歌手'}));
  assert(!timingSongCandidate({title:'Ao Live',artist:'歌手'}, {title:'Ao',artist:'歌手'}));
  assert(!timingSongCandidate({title:'Ao',artist:'另一位'}, {title:'Ao',artist:'歌手'}));
});
