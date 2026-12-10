import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {EventEmitter} from 'node:events';import vm from 'node:vm';
import {videoStatusText} from '../dist/browser/desktop/online/official-video.js';
const require=createRequire(import.meta.url),Module=require('node:module'),original=Module._load;
const handlers=new Map(),children=[];let view;
const remote=new EventEmitter();Object.assign(remote,{closed:false,scripts:[],getURL:()=> 'https://www.bilibili.com/video/BV1xx411c7mD/',isDestroyed(){return this.closed},close(){this.closed=true},setWindowOpenHandler(fn){this.open=fn},loadURL:async url=>{remote.url=url},insertCSS:async()=>{},executeJavaScript:async script=>{remote.scripts.push(script);return {title:'真实视频标题',position:44,duration:200,paused:false,height:1080,volume:.37,ready:true}}});
const owner=new EventEmitter();owner.webContents={mainFrame:{url:'file:///app'},session:{privateSession:true},getZoomFactor:()=>1,send:(channel,value)=>owner.sent.push({channel,value})};Object.assign(owner,{sent:[],isDestroyed:()=>false,getContentSize:()=>[1200,800],contentView:{addChildView:v=>children.push(v),removeChildView:v=>children.splice(children.indexOf(v),1)}});
class NativeView{constructor(options){this.options=options;this.webContents=remote;view=this;}setBounds(rect){this.rect=rect}setVisible(value){this.visible=value}}
Module._load=function(name){if(name==='electron')return {BrowserWindow:{fromWebContents:()=>owner},WebContentsView:NativeView,ipcMain:{handle:(name,fn)=>handlers.set(name,fn)}};return original.apply(this,arguments)};
const {registerBilibiliVideo,videoUrl,allowedPage,sanitizeState,commandScript,playerStyle,readState}=require('../src/main/online/bilibili-video.cjs');Module._load=original;
test('B站采用官方完整视频页，导航白名单和控播脚本不接受外域/代码注入',()=>{
 assert.equal(videoUrl({platform:'bilibili',remoteId:'BV1xx411c7mD',part:1}),'https://www.bilibili.com/video/BV1xx411c7mD/?p=1');
 for(const url of ['https://player.bilibili.com/player.html','https://www.bilibili.com.evil/video/BV1xx411c7mD','http://www.bilibili.com/video/BV1xx411c7mD/','https://www.bilibili.com/login'])assert.equal(allowedPage(url),false);
 for(const value of ['0;process.exit()',NaN,Infinity,-1,90000])assert.throws(()=>commandScript('seek',value));assert.throws(()=>commandScript('eval',0));assert.throws(()=>commandScript('volume',2));
 assert.match(commandScript('seek',44),/v.currentTime/);
});
test('原生B站视图复用登录session且无Node/preload，元信息到主底栏，关闭释放原生页',async()=>{
 const source={key:'bilibili:BV1xx411c7mD:1',platform:'bilibili',remoteId:'BV1xx411c7mD',part:1,title:'旧BV编号'};const controller=registerBilibiliVideo('file:///app',{get:key=>{assert.equal(key,source.key);return source}});
 const event={sender:owner.webContents,senderFrame:owner.webContents.mainFrame};
 await handlers.get('sources:bilibili-video-open')(event,source.key,{x:50,y:100,width:1100,height:600});
 try{assert.equal(view.options.webPreferences.session,owner.webContents.session);assert.equal(view.options.webPreferences.nodeIntegration,false);assert.equal(view.options.webPreferences.preload,undefined);assert.equal(view.options.webPreferences.sandbox,true);assert.ok(!remote.url.includes('player.bilibili'));
 remote.emit('did-finish-load');await new Promise(r=>setImmediate(r));const state=owner.sent.at(-1).value;assert.equal(state.title,'真实视频标题');assert.equal(state.position,44);assert.equal(state.height,1080);assert.equal(state.paused,false);
 await assert.rejects(handlers.get('sources:bilibili-video-control')({sender:remote,senderFrame:{url:'https://www.bilibili.com/'}},'play'));
 controller.setObscured(owner,true);assert.equal(view.visible,false);controller.setObscured(owner,false);assert.equal(view.visible,true);
 await handlers.get('sources:bilibili-video-control')(event,'seek',50);assert.ok(remote.scripts.some(s=>s.includes('v.currentTime=Math.min(v.duration,50)')));
 assert.throws(()=>handlers.get('sources:bilibili-video-bounds')(event,{x:NaN,y:1,width:1,height:1}));
 }finally{controller.stop();}assert.equal(children.length,0);assert.equal(remote.closed,true);assert.equal(owner.sent.at(-1).value.active,false);
});
test('B站状态只返回有限媒体字段，不泄漏页面对象或凭证',()=>{
 const state=sanitizeState({title:'a'.repeat(1000),position:Infinity,duration:-1,volume:99,height:99999,cookie:'private'});assert.equal(state.title.length,200);assert.equal(state.position,0);assert.equal(state.duration,0);assert.equal(state.volume,1);assert.equal(state.cookie,undefined);
});

test('B站新版bwp-video具备媒体信息即可就绪，恢复后清除旧错误，固定脚本仍可控播',async()=>{
 const media={currentTime:42,duration:200,videoHeight:1080,paused:false,volume:.4};
 const document={querySelector:selector=>selector.includes('bwp-video')?media:null,title:'视频'};
 const state=vm.runInNewContext(readState,{document});assert.equal(state.ready,true);assert.equal(state.position,42);
 assert.equal(videoStatusText({key:'b',active:true,...state,error:'旧超时提示'}),'');
 assert.equal(videoStatusText({key:'b',active:true,ready:false,error:'网络错误'}),'网络错误');
 await vm.runInNewContext(commandScript('seek',80),{document});assert.equal(media.currentTime,80);
 let toggled=false;assert.equal(vm.runInNewContext(commandScript('danmaku'),{document:{querySelector:()=>({click:()=>toggled=true})}}),true);assert.equal(toggled,true);
 assert.match(playerStyle,/sending-area[^}]*display:none/);assert.match(playerStyle,/:focus-within/);assert.match(playerStyle,/prefers-reduced-motion/);
 // 不移除弹幕画布和官方质量菜单，画面上的内容仍由平台渲染。
 assert.doesNotMatch(playerStyle,/danmaku[^}]*display:none/);assert.doesNotMatch(playerStyle,/quality[^}]*display:none/);
});
