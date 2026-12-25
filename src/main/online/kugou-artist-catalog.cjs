'use strict';

const {artistKeywordRank}=require('./artist-query-match.cjs');
const RELEASE_PAGE=20;
const TRACK_PAGE=30;
const MAX_TRACK_PAGES=100;
const exactKey=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const clean=value=>typeof value==='string'?value.trim():'';
const numericId=value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0?String(value):
  typeof value==='string'&&/^[1-9]\d{0,19}$/.test(value)?value:'';
const count=value=>Number.isSafeInteger(Number(value))&&value!=null&&value!==''&&Number(value)>=0?Number(value):null;
const hash=value=>typeof value==='string'&&/^[a-f0-9]{32}$/i.test(value)?value:'';
const list=(data,...keys)=>Array.isArray(data)?data:keys.map(k=>data?.[k]).find(Array.isArray);
function body(result){
  if(result?.body?.status!==1)throw Error('酷狗音乐目录暂不可用');
  return result.body.data;
}
function credit(value){
  return Array.isArray(value)?value.map(s=>clean(s?.author_name)).filter(Boolean).join(' / '):'';
}
function jacket(value){
  if(!value)return '';
  try{
    const url=new URL(String(value).replace(/\{size\}/gi,'400'));
    if(!['http:','https:'].includes(url.protocol)||!['imge.kugou.com','imgessl.kugou.com','img.kugou.com'].includes(url.hostname)
      ||url.username||url.password||url.port)return '';
    url.protocol='https:';return url.href;
  }catch{return '';}
}
function artistCandidates(data,key){
  const matched=new Map();let strongest=0;
  for(const row of list(data,'lists','info','list')??[]){
    const id=numericId(row?.AuthorId??row?.author_id),name=clean(row?.AuthorName??row?.author_name);
    const rank=artistKeywordRank(name,key);if(!id||!rank||rank<strongest)continue;
    if(rank>strongest){matched.clear();strongest=rank;}matched.set(id,{id,name,total:count(row.AlbumCount)});
  }
  return matched;
}
function albumRow(row,artist){
  const id=numericId(row?.album_id),title=clean(row?.album_name);
  if(!id||!title)return null;
  const date=clean(row.publish_date).match(/^\d{4}-\d{2}-\d{2}/)?.[0]??'';
  return {id,title,artist:credit(row.authors)||clean(row.author_name)||artist,date,cover:jacket(row.sizable_cover)||jacket(row.cover)};
}
function trackRow(row,id){
  if(numericId(row?.base?.album_id)!==id)return null;
  const trackId=hash(row?.audio_info?.hash)||hash(row?.audio_info?.hash_128);
  const title=clean(row?.base?.audio_name);
  if(!trackId||!title)return null;
  const artist=credit(row.authors)||clean(row.base.author_name),album=clean(row.album_info?.album_name);
  const cover=jacket(row.album_info?.cover);
  return {id:trackId,title,artist,...(album?{album}:{}),...(cover?{cover}:{})};
}
function createKugouArtistCatalog(call){
  const artists=new Map();
  async function exactArtists(query){
    const key=exactKey(query);
    if(artists.has(key))return artists.get(key);
    const data=body(await call('search',{type:'author',keywords:query,page:1,pagesize:RELEASE_PAGE}));
    if(!list(data,'lists','info','list'))throw Error('酷狗音乐歌手目录暂不可用');
    const matches=artistCandidates(data,key);
    let preferred=matches.size===1?matches.values().next().value:null;
    if(matches.size>1){
      // Corroboration can pick one identity, but an unavailable song search never
      // makes verified same-name artist records disappear.
      try{
        const songs=body(await call('search',{type:'song',keywords:query,page:1,pagesize:RELEASE_PAGE}));
        const endorsed=new Set();
        for(const row of list(songs,'lists','info','list')??[]){
          const ids=Array.isArray(row?.SingerId)?row.SingerId:[];
          const id=ids.length===1?numericId(ids[0]):'';
          if(id&&matches.has(id)&&exactKey(row.SingerName)===exactKey(matches.get(id).name))endorsed.add(id);
        }
        if(endorsed.size===1)preferred=matches.get(endorsed.values().next().value);
      }catch{}
    }
    const resolved={matches,preferred};
    if(matches.size)artists.set(key,resolved);if(artists.size>80)artists.delete(artists.keys().next().value);
    return resolved;
  }
  async function releases(query,offset=0,selectedId){
    if(typeof query!=='string'||!query.trim()||query.trim().length>60||!Number.isSafeInteger(offset)
      ||offset<0||offset>10000||offset%RELEASE_PAGE!==0)throw Error('无效的歌手目录查询');
    const selection=selectedId==null||selectedId===''?null:numericId(selectedId);
    if(selection==='')return null;
    query=query.trim();
    const {matches,preferred}=await exactArtists(query);
    const match=selection?matches.get(selection):preferred;
    if(!match){
      if(selection||matches.size<2)return null;
      return {artist:{id:'',name:query},items:[],total:null,next:null,
        choices:[...matches.values()].map(({id,name})=>({id,name}))};
    }
    const data=body(await call('artist_albums',{id:match.id,page:1+offset/RELEASE_PAGE,pagesize:RELEASE_PAGE}));
    const rows=list(data,'albums','list','lists','info');
    if(!rows)throw Error('酷狗音乐专辑目录暂不可用');
    const unique=new Map();
    for(const row of rows){const release=albumRow(row,match.name);if(release)unique.set(release.id,release);}
    const providerTotal=Array.isArray(data)?null:count(data?.total);
    const end=offset+rows.length;
    const next=rows.length===RELEASE_PAGE&&(providerTotal===null||end<providerTotal)?end:null;
    return {artist:{id:match.id,name:match.name},items:[...unique.values()],total:providerTotal??(next===null?end:match.total),next};
  }
  async function tracks(rawId){
    const id=numericId(rawId);
    if(!id)throw Error('无效的专辑编号');
    const items=new Map();
    let total=null,rawCount=0,incomplete=false;
    for(let page=1;page<=MAX_TRACK_PAGES;page++){
      let data,rows;
      try{
        data=body(await call('album_songs',{id,page,pagesize:TRACK_PAGE}));
        rows=list(data,'songs','list','lists','info');
        if(!rows)throw Error('酷狗音乐专辑曲目暂不可用');
      }catch(error){if(page===1)throw error;return {items:[...items.values()],total,complete:false};}
      total=count(data?.total)??total;
      rawCount+=rows.length;
      const before=items.size;
      for(const row of rows){const mapped=trackRow(row,id);const key=mapped?.id.toLowerCase();if(!key||items.has(key))incomplete=true;else items.set(key,mapped);}
      if(!rows.length||rows.length<TRACK_PAGE||total!==null&&rawCount>=total)
        return {items:[...items.values()],total,complete:!incomplete&&(total===null||items.size>=total)};
      if(before===items.size)return {items:[...items.values()],total,complete:false};
    }
    return {items:[...items.values()],total,complete:false};
  }
  return {releases,tracks};
}
module.exports={createKugouArtistCatalog};
