'use strict';

/** Read native cursor coordinates because Electron drag regions don't dispatch DOM hover. */
function createLyricsHover(win, screen, publish, interval=setInterval, clear=clearInterval) {
 let active=false,timer=null;
 const update=(next)=>{if(active===next)return;active=next;publish(active);};
 const check=()=>{
  if(win.isDestroyed()||!win.isVisible()){update(false);return;}
  const b=win.getContentBounds(),p=screen.getCursorScreenPoint();
  update(p.x>=b.x&&p.x<b.x+b.width&&p.y>=b.y&&p.y<b.y+b.height);
 };
 return {
  start(){if(timer!==null)return;check();timer=interval(check,50);timer.unref?.();},
  stop(){if(timer!==null){clear(timer);timer=null;}update(false);},
 };
}

module.exports={createLyricsHover};
