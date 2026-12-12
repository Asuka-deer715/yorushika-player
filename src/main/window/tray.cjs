const {Tray,Menu}=require('electron');
const { nativeInterfaceText: text } = require('../../../dist/main/window/interface-language.js');
class PlayerTray {
 constructor(icon,window,quit,restart){
  this.tray=new Tray(icon);
  this.tray.setToolTip('Yorushika Player');
  const show=()=>{if(window.isMinimized())window.restore();window.show();window.focus();};
  this.tray.on('click',show);
  this.refreshMenu=()=>{
   if(this.tray.isDestroyed())return;
   this.tray.setContextMenu(Menu.buildFromTemplate([
   {label:text('显示播放器','顯示播放器'),click:show},
   {label:text('隐藏到托盘','隱藏到系統匣'),click:()=>window.hide()},
   {type:'separator'},
   {label:text('重启播放器','重新啟動播放器'),click:restart},
   {label:text('退出播放器','結束播放器'),click:quit}
   ]));
  };
  this.refreshMenu();
  window.once('closed',()=>this.destroy());
 }
 destroy(){if(!this.tray.isDestroyed())this.tray.destroy();}
}
module.exports={PlayerTray};
