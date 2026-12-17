const fs=require('node:fs');
const modes=['ask','tray','quit'];
class CloseBehavior {
 constructor(app,filename,defaultMode='ask'){
  this.app=app;this.filename=filename;this.quitting=false;this.pending=false;this.quitScheduled=false;
  this.mode=defaultMode;
  try {
   if(fs.existsSync(filename)){
    const data=JSON.parse(fs.readFileSync(filename,'utf8'));
    if(modes.includes(data?.closeBehavior))this.mode=data.closeBehavior;
   }
  } catch {
   // Keep the original file until the user explicitly saves a new choice.
  }
  app.on('before-quit',()=>{this.quitting=true});
 }
 get(){return this.mode;}
 set(value){if(!modes.includes(value))throw new Error('无效的关闭行为');const temp=this.filename+'.tmp';fs.writeFileSync(temp,JSON.stringify({closeBehavior:value}),{encoding:'utf8'});fs.renameSync(temp,this.filename);this.mode=value;}
 attach(window){
  window.on('close',event=>{
   if(this.quitting)return;
   event.preventDefault();
   if(this.pending||this.quitScheduled)return;
   if(this.mode==='tray'){if(this.trayUnavailable)this.app.quit();else window.hide();return;}
   if(this.mode==='quit'){
    // app.quit() closes the window again. Finish cancelling this close first.
    this.quitScheduled=true;
    setImmediate(()=>{
     this.quitScheduled=false;
     if(!this.quitting)this.app.quit();
    });
    return;
   }
   this.ask(window);
  });
 }
 setTrayUnavailable(){this.trayUnavailable=true;}
 ask(window){this.pending=true;window.webContents.send('window:close-request');}
 respond(window,mode,remember){if(!this.pending||!['tray','quit','cancel'].includes(mode)||typeof remember!=='boolean')throw new Error('无效的关闭选择');this.pending=false;if(mode==='cancel')return;if(remember)this.set(mode);if(mode==='tray'&&!this.trayUnavailable)window.hide();else this.app.quit();}

}
module.exports={CloseBehavior};
