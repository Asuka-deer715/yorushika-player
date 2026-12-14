import type {CollectionApi,Lyrics} from '../../shared/collection.js';
import type {HomePlayback} from './tsuki-home-progress.js';
import {loadPlaybackLyrics} from '../lyrics/playback-lyrics.js';
/** 每句在右侧留白中选择稳定位置；同一句不随人物或播放进度移动。 */
export function lyricSlot(id:string,index:number):number {
 let h=2166136261;for(const c of `${id}:${index}`){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 return (h>>>0)%6;
}
export function mountTsukiHomeLyrics(root:HTMLElement,host:HTMLElement,player:HomePlayback|undefined,api:CollectionApi,origin:()=>string|undefined):void {
 if(!player)return;let id='',generation=0,lyrics:Lyrics|null=null,last='';const abort=new AbortController();
 const update=()=>{
  if(!root.isConnected){abort.abort();observer.disconnect();return;}
  const item=player.current;if(!item){host.hidden=true;return;}
  if(item.id!==id){id=item.id;const ticket=++generation;lyrics=null;host.hidden=true;last='';void loadPlaybackLyrics(api,item.id,item.name,item.kind==='mv'?origin():undefined,item.kind==='mv',undefined,item.kind==='mv'?{videoCategory:item.videoCategory}:undefined).then(result=>{if(ticket!==generation||!root.isConnected)return;lyrics=result.lyrics;update();}).catch(()=>{});return;}
  if(!lyrics){host.hidden=true;return;}const time=player.media.currentTime-lyrics.offset/1000;const lines=lyrics.tracks.original.filter(line=>line.time!==null);let index=-1;for(let i=0;i<lines.length;i++)if(lines[i].time!<=time)index=i;
  if(index<0){host.hidden=true;return;}const current=lines[index];const translationEnabled=localStorage.getItem('lyrics-translation')==='true';const key=id+':'+index+':'+translationEnabled;
  if(key!==last){last=key;host.replaceChildren();host.dataset.slot=String(lyricSlot(id,index));const main=document.createElement('p');main.textContent=current.text;host.append(main);if(translationEnabled){const translated=lyrics.tracks.translation.find(line=>line.time===current.time)?.text;if(translated){const sub=document.createElement('small');sub.textContent=translated;host.append(sub);}}if(!matchMedia('(prefers-reduced-motion: reduce)').matches)host.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'});}
  host.hidden=false;
 };
 const reload=()=>{id='';generation++;update();};player.addEventListener('change',update,{signal:abort.signal});window.addEventListener('lyrics-updated',reload,{signal:abort.signal});window.addEventListener('lyrics-offset-changed',reload,{signal:abort.signal});window.addEventListener('video-lyrics-preference-changed',reload,{signal:abort.signal});
 const observer=new MutationObserver(()=>{if(!root.isConnected){abort.abort();observer.disconnect();}});observer.observe(root.parentElement!,{childList:true});update();
}
