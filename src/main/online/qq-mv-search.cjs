// QQ MV 搜索只接受歌曲详情中可确认的歌名与歌手，不使用任意输入或第三方流。
const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
const cleanTitle=value=>String(value??'').replace(/\s*[\[（(【]\s*(?:official\s*)?(?:music\s*)?(?:video|mv)\s*[\]）)】]\s*$/i,'');
const validVid=value=>typeof value==='string'&&/^[A-Za-z0-9]{1,32}$/.test(value);

async function searchQqMv(song, fetcher=globalThis.fetch){
 const title=String(song?.title??song?.name??'').trim();
 const artists=(Array.isArray(song?.singer)?song.singer:[]).map(x=>String(x?.name??'').trim()).filter(Boolean);
 if(!title||title.length>100||!artists.length||artists.some(x=>x.length>100)||typeof fetcher!=='function')return null;
 const expected=normalize(title),names=new Set(artists.map(normalize)),matches=new Set();
 // 搜索服务有时忽略组合关键词；第二次只查歌手，结果仍必须精确匹配曲名。
 for(const query of [`${title} ${artists.join(' ')}`,artists[0]]){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8000);
  try{
   const payload={comm:{ct:19,cv:1859,uin:0},req:{module:'music.search.SearchCgiService',method:'DoSearchForQQMusicDesktop',param:{grp:1,num_per_page:20,page_num:1,query,search_type:4}}};
   const response=await fetcher('https://u.y.qq.com/cgi-bin/musicu.fcg',{method:'POST',headers:{'Content-Type':'application/json','Referer':'https://y.qq.com/'},body:JSON.stringify(payload),signal:abort.signal});
   if(!response.ok)continue;
   const data=await response.json(),rows=data?.req?.data?.body?.mv?.list;
   for(const row of Array.isArray(rows)?rows:[]){
    const singers=Array.isArray(row?.singer_list)?row.singer_list.map(s=>normalize(s?.name)):[];
    // 上传者视频、不可播放条目不当作官方 MV 自动选中。
    const uploaded=Boolean(row?.uploader_uin&&String(row.uploader_uin)!=='0');
    if(!uploaded&&Number(row?.notplay??0)===0&&validVid(row?.v_id)&&normalize(cleanTitle(row.mv_name))===expected&&singers.some(s=>names.has(s)))matches.add(row.v_id);
   }
  }catch{/* 网络失败时交给其他已登录平台处理。 */}finally{clearTimeout(timer);}
 }
 return matches.size===1?[...matches][0]:null;
}
module.exports={searchQqMv};
