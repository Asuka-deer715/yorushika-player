const {BrowserWindow,WebContentsView,ipcMain}=require('electron');
const {parseBilibiliQueue,locationSource,readQueueScript}=require('./bilibili-queue.cjs');
function videoUrl(source){if(source?.platform!=='bilibili'||!/^BV[0-9a-z]{10}$/i.test(source.remoteId)||!Number.isSafeInteger(source.part)||source.part<1||source.part>10000)throw Error('无效的视频');return `https://www.bilibili.com/video/${source.remoteId}/?p=${source.part}`;}
function allowedPage(raw){try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname==='www.bilibili.com'&&/^\/video\/BV[0-9a-z]{10}\/?$/i.test(u.pathname)&&!u.username&&!u.password&&!u.port;}catch{return false;}}
// 只收起网页附属界面；保留官方弹幕画布、权限提示与画质/倍速菜单。
const playerStyle=`
html,body{margin:0!important;overflow:hidden!important;background:#000!important}
body{visibility:hidden!important}
.bpx-player-container{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important}
.bpx-player-container *{visibility:visible}
.bpx-player-container .bpx-player-sending-area,.bpx-player-container .bpx-player-sending-bar{display:none!important}
.bpx-player-container .bpx-player-primary-area,.bpx-player-container .bpx-player-video-area{height:100%!important;max-height:100%!important}
.bpx-player-container .bpx-player-control-bottom{justify-content:flex-end!important}
/* 启停/进度/音量由应用底栏负责，原站菜单只在悬停或键盘操作时显现。 */
.bpx-player-container .bpx-player-ctrl-play,.bpx-player-container .bpx-player-ctrl-next,.bpx-player-container .bpx-player-ctrl-prev,.bpx-player-container .bpx-player-ctrl-time,.bpx-player-container .bpx-player-ctrl-volume,.bpx-player-container .bpx-player-progress-wrap{display:none!important}
.bpx-player-container .bpx-player-control-wrap{opacity:0!important;pointer-events:none!important;transition:opacity .18s}
.bpx-player-container:hover .bpx-player-control-wrap,.bpx-player-container:focus-within .bpx-player-control-wrap{opacity:1!important;pointer-events:auto!important}
@media(prefers-reduced-motion:reduce){.bpx-player-container .bpx-player-control-wrap{transition:none}}
`;
// 新版官方播放器可能使用 bwp-video；读取媒体属性而非强依赖 video 标签/readyState。
const mediaSelector=".bpx-player-container video,.bpx-player-container bwp-video";
const readState=`(()=>{const v=document.querySelector('${mediaSelector}')||document.querySelector('video,bwp-video');return {title:(document.querySelector('h1.video-title')?.textContent||document.title||'').trim().slice(0,200),position:v?.currentTime||0,duration:Number.isFinite(v?.duration)?v.duration:0,paused:v?.paused??true,ended:v?.ended===true||(v?.ended===undefined&&v?.paused===true&&Number.isFinite(v?.duration)&&v.duration>0&&v.currentTime>=v.duration-.15),volume:v?.muted?0:(v?.volume??1),height:v?.videoHeight||0,ready:!!v&&(v.readyState>=1||(Number.isFinite(v.duration)&&v.duration>0&&(v.videoHeight>0||v.currentTime>0)))};})()`;
function sanitizeState(raw){return {title:typeof raw?.title==='string'?raw.title.slice(0,200):'',position:Number.isFinite(raw?.position)?Math.max(0,Math.min(86400,raw.position)):0,duration:Number.isFinite(raw?.duration)?Math.max(0,Math.min(86400,raw.duration)):0,paused:raw?.paused!==false,ended:raw?.ended===true,volume:Number.isFinite(raw?.volume)?Math.max(0,Math.min(1,raw.volume)):1,height:Number.isFinite(raw?.height)?Math.max(0,Math.min(10000,raw.height)):0,ready:raw?.ready===true};}
function commandScript(action,value){
 // 点击官方弹幕开关，不解析/修改弹幕数据，也不依赖第三方播放器。
 if(action==='danmaku')return `(()=>{const control=document.querySelector('.bpx-player-dm-switch input')||document.querySelector('.bpx-player-dm-switch');if(!control)return false;control.click();return true})()`;
 if(!['toggle','play','pause','seek','volume'].includes(action))throw Error('不支持的控播操作');
 if(['seek','volume'].includes(action)&&(!Number.isFinite(value)||value<0||value>(action==='volume'?1:86400)))throw Error('控播参数无效');
 const statement=action==='toggle'?"if(v.paused)await v.play();else v.pause()":action==='play'?'await v.play()':action==='pause'?'v.pause()':action==='seek'?`if(Number.isFinite(v.duration))v.currentTime=Math.min(v.duration,${value})`:`v.volume=${value};v.muted=false`;
 return `(async()=>{const v=document.querySelector('${mediaSelector}')||document.querySelector('video,bwp-video');if(!v)return false;${statement};return true})()`;
}
function registerBilibiliVideo(entryUrl,store){
 let active=null;
 const auth=e=>{if(e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==entryUrl)throw Error('不允许的调用来源');if(active&&active.owner.webContents!==e.sender)throw Error('视频由其他窗口播放');};
 const send=(state)=>{if(active&&!active.owner.isDestroyed())active.owner.webContents.send('sources:bilibili-video-state',{key:active.key,active:true,...state});};
 function stop(){const old=active;active=null;if(!old)return;clearInterval(old.timer);old.owner.removeListener('closed',stop);if(!old.owner.isDestroyed()){old.owner.contentView.removeChildView(old.view);old.owner.webContents.send('sources:bilibili-video-state',{key:old.key,active:false});}if(!old.view.webContents.isDestroyed())old.view.webContents.close();}
 async function poll(){
  const current=active;if(!current||current.busy||current.view.webContents.isDestroyed())return;current.busy=true;
  try{
   let transitionedFrom;
   const address=locationSource(current.view.webContents.getURL());
   if(address&&address.key!==current.key){
    const index=current.queue.findIndex(item=>item.key===current.key);
    const next=current.queue[index+1];
    if(!next||next.key!==address.key){
     await current.view.webContents.executeJavaScript(commandScript('pause')).catch(()=>{});
     if(active===current)send({paused:true,ready:false,error:'B站已跳转到队列之外的视频，请重新加载。'});return;
    }
    transitionedFrom=current.key;current.key=next.key;current.source=next;current.startedAt=Date.now();current.metadataAttempts=0;
   }
   const raw=await current.view.webContents.executeJavaScript(readState);if(active!==current)return;
   const state={...sanitizeState(raw),error:'',loading:false};
   if(!state.ready&&Date.now()-current.startedAt>20000)state.error='B站播放器尚未就绪，请登录后重试；也可在原平台检查视频权限。';
   // Read once after hydration, retry a bounded number of times while the
   // initial official page is loading. Retain an already verified season.
   if(current.queue.length<=1&&current.metadataAttempts<40&&Date.now()-(current.lastMetadataAt??0)>=1500){
    current.metadataAttempts++;current.lastMetadataAt=Date.now();
    try{
     const payload=await current.view.webContents.executeJavaScript(readQueueScript);
     if(active!==current)return;
     const rows=parseBilibiliQueue(payload,current.source);
     if(rows.length){current.queue=rows;state.queue=rows;try{store.rememberBilibiliQueue?.(rows);current.remembered=true;}catch{}}
    }catch{}
   }
   if(state.ready&&!current.remembered){try{store.rememberBilibili?.({...current.source,title:state.title||current.source.title});current.remembered=true;}catch{}}
   if(transitionedFrom){state.transitionedFrom=transitionedFrom;state.queue=current.queue;}
   if(active===current)send(state);
  }catch{}finally{current.busy=false;}
 }
 function bounds(rect){if(!active)return;if(!rect||!['x','y','width','height'].every(k=>Number.isFinite(rect[k])&&Math.abs(rect[k])<20000))throw Error('视频区域无效');active.visible=rect.width>0&&rect.height>0;const zoom=active.owner.webContents.getZoomFactor();const [width,height]=active.owner.getContentSize();const x=Math.max(0,Math.round(rect.x*zoom)),y=Math.max(0,Math.round(rect.y*zoom));active.view.setBounds({x,y,width:Math.max(0,Math.min(width-x,Math.round(rect.width*zoom))),height:Math.max(0,Math.min(height-y,Math.round(rect.height*zoom)))});active.view.setVisible(active.visible&&!active.obscured);}
 ipcMain.handle('sources:bilibili-video-open',async(e,key,rect)=>{auth(e);if(typeof key!=='string'||key.length>100)throw Error('无效的视频编号');const prior=active?.queue?.find(item=>item.key===key);const source=prior??store.get(key);const url=videoUrl(source);if(active?.key===key){bounds(rect);return;}
  const queue=prior?[...active.queue]:[source];
  stop();const owner=BrowserWindow.fromWebContents(e.sender);if(!owner)throw Error('主窗口不可用');
  const view=new WebContentsView({webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,session:owner.webContents.session,webSecurity:true}});
  active={view,owner,key,source,queue,metadataAttempts:0,visible:true,obscured:false,busy:false,startedAt:Date.now()};const current=active;owner.contentView.addChildView(view);bounds(rect);owner.once('closed',stop);
  view.webContents.setWindowOpenHandler(()=>({action:'deny'}));for(const event of ['will-navigate','will-redirect'])view.webContents.on(event,(ev,target)=>{const dest=locationSource(target),index=current.queue.findIndex(item=>item.key===current.key);if(!allowedPage(target)||!dest||(dest.key!==current.key&&dest.key!==current.queue[index+1]?.key))ev.preventDefault();});
  view.webContents.on('did-finish-load',()=>{void view.webContents.insertCSS(playerStyle).catch(()=>{});void poll();});
  send({...sanitizeState({title:source.title}),loading:true,queue:current.queue});
  current.timer=setInterval(()=>void poll(),500);current.timer.unref?.();
  void view.webContents.loadURL(url).catch(()=>{if(active===current)send({error:'B站视频加载失败，请检查网络或重新登录。'});});
 });
 ipcMain.handle('sources:bilibili-video-bounds',(e,rect)=>{auth(e);bounds(rect);});
 ipcMain.handle('sources:bilibili-video-control',async(e,action,value)=>{auth(e);if(!active)return false;if(action==='reload'){active.startedAt=Date.now();active.metadataAttempts=0;send({ready:false,ended:false,loading:true,error:''});active.view.webContents.reload();return true;}const script=commandScript(action,value);const current=active;const ok=await current.view.webContents.executeJavaScript(script,true);if(active===current)void poll();return ok;});
 ipcMain.handle('sources:bilibili-video-stop',e=>{auth(e);stop();});
 return {setObscured:(owner,value)=>{if(active?.owner===owner){active.obscured=value;active.view.setVisible(active.visible&&!value);}},stop};
}
module.exports={registerBilibiliVideo,videoUrl,allowedPage,sanitizeState,commandScript,playerStyle,readState};
