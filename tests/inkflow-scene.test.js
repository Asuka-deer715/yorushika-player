import test from 'node:test';import assert from 'node:assert/strict';
import {relativeInkTop,inkCamera,inkBandColumns} from '../dist/browser/desktop/playback/inkflow-layout.js';
test('墨流视觉坐标不重复累加offsetParent已包含的排偏移',()=>{
 const root={offsetTop:100,getBoundingClientRect:()=>({top:-500})},cell={offsetTop:1900,getBoundingClientRect:()=>({top:1400})};assert.equal(relativeInkTop(cell,root),1900);
});
test('多排长句/跳回首句/前后拖动时落笔格留在遮罩安全范围，目标不累加漂移',()=>{
 let current=0,target=0;
 for(const top of [54,440,880,2500,5000,12000,300,54,700,2500]){
  for(let frame=0;frame<40;frame++){
   const next=inkCamera(current,target,top,top+54,600,frame===0);current=next.current;target=next.target;
   assert.ok(top-current>=59.9||current===0);assert.ok(top+54-current<=528.1);
  }
  const settled=inkCamera(current,target,top,top+54,600);assert.equal(settled.target,target);
 }
});
test('窄视口自适应列数而非固定5列挤出屏幕',()=>{assert.equal(inkBandColumns(210),1);assert.equal(inkBandColumns(450),3);assert.equal(inkBandColumns(1000),5);});

test('首句前/暂停同时间/跨排前进/后退均选出可显现的活动列',async()=>{
 const {inkActiveIndex}=await import('../dist/browser/desktop/playback/inkflow-layout.js');const times=Array.from({length:20},(_,i)=>5+i*5);
 for(const [now,index] of [[0,0],[5,0],[30,5],[30,5],[95,18],[10,1],[0,0]])assert.equal(inkActiveIndex(times,now),index);
 assert.equal(inkActiveIndex([],0),-1);
});

test('墨流尾声结算仅在最后一句落笔并留出余韵或临近/到达曲终时触发',async()=>{
 const {shouldShowInkFinale}=await import('../dist/browser/desktop/playback/inkflow-layout.js');
 const base={hasVerses:true,atLastVerse:true,lastFinished:true,now:180,lastActual:175,lastWriteSpan:2.2,duration:210,ended:false};
 // 非最后一句或未写完不触发
 assert.equal(shouldShowInkFinale({...base,atLastVerse:false}),false);
 assert.equal(shouldShowInkFinale({...base,lastFinished:false}),false);
 // 刚写完未满 1.8s 余韵不抢镜头
 assert.equal(shouldShowInkFinale({...base,now:178.2}),false);
 // 写完并留出余韵后触发横排大字结算
 assert.equal(shouldShowInkFinale({...base,now:179.5}),true);
 // 尾奏极短临近曲终或已播完时触发
 assert.equal(shouldShowInkFinale({...base,now:177.5,duration:179}),true);
 assert.equal(shouldShowInkFinale({...base,lastFinished:false,ended:true}),true);
});
