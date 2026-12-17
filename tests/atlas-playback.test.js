import test from 'node:test';
import assert from 'node:assert/strict';
import { findPage } from '../dist/browser/desktop/story/atlas-editions.js';
import { atlasAudio } from '../dist/browser/desktop/story/song-atlas.js';
import { resolveAtlasAudio, probeAtlasAudio } from '../dist/browser/desktop/story/atlas-playback.js';

const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
test.before(() => Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{getItem:()=>null} }));
test.after(() => {
  if(before)Object.defineProperty(globalThis, 'localStorage', before);
  else delete globalThis.localStorage;
});
const name='ヨルシカ - ヒッチコック';
const row=(id)=>({id,kind:'audio',name,sourcePath:name+'.wav',url:'local-media://library/'+id,missing:false});
const first=findPage('7','ヒッチコック'), second=findPage('70','ヒッチコック');
const track={id:'1024',title:'ヒッチコック',artist:'ヨルシカ',album:'二人称'};
const sources=(extra={})=>({order:()=>['netease'],connected:async()=>true,search:async()=>[],prefetch(){},...extra});
const signal=()=>new AbortController().signal;

test('同名曲只选手动核对的本地发行版，先验证可播放，不自动找源或猜文件',async()=>{
  const a=row('A'),b=row('B');
  const unassigned=atlasAudio([a,b],[]);
  assert.equal(unassigned.size,0);
  const matches=atlasAudio([a,b],[{mediaId:a.id,releaseId:'7',track:track.title},{mediaId:b.id,releaseId:'70',track:track.title}]);
  assert.equal(matches.get(first),a);
  assert.equal(matches.get(second),b);
  const picks=[];
  const selected=await resolveAtlasAudio(second,matches.get(second),sources({order:()=>assert.fail()}),signal(),async m=>{picks.push(m.id);return true;});
  assert.equal(selected,b);
  assert.deepEqual(picks,['B']);
});

test('在线候选必须提供对应专辑，不用同名其他版、伴奏、翻唱、现场、未知专辑或账号未登录的源',async()=>{
  const candidates=[{album:'負け犬にアンコールはいらない'},{album:undefined},{album:'二人称 (Live)'},
    {artist:'Cover'},{title:track.title+' (Instrumental)'},{aliases:['伴奏版']},{aliases:['カラオケ']}];
  const bad=candidates.map((extra,i)=>({...track,id:String(30+i),...extra}));
  const calls=[];
  const deps=sources({order:()=>['qq','netease'],connected:async p=>p==='netease',
    search:async p=>{calls.push(p);return bad;},prefetch:()=>calls.push('prefetch')});
  const check=async m=>{calls.push(m.id);return true;};
  assert.equal(await resolveAtlasAudio(second,null,deps,signal(),check),null);
  assert.ok(calls.every(x=>x==='netease'));
  bad.push(track);
  const found=await resolveAtlasAudio(second,null,deps,signal(),check);
  assert.equal(found.id,'netease:1024');
  assert.deepEqual(calls.slice(-2),['netease:1024','prefetch']);
});

test('本地失效及授权平台不可播都不切歌，后备只接受同发行版，取消后不抢播',async()=>{
  const calls=[];
  const deps=sources({order:()=>['qq','netease'],search:async p=>[{...track,id:p==='qq'?'ABC':'1024'}],
    prefetch:p=>calls.push('lyrics:'+p)});
  const result=await resolveAtlasAudio(second,row('local'),deps,signal(),async item=>{
    calls.push(item.id);return item.id==='netease:1024';
  });
  assert.deepEqual(calls,['local','qq:ABC','netease:1024','lyrics:netease']);
  assert.equal(result.id,'netease:1024');
  assert.equal(await resolveAtlasAudio(second,null,deps,signal(),async()=>false),null);
  const controller=new AbortController();
  assert.equal(await resolveAtlasAudio(second,null,deps,controller.signal,async()=>{controller.abort();return true;}),null);
  assert.equal(calls.filter(c=>c.startsWith('lyrics:')).length,1);
  assert.equal(await probeAtlasAudio({...row('local'),url:'https://example.invalid'},signal()),false);
});

test('PR27 port preserves the atlas edition during recovery and skips the already failed recording',async()=>{
  const {atlasSourcePage}=await import('../dist/browser/desktop/story/atlas-playback.js');
  const wrong={...track,id:'1111',album:first.album.name};
  const failed={...track,id:'1024'};
  const valid={...track,id:'2048'};
  const search=async()=>[wrong,failed,valid];
  const firstVersion=await resolveAtlasAudio(first,null,sources({search}),signal(),async()=>true);
  assert.equal(firstVersion?.id,'netease:1111');
  const replacement=await resolveAtlasAudio(second,null,sources({search}),signal(),async()=>true,new Set(['netease:1024']));
  assert.equal(replacement?.id,'netease:2048');
  assert.equal(atlasSourcePage(replacement),second);
  const unavailable=await resolveAtlasAudio(second,null,sources({search}),signal(),async()=>true,new Set(['netease:1024','netease:2048']));
  assert.equal(unavailable,null);
});
