import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneRecorder } from '../dist/browser/desktop/playback/scene-recorder.js';

test('等待采集时停止会清理迟到的流且不会创建第二次采集', async () => {
  const saved = Object.fromEntries(['window','document','navigator','cancelAnimationFrame'].map(key => [key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  let deliver; let calls=0; let stops=0;
  const capture = new Promise(resolve => { deliver=resolve; });
  const stream={getTracks:()=>[{stop:()=>stops++}]};
  try {
    Object.defineProperty(globalThis,'window',{configurable:true,value:{sceneRecorder:{},innerWidth:800,innerHeight:600,devicePixelRatio:1}});
    Object.defineProperty(globalThis,'document',{configurable:true,value:{body:{dataset:{}}}});
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getDisplayMedia:()=>{calls++;return capture;}}}});
    Object.defineProperty(globalThis,'cancelAnimationFrame',{configurable:true,value:()=>{}});
    const recorder=new SceneRecorder({current:{name:'song'}},()=>{});
    const starting=recorder.start(false,{resolution:'720p',fps:30},null);
    recorder.stop();
    await recorder.start(false,{resolution:'720p',fps:30},null);
    deliver(stream);await starting;
    assert.equal(calls,1);assert.equal(stops,1);assert.equal(recorder.active,false);
  } finally {
    for (const [key,descriptor] of Object.entries(saved)) { if (descriptor) Object.defineProperty(globalThis,key,descriptor); else delete globalThis[key]; }
  }
});
