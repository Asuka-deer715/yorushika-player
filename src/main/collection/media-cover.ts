import {nativeImage} from 'electron';
/** 手动封面先取到图片再提交，避免只保存远程URL便声称成功。 */
export class MediaCover {
 private pending=new Map<string,Promise<string>>();
 private saving=new Map<string,symbol>();
 constructor(private store:{cover(id:string):string;setCover(id:string,url:string):void},private fetcher:typeof fetch=globalThis.fetch){}
 private url(input:unknown):string{
  if(typeof input!=='string'||input.length>2048)throw Error('无效的封面链接');
  const url=new URL(input);
  if(!['http:','https:'].includes(url.protocol)||!['p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net','y.gtimg.cn'].includes(url.hostname)||url.username||url.password||url.port)throw Error('不支持的封面来源');
  url.protocol='https:';return url.href;
 }
 private async image(input:string):Promise<string>{
  const url=this.url(input),pending=this.pending.get(url);if(pending)return pending;
  if(this.pending.size>=8)throw Error('正在读取其他封面，请稍后重试');
  const work=(async()=>{
   // Node网络栈不使用浏览器Cookie/CORS；不跟重定向，响应体同受15秒超时限制。
   const response=await this.fetcher(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!response.ok){await response.body?.cancel();throw Error('封面服务器暂不可用');}
   const mime=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase().replace('image/jpg','image/jpeg');
   if(!['image/png','image/jpeg','image/webp'].includes(mime)||Number(response.headers.get('content-length'))>8*1024*1024){await response.body?.cancel();throw Error('封面格式不支持或图片过大');}
   const reader=response.body?.getReader();if(!reader)throw Error('封面内容为空');
   let size=0;const parts:Uint8Array[]=[];
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024)throw Error('封面图片过大');parts.push(value);}}catch(error){await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
   const bytes=Buffer.concat(parts);
   // 网易云CDN可在.jpg地址/image-jpg响应头下返回PNG。以字节签名识别，
   // 不能按扩展名或响应头选择解码格式，也不能硬要求JPEG结束标记位于最后两字节。
   const actual=bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':bytes.length>=16&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'image/webp':null;
   if(!actual)throw Error('封面不是有效图片');
   if(process.versions.electron&&nativeImage.createFromBuffer(bytes).isEmpty())throw Error('封面图片无法解码');
   return `data:${actual};base64,${bytes.toString('base64')}`;
  })();
  this.pending.set(url,work);try{return await work;}finally{this.pending.delete(url);}
 }
 async set(id:string,input:string):Promise<void>{
  const token=Symbol();this.saving.set(id,token);
  try{const data=await this.image(input);if(this.saving.get(id)===token)this.store.setCover(id,data);}
  finally{if(this.saving.get(id)===token)this.saving.delete(id);}
 }
 async get(id:string):Promise<string>{
  const saved=this.store.cover(id);if(!saved||saved.startsWith('data:'))return saved;
  try{
   const data=await this.image(saved);
   // 旧URL读取期间若用户应用了新图，不把旧图写回数据库。
   if(this.store.cover(id)!==saved)return this.store.cover(id);
   this.store.setCover(id,data);return data;
  }catch{return '';}
 }
}
