import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {displayLyricTracks,isInstrumentalPlaceholder}=require('../dist/shared/instrumental-lyrics.js');
const line=text=>({time:1,text});
test('纯音乐提示不混入已有的其他语言歌词',()=>{
 const tracks={original:[line('纯音乐，请欣赏')],translation:[line('错误的歌词')],romaji:[line('wrong')]};
 const result=displayLyricTracks(tracks);
 assert.deepEqual(result,{original:tracks.original,translation:[],romaji:[]});
 assert.equal(tracks.translation.length,1);
});
test('普通歌词中出现提示语不会被误判为纯音乐',()=>{
 const tracks={original:[line('纯音乐，请欣赏'),line('下一句')],translation:[line('翻译')],romaji:[]};
 assert.equal(isInstrumentalPlaceholder(tracks.original),false);
 assert.equal(displayLyricTracks(tracks),tracks);
});

test('带作曲信息的纯音乐提示不会混入错误翻译',()=>{
 const tracks={original:[{time:0,text:'作曲 : n-buna'},{time:5,text:'纯音乐，请欣赏'}],translation:[line('雨滴坠下 花瓣飘落')],romaji:[line('a me ga fu tta')]};
 assert.equal(isInstrumentalPlaceholder(tracks.original),true);
 assert.deepEqual(displayLyricTracks(tracks),{original:tracks.original,translation:[],romaji:[]});
});
test('有真正歌词时即使含作曲信息和提示语也不误判',()=>{
 assert.equal(isInstrumentalPlaceholder([line('作曲 : n-buna'),line('纯音乐，请欣赏'),line('真实歌词')]),false);
});
