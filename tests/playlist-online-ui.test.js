import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlaybackMore} from '../dist/browser/desktop/playback/playback-more.js';

test('在线歌曲从播放栏加入指定本地歌单',async()=>{
 class Element {constructor(){this.children=[];this.isConnected=true;this.hidden=false;this.style={};}setAttribute(){}addEventListener(){}append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;}getBoundingClientRect(){return {right:100,top:100};}closest(){return null;}contains(){return false;}}
 const previousDocument=globalThis.document,previousWindow=globalThis.window,previousStorage=globalThis.localStorage;
 try{
  const body=new Element();globalThis.document={body,createElement:()=>new Element(),addEventListener(){}};globalThis.window={innerWidth:1000,innerHeight:800,addEventListener(){}};globalThis.localStorage={getItem:()=>null};
  const track={id:'qq:abc123',name:'歌手 - 曲目',kind:'audio',url:'local-media://qq/abc123',missing:false};const added=[];
  const api={playlists:async()=>[{id:'list',name:'收藏',mediaIds:[]}],addOnlineToPlaylist:async(id,item)=>{added.push([id,item.id]);return [];}};
  const button=createPlaybackMore({current:track},api,()=>undefined,()=>{});await button.onclick();const panel=body.children[0];
  const entry=panel.children.find(element=>element.textContent==='收藏');assert.ok(entry);await entry.onclick();assert.deepEqual(added,[['list','qq:abc123']]);
 }finally{globalThis.document=previousDocument;globalThis.window=previousWindow;globalThis.localStorage=previousStorage;}
});
