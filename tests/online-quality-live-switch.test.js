
import test from 'node:test';
import assert from 'node:assert/strict';
import {Player} from '../dist/browser/desktop/playback/player.js';
import {setChosenAudioQuality} from '../dist/browser/desktop/playback/online-quality.js';
class Media extends EventTarget {
  paused=true; readyState=1; currentTime=0; duration=90; error=null; href='';
  set src(url){
    this.href=url;this.currentTime=0;this.error=null;
    queueMicrotask(()=>{
      if(this.href!==url)return;
      if(url.includes('quality=high')){this.error={code:2};this.dispatchEvent(new Event('error'));return;}
      this.dispatchEvent(new Event('loadedmetadata'));this.dispatchEvent(new Event('canplay'));
    });
  }
  get src(){return this.href;}
  pause(){this.paused=true;}
  async play(){this.paused=false;}
}
for(const provider of ['qq','netease','kugou'])test(provider+': quality changes immediately, verify the delivered tier, seek to the same point, and roll back a failed request',async t=>{
 const old={Audio:globalThis.Audio,document:globalThis.document,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
 const prefs=new Map(),requests=[];
 globalThis.Audio=Media;globalThis.document={createElement:()=>new Media()};
 globalThis.localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v)};
 globalThis.fetch=async(url,init)=>{requests.push([url.host,url.pathname,url.searchParams.get('quality'),init.method]);return new Response(null,{headers:{'X-Audio-Quality':'standard'}});};
 t.after(()=>Object.assign(globalThis,old));
 const player=new Player(),trackId=provider==='kugou'?'a'.repeat(32):provider==='netease'?'123':'abc',item={id:provider+':'+trackId,kind:'audio',url:'local-media://'+provider+'/'+trackId,name:'song'},queue=[item];
 let fallback=0;player.addEventListener('failure',()=>fallback++);
 await player.play(item,queue);player.audio.currentTime=31;
 setChosenAudioQuality('lossless');const work=player.switchOnlineQuality('lossless');
 assert.equal(player.displayPosition,31); assert.match(player.onlineQualityStatus,/正在切换/);
 await work;
 assert.equal(player.current,item);assert.equal(player.queue,queue);assert.equal(player.audio.paused,false);assert.equal(player.audio.currentTime,31);
 assert.equal(player.onlineQualityStatus,'平台返回: 标准 · 已降低音质');
 assert.deepEqual(requests.at(-1),[provider,'/'+trackId,'lossless','HEAD']);
 player.audio.pause();
 setChosenAudioQuality('high');await player.switchOnlineQuality('high');
 assert.equal(player.audio.paused,true);assert.equal(player.audio.currentTime,31);assert.match(player.audio.src,/quality=lossless/);
 assert.equal(prefs.get('online-audio-quality'),'lossless');assert.match(player.onlineQualityStatus,/恢复原音质/);assert.equal(fallback,0);
 setChosenAudioQuality('standard');const canceled=player.switchOnlineQuality('standard');const next={id:'local',kind:'audio',url:'local',name:'next'};
 await player.play(next,[next]);await canceled;assert.equal(player.current,next);assert.equal(player.onlineQualityStatus,'');
});
