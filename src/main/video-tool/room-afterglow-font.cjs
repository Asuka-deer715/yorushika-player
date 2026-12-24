'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const RAW='https://raw.githubusercontent.com/';
// 国内加速镜像前缀：优先走镜像，最后回退到 GitHub Raw 源。
const GH_PROXY='https://gh-proxy.com/'+RAW;
const JSDELIVR_FASTLY='https://fastly.jsdelivr.net/gh/';
const JSDELIVR_CDN='https://cdn.jsdelivr.net/gh/';
function fontSources(repoPath,allowJsDelivr=true){
 // 将 repo/commit/path 转为 jsDelivr gh 格式，大文件（>20MB）跳过 jsDelivr 避免 403/超限。
 const [owner,repo,commit,...rest]=repoPath.split('/');
 const ghPath=`${owner}/${repo}@${commit}/${rest.join('/')}`;
 const list=[GH_PROXY+repoPath];
 if(allowJsDelivr)list.push(JSDELIVR_FASTLY+ghPath,JSDELIVR_CDN+ghPath);
 list.push(RAW+repoPath);
 return Object.freeze(list);
}
const SHIPPORI_PATH='google/fonts/01fe2d31ea04a7d2d294f0698c16544b63bbc87d/ofl/shipporiminchob1/ShipporiMinchoB1-Regular.ttf';
const YUJI_PATH='google/fonts/807bf6c8eb6a18198f7944895bb8ec114ba5f381/ofl/yujisyuku/YujiSyuku-Regular.ttf';
const WENKAI_PATH='lxgw/LxgwWenKai/4becfb4d5cf0c92cfdb60a6e9b504bda43315325/fonts/TTF/LXGWWenKai-Regular.ttf';
const declarations=Object.freeze({
 shippori:Object.freeze({bytes:15230032,sha256:'89403e4b2a9ca0db9f832b893cfbfd90506c7c674cd640ba8a0ee128c34de7a4',url:RAW+SHIPPORI_PATH,urls:fontSources(SHIPPORI_PATH,true),license:'Shippori-OFL.txt'}),
 yuji:Object.freeze({bytes:8430348,sha256:'82728ebafc8c97391e2dab633414a806f344b8e4e2227d307179f07b548fca61',url:RAW+YUJI_PATH,urls:fontSources(YUJI_PATH,true),license:'Yuji-OFL.txt'}),
 wenkai:Object.freeze({bytes:25928940,sha256:'2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b',url:RAW+WENKAI_PATH,urls:fontSources(WENKAI_PATH,false),license:'WenKai-OFL.txt'}),
});
const correct=(bytes,spec)=>bytes.byteLength===spec.bytes&&createHash('sha256').update(bytes).digest('hex')===spec.sha256;
async function readBounded(response,limit,signal){
 const contentLength=response.headers.get('content-length');
 if(!response.ok||!response.body||contentLength!==null&&Number(contentLength)!==limit){
  await response.body?.cancel().catch(()=>{}); throw Error('无法从字体来源读取文件');
 }
 const chunks=[];let size=0;
 const stream=response.body.getReader();
 const onAbort=()=>{void stream.cancel(signal.reason).catch(()=>{});};
 signal.addEventListener('abort',onAbort,{once:true});
 try{for(;;){
   signal.throwIfAborted();
   const {done,value}=await stream.read();
   signal.throwIfAborted();
   if(done)break;
   size+=value.byteLength;
   if(size>limit)throw Error('字体文件超出大小限制');
   chunks.push(value);
  }}catch(error){await stream.cancel().catch(()=>{});throw error;}
 finally{signal.removeEventListener('abort',onAbort);stream.releaseLock();}
 return Buffer.concat(chunks,size);
}
function createRoomFonts(dataRoot,fetcher,catalog=declarations){
 const folder=path.join(dataRoot,'room-afterglow-fonts');
 const specOf=id=>{
  if(typeof id!=='string'||!Object.hasOwn(catalog,id)||!/^[a-z]+$/.test(id))throw Error('未识别的字体');
  return catalog[id];
 };
 const filename=id=>path.join(folder,id+'.ttf');
 const pending=new Map();
 async function get(id){
  const spec=specOf(id);
  let handle;
  try {
   const local=filename(id);
   const info=await fs.lstat(local);
   if(!info.isFile()||info.size!==spec.bytes)return null;
   handle=await fs.open(local,'r');
   if((await handle.stat()).size!==spec.bytes)return null;
   const data=Buffer.alloc(spec.bytes);
   let offset=0;
   while(offset<data.length){
    const {bytesRead}=await handle.read(data,offset,data.length-offset,offset);
    if(!bytesRead)return null;
    offset+=bytesRead;
   }
   return correct(data,spec)?data:null;
  }catch(error){if(error?.code==='ENOENT')return null;throw error;}
  finally{await handle?.close().catch(()=>{});}
 }
 function cancel(id){
  specOf(id);
  pending.get(id)?.controller.abort();
 }
 function install(id){
  const spec=specOf(id),inFlight=pending.get(id);
  if(inFlight)return inFlight.task;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),90000);
  const {signal}=controller;
  const task=(async()=>{
   const existing=await get(id);
   signal.throwIfAborted();
   if(existing)return existing;
   // 按国内镜像优先顺序逐个尝试，每个镜像返回后仍做严格字节数与 SHA-256 校验。
   const sources=Array.isArray(spec.urls)&&spec.urls.length?spec.urls:[spec.url];
   let bytes=null,lastError=null;
   for(const sourceUrl of sources){
    signal.throwIfAborted();
    try{
     const response=await fetcher(sourceUrl,{redirect:'error',signal});
     const candidate=await readBounded(response,spec.bytes,signal);
     if(!correct(candidate,spec))throw Error('字体校验失败');
     bytes=candidate;
     break;
    }catch(error){
     if(signal.aborted)throw error;
     lastError=error;
    }
   }
   if(!bytes)throw lastError||Error('无法从字体来源读取文件');
   signal.throwIfAborted();
   await fs.mkdir(folder,{recursive:true});
   const staging=filename(id)+'.'+randomUUID()+'.tmp';
   try{
    await fs.writeFile(staging,bytes,{mode:0o600,flag:'wx',signal});
    if(spec.license){
     const license=await fs.readFile(path.join(__dirname,'room-font-licenses',spec.license));
     await fs.writeFile(path.join(folder,id+'-OFL.txt'),license,{mode:0o600,signal});
    }
    signal.throwIfAborted();
    await fs.rename(staging,filename(id));
    return bytes;
   }finally{await fs.unlink(staging).catch(()=>{});}
  })().finally(()=>{clearTimeout(timeout);pending.delete(id);});
  pending.set(id,{controller,task});
  return task;
 }
 return {get,install,cancel};
}
function registerRoomFontIpc({ipcMain,entryUrl,fonts}){
 const authorize=event=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame?.url!==entryUrl)throw Error('不允许的字体请求');};
 for(const operation of ['get','install','cancel']){
  ipcMain.handle('room-afterglow-font:'+operation,(event,id)=>{authorize(event);return fonts[operation](id);});
 }
}
module.exports={createRoomFonts,registerRoomFontIpc,declarations};
