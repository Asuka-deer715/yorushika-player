const {app,ipcMain,BrowserWindow,net}=require('electron'),path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const {createUpdateService}=require('./update-service.cjs');
function registerUpdates(root,entry){let installing=false;
 const service=createUpdateService({currentVersion:app.getVersion(),fetch:require('../online/media-fetch.cjs').createMediaFetch((url,opts)=>net.fetch(url,opts)),directory:path.join(fs.existsSync('G:\\')?'G:\\Yorushika Player Updates':root,'updates'),onState:state=>{for(const win of BrowserWindow.getAllWindows())if(!win.isDestroyed()&&win.webContents.getURL()===entry)win.webContents.send('updates:state',state);},install:async file=>{
  if(!app.isPackaged)throw Error('开发版不能覆盖安装，请在安装版中更新');if(installing)throw Error('正在准备安装');installing=true;
  try{await new Promise((resolve,reject)=>{const env={...process.env,ELECTRON_RUN_AS_NODE:'1'};const child=spawn(process.execPath,[path.join(__dirname,'install-update.cjs'),String(process.pid),file,path.dirname(app.getPath('exe'))],{env,detached:true,stdio:'ignore',windowsHide:true,shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});app.quit();}catch(e){installing=false;throw e;}
 }});
 const auth=e=>{if(e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==entry)throw Error('不允许的调用来源');};
 for(const [name,fn]of Object.entries({state:()=>service.state(),check:channel=>service.check(channel),download:()=>service.download(),cancel:()=>service.cancel(),install:()=>service.install()}))ipcMain.handle('updates:'+name,(e,...args)=>{auth(e);if(process.platform!=='win32'&&['check','download','install'].includes(name))throw Error('当前系统暂不支持应用内更新，请前往项目发布页面下载对应版本');return fn(...args);});
 app.on('before-quit',()=>{void service.cancel();});return service;
}
module.exports={registerUpdates};
