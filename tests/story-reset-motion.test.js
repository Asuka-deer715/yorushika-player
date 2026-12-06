import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(reduced){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/desktop/story/story-reset-motion.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,matchMedia:()=>({matches:reduced})});return exports.scatterStoryCards;}
test('重置卡片错峰飞散并等待所有动画完成，取消动画仍可收尾',async()=>{let finish;const pending=new Promise(resolve=>finish=resolve);const calls=[];const nodes=[0,1].map(i=>({animate:(frames,options)=>{calls.push({frames,options});return {finished:i?Promise.reject(Error('cancelled')):pending};}}));let done=false;const result=load(false)({querySelectorAll:()=>nodes}).then(()=>done=true);await Promise.resolve();assert.equal(done,false);assert.equal(calls.length,2);assert.ok(calls[1].options.delay>calls[0].options.delay);assert.equal(calls[0].frames.at(-1).opacity,0);finish();await result;assert.equal(done,true);});
test('减少动态效果时跳过飞散动画',async()=>{await load(true)({querySelectorAll:()=>{throw Error('must not animate');}});});
