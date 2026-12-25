import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createKugouArtistCatalog}=require('../src/main/online/kugou-artist-catalog.cjs');
const ok=data=>({body:{status:1,data}});
const release=i=>({album_id:i,album_name:'发行 '+i,author_name:'陶喆',publish_date:'2025-04-15 00:00:00',sizable_cover:'http://imge.kugou.com/stdmusic/{size}/cover.jpg'});
const track=(n,id=1)=>({base:{album_id:id,audio_name:'曲目 '+n,author_name:'陶喆'},audio_info:{hash:n.toString(16).padStart(32,'0')},album_info:{album_name:'发行 1',cover:'http://imge.kugou.com/stdmusic/{size}/cover.jpg'}});
test('酷狗精确歌手匹配，按 offset 翻完整发行目录并保留真实封面',async()=>{
  const calls=[];
  const catalog=createKugouArtistCatalog(async(method,p)=>{
    calls.push([method,p]);
    if(method==='search')return ok({lists:[{AuthorId:234,AuthorName:'陶喆模仿者'},{AuthorId:123,AuthorName:'陶喆',AlbumCount:21}]});
    assert.equal(p.id,'123');
    return ok(p.page===1?Array.from({length:20},(_,i)=>release(i+1)):[release(21)]);
  });
  assert.equal(await catalog.releases('陶',0),null);
  const first=await catalog.releases('陶喆',0);
  assert.deepEqual(first.artist,{id:'123',name:'陶喆'});
  assert.equal(first.items.length,20);assert.equal(first.next,20);assert.equal(first.total,21);
  assert.equal(first.items[0].cover,'https://imge.kugou.com/stdmusic/400/cover.jpg');
  assert.equal(first.items[0].date,'2025-04-15');
  const last=await catalog.releases('陶喆',20);
  assert.equal(last.total,21);assert.equal(last.next,null);assert.equal(last.items[0].id,'21');
  assert.equal(calls.filter(([op])=>op==='search').length,2);
  await assert.rejects(catalog.releases('陶喆',3),/无效/);
});
test('同名酷狗歌手不猜，专辑歌曲按 ID 与原始音频哈希验证并继续翻页',async()=>{
  const pages=[];
  const catalog=createKugouArtistCatalog(async(method,p)=>{
    if(method==='search')return ok(p.type==='author'?{lists:[{AuthorId:1,AuthorName:'chilldspot'},{AuthorId:2,AuthorName:'Chilldspot'}]}:{lists:[{SingerId:[1],SingerName:'chilldspot'},{SingerId:[2],SingerName:'chilldspot'}]});
    if(method==='artist_albums'){assert.equal(p.id,'2');assert.equal(p.page,2);return ok([release(21)]);}
    pages.push(p.page); assert.equal(p.id,'1');
    return ok({total:31,songs:p.page===1?Array.from({length:30},(_,i)=>track(i+1)):[track(31)]});
  });
  assert.deepEqual(await catalog.releases('chilldspot',0),{
    artist:{id:'',name:'chilldspot'},items:[],total:null,next:null,
    choices:[{id:'1',name:'chilldspot'},{id:'2',name:'Chilldspot'}]
  });
  assert.equal(await catalog.releases('chilldspot',0,'8'),null);
  assert.equal(await catalog.releases('chilldspot',0,'../2'),null);
  assert.equal((await catalog.releases('chilldspot',20,'2')).items[0].id,'21');
  const result=await catalog.tracks('1');
  assert.deepEqual(pages,[1,2]);assert.equal(result.total,31);assert.equal(result.items.length,31);assert.equal(result.complete,true);
  assert.equal(result.items[0].id,'1'.padStart(32,'0'));assert.equal(result.items[0].album,'发行 1');
  await assert.rejects(catalog.tracks('../1'),/无效/);
});
test('错专辑或中断不能冒充完整专辑曲目',async()=>{
  const foreign=createKugouArtistCatalog(async()=>ok({total:2,songs:[track(1),track(2,9)]}));
  assert.deepEqual(await foreign.tracks('1'),{items:[{id:'1'.padStart(32,'0'),title:'曲目 1',artist:'陶喆',album:'发行 1',cover:'https://imge.kugou.com/stdmusic/400/cover.jpg'}],total:2,complete:false});
  const broken=createKugouArtistCatalog(async(_,p)=>{
    if(p.page>1)throw Error('timeout');
    return ok({total:50,songs:Array.from({length:30},(_,i)=>track(i+1))});
  });
  const partial=await broken.tracks('1');assert.equal(partial.items.length,30);assert.equal(partial.complete,false);assert.equal(partial.total,50);
});


test('同名艺人仅在平台单人歌曲署名唯一佐证时选择正确的 ID',async()=>{
  const api=createKugouArtistCatalog(async(method,p)=>{
    if(method==='search')return ok(p.type==='author'?{lists:[{AuthorId:1,AuthorName:'陶喆'},{AuthorId:2,AuthorName:'陶喆'}]}:{lists:[{SingerId:[2],SingerName:'陶喆'},{SingerId:[1,8],SingerName:'陶喆、其他歌手'},{SingerId:[1],SingerName:'景陶喆'}]});
    assert.equal(p.id,'2');return ok([release(1)]);
  });
  assert.equal((await api.releases('陶喆',0)).artist.id,'2');
});


test('verified same-name choices remain available when song corroboration fails',async()=>{
  const catalog=createKugouArtistCatalog(async(method,p)=>{
    assert.equal(method,'search');
    if(p.type==='song')throw Error('offline');
    return ok({lists:[{AuthorId:1,AuthorName:'Exact'},{AuthorId:2,AuthorName:'exact'},{AuthorId:3,AuthorName:'Exact cover'}]});
  });
  const result=await catalog.releases('Exact');
  assert.deepEqual(result.choices,[{id:'1',name:'Exact'},{id:'2',name:'exact'}]);
});
