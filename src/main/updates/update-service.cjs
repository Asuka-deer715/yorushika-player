const fs=require('node:fs/promises'),{createReadStream}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const REPO='Asuka-deer715/yorushika-player',LIMIT=400*1024*1024;
function version(value){const m=/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(value??'');return m?{n:m.slice(1,4).map(Number),pre:m[4]}:null;}
function newer(a,b){const x=version(a),y=version(b);if(!x||!y)return false;for(let i=0;i<3;i++)if(x.n[i]!==y.n[i])return x.n[i]>y.n[i];if(!x.pre||!y.pre)return !x.pre&&!!y.pre;const p=x.pre.split('.'),q=y.pre.split('.');for(let i=0;i<Math.max(p.length,q.length);i++){if(p[i]===q[i])continue;if(p[i]===undefined)return false;if(q[i]===undefined)return true;const pn=/^\d+$/.test(p[i]),qn=/^\d+$/.test(q[i]);return pn&&qn?Number(p[i])>Number(q[i]):pn!==qn?!pn:p[i]>q[i];}return false;}
async function hashFile(file){const hash=crypto.createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');}
/** 固定官方仓库更新源；渲染进程不能传URL、文件路径或执行参数。 */
function createUpdateService({currentVersion,directory,fetch=globalThis.fetch,install,onState=()=>{}}){
 let state={status:'idle',currentVersion},release=null,active=null,controller=null,readyFile=null;
 const emit=patch=>{state={...state,...patch};try{onState({...state});}catch{}return {...state};};
 const error=e=>emit({status:'error',error:e?.name==='AbortError'?'更新已取消':String(e.message||'更新失败').slice(0,250)});
 async function request(url,options={}){
  for(let i=0;i<6;i++){
   const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port||!['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname))throw Error('更新地址未通过校验');
   const r=await boundedFetch(fetch,u.href,{...options,credentials:'omit',redirect:'manual',headers:{'User-Agent':'Yorushika-Updater','Accept':u.hostname==='api.github.com'?'application/vnd.github+json':'application/octet-stream'}});
   if([301,302,303,307,308].includes(r.status)){void r.body?.cancel().catch(()=>{});url=new URL(r.headers.get('location'),u).href;continue;}return r;
  }throw Error('更新服务器重定向过多');
 }
 async function check(channel='stable'){
  if(!['stable','preview'].includes(channel))throw Error('无效的更新通道');if(active)return active;
  active=(async()=>{emit({status:'checking',error:undefined});try{
   const r=await request(`https://api.github.com/repos/${REPO}/releases?per_page=30`,{signal:AbortSignal.timeout(15000)});let releases;
   if(r.status===403||r.status===429){void r.body?.cancel().catch(()=>{});releases=await require('./public-release-feed.cjs').publicReleaseFeed({request,readLimited,repo:REPO,currentVersion,newer,version,channel});}
   else {if(!r.ok)throw Error(`检查更新失败（HTTP ${r.status}）`);releases=JSON.parse((await readLimited(r,2*1024*1024)).toString('utf8'));}if(!Array.isArray(releases))throw Error('更新信息格式不正确');
   const rows=releases.filter(row=>!row.draft&&(channel==='preview'||!row.prerelease)&&version(row.tag_name)&&newer(row.tag_name,currentVersion)).sort((a,b)=>newer(a.tag_name,b.tag_name)?-1:1);
   release=null;readyFile=null;
   for(const row of rows){const asset=row.assets?.find(a=>/^Yorushika-[0-9A-Za-z.-]+-setup\.exe$/.test(a.name)&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=LIMIT&&/^sha256:[a-f0-9]{64}$/i.test(a.digest??''));if(!asset)continue;
    const expected=`https://github.com/${REPO}/releases/download/${row.tag_name}/${asset.name}`;if(asset.browser_download_url!==expected)continue;
    release={url:expected,name:asset.name,size:asset.size,hash:asset.digest.slice(7).toLowerCase()};return emit({status:'available',version:row.tag_name.replace(/^v/,''),notes:String(row.body??'').slice(0,12000),size:asset.size,received:0});
   }return emit({status:'idle',checked:true,version:undefined,notes:undefined,size:undefined,received:0});
  }catch(e){return error(e);}finally{active=null;}})();return active;
 }
 async function download(){if(active)return active;if(!release)throw Error('请先检查更新');const selected=release;controller=new AbortController();const signal=controller.signal;
  active=(async()=>{let handle,reader,timer;const file=path.join(directory,selected.name),part=file+'.part';
   try{emit({status:'downloading',received:0,error:undefined});await fs.mkdir(directory,{recursive:true});
    try{if((await fs.stat(file)).size===selected.size&&await hashFile(file)===selected.hash&&!signal.aborted){readyFile=file;return emit({status:'ready',received:selected.size});}}catch{}
    if(signal.aborted)throw Error('下载已取消');timer=setTimeout(()=>controller.abort(),30000);
    const r=await request(selected.url,{signal});clearTimeout(timer);if(!r.ok)throw Error(`更新下载失败（HTTP ${r.status}）`);if(!r.body)throw Error('更新文件为空');
    const length=r.headers.get('content-length');if(length&&Number(length)!==selected.size)throw Error('安装包大小与发布信息不一致');
    handle=await fs.open(part,'w');reader=r.body.getReader();const hash=crypto.createHash('sha256');let size=0,last=0;
    while(true){const chunk=await readChunk(reader,signal,30000);if(signal.aborted)throw Error('下载已取消或超时');if(chunk.done)break;size+=chunk.value.byteLength;if(size>selected.size)throw Error('安装包超过预期大小');hash.update(chunk.value);await handle.writeFile(chunk.value);if(Date.now()-last>200){emit({received:size});last=Date.now();}}
    if(size!==selected.size||hash.digest('hex')!==selected.hash)throw Error('安装包校验失败，请重新下载');await handle.close();handle=null;const header=await fs.open(part,'r');try{const b=Buffer.alloc(2);await header.read(b,0,2,0);if(b.toString('ascii')!=='MZ')throw Error('下载文件不是Windows安装器');}finally{await header.close();}await fs.rename(part,file);readyFile=file;return emit({status:'ready',received:size});
   }catch(e){void reader?.cancel().catch(()=>{});await handle?.close().catch(()=>{});await fs.rm(part,{force:true}).catch(()=>{});return signal.aborted?emit({status:'available',received:0,error:'下载已取消或超时'}):error(e);
   }finally{clearTimeout(timer);controller=null;active=null;}
  })();return active;
 }
 return {state:()=>({...state}),check,download,cancel:async()=>{controller?.abort();if(active)await active;return {...state};},install:async()=>{if(state.status!=='ready'||!readyFile||!release)throw Error('请先下载并校验更新');if(await hashFile(readyFile)!==release.hash){readyFile=null;error(Error('安装包已变化，请重新下载'));throw Error('安装包校验失败');}await install(readyFile);}};
}
function readChunk(reader,signal,ms){return new Promise((resolve,reject)=>{let finished=false;const done=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(value);};const abort=()=>{void reader.cancel().catch(()=>{});done(Error('下载已取消或超时'));};const timer=setTimeout(abort,ms);signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}reader.read().then(value=>done(null,value),error=>done(error));});}
function boundedFetch(fetch,url,options){return new Promise((resolve,reject)=>{const controller=new AbortController();let finished=false;const signal=options.signal?AbortSignal.any([options.signal,controller.signal]):controller.signal;const done=(error,response)=>{if(finished){void response?.body?.cancel().catch(()=>{});return;}finished=true;clearTimeout(timer);signal.removeEventListener('abort',abort);error?reject(error):resolve(response);};const abort=()=>done(Error('更新请求已取消或超时'));const timer=setTimeout(()=>controller.abort(),15000);signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}Promise.resolve().then(()=>fetch(url,{...options,signal})).then(r=>done(null,r),e=>done(e));});}
async function readLimited(response,max){const reader=response.body.getReader();const chunks=[];let size=0;try{while(true){const {value,done}=await readChunk(reader,null,15000);if(done)break;size+=value.length;if(size>max)throw Error('更新信息过大');chunks.push(Buffer.from(value));}return Buffer.concat(chunks);}finally{void reader.cancel().catch(()=>{});}}
module.exports={createUpdateService,newer};
