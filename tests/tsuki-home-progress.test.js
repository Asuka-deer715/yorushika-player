import test from 'node:test';
import assert from 'node:assert/strict';
import {progressFraction, horizonX, pointerFraction, bookmarkOnTrack, mountTsukiProgress} from '../dist/browser/desktop/home/tsuki-home-progress.js';

test('月光轨道映射：端点不越界，坐标双向对应，无效时长不产生 NaN',()=>{
 for(const width of [320,760,1100]) for(const fraction of [0,.2,.5,1]) {
  const x=horizonX(fraction,width,120);
  assert.ok(x>=0&&x+120<=width);
  assert.ok(Math.abs(pointerFraction(x+60,width,120)-fraction)<1e-9);
 }
 assert.ok(horizonX(.8,1000,120)<horizonX(.2,1000,120),'播放推进必须向左');
 assert.equal(pointerFraction(20,80,120),0);
 for(const duration of [0,-1,NaN,Infinity]) assert.equal(progressFraction(60,duration),0);
 assert.equal(progressFraction(600,300),1);
 assert.equal(pointerFraction(-20,500,120),1);
 assert.equal(pointerFraction(900,500,120),0);
 assert.equal(bookmarkOnTrack({id:'qq:123',audioId:'local:a'},'local:a'),true);
 assert.equal(bookmarkOnTrack({id:'qq:123',title:'同名歌曲'},'qq:456'),false);
});

class El extends EventTarget {
 style={}; attrs={}; children=[]; isConnected=true; parentElement=new EventTarget(); captured=null;
 setAttribute(k,v){this.attrs[k]=v;} getBoundingClientRect(){return {left:20,width:this.width??1000};}
 replaceChildren(){this.children=[];} append(x){this.children.push(x);} getAnimations(){return [];}
 setPointerCapture(id){this.captured=id;} hasPointerCapture(id){return this.captured===id;}
 releasePointerCapture(){this.captured=null;}
}
function event(type,props={}){const e=new Event(type,{cancelable:true});Object.assign(e,props);return e;}
function setup(){
 let observerCallback;
 globalThis.window=new EventTarget();globalThis.document=new EventTarget();document.hidden=false;document.createElement=()=>new El();
 globalThis.localStorage={getItem:()=>JSON.stringify([{id:'qq:a',time:50,text:'第一句'},{id:'qq:a',time:120,text:'第二句'},{id:'qq:other',time:30,text:'同名也不混用'}])};
 globalThis.matchMedia=()=>Object.assign(new EventTarget(),{matches:false});
 globalThis.ResizeObserver=class{observe(){}disconnect(){}};
 globalThis.MutationObserver=class{constructor(fn){observerCallback=fn;}observe(){}disconnect(){}};
 globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 const player=Object.assign(new EventTarget(),{current:{id:'qq:a'},media:{duration:200,currentTime:40,paused:true},seeks:[],seek(f){this.seeks.push(f);this.media.currentTime=f*200;}});
 const root=new El(),rail=new El(),girl=new El(),nodes=new El();girl.width=120;
 const selected=[];const controller=mountTsukiProgress(root,rail,girl,nodes,player,item=>selected.push(item));
 return {player,root,rail,girl,nodes,controller,selected,remove:()=>{root.isConnected=false;observerCallback();}};
}

test('地平线拖动逐帧跟手但只松手提交一次；取消不提交；键盘可定位',()=>{
 const x=setup();assert.equal(x.nodes.children.length,2);
 x.rail.dispatchEvent(event('pointerdown',{pointerId:1,button:0,clientX:80}));
 for(const clientX of [200,400,600])x.rail.dispatchEvent(event('pointermove',{pointerId:1,clientX}));
 assert.equal(x.player.seeks.length,0);assert.equal(x.girl.style.transition,'none');
 assert.equal(x.girl.style.transform,'translateX(520px)');
 x.rail.dispatchEvent(event('pointerup',{pointerId:1,clientX:600}));
 assert.equal(x.player.seeks.length,1);assert.equal(x.player.seeks[0],1-520/880);
 x.rail.dispatchEvent(event('pointerdown',{pointerId:2,button:0,clientX:200}));
 x.rail.dispatchEvent(event('pointercancel',{pointerId:2}));assert.equal(x.player.seeks.length,1);
 x.rail.dispatchEvent(event('keydown',{key:'End'}));assert.equal(x.player.seeks.at(-1),1);
 x.rail.dispatchEvent(event('keydown',{key:'Home'}));assert.equal(x.player.seeks.at(-1),0);
 x.remove();x.rail.dispatchEvent(event('keydown',{key:'End'}));assert.equal(x.player.seeks.length,3);
});

test('换句/节点按当前歌曲的秒数 seek，其他曲目与未知时长不借用旧时长',()=>{
 const x=setup();x.controller.jump({id:'qq:other',time:50});assert.deepEqual(x.player.seeks,[]);
 x.nodes.children[1].onclick();assert.equal(x.player.seeks.at(-1),.6);assert.equal(x.selected.at(-1).time,120);
 assert.match(x.girl.style.transition,/750ms/);
 x.player.current={id:'qq:other'};x.player.media.duration=NaN;x.player.dispatchEvent(new Event('change'));
 assert.equal(x.rail.attrs['aria-disabled'],'true');assert.equal(x.nodes.children.length,0);
 x.controller.jump({id:'qq:other',time:90});assert.equal(x.player.seeks.length,1);
 assert.equal(x.girl.style.transform,'translateX(880px)');x.remove();
});

