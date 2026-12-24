const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {mediaResponse}=require('../library/media-response.cjs');
/** 在原取链/权限校验之后复用准确CDN文件；不按歌名匹配，不保存凭据或直链。 */
function createAudioFileCache(fetch,directory,{maxBytes=256*1024*1024,maxFile=64*1024*1024}={}){
 const pending=new Map();
 async function trim(){
  const files=await fs.readdir(directory);const entries=[];
  for(const name of files.filter(n=>n.endsWith('.bin'))){try{entries.push({name,stat:await fs.stat(path.join(directory,name))});}catch{}}
  entries.sort((a,b)=>b.stat.mtimeMs-a.stat.mtimeMs);let size=0;
  for(const row of entries){size+=row.stat.size;if(size>maxBytes){await fs.rm(path.join(directory,row.name),{force:true});await fs.rm(path.join(directory,row.name+'.json'),{force:true});}}
 }
 const cachedFetch=async(url,options={})=>{
  const {audioCacheKey,...networkOptions}=options;
  if(!['GET','HEAD'].includes(options.method??'GET'))return fetch(url,options);
  if(options.signal?.aborted)throw options.signal.reason;
  const key=crypto.createHash('sha256').update(audioCacheKey||String(url)).digest('hex'),file=path.join(directory,key+'.bin');
  try{
   const meta=JSON.parse(await fs.readFile(file+'.json','utf8'));
   if((await fs.stat(file)).size!==meta.size)throw Error('incomplete');
   const response=await mediaResponse(file,new Request('https://cache.invalid/',{method:options.method??'GET',headers:options.headers,signal:options.signal}));
   response.headers.set('Content-Type',meta.type);await fs.utimes(file,new Date(),new Date()).catch(()=>{});return response;
  }catch{/* 缺失/不完整缓存照常联网，不改变权限错误。 */}
  const response=await fetch(url,networkOptions);
  if(/no-store/i.test(response.headers.get('cache-control')??''))return response;
  const length=Number(response.headers.get('content-length'));
  const range=/^bytes 0-(\d+)\/(\d+)$/.exec(response.headers.get('content-range')??'');
  const full=response.status===200||(response.status===206&&range&&Number(range[1])+1===Number(range[2])&&length===Number(range[2]));
  if(options.method==='HEAD'||!response.body||!full||!Number.isSafeInteger(length)||length<=0||length>maxFile||pending.has(key)||pending.size>=2)return response;
  const [play,copy]=response.body.tee();
  // 边播放边落盘；只有全部字节写完才原子启用，Range片段绝不当整曲使用。
  const task=(async()=>{
   let handle,reader;const temp=file+'.part';
   try{
    await fs.mkdir(directory,{recursive:true});handle=await fs.open(temp,'w');reader=copy.getReader();let size=0;
    while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>length)throw Error('oversize');await handle.writeFile(chunk.value);}
    await handle.close();handle=null;if(size!==length)throw Error('truncated');
    await fs.rename(temp,file);await fs.writeFile(file+'.json',JSON.stringify({size,type:response.headers.get('content-type')||'audio/mpeg'}));await trim();
   }catch{void reader?.cancel().catch(()=>{});await handle?.close().catch(()=>{});await fs.rm(temp,{force:true}).catch(()=>{});}
  })();pending.set(key,task);void task.finally(()=>pending.delete(key));
  return new Response(play,{status:response.status,statusText:response.statusText,headers:response.headers});
 };
 // Wait for actual background writes and trimming, not elapsed time.
 cachedFetch.waitForIdle=async()=>{while(pending.size)await Promise.allSettled([...pending.values()]);};
 return cachedFetch;
}
module.exports={createAudioFileCache};
