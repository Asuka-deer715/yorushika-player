// B站公开稿件/分P/合集目录，仅从当前官方视频页面读取必要元数据。
const BV=/^BV[0-9A-Za-z]{10}$/;
const positive=(value,max=10000)=>Number.isSafeInteger(value)&&value>0&&value<=max;
const clean=s=>typeof s==='string'?s.trim().slice(0,200):'';
function sourceFor(bvid,part,title,cid,duration,videoTitle){
 if(!BV.test(bvid)||!positive(part))return null;
 return {platform:'bilibili',remoteId:bvid,part,key:'bilibili:'+bvid+':'+part,url:'https://www.bilibili.com/video/'+bvid+'/?p='+part,title:clean(title)||bvid,...(clean(videoTitle)?{videoTitle:clean(videoTitle)}:{}),...(positive(cid,Number.MAX_SAFE_INTEGER)?{cid}:{}),...(Number.isFinite(duration)&&duration>0&&duration<=86400?{duration}:{} )};
}
function locationSource(raw){
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='www.bilibili.com'||u.username||u.password||u.port)return null;
 const bvid=u.pathname.match(/^\/video\/(BV[0-9A-Za-z]{10})\/?$/)?.[1];return bvid?sourceFor(bvid,Number(u.searchParams.get('p')??1),''):null;
 }catch{return null;}
}
function parseBilibiliQueue(raw,seed){
 if(!seed||!BV.test(seed.remoteId)||!positive(seed.part)||!raw||raw.bvid!==seed.remoteId)return [];
 const pages=(Array.isArray(raw.pages)?raw.pages:[]).slice(0,1000).map(p=>sourceFor(raw.bvid,p.page,clean(p.part)||clean(raw.title),p.cid,p.duration,raw.title)).filter(Boolean).sort((a,b)=>a.part-b.part);
 const episodes=[];
 for(const e of (Array.isArray(raw.episodes)?raw.episodes:[]).slice(0,1000)){
  if(!BV.test(e.bvid))continue;
  const epPages=(Array.isArray(e.pages)?e.pages:[]).slice(0,1000);
  if(epPages.length){
   // A season entry identifies one CID. If no CID was supplied, the complete
   // multi-page video is available in its original order.
   const match=positive(e.cid,Number.MAX_SAFE_INTEGER)?epPages.filter(p=>p.cid===e.cid):epPages;
   for(const p of match){const row=sourceFor(e.bvid,p.page,clean(e.title)||clean(p.part),p.cid,p.duration,e.title);if(row)episodes.push(row);}
  }else if(e.bvid===raw.bvid&&positive(e.cid,Number.MAX_SAFE_INTEGER)){
   const row=pages.find(p=>p.cid===e.cid);if(row)episodes.push({...row,title:clean(e.title)||row.title});
  }else if(e.videos===1||positive(e.page)){
   const row=sourceFor(e.bvid,positive(e.page)?e.page:1,e.title,e.cid,e.duration,e.title);if(row)episodes.push(row);
  }
  if(episodes.length>=1000)break;
 }
 const dedupe=rows=>[...new Map(rows.map(x=>[x.key,x])).values()].slice(0,1000);
 const collection=dedupe(episodes);
 // Keep the current video within a collection only when its exact part was
 // found. Never silently replace the clicked part with a different recording.
 if(collection.length>1&&collection.some(x=>x.key===seed.key))return collection;
 const parts=dedupe(pages);
 return parts.some(x=>x.key===seed.key)?parts:[];
}
// The evaluated script returns public video metadata, never the page state object.
const readQueueScript=`(()=>{
 const d=window.__INITIAL_STATE__?.videoData;if(!d)return null;
 const page=p=>({page:p?.page,part:typeof p?.part==='string'?p.part.slice(0,200):'',cid:p?.cid,duration:p?.duration});
 const season=d.ugc_season||window.__INITIAL_STATE__?.ugc_season;
 const sections=Array.isArray(season?.sections)?season.sections.slice(0,100):[];
 let pageBudget=2000;const episodes=sections.flatMap(s=>Array.isArray(s?.episodes)?s.episodes.slice(0,1000):[]).slice(0,1000).map(e=>({bvid:e?.bvid,cid:e?.cid,page:e?.page,title:typeof e?.title==='string'?e.title.slice(0,200):'',videos:e?.arc?.videos,duration:e?.arc?.duration,pages:Array.isArray(e?.pages)?e.pages.slice(0,Math.min(1000,pageBudget)).map(p=>{pageBudget--;return page(p)}):[]}));
 const urlBvid=location.pathname.split('/')[2];
 return {bvid:d.bvid||urlBvid,title:typeof d.title==='string'?d.title.slice(0,200):'',pages:Array.isArray(d.pages)?d.pages.slice(0,1000).map(page):[],episodes};
})()`;
module.exports={sourceFor,locationSource,parseBilibiliQueue,readQueueScript};