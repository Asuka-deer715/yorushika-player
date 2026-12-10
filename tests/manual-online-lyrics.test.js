import test from 'node:test';import assert from 'node:assert/strict';
import {searchManualLyricCandidates} from '../dist/browser/desktop/lyrics/online-lyrics-view.js';
test('在线查词 QQ 已登录复用账号搜索，保留封面；未登录与长搜索词走公开搜索',async()=>{
 let active=true;const calls=[];globalThis.window={platformAccounts:{hasSession:async()=>active,search:async(p,q)=>{calls.push([p,q]);return [{id:'001test',title:'ただ君に晴れ',artist:'ヨルシカ',cover:'https://y.gtimg.cn/example.jpg'}]}}};
 const api={searchPlatformLyrics:async(p,t,a)=>{calls.push(['public',p,t,a]);return []}};
 const rows=await searchManualLyricCandidates(api,'qq','ただ君に晴れ','ヨルシカ');assert.equal(rows[0].cover,'https://y.gtimg.cn/example.jpg');assert.deepEqual(calls[0],['qq','ただ君に晴れ ヨルシカ']);
 active=false;await searchManualLyricCandidates(api,'qq','歌','歌手');assert.equal(calls[1][0],'public');active=true;await searchManualLyricCandidates(api,'qq','長'.repeat(65),'歌手');assert.equal(calls[2][0],'public');
});
