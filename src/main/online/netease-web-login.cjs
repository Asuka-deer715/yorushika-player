const {BrowserWindow,session}=require('electron');
const {appIconPath}=require('../../../dist/main/platform.js');

// A temporary, isolated session lets the user authenticate on the official site.
async function openNeteaseLogin(validate){
 const partition='netease-login-'+require('node:crypto').randomUUID();
 const loginSession=session.fromPartition(partition);
 const window=new BrowserWindow({icon:appIconPath(),title:'网易云官网登录',width:880,height:780,minWidth:720,minHeight:600,backgroundColor:'#f6f6f6',autoHideMenuBar:true,show:false,webPreferences:{session:loginSession,contextIsolation:true,nodeIntegration:false,sandbox:true}});
 window.webContents.setZoomFactor(0.8);
 window.once('ready-to-show',()=>window.show());
 window.on('page-title-updated',event=>event.preventDefault());
 const allowed=url=>{try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)(163\.com|126\.net)$/.test(u.hostname);}catch{return false;}};
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 window.webContents.on('will-navigate',(event,url)=>{if(!allowed(url))event.preventDefault();});
 window.webContents.on('will-redirect',(event,url)=>{if(!allowed(url))event.preventDefault();});
 let done=false,checking=false,timer;
 return new Promise((resolve,reject)=>{
  const finish=async(result,error)=>{if(done)return;done=true;clearInterval(timer);if(!window.isDestroyed())window.close();try{await loginSession.clearStorageData();await loginSession.clearCache();}catch{}if(error)reject(error);else resolve(result);};
  window.on('closed',()=>void finish(null));
  const check=async()=>{if(done||checking)return;checking=true;try{const cookies=await loginSession.cookies.get({domain:'.music.163.com'});if(!cookies.some(c=>c.name==='MUSIC_U'&&c.value))return;const names=new Set(['MUSIC_U','__csrf','NMTID','MUSIC_A']);const value=cookies.filter(c=>names.has(c.name)).map(c=>`${c.name}=${c.value}`).join('; ');const result=await validate(value,()=>!done);if(result)await finish(result);}catch{}finally{checking=false;}};
  timer=setInterval(()=>void check(),1500);
  window.loadURL('https://music.163.com/#/login').catch(()=>void finish(null,Error('无法打开网易云官网')));
 });
}
module.exports={openNeteaseLogin};
