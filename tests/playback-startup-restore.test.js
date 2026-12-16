import test from 'node:test';
import assert from 'node:assert/strict';
class Media extends EventTarget {
 paused=true;readyState=0;duration=250;currentTime=0;error=null;
 pause(){this.paused=true;}
 play(){this.paused=false;return Promise.resolve();}
}
test('cold invalid source and tail restore must not auto-switch or discard the playhead',async()=>{
 const original={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage,window:globalThis.window};
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};globalThis.localStorage={getItem:()=>null,setItem(){}};globalThis.window={platformAccounts:{playbackError:async()=> 'network transient'}};
 try{
  const {Player}=await import('../dist/browser/desktop/playback/player.js');
  const previous={id:'qq:123',kind:'audio',url:'local-media://qq/123'},alternate={id:'other',kind:'audio',url:'local-media://library/other'};
  const p=new Player();
  p.addEventListener('failure',()=>void p.play(alternate,[previous,alternate]));
  p.restore(previous,[previous,alternate],174);
  p.audio.error={code:2};p.audio.dispatchEvent(new Event('error'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(p.current?.id,previous.id);
  assert.equal(p.audio.paused,true);
  assert.equal(p.sessionPosition,174,'beforeunload must preserve the saved seek even when media is still at zero');
  p.toggle();
  assert.equal(p.startPosition,174);
  assert.match(p.audio.src,/^local-media:\/\/qq\/123\?retry=/);
  const q=new Player();
  q.setMode('shuffle');
  q.restore(previous,[previous,alternate],250);
  q.audio.readyState=1;q.audio.dispatchEvent(new Event('loadedmetadata'));
  assert.equal(q.audio.currentTime,250);
  q.audio.dispatchEvent(new Event('ended'));
  assert.equal(q.current?.id,previous.id);
  assert.equal(q.audio.paused,true);
  q.audio.error=null;q.toggle();
  q.audio.dispatchEvent(new Event('ended'));
  assert.equal(q.current?.id,alternate.id);
 }finally{Object.assign(globalThis,original);}
});
