import {t} from '../localization/i18n.js';
import {mountFanartCanvasLayout} from './fanart-canvas-layout.js';

export function mountFanartDisplay(add:HTMLElement,grid:HTMLElement){
 const stopLayout=mountFanartCanvasLayout(grid);
 const menu=document.createElement('details');menu.className='fanart-display-menu';const summary=document.createElement('summary');summary.textContent=t('更多');const panel=document.createElement('div');panel.className='fanart-display-options';
 const makeToggle=(text:string,checked:boolean,onChange:(value:boolean)=>void)=>{const label=document.createElement('label');const input=document.createElement('input');input.type='checkbox';input.checked=checked;input.onchange=()=>onChange(input.checked);const name=document.createElement('span');name.textContent=t(text);label.append(input,name);panel.append(label);};
 makeToggle('显示作品名',localStorage.getItem('fanart-show-names')==='true',value=>{localStorage.setItem('fanart-show-names',String(value));for(const name of grid.querySelectorAll<HTMLElement>('.fanart-name'))name.hidden=!value;grid.dispatchEvent(new Event('fanart-layout'));});
 let sliding=localStorage.getItem('fanart-horizontal')==='true';let direction=1,carry=0,lastInteraction=0;grid.classList.toggle('fanart-horizontal',sliding);
 const accessibility=()=>{if(sliding){grid.tabIndex=0;grid.setAttribute('aria-label',t('同人图横向画布，可拖动浏览'));}else{grid.removeAttribute('tabindex');grid.removeAttribute('aria-label');}};accessibility();
 makeToggle('横向画布（自动缓慢移动）',sliding,value=>{sliding=value;localStorage.setItem('fanart-horizontal',String(value));grid.classList.toggle('fanart-horizontal',value);grid.scrollLeft=0;direction=1;carry=0;grid.style.removeProperty('--fanart-subpixel');accessibility();grid.dispatchEvent(new Event('fanart-layout'));});
 menu.append(summary,panel);add.after(menu);
 const activity=()=>{lastInteraction=performance.now();carry=0;grid.style.removeProperty('--fanart-subpixel');};grid.addEventListener('pointerdown',activity);grid.addEventListener('touchstart',activity,{passive:true});grid.addEventListener('keydown',activity);
 let drag:{id:number;startX:number;scroll:number;moved:boolean}|undefined;let suppressClick=false;
 grid.addEventListener('pointerdown',event=>{if(!sliding||event.button!==0||event.pointerType==='touch'||grid.scrollWidth<=grid.clientWidth)return;drag={id:event.pointerId,startX:event.clientX,scroll:grid.scrollLeft,moved:false};});
 grid.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;const delta=event.clientX-drag.startX;if(!drag.moved&&Math.abs(delta)>5){drag.moved=true;grid.setPointerCapture(event.pointerId);grid.classList.add('fanart-dragging');}if(drag.moved){grid.scrollLeft=drag.scroll-delta;event.preventDefault();activity();}});
 const finishDrag=()=>{if(drag?.moved){suppressClick=true;setTimeout(()=>{suppressClick=false;},0);}drag=undefined;grid.classList.remove('fanart-dragging');};grid.addEventListener('pointerup',finishDrag);grid.addEventListener('pointercancel',finishDrag);grid.addEventListener('lostpointercapture',finishDrag);
 grid.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopPropagation();suppressClick=false;}},true);
 grid.addEventListener('wheel',event=>{
  activity();
  if(!sliding||Math.abs(event.deltaX)>Math.abs(event.deltaY)||event.deltaY===0)return;
  const max=Math.max(0,grid.scrollWidth-grid.clientWidth);
  // At either end, let the browser scroll the enclosing page normally.
  if(max<=1||(event.deltaY<0&&grid.scrollLeft<=1)||(event.deltaY>0&&grid.scrollLeft>=max-1))return;
  const unit=event.deltaMode===1?16:event.deltaMode===2?grid.clientWidth:1;
  event.preventDefault();grid.scrollLeft+=event.deltaY*unit;
 },{passive:false});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,lastFrame=0;
 const animate=(now:number)=>{
  frame=requestAnimationFrame(animate);
  const elapsed=lastFrame?Math.min(now-lastFrame,50):0;lastFrame=now;
  if(!sliding||motion.matches||document.hidden||!grid.isConnected||!grid.getClientRects().length||grid.matches(':hover')||grid.matches(':focus-within')||now-lastInteraction<2000){if(carry){carry=0;grid.style.removeProperty('--fanart-subpixel');}return;}
  const max=grid.scrollWidth-grid.clientWidth;if(max<=1){carry=0;grid.style.removeProperty('--fanart-subpixel');return;}
  if(grid.scrollLeft>=max-1){direction=-1;carry=0;}else if(grid.scrollLeft<=0&&direction<0){direction=1;carry=0;}
  // Preserve fractional distance between frames; scrollLeft can round to whole pixels.
  carry+=direction*10*elapsed/1000;const delta=Math.trunc(carry);if(delta){grid.scrollLeft+=delta;carry-=delta;}grid.style.setProperty('--fanart-subpixel',`${-carry}px`);
 };
 frame=requestAnimationFrame(animate);
 return ()=>{cancelAnimationFrame(frame);stopLayout();};
}
