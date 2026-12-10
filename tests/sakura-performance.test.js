import test from 'node:test';import assert from 'node:assert/strict';
import {mountSakuraPreview} from '../dist/browser/desktop/playback/sakura-preview.js';
test('樱色高分屏像素预算/尺寸缓存，暂停隐藏停止GPU循环，恢复与销毁无泄漏',async()=>{
 const keys=['document','ResizeObserver','requestAnimationFrame','cancelAnimationFrame','fetch','matchMedia','devicePixelRatio'];const old=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let reads=0,clears=0,disconnected=false,removed=false;const raf=new Map();let next=0,resize;
 const gl=new Proxy({}, {get:(_,key)=>typeof key==='string'&&key===key.toUpperCase()?1:(...args)=>{if(String(key).startsWith('create'))return {};if(key==='getShaderParameter'||key==='getProgramParameter')return true;if(key==='getUniformLocation')return {};if(key==='getExtension')return {loseContext(){}};if(key==='clear')clears++;return 0;}});
 const canvas={width:0,height:0,isConnected:true,setAttribute(){},getContext:()=>gl,remove(){removed=true},get clientWidth(){reads++;return 3840},get clientHeight(){reads++;return 2160}};
 const doc=new EventTarget();Object.assign(doc,{hidden:false,documentElement:{dataset:{theme:'haru-hisagi'}},createElement:()=>canvas});
 Object.assign(globalThis,{document:doc,devicePixelRatio:2,matchMedia:()=>({matches:false}),ResizeObserver:class{constructor(cb){resize=cb}observe(){}disconnect(){disconnected=true}},requestAnimationFrame:cb=>{raf.set(++next,cb);return next},cancelAnimationFrame:id=>raf.delete(id),fetch:async()=>({ok:true,json:async()=>[{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],outline:[0,1,2]}]})});
 const player=new EventTarget();player.media={paused:false};const host={append(){},querySelector:()=>null};
 const step=time=>{const frames=[...raf.values()];raf.clear();frames.forEach(cb=>cb(time));};
 try{
  const stop=mountSakuraPreview(host,player);await new Promise(r=>setImmediate(r));step(1);assert.ok(canvas.width*canvas.height<1510000);assert.equal(reads,2);
  const baseline=clears;for(let i=1;i<=144;i++)step(1+i*1000/144);assert.ok(clears-baseline<350);assert.equal(reads,2);
  player.media.paused=true;player.dispatchEvent(new Event('change'));step(1100);assert.equal(raf.size,0);const paused=clears;step(1200);assert.equal(clears,paused);
  player.media.paused=false;player.dispatchEvent(new Event('change'));step(1300);assert.equal(raf.size,1);doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));step(1400);assert.equal(raf.size,0);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));resize();step(1500);assert.equal(reads,4);assert.equal(raf.size,1);
  stop();assert.equal(raf.size,0);assert.ok(disconnected&&removed);
 }finally{Object.assign(globalThis,old);}
});
