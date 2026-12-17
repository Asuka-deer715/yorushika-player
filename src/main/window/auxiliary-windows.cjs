const {app,BrowserWindow,ipcMain,screen}=require('electron');
const path=require('node:path');
const {auxiliaryWindowPlatformOptions}=require('../../../dist/main/platform.js');
const {createLyricsPositionStore,keepLyricsReachable}=require('./lyrics-position.cjs');
const {createLyricsHitTest}=require('./lyrics-hit-test.cjs');

const MINI_HEIGHT=84;
const MINI_MAX_WIDTH=560;

function registerAuxiliaryWindows(mainWindow, defaultLanguage, diagnostics){
 const positions=createLyricsPositionStore(app.getPath('userData'),screen);
 const windows={mini:null,lyrics:null};let lyricsHitTest=null;let state={title:'',paused:true,original:'',translation:''};
 const platformAux=auxiliaryWindowPlatformOptions();
 const mainOnly=e=>{if(e.sender!==mainWindow.webContents||e.senderFrame!==e.sender.mainFrame)throw Error('不允许的调用来源');};
 const auxiliary=e=>Object.values(windows).find(w=>w&&!w.isDestroyed()&&w.webContents===e.sender&&e.senderFrame===e.sender.mainFrame);
 function publish(){for(const win of Object.values(windows))if(win&&!win.isDestroyed())win.webContents.send('aux:state',state);}
 function open(kind){let win=windows[kind];if(win&&!win.isDestroyed()){if(kind==='mini'){
   const {width,height}=win.getBounds();
   // Windows scales native frame bounds to logical pixels with small rounding.
   if(width>MINI_MAX_WIDTH+2||Math.abs(height-MINI_HEIGHT)>2)win.setSize(Math.min(width,MINI_MAX_WIDTH),MINI_HEIGHT);
  }
  win.show();win.focus();return;}
  const position=kind==='lyrics'?positions.load():null;
  const sizing=kind==='mini'
   ?{width:432,height:MINI_HEIGHT,minHeight:MINI_HEIGHT,maxWidth:MINI_MAX_WIDTH,maxHeight:MINI_HEIGHT,maximizable:false,fullscreenable:false}
   :{width:760,height:130,minHeight:100};
  win=new BrowserWindow({...position,...sizing,minWidth:360,show:false,frame:false,transparent:platformAux.transparent,...(platformAux.backgroundColor?{backgroundColor:platformAux.backgroundColor}:{}),alwaysOnTop:true,resizable:true,skipTaskbar:true,webPreferences:{additionalArguments:[`--yorushika-default-language=${defaultLanguage}`],preload:path.join(__dirname,'auxiliary-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});windows[kind]=win;
  if(kind==='lyrics'){
   const keepTop=()=>{if(!win.isDestroyed()){win.setAlwaysOnTop(true,'screen-saver');win.moveTop();}};
   win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true});
   keepTop();
   win.on('show',keepTop);
   win.on('blur',keepTop);
   const topGuard=setInterval(()=>{if(!win.isDestroyed()&&win.isVisible())win.setAlwaysOnTop(true,'screen-saver');},3000);
   const reposition=()=>keepLyricsReachable(win,screen);
   screen.on('display-removed',reposition);
   screen.on('display-metrics-changed',reposition);
   win.on('resized',reposition);
   win.once('closed',()=>{
    screen.off('display-removed',reposition);
    screen.off('display-metrics-changed',reposition);
   });
   win.on('moved',()=>{if(!win.isDestroyed())positions.save(win.getBounds());});
   win.on('close',()=>{if(!win.isDestroyed())positions.save(win.getBounds());});
   lyricsHitTest=createLyricsHitTest(win,screen);
   win.once('closed',()=>{clearInterval(topGuard);lyricsHitTest?.dispose();lyricsHitTest=null;});
   diagnostics?.lyrics?.('open');
   win.on('show',()=>diagnostics?.lyrics?.('show'));
   win.on('hide',()=>diagnostics?.lyrics?.('hide'));
   win.on('closed',()=>diagnostics?.lyrics?.('close'));
   win.webContents.on('render-process-gone',()=>diagnostics?.lyrics?.('crashed'));
  }
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',event=>event.preventDefault());
  win.loadFile(path.join(__dirname,'../../desktop/auxiliary.html'),{query:{mode:kind}});win.once('ready-to-show',()=>{win.show();publish();mainWindow.webContents.send('aux:request-state');});
  win.on('closed',()=>{windows[kind]=null;if(!mainWindow.isDestroyed()){mainWindow.webContents.send('aux:closed',kind);if(kind==='mini'){mainWindow.show();mainWindow.focus();}}});
  if(kind==='mini')mainWindow.hide();
 }
 ipcMain.handle('aux:open',(e,kind)=>{mainOnly(e);if(!['mini','lyrics'].includes(kind))throw Error('无效的窗口类型');open(kind);});
 ipcMain.handle('aux:close',(e,kind)=>{mainOnly(e);if(!['mini','lyrics'].includes(kind))throw Error('无效的窗口类型');windows[kind]?.close();});
 ipcMain.handle('aux:unlock-lyrics',e=>{mainOnly(e);if(windows.lyrics&&!windows.lyrics.isDestroyed()){lyricsHitTest?.unlock();windows.lyrics.setResizable(true);windows.lyrics.webContents.send('aux:lock',false);}});
 ipcMain.on('aux:lyrics-height',(e,height)=>{const win=auxiliary(e);if(!win||win!==windows.lyrics||!Number.isFinite(height))return;const bounds=win.getBounds(),area=screen.getDisplayMatching(bounds).workArea;const max=Math.max(100,area.y+area.height-bounds.y);const target=Math.max(100,Math.min(Math.ceil(height),max));if(Math.abs(bounds.height-target)>1)win.setSize(bounds.width,target);});
 ipcMain.on('aux:publish',(e,value)=>{mainOnly(e);if(!value||typeof value!=='object')return;state=value;publish();});
 ipcMain.on('aux:action',(e,action)=>{const win=auxiliary(e);if(!win||!['previous','toggle','next','restore','close','earlier','later','lock','unlock','vertical','horizontal'].includes(action))return;if((action==='vertical'||action==='horizontal')&&win===windows.lyrics){win.setMinimumSize(action==='vertical'?180:360,100);win.setSize(action==='vertical'?300:760,action==='vertical'?560:130);keepLyricsReachable(win,screen);return;}if(action==='lock'||action==='unlock'){if(win===windows.lyrics){if(action==='lock')lyricsHitTest?.lock();else lyricsHitTest?.unlock();win.setResizable(action==='unlock');win.webContents.send('aux:lock',action==='lock');}return;}if(action==='close'||action==='restore'){win.close();return;}mainWindow.webContents.send('aux:action',action);});
}
module.exports={registerAuxiliaryWindows};
