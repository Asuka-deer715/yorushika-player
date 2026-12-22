const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {VERSION,rootDir,fileAt,sha,inventory,releaseVersion,canPatch,isUpgrade,caseRenames,delta,validateInventory,compareInventory,equalEntry}=require('./win-update-common.cjs');
function ensureClosed(install){
 if(process.platform!=='win32')return;
 const exe=path.join(install,'Yorushika.exe').toLowerCase();
 const text=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $ErrorActionPreference='Stop'; [Diagnostics.Process]::GetProcessesByName('Yorushika') | Where-Object Id -ne "+process.pid+" | ForEach-Object { $_.MainModule.FileName }; exit 0"],{encoding:'utf8',windowsHide:true});
 if(text.split(/\r?\n/).some(p=>p.trim().toLowerCase()===exe))throw Error('Close Yorushika Player before upgrading');
}
function apply(install,bundle,{checkOnly=false}={}){
 install=rootDir(install);bundle=rootDir(bundle);
 if(bundle.toLowerCase()===install.toLowerCase()||bundle.toLowerCase().startsWith(install.toLowerCase()+path.sep))throw Error('Extract update package outside installation');
 const m=JSON.parse(fs.readFileSync(path.join(bundle,'manifest.json'),'utf8'));
 if(m.schema!==1||!isUpgrade(m.from,m.to))throw Error('Invalid update manifest');
 validateInventory(m.oldFiles);validateInventory(m.newFiles);
 const changes=delta(m.oldFiles,m.newFiles);
 if(caseRenames(m.oldFiles,m.newFiles).length||changes.some(c=>!canPatch(c.name)))throw Error('Runtime changes require full installer');
 const transaction=path.join(install,'.yorushika-update');
 if(fs.existsSync(transaction))throw Error('Previous update not finished; retain backup and use recovery or full installer');
 if(releaseVersion(install)!==m.from)throw Error('Wrong installed version; use full installer');
 compareInventory(inventory(install,{installed:true}),m.oldFiles);
 const payload=rootDir(path.join(bundle,'payload'));
 const expectedPayload=Object.fromEntries(changes.filter(c=>c.after).map(c=>[c.name,c.after]));
 compareInventory(inventory(payload),expectedPayload);
 for(const c of changes)if(c.after){const f=fileAt(payload,c.name);if(sha(f)!==c.after.sha256||fs.statSync(f).size!==c.after.size)throw Error('Update file damaged: '+c.name);}
 if(checkOnly)return {mode:'check',from:m.from,to:m.to,changed:changes.length};
 // The player must be closed. Replacing files fails on a locked path; originals are retained until verification.
 ensureClosed(install);
 fs.mkdirSync(transaction);const backup=path.join(transaction,'backup'),staged=path.join(transaction,'staged');
 const originals=[],written=[],createdDirs=[];
 function mkdir(dir){if(fs.existsSync(dir))return;mkdir(path.dirname(dir));fs.mkdirSync(dir);createdDirs.push(dir);}
 function removeEmpty(){for(const dir of createdDirs.reverse())try{fs.rmdirSync(dir)}catch{}}
 try{
  fs.writeFileSync(path.join(transaction,'manifest.json'),JSON.stringify(m));
  for(const c of changes)if(c.after){const f=fileAt(staged,c.name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(fileAt(payload,c.name),f);if(sha(f)!==c.after.sha256)throw Error('Staging verification failed: '+c.name);}
  for(const c of changes){
   const dst=fileAt(install,c.name);
   if(c.before){const b=fileAt(backup,c.name);fs.mkdirSync(path.dirname(b),{recursive:true});fs.renameSync(dst,b);originals.push([b,dst]);}
   if(c.after){mkdir(path.dirname(dst));fs.renameSync(fileAt(staged,c.name),dst);written.push(dst);}
  }
  for(const c of changes){const f=fileAt(install,c.name);if(c.after?sha(f)!==c.after.sha256:fs.existsSync(f))throw Error('Final verification failed: '+c.name);}
  if(releaseVersion(install)!==m.to)throw Error('Target version mismatch');
  compareInventory(inventory(install,{installed:true,transaction:true}),m.newFiles);
 }catch(e){
  const failures=[];
  for(const f of written.reverse())try{fs.unlinkSync(f)}catch(err){failures.push(err.message)}
  for(const [b,dst] of originals.reverse())try{fs.renameSync(b,dst)}catch(err){failures.push(err.message)}
  removeEmpty();
  if(failures.length)throw Error('Rollback incomplete; keep '+transaction+'; '+failures.join('; '));
  fs.rmSync(transaction,{recursive:true,force:true});throw Error('Update cancelled and rolled back: '+e.message);
 }
 let cleanupPending=false;try{fs.rmSync(transaction,{recursive:true,force:true})}catch{cleanupPending=true}
 return {mode:'updated',from:m.from,to:m.to,changed:changes.length,cleanupPending};
}

// Resume only a verified, predictable transaction. Never interpret arbitrary
// files as backup data or use paths outside the validated release inventory.
function recover(install){
 install=rootDir(install);ensureClosed(install);
 const transaction=rootDir(path.join(install,'.yorushika-update'));
 const saved=path.join(transaction,'manifest.json');
 if(!fs.existsSync(saved))throw Error('Recovery manifest missing; retain all backups');
 const m=JSON.parse(fs.readFileSync(saved,'utf8'));
 if(m.schema!==1||!isUpgrade(m.from,m.to))throw Error('Invalid recovery manifest');
 validateInventory(m.oldFiles);validateInventory(m.newFiles);
 const changes=delta(m.oldFiles,m.newFiles);
 if(caseRenames(m.oldFiles,m.newFiles).length||changes.some(c=>!canPatch(c.name)))throw Error('Invalid recovery paths');
 const current=inventory(install,{installed:true,transaction:true});
 let complete=false;try{compareInventory(current,m.newFiles);complete=true;}catch{}
 if(complete){fs.rmSync(transaction,{recursive:true,force:true});return {mode:'finalized',version:m.to};}
 const backup=path.join(transaction,'backup'),backed=fs.existsSync(backup)?inventory(backup):{};
 const changed=new Map(changes.map(c=>[c.name,c]));
 for(const [name,entry] of Object.entries(backed)){
  const c=changed.get(name);if(!c?.before||!equalEntry(c.before,entry))throw Error('Invalid backup: '+name);
 }
 for(const name of new Set([...Object.keys(current),...Object.keys(m.oldFiles),...Object.keys(m.newFiles)])){
  const c=changed.get(name),now=current[name];
  if(!c){if(!equalEntry(now,m.oldFiles[name]))throw Error('Unrelated installed file changed: '+name);continue;}
  if(c.before){if(!equalEntry(now,c.before)&&(!equalEntry(backed[name],c.before)||(now&&!equalEntry(now,c.after))))throw Error('Original file unavailable: '+name);}
  else if(now&&!equalEntry(now,c.after))throw Error('Unexpected new file: '+name);
 }
 for(const c of changes){
  const dst=fileAt(install,c.name),now=current[c.name];
  if(c.before&&!equalEntry(now,c.before)){
   if(now)fs.unlinkSync(dst);
   fs.mkdirSync(path.dirname(dst),{recursive:true});fs.renameSync(fileAt(backup,c.name),dst);
  }else if(!c.before&&now)fs.unlinkSync(dst);
 }
 compareInventory(inventory(install,{installed:true,transaction:true}),m.oldFiles);
 fs.rmSync(transaction,{recursive:true,force:true});return {mode:'rolled-back',version:m.from};
}

if(require.main===module){try{const [install,bundle=__dirname,...flags]=process.argv.slice(2);if(!install)throw Error('Usage: node apply-win-update.cjs <install-dir> [bundle-dir] [--check]');console.log(JSON.stringify(bundle==='--recover'?recover(install):apply(install,bundle,{checkOnly:flags.includes('--check')})));}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={apply,recover};
