import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleFirstGuide} from '../dist/browser/desktop/shell/first-guide.js';

test('首次引导在开场结束后调度，仅在完成或跳过时确认', async () => {
  let scheduled,done,completed=0;
  await scheduleFirstGuide({demo:false,pending:async()=>true,complete:async()=>{completed++;},show:(persist,callback)=>{assert.equal(persist,true);done=callback;},schedule:(f,delay)=>{assert.equal(delay,1800);scheduled=f;}});
  assert.equal(completed,0);scheduled();assert.equal(completed,0);done();await Promise.resolve();assert.equal(completed,1);
});
test('老用户不会弹出引导，录屏演示不修改引导状态', async () => {
  let scheduled=0, shown=0,checked=0;
  const opts={demo:false,pending:async()=>{checked++;return false;},complete:async()=>{throw Error('unexpected');},show:p=>{assert.equal(p,false);shown++;},schedule:f=>{scheduled++;f();}};
  await scheduleFirstGuide(opts);assert.equal(scheduled,0);
  await scheduleFirstGuide({...opts,demo:true});assert.equal(shown,1);assert.equal(checked,1);
});
