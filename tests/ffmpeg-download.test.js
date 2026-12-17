import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import installer from '../src/main/video-tool/ffmpeg-download.cjs';

const { createFfmpegInstaller, supportsDownload, build } = installer;
const bytes = Buffer.from('test archive only');
const fixture = { ...build, bytes:bytes.length, sha256:createHash('sha256').update(bytes).digest('hex') };
const response = (body=bytes) => new Response(body, {headers:{'content-length':String(bytes.length)}});
const scratch = async t => {
 const root=await mkdtemp(path.join(tmpdir(),'yoru-ffmpeg-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 return root;
};

test('install only pinned HTTPS, then extract exact members and activate an isolated checked executable',async t=>{
 const dataRoot=await scratch(t), extracted=[], seen=[];
 const run=createFfmpegInstaller({dataRoot,supported:true,manifest:fixture,
  fetchImpl:async (url,opts)=>{assert.equal(url,build.url);assert.equal(opts.redirect,'error');return response();},
  extractImpl:async (archive,member,destination)=>{assert.deepEqual(await readFile(archive),bytes);extracted.push(member);await writeFile(destination,member);},
  verifyImpl:async exe=>assert.equal(await readFile(exe,'utf8'),build.executable)});
 const target=await run({onProgress:p=>seen.push(p.phase),activate:async p=>p});
 assert.deepEqual(extracted,[build.executable,build.license]);
 assert.deepEqual(seen,['download','download','verify','activate']);
 assert.equal(path.basename(target),'ffmpeg.exe');
 assert.equal(await readFile(path.join(path.dirname(target),'LICENSE.txt'),'utf8'),build.license);
 const dirs=await readdir(path.join(dataRoot,'video-components'));
 assert.deepEqual(dirs,[path.basename(path.dirname(target))]);
});

test('bad archive, activation refusal, cancellation and unsupported platform cannot leave an installed tool',async t=>{
 for(const outcome of ['bad hash','bad size','activation','cancel','unsupported']){
  const dataRoot=await scratch(t);
  const controller=new AbortController();
  const run=createFfmpegInstaller({dataRoot,supported:outcome!=='unsupported',manifest:fixture,
   fetchImpl:async()=>outcome==='bad hash'?response(Buffer.alloc(bytes.length)):
      outcome==='bad size'?response(Buffer.alloc(bytes.length+1)):response(),
   extractImpl:async (_archive,_member,output)=>{assert.ok(!outcome.startsWith('bad'));await writeFile(output,'fixture');},
   verifyImpl:async()=>{if(outcome==='cancel')controller.abort();}});
  await assert.rejects(run({signal:controller.signal,activate:async()=>{assert.equal(outcome,'activation');throw Error('selection not saved');}}));
  const dirs=await readdir(path.join(dataRoot,'video-components')).catch(err=>err.code==='ENOENT'?[]:Promise.reject(err));
  assert.deepEqual(dirs,[],outcome);
 }
 assert.equal(supportsDownload('win32','x64'),true);
 assert.equal(supportsDownload('win32','arm64'),false);
 assert.equal(supportsDownload('linux','x64'),false);
});
