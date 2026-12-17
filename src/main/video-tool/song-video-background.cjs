'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const { Readable } = require('node:stream');
const { randomUUID } = require('node:crypto');

const TOKEN = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const types = Object.freeze({'.mp4':'video/mp4','.m4v':'video/mp4','.mov':'video/quicktime','.webm':'video/webm','.mkv':'video/x-matroska'});
const imageTypes=Object.freeze({'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'});
const ext=file=>path.extname(file).toLowerCase();
const mime = file=>types[ext(file)]??imageTypes[ext(file)];
const isPicture=file=>Boolean(imageTypes[ext(file)]);
const MAX_IMAGE_BYTES=32n*1024n*1024n;
async function verifyPicture(file,type){
  if(type==='image/webp'){
    const {isStaticWebP}=require('./film-pack.cjs');
    const stat=await fs.stat(file);
    return stat.size<=Number(MAX_IMAGE_BYTES)&&isStaticWebP(await fs.readFile(file));
  }
  const handle=await fs.open(file,'r');
  try{
    const header=Buffer.alloc(8);
    const {bytesRead}=await handle.read(header,0,8,0);
    return type==='image/png'
      ? bytesRead===8&&header.equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : bytesRead>=3&&header[0]===255&&header[1]===216&&header[2]===255;
  }finally{await handle.close();}
}
const MAX_ROWS=2048, MAX_BYTES=4*1024*1024;
const songKey = id=>typeof id==='string'&&id.length>0&&id.length<=256&&!/[\x00-\x1f\x7f]/.test(id);
const localPath = file=>typeof file==='string'&&file.length<=1024&&path.isAbsolute(file)&&!/[\x00-\x1f]/.test(file)&&
  (process.platform!=='win32'||(/^[a-z]:[\\/]/i.test(file)&&!file.slice(2).includes(':')));
const key = file=>process.platform==='win32'?file.toLowerCase():file;
const fingerprint = info=>info.dev.toString()+':'+info.ino.toString();
const validFile = (info,file)=>info.isFile()&&info.size>0n&&info.size<=(isPicture(file)?MAX_IMAGE_BYTES:BigInt(Number.MAX_SAFE_INTEGER));
const backgroundUrl = token=>'local-media://song-video-background/'+token;
const view=(entry,missing=false)=>({name:path.basename(entry.path),url:missing?'':backgroundUrl(entry.token),missing,...(isPicture(entry.path)?{kind:'image'}:{})});

function getRange(size,range) {
  if (range===null) return {start:0,end:size-1,status:200};
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(!match||(!match[1]&&!match[2]))return null;
  if(!match[1]){
    const count=Number(match[2]);
    return Number.isSafeInteger(count)&&count>0?{start:Math.max(0,size-count),end:size-1,status:206}:null;
  }
  const start=Number(match[1]),end=match[2]?Number(match[2]):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end)return null;
  return {start,end:Math.min(end,size-1),status:206};
}

