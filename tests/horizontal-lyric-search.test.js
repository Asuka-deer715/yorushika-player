import test from 'node:test';
import assert from 'node:assert/strict';
import {lyricSelectionIn} from '../dist/browser/desktop/lyrics/horizontal-lyric-search.js';

test('only a nonempty text selection touching the lyrics blocks a row seek',()=>{
 const node={},other={};
 const viewport={contains:value=>value===node};
 assert.equal(lyricSelectionIn(viewport,null),false);
 for(const [collapsed,anchor,focus,expected] of [
  [true,node,node,false], [false,node,node,true], [false,other,node,true],
  [false,node,other,true], [false,other,other,false],
 ]) assert.equal(lyricSelectionIn(viewport,{isCollapsed:collapsed,anchorNode:anchor,focusNode:focus}),expected);
});


import {lookUpLyricWord} from '../dist/browser/desktop/lyrics/lyric-dictionary.js';
test('selected kanji or kana resolves locally to verified Chinese meanings',async()=>{
 const baka=(await lookUpLyricWord('馬鹿'))[0];
 assert.ok(baka.readings.includes('ばか'));
 assert.ok(baka.meanings[0].includes('笨')||baka.meanings[0].includes('傻'));
 assert.ok(baka.meanings.length>3);
 assert.equal(baka.english,false);
 assert.deepEqual(await lookUpLyricWord('ﾊﾞｶ'),await lookUpLyricWord('ばか'));
 const person=await lookUpLyricWord('彼奴');
 assert.equal(person[0].readings[0],'あいつ');
 assert.ok(person.some(item=>item.old&&item.readings.includes('あやつ')));
 assert.ok(person[0].meanings.some(s=>s.includes('家伙')||s.includes('家夥')));
 assert.equal((await lookUpLyricWord('名作'))[0].readings[0],'めいさく');
});
test('grammar fallback keeps matched dictionary forms; unknown rows do not guess meanings',async()=>{
 assert.ok((await lookUpLyricWord('読んだ')).some(item=>item.readings.includes('よんだ')&&item.dictionaryForm==='よむ'));
 assert.ok((await lookUpLyricWord('食べました')).some(item=>item.readings.includes('たべました')));
 for(const word of ['この名作を読むです','<img>', '🪶', '龘齉龘齉','彼奴 馬鹿','　'])assert.deepEqual(await lookUpLyricWord(word),[]);
});
