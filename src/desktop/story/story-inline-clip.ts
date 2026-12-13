import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {Player} from '../playback/player.js';
import type {MediaRecord} from '../../shared/library.js';
import {formatClipTime,type StoryClip} from './personal-story-store.js';
import {playStoryClip} from './story-clip-player.js';
/** 歌名本身即播放入口；进度只画一条细线，不创建额外音频元素。 */
export function storyInlineClip(player:Player,clip:StoryClip,records:MediaRecord[],report:(s:string)=>void){
 const element=document.createElement('button');element.type='button';element.className='story-inline-clip';
 const mark=document.createElement('span'),name=document.createElement('span'),time=document.createElement('small'),line=document.createElement('i');
 name.textContent=records.find(row=>row.id===clip.mediaId)?.name??uiTextTW('音乐片段');time.textContent=`${formatClipTime(clip.start)}—${formatClipTime(clip.end)}`;line.setAttribute('aria-hidden','true');element.append(mark,name,time,line);
 const controller=new AbortController();let stop:(()=>void)|undefined;let own=false;
 const sync=()=>{const current=own&&!player.media.paused&&player.media.currentTime>=clip.start&&player.media.currentTime<clip.end;mark.textContent=current?'Ⅱ':'▷';element.setAttribute('aria-label',(current?uiTextTW('暂停片段：'):'播放片段：')+name.textContent);element.setAttribute('aria-pressed',String(current));line.style.transform=`scaleX(${own?Math.max(0,Math.min(1,(player.media.currentTime-clip.start)/(clip.end-clip.start))):0})`;};
 const play=()=>{stop?.();own=true;stop=playStoryClip(player,clip,records,report);sync();};
 element.onclick=event=>{event.stopPropagation();if(own&&!player.media.paused){stop?.();own=false;sync();}else play();};
 player.addEventListener('change',sync,{signal:controller.signal});player.addEventListener('play-session',()=>{if(own&&player.current?.id!==clip.mediaId)own=false;},{signal:controller.signal});sync();
 return {element,play,stop:()=>{stop?.();own=false;sync();},destroy:()=>controller.abort()};
}
