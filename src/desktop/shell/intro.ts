import {createIntroWordmark} from './intro-wordmark.js';
import {playClockOutro} from './clock-outro.js';
import {t} from '../localization/i18n.js';
/** 为 451 主题开场动画挂载轻量烈焰火星与上升火舌 Canvas，退出时自动释放。 */
function mountIntroFire451(overlay:HTMLElement,reduced:boolean){
 if(reduced)return ()=>{};
 const canvas=document.createElement('canvas');canvas.className='intro-fire451-canvas';canvas.setAttribute('aria-hidden','true');
 overlay.prepend(canvas);
 const ctx=canvas.getContext('2d');if(!ctx)return ()=>{canvas.remove();};
 let W=0,H=0,dpr=Math.min(2,window.devicePixelRatio||1),raf=0,active=true;
 const resize=()=>{const r=overlay.getBoundingClientRect();dpr=Math.min(2,window.devicePixelRatio||1);W=canvas.width=Math.max(1,Math.floor(r.width*dpr));H=canvas.height=Math.max(1,Math.floor(r.height*dpr));};
 resize();
 const sparks=Array.from({length:75},()=>({
  x:Math.random()*W,y:H*(0.55+Math.random()*0.55),vx:(Math.random()-0.5)*1.4*dpr,vy:-(1.4+Math.random()*3.2)*dpr,
  size:(1.2+Math.random()*2.6)*dpr,alpha:0.4+Math.random()*0.6,phase:Math.random()*Math.PI*2,isFlame:Math.random()<0.22
 }));
 const draw=(t:number)=>{
  if(!active||!canvas.isConnected)return;
  ctx.clearRect(0,0,W,H);
  const flaring=overlay.classList.contains('clock-reveal');
  const boost=flaring?2.2:1;
  // 底部炙热火光底晕
  const glow=ctx.createRadialGradient(W*0.5,H*1.02,0,W*0.5,H*0.85,W*0.62);
  glow.addColorStop(0,`rgba(235,54,28,${flaring?0.48:0.26})`);
  glow.addColorStop(0.5,`rgba(180,18,22,${flaring?0.22:0.11})`);
  glow.addColorStop(1,'rgba(120,0,12,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const s of sparks){
   s.phase+=0.08;s.x+=s.vx+Math.sin(s.phase)*0.9*dpr;s.y+=s.vy*boost;
   if(s.y<-40*dpr){s.y=H+Math.random()*40*dpr;s.x=W*(0.15+Math.random()*0.7);}
   const hFade=Math.max(0,Math.min(1,s.y/(H*0.82)));
   const a=s.alpha*hFade*(flaring?1.2:0.9);
   if(s.isFlame){
    const r=s.size*(flaring?12:8);
    const g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,r);
    g.addColorStop(0,`rgba(255,240,185,${a*0.55})`);g.addColorStop(0.4,`rgba(255,112,28,${a*0.36})`);g.addColorStop(1,'rgba(200,18,24,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,r,0,Math.PI*2);ctx.fill();
   }else{
    const r=s.size*2.8;
    const g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,r);
    g.addColorStop(0,`rgba(255,248,220,${a})`);g.addColorStop(0.4,`rgba(255,126,34,${a*0.85})`);g.addColorStop(1,'rgba(204,24,30,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,r,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
  raf=requestAnimationFrame(draw);
 };
 raf=requestAnimationFrame(draw);
 return ()=>{active=false;cancelAnimationFrame(raf);canvas.remove();};
}

let introActive=false;
export async function playIntro(force=false){
 if(introActive||document.querySelector('.intro')||(!force&&localStorage.getItem('desktop-intro')==='false'))return false;
 introActive=true;
 const selected=localStorage.getItem('desktop-intro-seconds');
 const duration=(selected==='1'?1:selected==='2'?2:1.5)*1000;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const isFire451=document.documentElement.dataset.theme==='451';
 const overlay=document.createElement('div');overlay.className='intro'+(isFire451?' intro-fire451':'');overlay.tabIndex=-1;overlay.style.setProperty('--intro-duration',duration+'ms');overlay.classList.toggle('intro-reduced',reduced);overlay.setAttribute('aria-label',t('夜鹿启动动画'));
 const headerCover=document.createElement('div');headerCover.className='intro-header-cover';headerCover.setAttribute('aria-hidden','true');
 // 启动页跳过提示：采用无框淡入文字样式，避免首帧出现生硬的按钮边框与焦点圈
 const skip=document.createElement('button');skip.type='button';skip.className='intro-skip';skip.setAttribute('aria-label',t('跳过'));
 const skipLabel=document.createElement('span');skipLabel.className='intro-skip-label';skipLabel.textContent=t('跳过');
 const skipKey=document.createElement('span');skipKey.className='intro-skip-key';skipKey.setAttribute('aria-hidden','true');skipKey.textContent='ESC';
 skip.append(skipLabel,skipKey);overlay.append(skip);document.body.append(overlay);
 const prior=document.activeElement as HTMLElement|null;
 const surfaces=Array.from(document.body.children).filter(el=>el!==overlay&&el instanceof HTMLElement) as HTMLElement[];
 const previous=surfaces.map(el=>el.inert);surfaces.forEach(el=>el.inert=true);
 let restored=false;const restoreInteraction=()=>{if(restored)return;restored=true;surfaces.forEach((el,i)=>el.inert=previous[i]);};
 document.body.append(headerCover);
 let stopFire451=isFire451?mountIntroFire451(overlay,reduced):()=>{};
 let closed=false;let closing:Promise<void>|undefined;const close=()=>closing??=(async()=>{closed=true;stopFire451();overlay.dispatchEvent(new Event('intro-close'));document.removeEventListener('keydown',escape);overlay.remove();restoreInteraction();prior?.focus();try{await window.appearance.setIntro(false);}finally{headerCover.remove();introActive=false;}})();
 const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')void close();};document.addEventListener('keydown',escape);skip.onclick=()=>void close();overlay.focus({preventScroll:true});
 try{
  await window.appearance.setIntro(true);if(closed)return true;
  const namespace='http://www.w3.org/2000/svg';
  let svg:Element|null=null;
  try{
   const response=await fetch('../renderer/yorushika-official-mark.svg');
   if(response.ok){
    const parsed=new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement;
    if(parsed.querySelector('[id="パス_18"]'))svg=parsed;
   }
  }catch{/* 干净仓库/打包环境未包含外部 SVG 时，回退复用 index.html 内置的同源官方眼睛时钟路径 */}
  if(!svg){
   const inlineMark=document.querySelector('svg.official-mark');
   if(!inlineMark)throw new Error('启动标志加载失败');
   const rebuilt=document.createElementNS(namespace,'svg');
   rebuilt.setAttribute('viewBox',inlineMark.getAttribute('viewBox')||'0 0 206.27 138.26');
   for(const pathId of ['パス_15','パス_16','パス_17','パス_18']){
    const node=inlineMark.querySelector(`[id="${pathId}"]`);
    if(node)rebuilt.append(node.cloneNode(true));
   }
   svg=rebuilt;
  }
  // 让官方眼睛时钟标志继承当前主题文字色（--text），适配浅色与深色主题
  svg.setAttribute('fill','currentColor');
  if(closed)return true;const hand=svg.querySelector('[id="パス_18"]')!;
  const defs=document.createElementNS(namespace,'defs');svg.prepend(defs);
  const ring=document.createElementNS(namespace,'g');ring.classList.add('intro-ring');ring.append(svg.querySelector('[id="パス_15"]')!);svg.append(ring);
  const eyes=document.createElementNS(namespace,'g');eyes.classList.add('intro-eyes');eyes.append(svg.querySelector('[id="パス_16"]')!,svg.querySelector('[id="パス_17"]')!);svg.append(eyes);
  // The hands meet at the narrow waist, below the circle's geometric centre.
  const splitY=80;
  for(const [name,y,height,rotation] of [['minute',0,splitY,360],['hour',splitY,138.26-splitY,30]] as const){
   const clip=document.createElementNS(namespace,'clipPath');clip.id=`intro-${name}`;const rect=document.createElementNS(namespace,'rect');rect.setAttribute('x','0');rect.setAttribute('y',String(y));rect.setAttribute('width','206.27');rect.setAttribute('height',String(height));clip.append(rect);defs.append(clip);
   const group=document.createElementNS(namespace,'g');group.classList.add('intro-hand','intro-'+name);group.style.setProperty('--start-angle',`-${rotation}deg`);const copy=hand.cloneNode(true) as Element;copy.removeAttribute('id');copy.setAttribute('clip-path',`url(#intro-${name})`);group.append(copy);svg.append(group);
  }
  hand.remove();
  overlay.prepend(svg);overlay.append(createIntroWordmark(duration,reduced));
  // Both hands move clockwise with a shared timeline and a 12:1 angular-speed ratio.
  // The minute hand completes one turn while the hour hand advances one twelfth of a turn.
  overlay.classList.add('intro-running');
  await new Promise<void>(resolve=>{
   const timer=setTimeout(resolve,duration);
   overlay.addEventListener('intro-close',()=>{clearTimeout(timer);resolve();},{once:true});
  });
  if(!closed&&!reduced){
   // Restore the native caption area before the themed header slides into view.
   await window.appearance.setIntro(false);
   if(!closed)await playClockOutro(overlay,headerCover,restoreInteraction);
  }
 }catch(error){console.error('启动动画未完成',error);}finally{await close();}
 return true;
}
