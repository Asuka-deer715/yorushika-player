import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {generate}=require('../scripts/create-win-update.cjs');
const {apply,recover}=require('../scripts/apply-win-update.cjs');
const {inventory,compareInventory}=require('../scripts/win-update-common.cjs');
function file(root,name,content){let p=path.join(root,...name.split('/'));fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);}
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'yoru-update-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const base=path.join(root,'base'),target=path.join(root,'target'),install=path.join(root,'installed'),out=path.join(root,'patch');
 for(const [dir,v] of [[base,'0.1.7'],[target,'0.1.8']]){
  file(dir,'Yorushika.exe',Buffer.alloc(100000,1));
  file(dir,'resources/app/package.json',JSON.stringify({name:'yorushika-player',version:v}));
  file(dir,'resources/app/fonts/font.otf',Buffer.alloc(120000,5));
  file(dir,'resources/app/logic.js','logic '+v);
  file(dir,'README.md','README '+v);
 }
 file(base,'resources/app/removed.js','old');
 file(target,'resources/app/new/new.js','new');
 fs.cpSync(base,install,{recursive:true});
 file(install,'unins000.dat','keep');
 file(root,'profile/playlist.json','personal');
 return {root,base,target,install,out};
}
test('light update includes changed files only; actual apply verifies complete target and retains profile and uninstaller',t=>{
 const f=fixture(t),r=generate(f.base,f.target,f.out);
 assert.equal(r.mode,'light');assert.ok(r.deltaBytes<1000);
 assert.equal(fs.existsSync(path.join(f.out,'payload/resources/app/fonts/font.otf')),false);
 assert.equal(apply(f.install,f.out,{checkOnly:true}).mode,'check');
 assert.equal(apply(f.install,f.out).mode,'updated');
 compareInventory(inventory(f.install,{installed:true}),inventory(f.target));
 assert.equal(fs.readFileSync(path.join(f.root,'profile/playlist.json'),'utf8'),'personal');
 assert.equal(fs.readFileSync(path.join(f.install,'unins000.dat'),'utf8'),'keep');
 assert.throws(()=>apply(f.install,f.out),/Wrong installed version/);
});
test('runtime change selects full; no unsafe partial bundle',t=>{
 const f=fixture(t);file(f.target,'Yorushika.exe','different runtime');assert.equal(generate(f.base,f.target,f.out).mode,'full');assert.equal(fs.existsSync(f.out),false);
});
test('modified baseline and corrupted payload fail before replacing any files',t=>{
 const f=fixture(t);generate(f.base,f.target,f.out);
 file(f.install,'resources/app/logic.js','modified');assert.throws(()=>apply(f.install,f.out),/Installed files differ/);
 file(f.install,'resources/app/logic.js','logic 0.1.7');file(f.out,'payload/resources/app/logic.js','bad payload');
 assert.throws(()=>apply(f.install,f.out),/Installed files differ|damaged/);
 assert.equal(fs.existsSync(path.join(f.install,'.yorushika-update')),false);
});
test('file replacement failure restores original release, deletes added entries and leaves user records alone',t=>{
 const f=fixture(t);generate(f.base,f.target,f.out);
 const rename=fs.renameSync;
 let failed=false;
 fs.renameSync=(src,dst)=>{if(!failed&&String(src).includes(path.join('.yorushika-update','staged'))&&String(dst).endsWith('package.json')){failed=true;throw Error('injected write failure')}return rename(src,dst)};
 try{assert.throws(()=>apply(f.install,f.out),/rolled back: injected write failure/)}finally{fs.renameSync=rename}
 assert.ok(failed);compareInventory(inventory(f.install,{installed:true}),inventory(f.base));assert.equal(fs.existsSync(path.join(f.install,'.yorushika-update')),false);
});
test('malicious manifest traversal rejected',t=>{
 const f=fixture(t);generate(f.base,f.target,f.out);const p=path.join(f.out,'manifest.json'),m=JSON.parse(fs.readFileSync(p,'utf8'));
 m.newFiles['../profile/playlist.json']={size:0,sha256:'a'.repeat(64)};fs.writeFileSync(p,JSON.stringify(m));
 assert.throws(()=>apply(f.install,f.out),/Invalid release path/);
});
test('interrupted replacement is recoverable from validated backup without losing original version',t=>{
 const f=fixture(t);generate(f.base,f.target,f.out);
 const tx=path.join(f.install,'.yorushika-update'),b=path.join(tx,'backup/resources/app/logic.js'),dst=path.join(f.install,'resources/app/logic.js');
 fs.mkdirSync(path.dirname(b),{recursive:true});fs.copyFileSync(path.join(f.out,'manifest.json'),path.join(tx,'manifest.json'));
 fs.renameSync(dst,b);fs.copyFileSync(path.join(f.out,'payload/resources/app/logic.js'),dst);
 const newFile=path.join(f.install,'resources/app/new/new.js');fs.mkdirSync(path.dirname(newFile),{recursive:true});fs.copyFileSync(path.join(f.out,'payload/resources/app/new/new.js'),newFile);
 assert.throws(()=>apply(f.install,f.out),/Previous update not finished/);
 assert.equal(recover(f.install).mode,'rolled-back');compareInventory(inventory(f.install,{installed:true}),inventory(f.base));
});

test('downgrades and case-only renames require full installation or rejection',t=>{
 const f=fixture(t);
 assert.throws(()=>generate(f.target,f.base,f.out),/newer release/);
 fs.renameSync(path.join(f.target,'resources/app/logic.js'),path.join(f.target,'resources/app/Logic.js'));
 assert.equal(generate(f.base,f.target,f.out).mode,'full');
});
