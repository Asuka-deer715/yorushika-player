import type {Player} from './player.js';
import type {RainParams} from '../../shared/theme-pack.js';

/** A quiet, layered city in the rain for the 雨とカプチーノ theme. */
export function mountRainCity(host:HTMLElement,player:Player|null,params?:RainParams):()=>void{
 if(!params)return()=>{};
 const skyRGB=params.sky.slice(1).match(/../g)!.map(v=>parseInt(v,16)).join(',');
 const canvas=document.createElement('canvas');canvas.className='rain-city-scene';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
 const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return()=>{};}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');let frame=0,elapsed=0,last=0,disposed=false;
 let seed=1776;let lastPaint=0;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 // Contiguous buildings make a continuous silhouette, with deliberate variation in roofs.
 const city=(count:number)=>{let x=0;const buildings=Array.from({length:count},(_,i)=>{const width=55+random()*90;const building={x,width,height:45+random()*95,roof:Math.floor(random()*4),tower:i===5||i===20,windows:random()>.48};x+=width;return building;});return {buildings,width:x};};
 const far=city(26),near=city(26);
 const rain=Array.from({length:params.drops},()=>({x:random(),y:random(),length:12+random()*64,speed:.45+random()*.55,alpha:.11+random()*.45,width:random()>.92?1.1:.65}));
 const draw=(now:number)=>{
  if(disposed)return;
  if(document.hidden){last=0;frame=requestAnimationFrame(draw);return;}
  if(now-lastPaint<33){frame=requestAnimationFrame(draw);return;}lastPaint=now;
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const dt=last&&!player?.media.paused&&!document.hidden&&!reduce.matches?Math.min((now-last)/1000,.05):0;last=now;elapsed+=dt;
  ctx.fillStyle=params.sky;ctx.fillRect(0,0,w,h);
  const skyline=(layer:typeof far,back:boolean)=>{
   const scale=Math.max(.7,Math.min(1.3,h/720));const total=layer.width*scale;const ground=h+(back?-h*.055:0);const offset=(elapsed*(back?params.farSpeed:params.nearSpeed))%total;
   ctx.fillStyle=back?params.far:params.near;
   for(let repeat=-1;repeat<Math.ceil(w/total)+1;repeat++)for(const building of layer.buildings){
    const x=repeat*total-offset+building.x*scale,bw=building.width*scale,bh=building.height*scale*(back?.68:1);if(x>w||x+bw<0)continue;
    const top=ground-bh;ctx.beginPath();ctx.moveTo(x,ground);ctx.lineTo(x,top);
    if(building.roof===0){ctx.lineTo(x+bw*.54,top-11*scale);ctx.lineTo(x+bw,top-3*scale);}
    else if(building.roof===1){ctx.lineTo(x+bw*.36,top-8*scale);ctx.lineTo(x+bw*.6,top+3*scale);ctx.lineTo(x+bw,top-4*scale);}
    else if(building.roof===2){ctx.lineTo(x+bw*.2,top-3*scale);ctx.lineTo(x+bw*.2,top-12*scale);ctx.lineTo(x+bw*.7,top-12*scale);ctx.lineTo(x+bw*.7,top);ctx.lineTo(x+bw,top);}
    else ctx.lineTo(x+bw,top+5*scale);
    ctx.lineTo(x+bw,ground);ctx.closePath();ctx.fill();
    if(building.tower&&!back){ctx.beginPath();ctx.moveTo(x+bw*.32,top);ctx.lineTo(x+bw*.38,top-24*scale);ctx.lineTo(x+bw*.47,top-24*scale);ctx.lineTo(x+bw*.52,top-75*scale);ctx.lineTo(x+bw*.59,top-24*scale);ctx.lineTo(x+bw*.67,top-24*scale);ctx.lineTo(x+bw*.73,top);ctx.fill();}
    if(building.windows&&!back){ctx.save();ctx.globalAlpha=.26;ctx.fillStyle='#d3dbd6';for(let yy=top+17*scale;yy<ground-8*scale;yy+=19*scale)for(let xx=x+bw*.32;xx<x+bw*.8;xx+=17*scale)ctx.fillRect(xx,yy,2*scale,6*scale);ctx.restore();}
   }
  };
  skyline(far,true);skyline(near,false);
  // A soft veil behind the text retains the distant skyline while improving legibility.
  const veil=ctx.createLinearGradient(w*.48,0,w,0);veil.addColorStop(0,'rgba('+skyRGB+',0)');veil.addColorStop(.25,'rgba('+skyRGB+',.15)');veil.addColorStop(1,'rgba('+skyRGB+',.15)');ctx.fillStyle=veil;ctx.fillRect(w*.48,0,w*.52,h);
  for(const drop of rain){const x=drop.x*w,y=((drop.y*h+elapsed*drop.speed*params.rainSpeed)%(h+drop.length))-drop.length;ctx.lineWidth=drop.width;ctx.strokeStyle=`rgba(255,255,255,${drop.alpha})`;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+drop.length);ctx.stroke();}
  frame=requestAnimationFrame(draw);
 };
 frame=requestAnimationFrame(draw);return()=>{disposed=true;cancelAnimationFrame(frame);canvas.remove();};
}
