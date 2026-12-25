import test from 'node:test';
import assert from 'node:assert/strict';
import pkg from '../src/main/window/lyrics-hover.cjs';
test('从歌词底部或侧面进窗口就激活工具栏，移出或隐藏清除',()=>{
 let point={x:0,y:0},tick,cleared=0,visible=true,destroyed=false;
 const states=[];
 const w={isDestroyed:()=>destroyed,isVisible:()=>visible,getContentBounds:()=>({x:-760,y:40,width:760,height:150})};
 const hover=pkg.createLyricsHover(w,{getCursorScreenPoint:()=>point},v=>states.push(v),fn=>(tick=fn,{unref(){}}),()=>cleared++);
 hover.start();point={x:-759,y:188};tick();tick();
 point={x:-382,y:90};tick();
 point={x:-382,y:191};tick();
 point={x:-5,y:120};tick();
 visible=false;hover.stop();hover.stop();assert.equal(cleared,1);
 visible=true;hover.start();destroyed=true;hover.stop();
 assert.deepEqual(states,[true,false,true,false,true,false]);
});
