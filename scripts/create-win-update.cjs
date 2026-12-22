const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {rootDir,fileAt,inventory,releaseVersion,canPatch,isUpgrade,caseRenames,delta,validateInventory}=require('./win-update-common.cjs');
function generate(base,target,out,{installedBase=false}={}){
 base=rootDir(base);target=rootDir(target);out=path.resolve(out);
 for(const r of [base,target])if(out.toLowerCase()===r.toLowerCase()||out.toLowerCase().startsWith(r.toLowerCase()+path.sep))throw Error('Output must be outside release inputs');
 if(fs.existsSync(out))throw Error('Output already exists');
 const from=releaseVersion(base),to=releaseVersion(target);
 if(!isUpgrade(from,to))throw Error('Target must be a newer release version');
 const oldFiles=inventory(base,{installed:installedBase}),newFiles=inventory(target);
 validateInventory(oldFiles);validateInventory(newFiles);
 const changes=delta(oldFiles,newFiles);
 const nonPatch=changes.filter(c=>!canPatch(c.name));
 const caseChanges=caseRenames(oldFiles,newFiles);
 const result={from,to,fullBytes:Object.values(newFiles).reduce((s,f)=>s+f.size,0),deltaBytes:changes.reduce((s,c)=>s+(c.after?.size??0),0),changed:changes.length};
 if(caseChanges.length)return {...result,mode:'full',reason:'Case-only file rename',nonPatch:caseChanges};
 if(nonPatch.length)return {...result,mode:'full',reason:'Runtime files changed',nonPatch:nonPatch.map(c=>c.name)};
 if(result.deltaBytes>=result.fullBytes*0.7)return {...result,mode:'full',reason:'Delta too large'};
 fs.mkdirSync(out,{recursive:true});
 for(const c of changes)if(c.after){const dst=fileAt(path.join(out,'payload'),c.name);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(fileAt(target,c.name),dst);}
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({schema:1,from,to,oldFiles,newFiles},null,2));
 for(const f of ['win-update-common.cjs','apply-win-update.cjs'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));
 return {...result,mode:'light',directory:out};
}
function archive(directory){
 const zip=path.resolve(directory)+'.zip';
 if(fs.existsSync(zip)||fs.existsSync(zip+'.sha256'))throw Error('ZIP already exists');
 execFileSync(process.platform==='win32'?'tar.exe':'tar',['-a','-cf',zip,'-C',directory,'.'],{stdio:'inherit'});
 const content=fs.readFileSync(zip),digest=crypto.createHash('sha256').update(content).digest('hex');
 fs.writeFileSync(zip+'.sha256',digest+'  '+path.basename(zip)+'\n');
 return {zip,zipBytes:content.length,sha256:digest};
}
if(require.main===module){try{const [base,target,out,...flags]=process.argv.slice(2);if(!base||!target||!out)throw Error('Usage: node scripts/create-win-update.cjs <old-release> <new-release> <output-folder> [--zip] [--installed-base-for-test]');const result=generate(base,target,out,{installedBase:flags.includes('--installed-base-for-test')});if(result.mode==='light'&&flags.includes('--zip'))Object.assign(result,archive(result.directory));console.log(JSON.stringify(result,null,2));}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={generate};
