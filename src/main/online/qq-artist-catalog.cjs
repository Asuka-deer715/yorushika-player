
const {artistKeywordRank}=require('./artist-query-match.cjs');
const normalize=value=>String(value??'').normalize('NFKC').trim().toLowerCase();
const valid=id=>typeof id==='string'&&/^[A-Za-z0-9]{1,80}$/.test(id);
const pageSize=20;
function count(value){const n=Number(value);return value!=null&&value!==''&&Number.isSafeInteger(n)&&n>=0?n:null;}
const cover=id=>'https://y.gtimg.cn/music/photo_new/T002R300x300M000'+id+'.jpg';
function createQqArtistCatalog(request,mapTrack){
  const artists=new Map();
  async function exactArtist(query){
    const key=normalize(query);
    const cached=artists.get(key);if(cached&&Date.now()<cached.until)return cached.match;
    const fetchSearch=async type=>{
      try{
        const result=await request('/search',{keyword:query,type,page:1,limit:20});
        return result?.code===200&&Array.isArray(result.items)?result.items:null;
      }catch{return null;}
    };
    const singer=await fetchSearch('singer');
    const candidates=new Map();let strongest=0;
    for(const item of singer??[]){
      const rank=artistKeywordRank(item?.singerName,query);
      if(valid(item?.singerMID)&&rank&&rank>=strongest){
        if(rank>strongest){candidates.clear();strongest=rank;}
        const releaseCount=count(item.albumNum),name=String(item.singerName).trim();
        candidates.set(item.singerMID,{id:item.singerMID,name,...(releaseCount===null?{}:{releaseCount})});
      }
    }
    let selected=candidates.size===1?candidates.values().next().value:null;
    if(!selected){
      const songs=await fetchSearch('song');
      if(!songs&&!candidates.size)throw Error('QQ 音乐歌手目录暂不可用');
      const credited=new Map();let creditRank=0;
      for(const song of songs??[])for(const credit of Array.isArray(song?.singer)?song.singer:[]){
        if(!valid(credit?.mid))continue;
        const candidate=candidates.get(credit.mid);
        const rank=candidates.size?(candidate&&normalize(candidate.name)===normalize(credit.name)?4:0):artistKeywordRank(credit?.name,query);
        if(!rank||rank<creditRank)continue;
        if(rank>creditRank){credited.clear();creditRank=rank;}
        credited.set(credit.mid,candidate??{id:credit.mid,name:String(credit.name).trim()});
      }
      if(credited.size===1)selected=credited.values().next().value;
      if(!candidates.size)for(const [id,value] of credited)candidates.set(id,value);
    }
    const match={artist:selected,choices:[...candidates.values()].slice(0,10)};
    if(selected||match.choices.length){artists.set(key,{match,until:Date.now()+180000});if(artists.size>80)artists.delete(artists.keys().next().value);}
    return match;
  }
  async function releases(query,offset=0,selectedId){
    if(typeof query!=='string'||!query.trim()||query.trim().length>60||!Number.isSafeInteger(offset)||offset<0||offset>10000||selectedId!==undefined&&!valid(selectedId))throw Error('无效的歌手目录查询');
    const {artist:resolved,choices}=await exactArtist(query.trim());
    const artist=selectedId===undefined?resolved:choices.find(row=>row.id===selectedId);
    if(selectedId!==undefined&&!artist)throw Error('歌手不在搜索结果中');
    if(!artist)return choices.length>1?{artist:{id:'',name:query.trim()},items:[],total:null,next:null,choices}:null;
    const result=await request('/getSingerAlbum',{singermid:artist.id,page:offset,limit:pageSize});
    const section=result?.response?.singer, data=section?.data;
    if(result?.response?.code!==0||section?.code!==0||data?.singerMid!==artist.id||!Array.isArray(data.albumList))throw Error('QQ 音乐专辑目录暂不可用');
    const items=data.albumList.filter(row=>valid(row?.albumMid)&&String(row?.albumName??'').trim()).map(row=>({
      id:row.albumMid,title:String(row.albumName).trim(),artist:String(row.singerName||artist.name),
      date:/^\d{4}-\d{2}-\d{2}$/.test(row.publishDate)?row.publishDate:'',cover:cover(row.albumMid),
    }));
    const total=count(data.total),next=offset+data.albumList.length;
    return {artist,items,total,next:data.albumList.length&&(total===null?data.albumList.length>=pageSize:next<total)?next:null};
  }
  async function tracks(id){
    if(!valid(id))throw Error('无效的专辑编号');
    const result=await request('/getAlbumInfo',{albummid:id}),d=result?.response?.data;
    if(result?.response?.code!==0||d?.mid!==id||!Array.isArray(d.list))throw Error('QQ 音乐专辑曲目暂不可用');
    const rows=d.list.map(track=>mapTrack(track)).filter(track=>track&&valid(track.id));
    const total=count(d.songnum)??count(d.total_song_num)??count(d.cur_song_num);
    return {items:rows,total,complete:rows.length===d.list.length&&(total===null||rows.length>=total)};
  }
  return {releases,tracks};
}
module.exports={createQqArtistCatalog};
