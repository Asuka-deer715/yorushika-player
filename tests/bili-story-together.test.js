import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {officialVideoUrl} from '../dist/browser/desktop/online/official-video.js';
import {waitForTogetherReady} from '../dist/browser/desktop/online/together-ready.js';
import {playStoryClip} from '../dist/browser/desktop/story/story-clip-player.js';
test('B站播放器地址只允许BV号/合理分P，不接受任意域名或注入',()=>{
 assert.equal(officialVideoUrl({platform:'bilibili',remoteId:'BV1xx411c7mD',part:2}),'https://www.bilibili.com/video/BV1xx411c7mD/?p=2');
 for(const override of [{part:0},{part:10001},{part:1.5},{remoteId:'evil?x=1'},{platform:'qq'}])assert.throws(()=>officialVideoUrl({platform:'bilibili',remoteId:'BV1xx411c7mD',part:1,...override}));
});
test('B站登录IPC验证主frame，不向渲染进程泄露凭证；导航拒绝外域/HTTP',async()=>{
 const require=createRequire(import.meta.url),Module=require('node:module'),original=Module._load,handlers=new Map();let loggedIn=true,offline=false;
 Module._load=function(name){if(name==='electron')return {ipcMain:{handle:(name,fn)=>handlers.set(name,fn)},session:{defaultSession:{fetch:async()=>{if(offline)throw Error('network');return {json:async()=>({code:0,data:{isLogin:loggedIn}})}},cookies:{get:async()=>[{value:'sensitive-fixture',expirationDate:Date.now()/1000+60}]}}}};return original.apply(this,arguments);};
 try{const {registerBilibiliLogin,allowedBiliNavigation}=require('../src/main/online/bilibili-login.cjs');registerBilibiliLogin('file:///app');const frame={url:'file:///app'};const result=await handlers.get('sources:bilibili-status')({senderFrame:frame,sender:{mainFrame:frame}});assert.deepEqual(result,{loggedIn:true});assert.ok(!JSON.stringify(result).includes('sensitive'));loggedIn=false;assert.deepEqual(await handlers.get('sources:bilibili-status')({senderFrame:frame,sender:{mainFrame:frame}}),{loggedIn:false});offline=true;await assert.rejects(handlers.get('sources:bilibili-status')({senderFrame:frame,sender:{mainFrame:frame}}),/无法确认B站登录状态/);assert.throws(()=>handlers.get('sources:bilibili-status')({senderFrame:{url:'file:///app'},sender:{mainFrame:frame}}));
 assert.equal(allowedBiliNavigation('https://passport.bilibili.com/login'),true);for(const url of ['http://www.bilibili.com','https://bilibili.com.evil.test/','https://user:pass@www.bilibili.com/','https://www.bilibili.com:123/'])assert.equal(allowedBiliNavigation(url),false);
 }finally{Module._load=original;}
});
function fake(){const player=new EventTarget();player.audio=new EventTarget();player.video=new EventTarget();player.media=player.audio;player.media.readyState=1;player.current={id:'old'};return player;}
test('一起听不把旧曲目已加载误当新曲就绪；play Promise未完成也能由媒体事件结束等待',async()=>{
 const p=fake();let done=false;const result=waitForTogetherReady(p,()=>true,1000).then(value=>{done=true;return value});await Promise.resolve();assert.equal(done,false);
 p.current={id:'new'};p.media.readyState=0;p.dispatchEvent(new Event('play-session'));p.dispatchEvent(new Event('change'));await Promise.resolve();assert.equal(done,false);p.media.readyState=1;p.media.dispatchEvent(new Event('loadedmetadata'));assert.equal(await result,true);
});
test('一起听媒体就绪超时/切歌可结束等待，不永久卡住',async()=>{
 const p=fake();assert.equal(await waitForTogetherReady(p,()=>true,5),false);let active=true;const result=waitForTogetherReady(p,()=>active,1000);active=false;p.dispatchEvent(new Event('change'));assert.equal(await result,false);
});
test('故事片段仅发起一次异步播放，真实play-session后仍在片段末尾停止',async()=>{
 const p=fake();let calls=0,pauses=0;p.audio.pause=()=>pauses++;p.play=async(item,queue,time)=>{calls++;await Promise.resolve();p.current=item;p.audio.currentTime=time;p.dispatchEvent(new Event('play-session'));};const item={id:'a',kind:'audio',name:'歌',missing:false};
 playStoryClip(p,{mediaId:'a',start:44,end:158},[item],()=>assert.fail());await Promise.resolve();assert.equal(calls,1);p.audio.currentTime=158;p.audio.dispatchEvent(new Event('timeupdate'));assert.equal(pauses,1);
});
