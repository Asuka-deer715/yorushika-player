const {BrowserWindow,session,ipcMain}=require('electron');
const {appIconPath}=require('../../../dist/main/platform.js');
/** 使用平台自己登录页；凭证仅保留在 Electron 持久会话，不向页面 IPC 暴露 Cookie。 */
function allowedBiliNavigation(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='bilibili.com'||u.hostname.endsWith('.bilibili.com'));}catch{return false;}}
function registerBilibiliLogin(entryUrl){
 const auth=e=>{if(e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==entryUrl)throw Error('不允许的调用来源');};
 let checking;
 const status=async()=>{
  const cookies=await session.defaultSession.cookies.get({url:'https://www.bilibili.com',name:'SESSDATA'});
  if(!cookies.some(c=>c.value&&(!c.expirationDate||c.expirationDate>Date.now()/1000)))return {loggedIn:false};
  if(!checking)checking=(async()=>{try{const response=await session.defaultSession.fetch('https://api.bilibili.com/x/web-interface/nav',{credentials:'include',signal:AbortSignal.timeout(6000)});const body=await response.json();if(body.code!==0)throw Error();return {loggedIn:body.data?.isLogin===true};}catch{throw Error('无法确认B站登录状态，请检查网络后重试。');}finally{checking=null;}})();
  return checking;
 };
 let pending;
 ipcMain.handle('sources:bilibili-status',e=>{auth(e);return status();});
 ipcMain.handle('sources:bilibili-login',e=>{auth(e);if(pending)return pending;
  pending=new Promise((resolve,reject)=>{
   const win=new BrowserWindow({icon:appIconPath(),parent:BrowserWindow.fromWebContents(e.sender)??undefined,width:1000,height:760,title:'哔哩哔哩官网登录',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
   let timer;const end=()=>{clearInterval(timer);clearTimeout(deadline);pending=undefined;void status().then(resolve,reject);};
   win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   for(const event of ['will-navigate','will-redirect'])win.webContents.on(event,(ev,url)=>{if(!allowedBiliNavigation(url))ev.preventDefault();});
   win.once('closed',end);
   const deadline=setTimeout(()=>{if(!win.isDestroyed())win.close();},300000);
   timer=setInterval(()=>{void status().then(s=>{if(s.loggedIn&&!win.isDestroyed())win.close();}).catch(()=>{});},1500);
   void win.loadURL('https://passport.bilibili.com/login').catch(()=>{if(!win.isDestroyed())win.close();});
  });return pending;
 });
 ipcMain.handle('sources:bilibili-logout',async e=>{auth(e);const cookies=await session.defaultSession.cookies.get({domain:'.bilibili.com'});for(const c of cookies)if(['SESSDATA','bili_jct','DedeUserID','DedeUserID__ckMd5'].includes(c.name))await session.defaultSession.cookies.remove('https://'+c.domain.replace(/^\./,'')+c.path,c.name);return {loggedIn:false};});
}
module.exports={registerBilibiliLogin,allowedBiliNavigation};