function createSongVideoBackgrounds(dataRoot) {
  const file=path.join(dataRoot,'song-video-backgrounds.json');
  let loading, pending=Promise.resolve();
  function load() {
    if(!loading)loading=(async()=>{
      try{
        if((await fs.stat(file)).size>MAX_BYTES)throw Error();
        const rows=JSON.parse(await fs.readFile(file,'utf8'));
        if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw Error();
        return new Map(rows.flatMap(row=>row&&songKey(row.songId)&&TOKEN.test(row.token)&&localPath(row.path)&&mime(row.path)&&
          typeof row.fingerprint==='string'&&/^\d+:\d+$/.test(row.fingerprint)?[[row.songId,row]]:[]));
      }catch(error){if(error?.code==='ENOENT')return new Map();throw Error('无法读取歌曲的视频背景设置');}
    })();
    return loading;
  }
  async function save(next) {
    const data=JSON.stringify([...next.values()]);
    if(next.size>MAX_ROWS||Buffer.byteLength(data)>MAX_BYTES)throw Error('视频背景数量已达上限');
    const tmp=file+'.'+randomUUID()+'.tmp';
    await fs.mkdir(dataRoot,{recursive:true});
    try{await fs.writeFile(tmp,data,{mode:0o600,flag:'wx'});await fs.rename(tmp,file);}
    finally{await fs.unlink(tmp).catch(()=>{});}
  }
  function serialize(fn){const job=pending.then(fn,fn);pending=job.catch(()=>{});return job;}
  async function same(row){
    try{
      const actual=await fs.realpath(row.path);
      if(!localPath(actual)||key(actual)!==key(row.path))return false;
      const stat=await fs.stat(row.path,{bigint:true});
      return validFile(stat,row.path)&&fingerprint(stat)===row.fingerprint;
    }catch{return false;}
  }
  async function get(songId) {
    if(!songKey(songId))throw Error('无效的歌曲编号');
    const row=(await load()).get(songId);
    return row?view(row,!(await same(row))):null;
  }
  async function assign(songId,selectedFile) {
    if(!songKey(songId))throw Error('无效的歌曲编号');
    if(!localPath(selectedFile)||!mime(selectedFile))throw Error('请选择本地图片或视频');
    let source, stat;
    try{source=await fs.realpath(selectedFile);stat=await fs.stat(source,{bigint:true});}
    catch{throw Error('无法读取所选背景');}
    if(!localPath(source)||!mime(source)||!validFile(stat,source))throw Error('请选择可读取的背景，图片不超过 32 MB');
    if(isPicture(source)&&!await verifyPicture(source,mime(source)))throw Error('图片格式不正确，请选择 PNG、JPEG 或 WebP');
    return serialize(async()=>{
      const rows=await load(), before=rows.get(songId), mark=fingerprint(stat);
      if(before&&key(before.path)===key(source)&&before.fingerprint===mark)return view(before);
      const row={songId,token:randomUUID(),path:source,fingerprint:mark};
      const next=new Map(rows);next.set(songId,row);await save(next);rows.set(songId,row);
      return view(row);
    });
  }
  async function clear(songId) {
    if(!songKey(songId))throw Error('无效的歌曲编号');
    return serialize(async()=>{
      const rows=await load();if(!rows.has(songId))return;
      const next=new Map(rows);next.delete(songId);await save(next);rows.delete(songId);
    });
  }
  async function response(token,request) {
    if(typeof token!=='string'||!TOKEN.test(token))return new Response(null,{status:400});
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
    const row=[...(await load()).values()].find(item=>item.token===token);
    if(!row||!(await same(row)))return new Response(null,{status:404});
    let handle;
    try{
      handle=await fs.open(row.path,'r');
      const stat=await handle.stat({bigint:true});
      if(!validFile(stat,row.path)||fingerprint(stat)!==row.fingerprint)return new Response(null,{status:404});
      const size=Number(stat.size);
      const headers={'Content-Type':mime(row.path),'X-Content-Type-Options':'nosniff','Cache-Control':'no-store',
        'Access-Control-Allow-Origin':'null','Accept-Ranges':'bytes'};
      const range=getRange(size,request.headers.get('range'));
      if(!range)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
      if(range.status===206)headers['Content-Range']='bytes '+range.start+'-'+range.end+'/'+size;
      headers['Content-Length']=String(range.end-range.start+1);
      if(request.method==='HEAD')return new Response(null,{status:range.status,headers});
      const stream=handle.createReadStream({start:range.start,end:range.end,autoClose:true});
      const result=new Response(Readable.toWeb(stream),{status:range.status,headers});
      handle=undefined;return result;
    }catch{return new Response(null,{status:404});}
    finally{if(handle)await handle.close().catch(()=>{});}
  }
  return {assign,get,clear,response};
}

function registerSongVideoBackgroundIpc({ipcMain,dialog,BrowserWindow,entryUrl,backgrounds,localize=s=>s}){
  let picking=false;
  const authorize=(event,id)=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame?.url!==entryUrl||!songKey(id))throw Error('不允许的调用来源或歌曲编号');
    const window=BrowserWindow.fromWebContents(event.sender);
    if(!window||window.isDestroyed())throw Error('播放器窗口不可用');
    return window;
  };
  ipcMain.handle('song-video-background:get',(event,songId)=>{authorize(event,songId);return backgrounds.get(songId);});
  ipcMain.handle('song-video-background:clear',(event,songId)=>{authorize(event,songId);return backgrounds.clear(songId);});
  ipcMain.handle('song-video-background:pick',async(event,songId)=>{
    const window=authorize(event,songId);
    if(picking)return null;
    picking=true;
    try{
      const title=localize('选择本地图片或视频背景','選擇本機圖片或影片背景');
      const extensions=items=>Object.keys(items).map(key=>key.slice(1));
      const selected=await dialog.showOpenDialog(window,{title,properties:['openFile'],filters:[
        {name:title,extensions:[...extensions(types),...extensions(imageTypes)]},
        {name:localize('图片','圖片'),extensions:extensions(imageTypes)},
        {name:localize('视频','影片'),extensions:extensions(types)}]});
      return selected.canceled||!selected.filePaths[0]?null:await backgrounds.assign(songId,selected.filePaths[0]);
    }finally{picking=false;}
  });
}

module.exports={createSongVideoBackgrounds,registerSongVideoBackgroundIpc};
