import test from 'node:test';import assert from 'node:assert/strict';import {lyricSlot} from '../dist/browser/desktop/home/tsuki-home-lyrics.js';
test('每句位置稳定且仅落在预设的六个位置',()=>{for(let i=0;i<300;i++){const slot=lyricSlot('qq:song',i);assert.ok(slot>=0&&slot<6);assert.equal(slot,lyricSlot('qq:song',i));}assert.ok(new Set(Array.from({length:50},(_,i)=>lyricSlot('qq:song',i))).size>1)});
