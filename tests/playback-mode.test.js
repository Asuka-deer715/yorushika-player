import test from 'node:test';import assert from 'node:assert/strict';
class Media extends EventTarget{constructor(){super();this.paused=true;this.loop=false;this.volume=1;}pause(){this.paused=true;}play(){this.paused=false;return Promise.resolve();}}
test('playback modes control boundaries, repeat and shuffle',async()=>{const previous={Audio:globalThis.Audio,document:globalThis.document,storage:globalThis.localStorage,random:Math.random};const values=new Map();globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};try{const {Player}=await import('../dist/browser/desktop/playback/player.js');const p=new Player();const a={id:'a',kind:'audio',url:'a'},b={id:'b',kind:'audio',url:'b'};await p.play(b,[a,b]);p.setMode('sequence');p.audio.dispatchEvent(new Event('ended'));assert.equal(p.current.id,'b');p.setMode('list');p.audio.dispatchEvent(new Event('ended'));assert.equal(p.current.id,'a');p.setMode('single');assert.equal(p.audio.loop,true);assert.equal(p.video.loop,true);p.setMode('shuffle');assert.equal(p.audio.loop,false);Math.random=()=>0;p.next(1);assert.equal(p.current.id,'b');assert.equal(values.get('desktop-play-mode'),'shuffle');}finally{globalThis.Audio=previous.Audio;globalThis.document=previous.document;globalThis.localStorage=previous.storage;Math.random=previous.random;}});

test('catalog navigation skips unresolvable songs but an explicit click does not',async()=>{
 const original={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null,setItem(){}};
 try{
  const {Player}=await import('../dist/browser/desktop/playback/player.js');
  const p=new Player(), a={id:'a',kind:'audio',url:'a'}, gap={id:'catalog-audio:6:1',kind:'audio',url:'',missing:true}, c={id:'c',kind:'audio',url:'c'};
  const queue=[a,gap,c], seen=[];
  p.prepare=async item=>{seen.push(item.id);return null};
  p.setMode('sequence');
  await p.play(a,queue);
  await p.play(gap,queue);
  assert.equal(p.current.id,'a');
  assert.deepEqual(seen,[gap.id]);
  p.audio.dispatchEvent(new Event('ended'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(p.current.id,'c');
  assert.deepEqual(seen,[gap.id,gap.id]);
  let respond; p.prepare=()=>new Promise(resolve=>{respond=resolve});
  await p.play(a,queue);
  p.audio.dispatchEvent(new Event('ended'));
  await p.play(c,queue);
  respond(null);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(p.current.id,'c','a stale failed prepare cannot override manual selection');
 }finally{Object.assign(globalThis,original);}
});


test('PR27 port: preserves queue order and retries the same failed stream without modifying its record',async()=>{
 const {Player,replaceQueueSource}=await import('../dist/browser/desktop/playback/player.js');
 const old={id:'catalog-audio:15:1',kind:'audio',url:'',missing:true};
 const chosen={id:'qq:123',kind:'audio',url:'local-media://qq/123'};
 const other={id:'local',kind:'audio',url:'local-media://library/local'};
 assert.deepEqual(replaceQueueSource([old,other,chosen,chosen],old,chosen),[other,chosen]);
 const previous={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage};
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null,setItem(){}};
 try{
  const p=new Player();
  await p.play(chosen,[chosen,other]);p.audio.currentTime=11;p.audio.error={code:2};
  p.toggle();assert.match(p.audio.src,/^local-media:\/\/qq\/123\?retry=\d+$/);
  assert.equal(p.queue[0].url,chosen.url);assert.equal(p.startPosition,11);
  p.audio.error=null;
  let respond;p.prepare=()=>new Promise(resolve=>{respond=resolve});
  const request=p.play(old,[chosen,old]);
  p.toggle();respond(other);await request;
  assert.equal(p.current,chosen);assert.equal(p.audio.paused,true);
 }finally{Object.assign(globalThis,previous);}
});
