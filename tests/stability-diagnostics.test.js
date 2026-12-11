import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const {installDiagnostics}=createRequire(import.meta.url)('../src/main/window/diagnostics.cjs');
test('记录卡顿与进程退出，拒绝错误和路径等敏感内容',async()=>{
 await mkdir(join(process.cwd(),'.runtime'),{recursive:true});
 const dir=await mkdtemp(join(process.cwd(),'.runtime','diagnostics-test-'));
 try{
  const app=new EventEmitter();app.getVersion=()=> '0.1.5';app.isPackaged=true;
  const proc=new EventEmitter(),contents=new EventEmitter();
  const log=installDiagnostics(app,dir,proc);
  app.emit('web-contents-created',{},contents);contents.emit('unresponsive');contents.emit('responsive');
  contents.emit('render-process-gone',{}, {reason:'crashed',exitCode:3,url:'https://private/?token=secret'});
  proc.emit('unhandledRejection',new Error('secret'));
  await log.flush();const raw=await readFile(log.file,'utf8');
  assert.equal(raw.includes('secret'),false);assert.deepEqual(raw.trim().split('\n').map(x=>JSON.parse(x).event),['startup','renderer_unresponsive','renderer_responsive','renderer_gone','unhandled_rejection']);
 }finally{await rm(dir,{recursive:true,force:true});}
});
