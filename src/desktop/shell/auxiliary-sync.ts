import {loadPlaybackLyrics} from '../lyrics/playback-lyrics.js';
import {isInstrumentalPlaceholder} from '../../shared/instrumental-lyrics.js';
import {onlineCover} from '../online/online-cover.js';
import type {Player} from '../playback/player.js';
import type {CollectionApi,Lyrics} from '../../shared/collection.js';
import type {BilibiliVideoState} from '../../shared/online-sources.js';

export function installAuxiliarySync(player:Player,api:CollectionApi,origin:()=>string|undefined,video:()=>BilibiliVideoState|null,stepVideo?:(dir:-1|1)=>void,canStepVideo?:(dir:-1|1)=>boolean){
 let id='';let data:Lyrics={offset:0,tracks:{original:[],translation:[],romaji:[]}};let cover='';let generation=0;let coverGeneration=0;let nativeSubtitleActive=false;
 // 缓存主题变量，避免每次 timeupdate（每秒 4 次）都调用 getComputedStyle 强制触发样式重排
 const readTheme=()=>{const style=getComputedStyle(document.documentElement);return Object.fromEntries(['bg','surface','text','muted','accent','line'].map(key=>[key,style.getPropertyValue('--'+key).trim()]));};
 let theme=readTheme();
 const publish=()=>{
  const clip=video();
  if(clip?.active){
   window.auxWindows.publish({theme,bilibili:true,canPrevious:canStepVideo?.(-1)??false,canNext:canStepVideo?.(1)??false,title:clip.title||'Bilibili',paused:!clip.ready||clip.paused,original:'',translation:'',cover:'./assets/bili-video.svg'});
   return;
  }
  const time=(player.displayPosition??player.media.currentTime)-data.offset/1000;
  const timedLines=data.tracks.original.filter(line=>line.time!==null);
  let activeIndex=-1;
  for(let i=0;i<timedLines.length;i++){if((timedLines[i].time as number)<=time)activeIndex=i;else break;}
  const original=activeIndex>=0?timedLines[activeIndex]:undefined;
  const prevLine=activeIndex>0?timedLines[activeIndex-1].text:'';
  const nextLine1=activeIndex+1<timedLines.length?timedLines[activeIndex+1].text:'';
  const nextLine2=activeIndex+2<timedLines.length?timedLines[activeIndex+2].text:'';
  const translation=original&&!isInstrumentalPlaceholder(data.tracks.original)?data.tracks.translation.find(line=>line.time===original.time):undefined;
  window.auxWindows.publish({theme,title:player.current?.name??'',paused:player.media.paused,position:player.displayPosition??player.media.currentTime,duration:Number.isFinite(player.displayDuration)?player.displayDuration:0,original:original?.text??'',translation:translation?.text??'',prevLine,nextLine1,nextLine2,cover});};
 const loadLyrics=async()=>{
  const current=player.current, revision=++generation;
  data={offset:0,tracks:{original:[],translation:[],romaji:[]}};
  if(!current){publish();return;}
  try{
   const {lyrics}=await loadPlaybackLyrics(api,current.id,current.name,current.kind==='mv'?origin():undefined,current.kind==='mv',undefined,current.kind==='mv'?{videoCategory:current.videoCategory}:undefined);
   if(revision===generation){data=lyrics;publish();}
  }catch{if(revision===generation)publish();}
 };
 const loadCover=async(clear=false)=>{
  const current=player.current,revision=++coverGeneration;
  if(clear)cover='';
  if(!current){publish();return;}
  let image=await api.cover(current.id).catch(()=>'');
  if(revision!==coverGeneration)return;
  const online=/^(netease|qq|kugou):(.+)$/.exec(current.id);
  if(!image&&online)image=await onlineCover(api,online[2],current.name,online[1] as 'netease'|'qq'|'kugou',current.actualTrack);
  if(!image&&current.kind==='mv'){
   const audio=origin()??await api.audioForVideo(current.id).catch(()=>null);
   if(audio)image=await api.cover(audio).catch(()=>'');
  }
  if(revision===coverGeneration){cover=image;publish();}
 };
 const load=()=>{void loadLyrics();void loadCover(true);};
 player.addEventListener('change',()=>{const next=player.current?.id??'';if(id!==next){id=next;nativeSubtitleActive=false;void load();}publish();});
 window.addEventListener('lyrics-offset-changed',()=>void loadLyrics());window.addEventListener('lyrics-updated',()=>void loadLyrics());window.addEventListener('cover-changed',()=>void loadCover());window.addEventListener('video-lyrics-preference-changed',()=>void loadLyrics());
 window.addEventListener('video-native-subtitle-changed',(event:Event)=>{const detail=(event as CustomEvent<{id?:string;active?:boolean}>).detail;if(!detail)return;if(!detail.id||detail.id===id)nativeSubtitleActive=Boolean(detail.active);});
 new MutationObserver(()=>{theme=readTheme();publish();}).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
 window.auxWindows.onRequest(publish);window.auxWindows.onAction(action=>{
  if(video()?.active){
   if(action==='toggle')void window.sources.bilibiliVideoControl('toggle').catch(()=>{});else if(action==='previous')stepVideo?.(-1);else if(action==='next')stepVideo?.(1);
   return;
  }
  if(action==='toggle')player.toggle();else if(action==='previous')player.next(-1);else if(action==='next')player.next(1);else if((action==='earlier'||action==='later')&&player.current&&!nativeSubtitleActive){const current=player.current;const offset=Math.max(-600000,Math.min(600000,data.offset+(action==='earlier'?-500:500)));void api.setOffset(current.id,offset).then(()=>{if(player.current?.id===current.id){data.offset=offset;window.dispatchEvent(new Event('lyrics-offset-changed'));publish();}});}});
 window.auxWindows.onClosed(kind=>{
  if(kind==='lyrics'){localStorage.setItem('desktop-lyrics','false');window.dispatchEvent(new Event('desktop-lyrics-changed'));}
  if(kind==='taskbar'){localStorage.setItem('taskbar-lyrics','false');window.dispatchEvent(new Event('taskbar-lyrics-changed'));}
 });
 if(localStorage.getItem('desktop-lyrics')==='true')void window.auxWindows.open('lyrics');
 if(localStorage.getItem('taskbar-lyrics')==='true')void window.auxWindows.open('taskbar');
 id=player.current?.id??'';void load();
 return publish;
}
