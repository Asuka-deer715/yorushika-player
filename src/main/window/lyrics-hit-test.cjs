/** 锁定时只允许指针落在窗口顶部居中的解锁键上，其余区域穿透。 */
function createLyricsHitTest(win,screen,interval=setInterval,clear=clearInterval){
 let timer=null,interactive=false;
 const apply=value=>{if(interactive===value)return;interactive=value;if(!win.isDestroyed())win.setIgnoreMouseEvents(!value,{forward:true});};
 const check=()=>{if(win.isDestroyed())return;const b=win.getContentBounds(),p=screen.getCursorScreenPoint();apply(p.x>=b.x+b.width/2-15&&p.x<b.x+b.width/2+15&&p.y>=b.y+6&&p.y<b.y+36)};
 return {lock(){if(timer)return;interactive=true;apply(false);check();timer=interval(check,35);timer.unref?.()},unlock(){if(timer){clear(timer);timer=null}interactive=false;if(!win.isDestroyed())win.setIgnoreMouseEvents(false)},dispose(){if(timer){clear(timer);timer=null}}};
}
module.exports={createLyricsHitTest};
