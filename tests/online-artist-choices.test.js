
import test from 'node:test';
import assert from 'node:assert/strict';
import {OnlineArtistWorks} from '../dist/browser/desktop/search/online-artist-works.js';

const settle=async()=>{for(let i=0;i<18;i++)await Promise.resolve();};
const find=(node,predicate)=>predicate(node)?node:(node.children??[]).filter(c=>typeof c==='object').map(c=>find(c,predicate)).find(Boolean);
const scope=t=>{
 const old={document:globalThis.document,localStorage:globalThis.localStorage};
 function element(tag){
  return {tag,children:[],dataset:{},textContent:'',attributes:{},append(...c){this.children.push(...c);},
    replaceChildren(...c){this.children=c;},setAttribute(k,v){this.attributes[k]=v;},
    hasChildNodes(){return this.children.length>0||!!this.textContent;}};
 }
 globalThis.document={createElement:element};
 globalThis.localStorage={getItem:k=>k==='online-source-priority'?'["qq","netease","kugou"]':null};
 t.after(()=>Object.assign(globalThis,old));
};

test('unresolved same-name matches show two explicit choices, only the selected identity reaches the provider',async t=>{
 scope(t); const calls=[];
 const wanted={id:'artist2',name:'同名歌手',releaseCount:18};
 const mock={artistReleases:async(q,offset,p,id)=>{
  calls.push([q,offset,p,id]);
  if(!id)return {artist:{id:'',name:q},items:[],total:null,next:null,choices:[{id:'artist1',name:q,releaseCount:2},wanted]};
  return {artist:wanted,items:[{id:'rel2',title:'需要的专辑',artist:q,date:'',cover:''}],total:1,next:null};
 }};
 const view=new OnlineArtistWorks('同名歌手',mock,()=>{},assert.fail);
 view.show('catalog',true);await settle();
 const one=find(view.element,e=>e.className==='result-artist-suggestions');
 assert.ok(one);assert.equal(one.children.length,3);assert.equal(one.children[2].children[1].textContent,'发行 18 张');
 one.children[2].onclick();await settle();
 assert.deepEqual(calls,[['同名歌手',0,'qq',undefined],['同名歌手',0,'qq','artist2']]);
 assert.ok(find(view.element,e=>e.title?.includes('需要的专辑')));
 assert.equal(find(view.element,e=>e.className==='result-artist-suggestions'),undefined);
});
test('unconfirmed aliases are suggestions, never auto-selected; a source change ignores prior responses',async t=>{
 scope(t);const calls=[];let finish;
 const api={artistReleases:(q,offset,p,id)=>{
  calls.push([q,p,id]);
  if(p==='qq'&&q==='昵称')return new Promise(resolve=>{finish=resolve;});
  if(q==='全名')return Promise.resolve({artist:{id:'aa',name:q},items:[{id:'rel',title:'作品',artist:q,date:'',cover:''}],total:1,next:null});
  return Promise.resolve(null);
 }};
 const view=new OnlineArtistWorks('昵称',api,()=>{},assert.fail);view.show('catalog',true);
 view.suggestArtists(['全名','其他艺人']);const netease=find(view.element,e=>e.dataset?.provider==='netease');netease.onclick();
 await settle();finish({artist:{id:'wrong',name:'过期歌手'},items:[],total:0,next:null});await settle();
 const choices=find(view.element,e=>e.className==='result-artist-suggestions');
 assert.ok(choices);assert.deepEqual(calls,[['昵称','qq',undefined],['昵称','netease',undefined]]);
 choices.children[1].onclick();await settle();
 assert.deepEqual(calls.at(-1),['全名','netease',undefined]);assert.ok(find(view.element,e=>e.title?.includes('作品')));
 assert.equal(find(view.element,e=>e.textContent.includes('过期歌手')),undefined);
});


test('a corroborated full song credit outranks ambiguous partial artist hits without asking the user to pick',async t=>{
 scope(t); const calls=[];
 const full='ずっと真夜中でいいのに。';
 const api={artistReleases:async(q,offset,p)=>{
  calls.push(q);
  return q==='真夜中'?{artist:{id:'',name:q},items:[],total:null,next:null,choices:[{id:'other',name:'真夜中 ORANGE'}]}:
   {artist:{id:'correct',name:full},items:[{id:'release',title:'沈香学',artist:full,date:'',cover:''}],total:1,next:null};
 }};
 const view=new OnlineArtistWorks('真夜中',api,()=>{},assert.fail);view.show('catalog',true);await settle();
 view.suggestArtists([full],full);await settle();
 assert.deepEqual(calls,['真夜中',full]);
 assert.ok(find(view.element,e=>e.title?.includes('沈香学')));
 assert.equal(find(view.element,e=>e.className==='result-artist-suggestions'),undefined);
});


test('paging uses the verified query even when provider adds a translated suffix to its display name',async t=>{
 scope(t);const calls=[];
 const hint='ずっと真夜中でいいのに。',display=hint+' (永远是深夜有多好)';
 const api={artistReleases:async(q,offset)=>{
  calls.push([q,offset]);
  return {artist:{id:'artist9',name:display},items:[{id:'album'+offset,title:'作品 '+offset,artist:display,date:'',cover:''}],total:2,next:offset===0?20:null};
 }};
 const view=new OnlineArtistWorks(hint,api,()=>{},assert.fail);view.show('catalog',true);await settle();
 assert.deepEqual(calls,[[hint,0],[hint,20]]);
});
