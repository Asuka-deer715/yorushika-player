'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const M=1048576, itemLimit=2*M, packLimit=24*M, totalLimit=48*M, countLimit=64;
const idOk=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const titleOk=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[\x00-\x1f\x7f]/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
function isStaticWebP(b){
 if(b.length<26||b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,12)!=='WEBP')return false;
 let w=0,h=0,canvas,alpha=false;
 for(let p=12;p<b.length;){
  if(p+8>b.length||w)return false;
  const type=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4),i=p+8;
  if(i+n+(n&1)>b.length)return false;
  if(type==='VP8X'&&p===12&&n===10&&!(b[i]&~0x10)&&!b.readUIntLE(i+1,3))canvas=[1+b.readUIntLE(i+4,3),1+b.readUIntLE(i+7,3)];
  else if(type==='ALPH'&&canvas&&!alpha&&n)alpha=true;
  else if(type==='VP8 '&&n>=10&&!(b[i]&1)&&b.readUIntLE(i+3,3)===0x2a019d){w=b.readUInt16LE(i+6)&0x3fff;h=b.readUInt16LE(i+8)&0x3fff;}
  else if(type==='VP8L'&&!alpha&&n>=5&&b[i]===0x2f){const x=b.readUInt32LE(i+1);if(x>>>29)return false;w=1+(x&16383);h=1+((x>>>14)&16383);}
  else return false;
  p=i+n+(n&1);
 }
 return w>0&&h>0&&w<=4096&&h<=4096&&w*h<=12000000&&(!canvas||(canvas[0]===w&&canvas[1]===h));
}
async function read(file,cap){
 const pre=await fs.lstat(file);if(!pre.isFile()||pre.size>cap)throw Error('Invalid film pack file');
 const fd=await fs.open(file,'r');
 try{
  const st=await fd.stat();if(!st.isFile()||st.size>cap||st.ino!==pre.ino||st.dev!==pre.dev)throw Error('Invalid film pack file');
  const b=Buffer.alloc(st.size+1);let used=0;
  while(used<b.length){const {bytesRead}=await fd.read(b,used,b.length-used,used);if(!bytesRead)break;used+=bytesRead;}
  if(used!==st.size)throw Error('Film pack file changed');
  return b.subarray(0,used);
 }finally{await fd.close();}
}
function parsePack(b){
 if(b.length>packLimit)throw Error('Film pack too large');
 const p=JSON.parse(b.toString('utf8'));
 if(p?.format!=='yorushika-film-pack'||p.version!==1||!Array.isArray(p.images)||!p.images.length||p.images.length>32)throw Error('Invalid film pack format');
 const entries=new Map();
 for(const image of p.images){
  const {title,sha256:id,data}=image??{};
  if(!titleOk(title)||!idOk(id)||typeof data!=='string'||data.length>4*Math.ceil(itemLimit/3))throw Error('Invalid film pack image');
  const bytes=Buffer.from(data,'base64');
  if(bytes.length>itemLimit||data!==bytes.toString('base64')||sha(bytes)!==id||!isStaticWebP(bytes))throw Error('Invalid static WebP image');
  if(!entries.has(id))entries.set(id,{title,bytes});
 }
 return entries;
}
function createFilmPack(dataRoot,backgrounds){
 const dir=path.join(dataRoot,'film-pack'),indexFile=path.join(dir,'index.json');
 const fileFor=id=>path.join(dir,id+'.webp');
 let pending=Promise.resolve();
 async function index(){
  try{
   if(!(await fs.lstat(dir)).isDirectory())throw Error('Invalid film pack directory');
   const rows=JSON.parse((await read(indexFile,65536)).toString('utf8'));
   if(!Array.isArray(rows)||rows.length>countLimit||rows.some(r=>!idOk(r?.id)||!titleOk(r.title)))throw Error('Invalid film pack index');
   return new Map(rows.map(r=>[r.id,r.title]));
  }catch(e){if(e?.code==='ENOENT')return new Map();throw e;}
 }
 const view=(id,title)=>({id,title,url:'local-media://film-pack/'+id});
 const list=async()=>[...(await index())].map(([id,title])=>view(id,title));
 async function install(file){
  if(typeof file!=='string'||!file.toLowerCase().endsWith('.yoru-film-pack.json'))throw Error('Choose a .yoru-film-pack.json file');
  const pack=parsePack(await read(file,packLimit));
  const task=pending.then(async()=>{
   await fs.mkdir(dir,{recursive:true});
   const entries=await index(),add=new Map(),created=[];
   let n=0,total=0;
   for(const name of await fs.readdir(dir)){
    if(!/^[a-f0-9]{64}\.webp$/.test(name))continue;
    const stat=await fs.lstat(path.join(dir,name));if(!stat.isFile()||stat.size>itemLimit)throw Error('Invalid cached film image');
    n++;total+=stat.size;
   }
   for(const [id,{title,bytes}] of pack){
    try{if(sha(await read(fileFor(id),itemLimit))!==id)throw Error('Invalid cached film image');}
    catch(e){if(e?.code!=='ENOENT')throw e;add.set(id,bytes);n++;total+=bytes.length;}
    if(!entries.has(id))entries.set(id,title);
   }
   if(n>countLimit||entries.size>countLimit||total>totalLimit)throw Error('Film pack storage limit reached');
   const tmp=path.join(dir,randomUUID()+'.tmp');
   try{
    for(const [id,bytes] of add){const dest=fileFor(id);await fs.writeFile(tmp,bytes,{flag:'wx',mode:0o600});await fs.rename(tmp,dest);created.push(dest);}
    await fs.writeFile(tmp,JSON.stringify([...entries].map(([id,title])=>({id,title}))),{flag:'wx',mode:0o600});
    await fs.rename(tmp,indexFile);
   }catch(e){await Promise.all(created.map(f=>fs.unlink(f).catch(()=>{})));throw e;}
   finally{await fs.unlink(tmp).catch(()=>{});}
   return [...entries].map(([id,title])=>view(id,title));
  });
  pending=task.catch(()=>{});
  return task;
 }
 async function resolve(id){
  if(!idOk(id)||!(await index()).has(id))throw Error('Unknown film image');
  const file=fileFor(id),bytes=await read(file,itemLimit);
  if(sha(bytes)!==id||!isStaticWebP(bytes))throw Error('Invalid cached film image');
  return {file,bytes};
 }
 return {list,install,apply:async(songId,id)=>backgrounds.assign(songId,(await resolve(id)).file),
  response:async(id,req)=>{
   if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
   try{const {bytes}=await resolve(id);return new Response(req.method==='GET'?bytes:null,{headers:{'Content-Type':'image/webp','Content-Length':String(bytes.length),'Access-Control-Allow-Origin':'null','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});}
   catch{return new Response(null,{status:404});}
  }};
}
function registerFilmPackIpc({ipcMain,dialog,BrowserWindow,entryUrl,filmPack}){
 let picking=false;
 const verify=event=>{
  if(event.senderFrame!==event.sender.mainFrame||event.senderFrame?.url!==entryUrl)throw Error('Untrusted film pack request');
  const window=BrowserWindow.fromWebContents(event.sender);
  if(!window||window.isDestroyed())throw Error('Window unavailable');
  return window;
 };
 ipcMain.handle('film-pack:list',event=>{verify(event);return filmPack.list();});
 ipcMain.handle('film-pack:apply',(event,songId,id)=>{verify(event);return filmPack.apply(songId,id);});
 ipcMain.handle('film-pack:install',async event=>{
  const window=verify(event);if(picking)return null;picking=true;
  try{
   const selection=await dialog.showOpenDialog(window,{properties:['openFile'],filters:[{name:'Yorushika Film Pack',extensions:['json']}]});
   return selection.canceled||!selection.filePaths[0]?null:await filmPack.install(selection.filePaths[0]);
  }finally{picking=false;}
 });
}
module.exports={createFilmPack,registerFilmPackIpc,parsePack,isStaticWebP};