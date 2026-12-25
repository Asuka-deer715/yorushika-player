import test from 'node:test';import assert from 'node:assert/strict';import {measureLyricsHeight} from '../src/desktop/lyrics/desktop-lyrics-layout.js';
test('长句换行和译文按实际行高扩展，隐藏译文后缩回',()=>{const a={scrollHeight:132,hidden:false},b={scrollHeight:52,hidden:false},stage={children:[a,b]},style={gap:'4px',paddingTop:'34px',paddingBottom:'10px'};assert.equal(measureLyricsHeight(stage,style),240);b.hidden=true;assert.equal(measureLyricsHeight(stage,style),184)});

test('工具栏折行时按实际高度留位，不挤占原文或译文',()=>{
 const stage={children:[{scrollHeight:40,hidden:false},{scrollHeight:26,hidden:false}]};
 const style={gap:'4px',rowGap:'6px',paddingTop:'6px',paddingBottom:'10px'};
 assert.equal(measureLyricsHeight(stage,style,32),132);
 assert.equal(measureLyricsHeight(stage,style,56),156);
});