test('入场分镜在1.2秒内结束，人物只有水平位移，低对比题字不被强行提亮',async()=>{
 const {mountTsukiHomeEntrance}=await import('../dist/browser/desktop/home/tsuki-home-entrance.js?timeline');
 const captures=[];const el=()=>({style:{transform:'translateX(330px)'},getBoundingClientRect:()=>({width:1000}),querySelectorAll:()=>[],animate(frames,timing){captures.push({frames,timing});return {finished:Promise.resolve(),cancel(){}};}});
 const title=el(),line=el(),girl=el(),quote=el();girl.getBoundingClientRect=()=>({width:120});
 globalThis.matchMedia=()=>Object.assign(new EventTarget(),{matches:false});
 globalThis.getComputedStyle=()=>({opacity:'.38'});
 globalThis.document={body:{classList:{contains:()=>false}},querySelector:()=>null};
 mountTsukiHomeEntrance({isConnected:true,classList:{add(){},remove(){}},querySelector:s=>({'.tsuki-home-vtitle':title,'.tsuki-horizon-line':line,'.tsuki-home-poster':girl,'.tsuki-home-quote':quote})[s]});
 assert.equal(Math.max(...captures.map(x=>(x.timing.delay??0)+x.timing.duration)),1200);
 assert.equal(captures[0].frames[1].opacity,'.38');
 const movement=captures.find(x=>x.timing.delay===400);
 assert.equal(movement.timing.duration,700);
 assert.deepEqual(movement.frames.map(x=>x.transform),['translateX(880px)','translateX(330px)']);
 assert.equal(captures.find(x=>x.timing.delay===200).frames[0].transform,'scaleX(0)');
 assert.ok(captures.every(x=>x.timing.easing==='cubic-bezier(.22,1,.36,1)'));
});

test('减少动态效果时所有内容立即可见，不安排入场动画',async()=>{
 const {mountTsukiHomeEntrance}=await import('../dist/browser/desktop/home/tsuki-home-entrance.js?reduced');
 let count=0;const el={querySelectorAll:()=>[],animate(){count++;}};
 globalThis.matchMedia=()=>({matches:true});
 mountTsukiHomeEntrance({querySelector:()=>el});assert.equal(count,0);
});

test('题字逐字揭开在500ms内完成，未完成的旧首页不消费新首页入场',async()=>{
 const {mountTsukiHomeEntrance}=await import('../dist/browser/desktop/home/tsuki-home-entrance.js?remount');
 let captures=[];const el=()=>({textContent:'x',style:{transform:'translateX(330px)'},getBoundingClientRect:()=>({width:100}),querySelectorAll:()=>[],animate(frames,timing){captures.push({frames,timing});return {finished:new Promise(()=>{}),cancel(){}};}});
 globalThis.matchMedia=()=>Object.assign(new EventTarget(),{matches:false});globalThis.getComputedStyle=()=>({opacity:'.88'});
 globalThis.document={body:{classList:{contains:()=>false}},querySelector:()=>null};
 const make=()=>{const title=el(),chars=[el(),el(),el()];title.querySelectorAll=()=>chars;return {isConnected:true,classList:{add(){},remove(){}},querySelector:s=>s==='.tsuki-home-vtitle'?title:el()};};
 const first=make();mountTsukiHomeEntrance(first);first.isConnected=false;captures=[];mountTsukiHomeEntrance(make());
 const letters=captures.filter(a=>a.frames[0].clipPath==='inset(0 0 100% 0)');
 assert.equal(letters.length,3);assert.deepEqual(letters.map(a=>a.timing.delay),[0,120,240]);
 assert.ok(letters.every(a=>a.timing.delay+a.timing.duration<=500));
 assert.ok(captures.some(a=>a.timing.delay===700),'新首页仍有台词入场');
});

test('手写滤镜保留SourceAlpha，透明/未加载图片不会变成实色矩形',async()=>{
 const {applyTsukiHandwriting}=await import('../dist/browser/desktop/home/tsuki-handwriting.js');
 const nodes=[];globalThis.document={createElementNS(_ns,tag){const e={tag,style:{},attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v;},append(...items){this.children.push(...items);}};nodes.push(e);return e;}};
 const char={textContent:'让',setAttribute(){},replaceChildren(){}};assert.equal(applyTsukiHandwriting(char),true);
 const mask=nodes.find(n=>n.tag==='feComposite'&&n.attrs.result==='letterInk');
 assert.equal(mask.attrs.in,'ink');assert.equal(mask.attrs.in2,'SourceAlpha');assert.equal(mask.attrs.operator,'in');
 assert.ok(nodes.some(n=>n.tag==='feComposite'&&n.attrs.in2==='letterInk'));
});

test('等待启动遮罩时隐藏入场元素，先装动画再解除隐藏',async()=>{
 const {mountTsukiHomeEntrance}=await import('../dist/browser/desktop/home/tsuki-home-entrance.js?pending');
 let waiting=true,callback;const order=[];const classes=new Set();
 const el={style:{transform:'translateX(120px)'},querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1000}),animate(){order.push('animate');return {finished:new Promise(()=>{}),cancel(){}};}};
 globalThis.matchMedia=()=>Object.assign(new EventTarget(),{matches:false});globalThis.getComputedStyle=()=>({opacity:'.88'});
 globalThis.document={body:{classList:{contains:()=>waiting}},querySelector:()=>null};
 globalThis.MutationObserver=class{constructor(fn){callback=fn;}observe(){}disconnect(){}};
 const root={isConnected:true,classList:{add(c){classes.add(c);},remove(c){order.push('reveal');classes.delete(c);}},querySelector:()=>el};
 mountTsukiHomeEntrance(root);assert.equal(classes.has('is-tsuki-entering'),true);assert.deepEqual(order,[]);
 waiting=false;callback();assert.equal(classes.size,0);assert.equal(order.at(-1),'reveal');assert.ok(order.indexOf('animate')<order.indexOf('reveal'));
});
