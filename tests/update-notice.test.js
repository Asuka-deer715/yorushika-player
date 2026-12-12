import test from 'node:test';import assert from 'node:assert/strict';
import {scheduleUpdateNotice} from '../dist/browser/desktop/settings/update-notice.js';
test('发现更新才显示柔和提示，用户点击后才打开设置',async t=>{
 const storage=globalThis.localStorage;
 globalThis.localStorage={getItem:()=>null};
 t.after(()=>{globalThis.localStorage=storage});
 let timer,opened=0;const children=[];
 const element=()=>({setAttribute(){},append(...v){this.children=v},remove(){this.removed=true}});
 globalThis.document={createElement:element,body:{append:v=>children.push(v)}};
 globalThis.window={setTimeout:f=>{timer=f},updates:{check:async()=>({status:'available',version:'0.1.6'})}};
 scheduleUpdateNotice(()=>opened++);assert.equal(children.length,0);timer();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(children.length,1);assert.equal(opened,0);children[0].children[1].onclick();assert.equal(opened,1);assert.equal(children[0].removed,true);
});
