import type {ChorusRange} from '../../shared/collection';

const LIMIT=256,MAX_BYTES=1024*1024;
/** 只接收精确在线音频ID，不将本地ID、MV号或任意URL送给平台。 */
export function chorusId(value:unknown):{platform:'netease'|'qq';remote:string}|null{
 if(typeof value!=='string')return null;
 const match=/^(netease:\d{1,20}|qq:[A-Za-z0-9]{1,80})$/.exec(value);
 if(!match)return null;
 const [platform,remote]=value.split(':');return {platform:platform as 'netease'|'qq',remote};
}
/** 毫秒转换为秒；不猜秒单位，不扩写/合成平台未提供的区间。 */
export function normalizeChorus(rows:unknown):ChorusRange[]{
 if(!Array.isArray(rows))return [];
 const unique=new Map<string,ChorusRange>();
 for(const row of rows.slice(0,100)){
  if(!row||typeof row.startTime!=='number'||typeof row.endTime!=='number')continue;
  const start=row.startTime/1000,end=row.endTime/1000;
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>86400||end<=start+3)continue;
  unique.set(`${start}:${end}`,{start,end});
 }
 return [...unique.values()].sort((a,b)=>a.start-b.start||a.end-b.end);
}

/** 无账号/音频依赖的只读元信息服务；有限缓存、合并并发、全请求（含响应体）6秒超时。 */
export class PlatformChorus {
 private cache=new Map<string,{until:number;ranges:ChorusRange[]}>();
 private pending=new Map<string,Promise<ChorusRange[]>>();
 constructor(private fetcher:typeof fetch=globalThis.fetch,private now=Date.now){}
 async get(id:unknown):Promise<ChorusRange[]>{
  const parsed=chorusId(id);if(!parsed)return [];
  const key=id as string,hit=this.cache.get(key);
  if(hit&&hit.until>this.now())return hit.ranges.map(r=>({...r}));
  let work=this.pending.get(key);
  if(!work){
   if(this.pending.size>=8)return [];
   work=this.load(parsed).then(ranges=>{this.remember(key,ranges,ranges.length?86400000:1800000);return ranges;}).catch(()=>{this.remember(key,[],30000);return [];});
   this.pending.set(key,work);
  }
  try{return (await work).map(r=>({...r}));}finally{if(this.pending.get(key)===work)this.pending.delete(key);}
 }
 private remember(key:string,ranges:ChorusRange[],ttl:number){
  this.cache.delete(key);this.cache.set(key,{ranges,until:this.now()+ttl});
  if(this.cache.size>LIMIT)this.cache.delete(this.cache.keys().next().value!);
 }
 private async load({platform,remote}:{platform:'netease'|'qq';remote:string}):Promise<ChorusRange[]>{
  let url:string;
  if(platform==='netease')url='https://music.163.com/api/song/chorus?ids='+encodeURIComponent(JSON.stringify([remote]));
  else{
   const data={comm:{ct:24,cv:0},songinfo:{module:'music.pf_song_detail_svr',method:'get_song_detail_yqq',param:{song_type:0,song_mid:remote}}};
   url='https://u.y.qq.com/cgi-bin/musicu.fcg?data='+encodeURIComponent(JSON.stringify(data));
  }
  // 固定域名、不带Cookie、不跟随重定向；仅读元信息，绝不调用vkey/取流/试听接口。
  const response=await this.fetcher(url,{method:'GET',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)});
  if(!response.ok){await response.body?.cancel();throw Error('metadata unavailable');}
  if(Number(response.headers.get('content-length'))>MAX_BYTES){await response.body?.cancel();throw Error('metadata too large');}
  const reader=response.body?.getReader();if(!reader)return [];
  const decoder=new TextDecoder();let bytes=0,text='';
  try{while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>MAX_BYTES)throw Error('metadata too large');text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();}
  catch(error){await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
  const body=JSON.parse(text);
  if(platform==='netease'){
   if(body.code!==200)return [];
   const rows=Array.isArray(body.chorus)?body.chorus:body.data;
   return normalizeChorus(Array.isArray(rows)?rows.filter(row=>row&&String(row.id)===remote):[]);
  }
  if(body.code!==0||body.songinfo?.code!==0)return [];
  const track=body.songinfo?.data?.track_info;
  if(!track||track.mid!==remote)return [];
  const ranges=normalizeChorus([{startTime:track.file?.try_begin,endTime:track.file?.try_end}]);
  // 若附有歌曲总时长（秒），元信息片段不得越出歌曲末尾。
  return ranges.filter(range=>typeof track.interval!=='number'||!Number.isFinite(track.interval)||range.end<=track.interval);
 }
}
