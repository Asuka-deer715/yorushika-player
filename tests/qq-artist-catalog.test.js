
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createQqArtistCatalog}=require('../src/main/online/qq-artist-catalog.cjs');
const artist={singerMID:'artist9',singerName:'陶喆'};
const album=i=>({albumMid:'album'+i,albumName:'发行 '+i,singerName:'陶喆',publishDate:'2025-04-15'});
test('QQ artist catalog resolves exact credit, pages provider albums by offset, and keeps exact editions',async()=>{
  const calls=[];
  const catalog=createQqArtistCatalog(async(route,params)=>{
    calls.push([route,params]);
    if(route==='/search')return {code:200,items:[{singerMID:'other',singerName:'陶喆Tribute'},artist]};
    if(route==='/getSingerAlbum')return {response:{code:0,singer:{code:0,data:{singerMid:'artist9',total:22,albumList:Array.from({length:params.page===0?20:2},(_,i)=>album(params.page+i))}}}};
    return {response:{code:0,data:{mid:'album0',songnum:2,list:[{id:'t01',title:'普通朋友'},{id:'t02',title:'普通朋友 (Live)'}]}}};
  },track=>track);
  assert.equal(await catalog.releases('陶',0),null);
  const first=await catalog.releases('陶喆',0);assert.equal(first.total,22);assert.equal(first.next,20);assert.equal(first.items.length,20);
  const rest=await catalog.releases('陶喆',first.next);assert.equal(rest.next,null);assert.deepEqual(rest.items.map(x=>x.id),['album20','album21']);
  assert.deepEqual(calls.filter(([route])=>route==='/search').map(([,p])=>p.type),['singer','song','singer']);
  assert.equal(first.items[0].cover,'https://y.gtimg.cn/music/photo_new/T002R300x300M000album0.jpg');
  assert.equal((await catalog.tracks('album0')).complete,true);
  await assert.rejects(catalog.tracks('album1'),/曲目暂不可用/);
  await assert.rejects(catalog.tracks('../song'),/无效/);
  await assert.rejects(catalog.releases('陶喆',-1),/无效/);
});
test('duplicate exact artist names are not guessed; incomplete release is not represented as complete',async()=>{
  const catalog=createQqArtistCatalog(async(route)=>route==='/search'?{code:200,items:[]}:{response:{code:0,data:{mid:'album0',songnum:40,list:[{id:'ok'}]}}},x=>x);
  assert.equal(await catalog.releases('陶喆',0),null);
  assert.deepEqual(await catalog.tracks('album0'),{items:[{id:'ok'}],total:40,complete:false});
});


test('a singer-index miss recovers a unique, exact artist ID from QQ credits and does not cache an empty result',async()=>{
  let calls=0;
  const v=createQqArtistCatalog(async(route,params)=>{
    if(route==='/search'){
      if(params.type==='singer')return {code:200,items:[]};
      calls++;
      return {code:200,items:calls===1?[]:[{singer:[{mid:'band5',name:'CHILLDSPOT'},{mid:'cover9',name:'chilldspot tribute'}]}]};
    }
    return {response:{code:0,singer:{code:0,data:{singerMid:'band5',total:1,albumList:[{...album(0),singerName:'chilldspot'}]}}}};
  },x=>x);
  assert.equal(await v.releases('chilldspot',0),null);
  const result=await v.releases('chilldspot',0);assert.equal(result.artist.id,'band5');assert.equal(result.items.length,1);
});



test('same-name directory rows resolve only when QQ song credits support one exact ID',async()=>{
  const seen=[];
  const source=createQqArtistCatalog(async(route,p)=>{
    seen.push(route);
    if(route==='/search')return p.type==='singer'?{code:200,items:[artist,{...artist,singerMID:'duplicate'}]}:{code:200,items:[{singer:[{mid:'artist9',name:'陶喆'},{mid:'duplicate',name:'陶喆翻唱'}]}]};
    return {response:{code:0,singer:{code:0,data:{singerMid:'artist9',total:1,albumList:[album(0)]}}}};
  },x=>x);
  assert.equal((await source.releases('陶喆',0)).artist.id,'artist9');
  assert.deepEqual(seen,['/search','/search','/getSingerAlbum']);
});

test('QQ exposes ambiguous exact artist choices and refuses fabricated selections',async()=>{
 const other={...artist,singerMID:'artist10',albumNum:'2'};
 const seen=[];
 const catalog=createQqArtistCatalog(async(route,args)=>{
  if(route==='/search')return args.type==='singer'?{code:200,items:[{...artist,albumNum:'20'},other]}:{code:200,items:[{singer:[{mid:'artist9',name:'陶喆'}]},{singer:[{mid:'artist10',name:'陶喆'}]}]};
  seen.push(args.singermid);
  return {response:{code:0,singer:{code:0,data:{singerMid:args.singermid,total:1,albumList:[album(0)]}}}};
 },x=>x);
 const choices=(await catalog.releases('陶喆',0)).choices;
 assert.deepEqual(choices.map(x=>[x.id,x.releaseCount]),[['artist9',20],['artist10',2]]);
 await assert.rejects(catalog.releases('陶喆',0,'external'),/不在搜索结果/);
 assert.equal((await catalog.releases('陶喆',0,'artist10')).artist.id,'artist10');
 assert.deepEqual(seen,['artist10']);
});
