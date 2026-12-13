const {validTrackId}=require('./platform-audio.cjs');
const validMv=(p,id)=>typeof id==='string'&&(p==='qq'?/^[A-Za-z0-9]{1,32}$/.test(id):p==='kugou'&&/^[a-f0-9]{32}$/i.test(id));
function videoUrl(p,raw){const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!(p==='qq'?/(^|\.)(music\.tc\.qq\.com|video\.qq\.com|qqmusic\.qq\.com|qmv-xyy\.tencentmusic\.com)$/i:/(^|\.)kugou\.com$/i).test(u.hostname)||/preview|trial|\.m3u8|\.mgg|\.mflac/i.test(u.pathname))throw Error('MV地址未通过校验');/* 保留平台返回的媒体协议，不强制升级至证书不兼容的HTTPS；请求不带Cookie。 */return u.href;}
function createPlatformVideo({qq,kugouCall,sessionKey,getKugouSession,fetch,searchFetch=fetch}){
 const errors=new Map(),cache=new Map();
 const requireSession=p=>{const key=sessionKey(p);if(!key)throw Error('请先登录对应音乐平台');return key;};
 async function songMv(p,id,query){if(!validTrackId(p,id))throw Error('无效歌曲编号');const key=requireSession(p);let mv;
  if(p==='qq'){
   const r=await qq('/getSongInfo/'+id,{},key);const song=r.json?.response?.songinfo?.data?.track_info;mv=song?.mv?.vid;
   // 歌曲详情有时未直接挂载 vid；再查平台明确关联的 MV，严格比对歌名和歌手。
   if(!validMv('qq',mv)&&Number.isSafeInteger(song?.id)&&song.id>0){
    const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
    const title=norm(song.title??song.name);const singers=new Set((Array.isArray(song.singer)?song.singer:[]).map(s=>norm(s?.name)).filter(Boolean));
    if(title&&singers.size){const related=await qq('/song/mvs',{id:String(song.id)},key);const matches=(Array.isArray(related.json?.mvs)?related.json.mvs:[]).filter(v=>validMv('qq',v?.vid)&&norm(String(v.title??'').replace(/\s*[\[（(【]\s*(?:official\s*)?(?:music\s*)?(?:video|mv)\s*[\]）)】]\s*$/i,''))===title&&(Array.isArray(v.singers)?v.singers:[]).some(s=>singers.has(norm(s?.name))));if(matches.length===1)mv=matches[0].vid;}
   }
   if(!validMv('qq',mv)&&typeof searchFetch==='function')mv=await require('./qq-mv-search.cjs').searchQqMv(song,searchFetch);
  }
  else {
   if(typeof query!=='string'||!query.trim()||query.length>200)throw Error('请提供歌曲信息');
   const cookie=await getKugouSession();const r=await kugouCall('search',{keywords:query,type:'song',cookie,pagesize:30});
   const row=r.body?.data?.lists?.find(row=>String(row.FileHash??row.Hash??row.hash).toLowerCase()===id.toLowerCase());mv=row?.MvHash;
   if(row&&!validMv('kugou',mv)){
    const filename=String(row.FileName??row.filename??'');const parts=filename.split(/\s+-\s+/);
    const title=String(row.SongName??row.songname??(parts.length>1?parts.slice(1).join(' - '):'')).trim();
    const artist=String(row.SingerName??row.singername??(parts.length>1?parts[0]:'')).trim();
    if(title&&artist&&title.length<=100&&artist.length<=100){
     const found=await kugouCall('search',{keywords:`${title} ${artist}`,type:'mv',cookie,pagesize:30});
     const rows=Array.isArray(found?.body?.data?.lists)?found.body.data.lists:[];
     const candidates=rows.filter(v=>validMv('kugou',v?.MvHash)).map(v=>({id:v.MvHash,title:v.MvName,artists:[v.SingerName],ugc:Number(v.IsUgc)===1,short:Number(v.Isshort)===1}));
     mv=require('./mv-identity.cjs').uniqueMatchingMv({title,artists:[artist]},candidates);
    }
   }
  }
  if(key!==sessionKey(p))throw Error('账号已切换');return validMv(p,mv)?mv:null;
 }
 async function resolve(p,id,key){const cached=cache.get(p+':'+id);if(cached&&cached.key===key&&cached.until>Date.now())return cached.url;let raw;
  if(p==='qq'){const r=await qq('/mv/url',{vid:id},key);if(r.json?.code!==200)throw Error('QQ未返回有权限的完整MV');const files=Array.isArray(r.json.files)?r.json.files:[];raw=files.filter(f=>Array.isArray(f.urls)&&f.urls.length).sort((a,b)=>b.quality-a.quality)[0]?.urls;}
  else {const cookie=await getKugouSession();const permission=await kugouCall('video_privilege',{hash:id,cookie});const row=permission.body?.data?.find?.(r=>String(r.hash).toLowerCase()===id.toLowerCase());
   // 已实测的完整免费MV权限形态；未知/收费/试听权限不猜测放行。
   if(permission.body?.status!==1||row?.status!==1||row?.fail_process!==0||row?.pay_type!==0||row?.privilege!==0)throw Error('酷狗未确认该MV的完整播放权限');
   const r=await kugouCall('video_url',{hash:id,cookie});const data=r.body?.data?.[id.toLowerCase()]??r.body?.data?.[id.toUpperCase()];if(r.body?.status!==1||r.body?.privileges?.[id.toLowerCase()]!==0)throw Error('酷狗MV取链权限受限');raw=[data?.downurl,...(Array.isArray(data?.backupdownurl)?data.backupdownurl:[])];
  }
  if(!raw)throw Error('平台没有可播放的完整MV');const url=[...new Set((Array.isArray(raw)?raw:[raw]).filter(Boolean).flatMap(value=>{try{return [videoUrl(p,value)];}catch{return [];}}))].slice(0,3);if(!url.length)throw Error('没有可用MV地址');if(key!==sessionKey(p))throw Error('账号已切换');cache.set(p+':'+id,{key,url,until:Date.now()+300000});if(cache.size>50)cache.delete(cache.keys().next().value);return url;
 }
 async function stream(p,id,request){const errorKey=p+':'+id;const fail=(status,message)=>{errors.set(errorKey,message);if(errors.size>100)errors.delete(errors.keys().next().value);return new Response(null,{status,headers:{'Access-Control-Allow-Origin':'*'}});};
  if(!validMv(p,id)||!['GET','HEAD'].includes(request.method))return fail(400,'无效MV请求');const range=request.headers.get('range');if(range&&(!/^bytes=\d*-\d*$/.test(range)||range==='bytes=-'))return fail(416,'无效范围');
  let key;try{key=requireSession(p);const urls=await resolve(p,id,key);let r;for(const url of urls){const timeout=new AbortController(),timer=setTimeout(()=>timeout.abort(),10000);try{r=await fetch(url,{method:request.method,headers:range?{Range:range}:{},redirect:'manual',signal:AbortSignal.any([request.signal,timeout.signal]),credentials:'omit'});if([200,206,416].includes(r.status))break;void r.body?.cancel().catch(()=>{});r=null;}catch{if(request.signal.aborted)throw Error('MV请求已取消');}finally{clearTimeout(timer);}}if(!r)throw Error('MV服务器连接失败或超时');
   if(key!==sessionKey(p)){void r.body?.cancel().catch(()=>{});return fail(401,'账号已切换');}
   if(![200,206,416].includes(r.status)){void r.body?.cancel().catch(()=>{});cache.delete(errorKey);return fail(502,`MV服务器返回HTTP ${r.status}`);}
   const headers=new Headers({'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Content-Range,Content-Length,Accept-Ranges'});for(const field of ['Content-Type','Content-Length','Content-Range','Accept-Ranges'])if(r.headers.has(field))headers.set(field,r.headers.get(field));if(r.status===206)headers.set('Accept-Ranges','bytes');if(request.method==='HEAD'||r.status===416)void r.body?.cancel().catch(()=>{});errors.delete(errorKey);return new Response(request.method==='HEAD'||r.status===416?null:r.body,{status:r.status,headers});
  }catch(e){return fail(key?502:401,e.message||'MV读取失败');}
 }
 return {songMv,stream,playbackError:(p,id)=>errors.get(p+':'+id)??'MV加载失败，请检查权限或网络'};
}
module.exports={createPlatformVideo,validMv,videoUrl};
