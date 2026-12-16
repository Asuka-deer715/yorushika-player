import test from 'node:test';
import assert from 'node:assert/strict';
import { CatalogView } from '../dist/browser/desktop/catalog/catalog-view.js';

class Element {
 children=[];
 attributes=new Map();
 style={};
 classList={add(){}};
 isConnected=true;
 open=false;
 constructor(tag){this.tag=tag;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 closest(){return null;}
 addEventListener(){}
 setAttribute(name,value){this.attributes.set(name,value);}
 focus(){this.focused=true;}
 all(selector){
  const matches=node=>selector.startsWith('.')?node.className?.split(' ').includes(selector.slice(1)):node.tag===selector;
  return this.children.flatMap(child=>[...(matches(child)?[child]:[]),...child.all(selector)]);
 }
 querySelector(selector){return this.all(selector)[0]??null;}
}
const record=(id,title,extras={})=>({id,name:title,kind:'audio',missing:false,url:'',...extras});

test('专辑每首曲目只显示一个核对入口，重复记录不重复，真实备选在更多里',async()=>{
 const globals={document:{createElement:tag=>new Element(tag)},localStorage:{getItem:()=>null},
  requestAnimationFrame:()=>0,window:{catalogCoverCache:{get:async()=>'fixture-cover'}}};
 const old=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 try{
  const played=[],online=[];
  const view=new CatalogView((item,queue)=>played.push({item,queue}),{
   catalogAssignments:async()=>[
    {mediaId:'shared',releaseId:'18',track:'強盗と花束'},
    {mediaId:'alternate',releaseId:'18',track:'強盗と花束'},
    {mediaId:'next',releaseId:'18',track:'春泥棒'},
    {mediaId:'missing',releaseId:'18',track:'春泥棒'},
   ],
   catalogVideos:async()=>[],
  },(...args)=>online.push(args),()=>{},()=>{},async()=>[]);
  const host=new Element('main');
  const shared=record('shared','強盗と花束 A',{sourcePath:'G:/a.flac'});
  const alternate=record('alternate','強盗と花束 B',{sourcePath:'G:/b.flac'});
  const next=record('next','春泥棒');
  view.openRelease('18');
  view.mount(host,[shared,{...shared},alternate,next,{...next},record('missing','missing',{missing:true})]);
  await new Promise(resolve=>setImmediate(resolve));
  const [first,second,third]=host.all('.catalog-track');
  assert.match(first.children[0].textContent,/強盗と花束/);
  assert.deepEqual(first.all('.catalog-match-play').map(button=>button.textContent),['核对并播放']);
  assert.deepEqual(first.all('.catalog-match-choice').map(button=>button.title),['G:/a.flac','G:/b.flac']);
  const start=first.querySelector('.catalog-match-play'),more=first.querySelector('.catalog-more');
  start.onclick();
  assert.equal(more.open,true);
  assert.equal(played.length,0);
  assert.equal(first.querySelector('.catalog-match-choice').focused,true);
  first.all('.catalog-match-choice')[1].onclick();
  assert.equal(more.open,false);
  assert.equal(played[0].item,alternate);
  assert.equal(played[0].queue[0],alternate);
  assert.equal(played[0].queue[1],next);
  assert.equal(second.all('.catalog-match-choice').length,0);
  second.querySelector('.catalog-match-play').onclick();
  assert.equal(played[1].item,next);
  const stream=third.all('button').find(button=>button.textContent==='在线收听');
  stream.onclick();
  assert.equal(online[0][4],2);
 }finally{
  for(const [key,desc] of Object.entries(old))if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key];
 }
});