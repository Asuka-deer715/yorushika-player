
import test from 'node:test';
import assert from 'node:assert/strict';
import catalogModule from '../src/main/online/netease-artist-catalog.cjs';
const {createNeteaseArtistCatalog} = catalogModule;
const wrap = body => ({status:200,body:{code:200,...body}});
const lookup = {id:4130,name:'陶喆',albumSize:22};
const cover='https://p1.music.126.net/catalog/cover.jpg';
const item = index => ({id:100+index,name:'发行 '+index,artists:[lookup],publishTime:Date.UTC(2025,3,15),picUrl:cover});
test('NetEase corroborates duplicate names against song credits, pages releases and checks album identity', async()=>{
  const calls=[];
  const api=createNeteaseArtistCatalog(async(route,args)=>{
    calls.push([route,args]);
    if (route==='cloudsearch') return args.type===100 ? wrap({result:{artists:[lookup,{id:4140,name:'陶喆'}]}})
      : wrap({result:{songs:[{ar:[lookup,{id:123,name:'其他歌手'}]},{ar:[lookup]}]}});
    if (route==='artist_album') return wrap({artist:lookup,more:args.offset===0,hotAlbums:Array.from({length:args.offset===0 ? 20 : 2},(_,i)=>item(args.offset+i))});
    return wrap({album:{...item(0),size:2},songs:[{id:914,name:'普通朋友',ar:[lookup]},{id:915,name:'普通朋友 (Live)',ar:[lookup]}]});
  });
  const first=await api.releases('陶喆');
  assert.deepEqual(first.artist,{id:'4130',name:'陶喆'});
  assert.deepEqual(first.items[0],{id:'100',title:'发行 0',artist:'陶喆',date:'2025-04-15',cover});
  assert.equal(first.total,22);
  assert.equal(first.next,20);
  const second=await api.releases('陶喆',20);
  assert.deepEqual(second.items.map(row=>row.id),['120','121']);
  assert.equal(second.next,null);
  assert.equal(calls.filter(([route])=>route==='cloudsearch').length,2);
  assert.equal(calls.every(([,args])=>!('cookie' in args)),true);
  assert.deepEqual(await api.tracks('100'),{total:2,complete:true,items:[
    {id:'914',title:'普通朋友',artist:'陶喆',album:'发行 0',cover},
    {id:'915',title:'普通朋友 (Live)',artist:'陶喆',album:'发行 0',cover}]});
  await assert.rejects(api.tracks('101'),/曲目暂不可用/);
  await assert.rejects(api.tracks('../100'),/无效/);
});
test('NetEase requires exact artist identity, and labels partial or untrusted album data correctly',async()=>{
  let count=0;
  const api=createNeteaseArtistCatalog(async(route,args)=>{
    count++;
    if (route==='cloudsearch') return args.type===100 ? wrap({result:{artists:[{id:31,name:'chilldspot tribute'}]}})
      : wrap({result:{songs:[{ar:[{id:31,name:'chilldspot tribute'}]}]}});
    return wrap({album:{id:11,name:'发行',size:12,picUrl:'https://evil.example/cover.jpg'},songs:[{id:14,name:'歌',artists:[{name:'歌手'}]}]});
  });
  assert.equal(await api.releases('chilldspot'),null);
  assert.equal(await api.releases('chilldspot'),null);
  assert.equal(count,4);
  assert.deepEqual(await api.tracks('11'),{total:12,complete:false,items:[{id:'14',title:'歌',artist:'歌手',album:'发行',cover:''}]});
});
test('NetEase offers unresolved exact artist choices and validates the selected identity',async()=>{
  const a={id:2,name:'Same Name'}, b={id:3,name:'Same Name'}, outsider={id:4,name:'Other'};
  let releases=0;
  const api=createNeteaseArtistCatalog(async(route,args)=>{
    if (route==='artist_album') {
      releases++;
      assert.equal(args.id,'3');
      return wrap({artist:b,total:1,more:false,hotAlbums:[{id:50,name:'Selected album'}]});
    }
    return args.type===100 ? wrap({result:{artists:[a,b,outsider]}}) : wrap({result:{songs:[{ar:[a]},{ar:[b]}]}});
  });
  assert.deepEqual(await api.releases('Same Name'),{artist:{id:'',name:'Same Name'},items:[],total:null,next:null,choices:[{id:'2',name:'Same Name'},{id:'3',name:'Same Name'}]});
  assert.equal(await api.releases('Same Name',0,'4'),null);
  assert.equal(releases,0);
  assert.equal((await api.releases('Same Name',0,'3')).items[0].title,'Selected album');
});
test('NetEase recognizes disclosed aliases without overriding an exact primary name',async()=>{
  const a={id:2,name:'Artist A',alias:['Public Alias','Artist B']}, b={id:3,name:'Artist B'};
  const api=createNeteaseArtistCatalog(async(route,args)=>route==='cloudsearch'
    ? wrap({result:{artists:[a,b]}})
    : wrap({artist:args.id==='2'?a:b,more:false,hotAlbums:[]}));
  assert.equal((await api.releases('public alias')).artist.id,'2');
  assert.equal((await api.releases('Artist B')).artist.id,'3');
  assert.equal(await api.releases('Artist B',0,'2'),null);
});
