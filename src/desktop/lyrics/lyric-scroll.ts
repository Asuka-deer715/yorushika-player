export class LyricScroll {
 private timer:ReturnType<typeof setTimeout>|undefined;
 private interacting=false;
 private dragging=false;
 private listeners:AbortController|undefined;
 constructor(private resume:()=>void){}
 get paused(){return this.interacting;}
 bind(viewport:HTMLElement){
  this.listeners?.abort();this.listeners=new AbortController();const signal=this.listeners.signal;
  const schedule=()=>{this.interacting=true;clearTimeout(this.timer);if(!this.dragging)this.timer=setTimeout(()=>{this.interacting=false;this.resume();},1500);};
  viewport.addEventListener('wheel',schedule,{passive:true,signal});
  viewport.addEventListener('touchmove',schedule,{passive:true,signal});
  viewport.addEventListener('pointerdown',event=>{if(event.pointerType==='touch'||event.target===viewport){this.dragging=true;schedule();}},{signal});
  window.addEventListener('pointerup',()=>{if(this.dragging){this.dragging=false;schedule();}},{signal});
  window.addEventListener('pointercancel',()=>{if(this.dragging){this.dragging=false;schedule();}},{signal});
  viewport.addEventListener('scroll',()=>{if(this.interacting&&!this.dragging)schedule();},{passive:true,signal});
  viewport.addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))schedule();},{signal});
 }
 reset(){clearTimeout(this.timer);this.interacting=false;this.dragging=false;this.listeners?.abort();this.listeners=undefined;}
}
