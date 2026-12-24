const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const HASH=/^[0-9a-f]{64}$/;
const APP='resources/app/package.json';
const VERSION=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const ROOT_DOCS=new Set(['README.md','README.en.md','CHANGELOG.md','LICENSE']);
function safeName(p){
 if(typeof p!=='string'||!p||p.includes('\\')||p.includes(':')||p.startsWith('/')||p.split('/').some(x=>!x||x==='.'||x==='..'||/[<>:"|?*\x00-\x1f]|[. ]$/.test(x)||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x)))throw Error('Invalid release path: '+p);
 return p;
}
function fileAt(root,name){return path.join(root,...safeName(name).split('/'))}
function ordinary(p){const s=fs.lstatSync(p);if(s.isSymbolicLink())throw Error('Symlink/reparse point: '+p);return s}
function rootDir(p){const r=path.resolve(p);if(!ordinary(r).isDirectory())throw Error('Not a directory: '+r);return r}
const hashBuffer=Buffer.allocUnsafe(1024*1024);
function sha(file){if(!ordinary(file).isFile())throw Error('Not a regular file: '+file);const hash=crypto.createHash('sha256'),fd=fs.openSync(file,'r'),buffer=hashBuffer;try{for(let n;(n=fs.readSync(fd,buffer,0,buffer.length,null))>0;)hash.update(buffer.subarray(0,n));return hash.digest('hex')}finally{fs.closeSync(fd)}}
function inventory(root,{installed=false,transaction=false}={}){
 root=rootDir(root);const results=Object.create(null),seen=new Set();
 function walk(dir,prefix=''){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   if(!prefix&&transaction&&entry.name==='.yorushika-update')continue;
   if(!prefix&&installed&&/^unins\d+\.(exe|dat|msg)$/i.test(entry.name))continue;
   const name=safeName(prefix+entry.name),file=fileAt(root,name);
   const k=name.toLowerCase();if(seen.has(k))throw Error('Case collision: '+name);seen.add(k);
   const stat=ordinary(file);
   if(stat.isDirectory())walk(file,name+'/');
   else if(stat.isFile())results[name]={sha256:sha(file),size:stat.size};
   else throw Error('Unexpected file: '+name);
  }
 }
 walk(root);return Object.fromEntries(Object.entries(results).sort(([a],[b])=>a.localeCompare(b,'en')));
}
function releaseVersion(root){const v=JSON.parse(fs.readFileSync(fileAt(root,APP),'utf8'));if(v.name!=='yorushika-player'||!VERSION.test(v.version))throw Error('Invalid Yorushika release');return v.version}
function isUpgrade(from,to){
 if(!VERSION.test(from)||!VERSION.test(to)||from===to)return false;
 const [a,...ap]=from.split('-'),[b,...bp]=to.split('-');
 const ac=a.split('.').map(Number),bc=b.split('.').map(Number);
 for(let i=0;i<3;i++)if(ac[i]!==bc[i])return bc[i]>ac[i];
 if(!ap.length)return false;if(!bp.length)return true;
 const x=ap.join('-').split('.'),y=bp.join('-').split('.');
 for(let i=0;i<Math.max(x.length,y.length);i++){
  if(x[i]===y[i])continue;if(x[i]===undefined)return true;if(y[i]===undefined)return false;
  const xn=/^\d+$/.test(x[i]),yn=/^\d+$/.test(y[i]);
  if(xn&&yn)return Number(y[i])>Number(x[i]);if(xn!==yn)return xn;
  return y[i]>x[i];
 }return false;
}
function caseRenames(oldFiles,newFiles){
 const old=new Map(Object.keys(oldFiles).map(n=>[n.toLowerCase(),n]));
 return Object.keys(newFiles).filter(n=>old.has(n.toLowerCase())&&old.get(n.toLowerCase())!==n);
}
function canPatch(name){return name.startsWith('resources/app/')||ROOT_DOCS.has(name)}
function delta(oldFiles,newFiles){
 const names=[...new Set([...Object.keys(oldFiles),...Object.keys(newFiles)])].sort();
 return names.filter(name=>oldFiles[name]?.sha256!==newFiles[name]?.sha256).map(name=>({name,before:oldFiles[name]??null,after:newFiles[name]??null}));
}
function validateInventory(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid inventory');const seen=new Set();for(const [name,s] of Object.entries(value)){safeName(name);if(seen.has(name.toLowerCase()))throw Error('Case collision');seen.add(name.toLowerCase());if(!s||!HASH.test(s.sha256)||!Number.isSafeInteger(s.size)||s.size<0)throw Error('Invalid file record');}if(!Object.hasOwn(value,APP)||!Object.hasOwn(value,'Yorushika.exe'))throw Error('Not a complete Windows release');}
function equalEntry(a,b){return a?.sha256===b?.sha256&&a?.size===b?.size}
function compareInventory(actual,expected){const names=new Set([...Object.keys(actual),...Object.keys(expected)]);for(const n of names){if(!equalEntry(actual[n],expected[n]))throw Error('Installed files differ; use full installer: '+n);}}
module.exports={APP,VERSION,rootDir,safeName,fileAt,sha,inventory,releaseVersion,canPatch,isUpgrade,caseRenames,delta,validateInventory,compareInventory,equalEntry};
