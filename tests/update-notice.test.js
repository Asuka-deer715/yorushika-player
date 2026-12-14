import test from 'node:test';import assert from 'node:assert/strict';
import {scheduleUpdateNotice} from '../dist/browser/desktop/settings/update-notice.js';
test('发现更新才显示柔和提示，用户点击后才打开设置',async()=>{
 let timer,opened=0;const children=[];
 const element=()=>({setAttribute(){},append(...v){this.children=v},remove(){this.removed=true}});
 globalThis.document={createElement:element,body:{append:v=>children.push(v)}};
 globalThis.window={setTimeout:f=>{timer=f},updates:{check:async()=>({status:'available',version:'0.1.6'})}};
 scheduleUpdateNotice(()=>opened++);assert.equal(children.length,0);timer();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(children.length,1);assert.equal(opened,0);children[0].children[1].onclick();assert.equal(opened,1);assert.equal(children[0].removed,true);
});

test('非 Windows 平台（supported=false）启动时不触发检查更新也不弹窗',async()=>{
 let timer,checked=0;const children=[];
 globalThis.document={createElement:()=>({setAttribute(){},append(){},remove(){}}),body:{append:v=>children.push(v)}};
 globalThis.window={setTimeout:f=>{timer=f},updates:{state:async()=>({status:'idle',currentVersion:'0.1.7',supported:false}),check:async()=>{checked++;return {status:'available',version:'0.1.8'};}}};
 scheduleUpdateNotice(()=>{});timer();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(checked,0);assert.equal(children.length,0);
});
