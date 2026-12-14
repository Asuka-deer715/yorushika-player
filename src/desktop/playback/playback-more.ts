import {showMediaInfo} from './media-info-dialog.js';
import {t} from '../localization/i18n.js';
import type {CollectionApi} from '../../shared/collection.js';
import type {Player} from './player.js';
import type {MediaRecord} from '../../shared/library.js';
import {onlineAudioId} from '../../shared/track-credit.js';
export function createPlaybackMore(player:Player,api:CollectionApi,origin:()=>MediaRecord|undefined,notify:(message:string,duration?:number)=>void){
 const button=document.createElement('button');button.type='button';button.className='quiet playback-more';button.textContent=t('更多');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','playback-more-panel');
 const panel=document.createElement('div');panel.id='playback-more-panel';panel.className='current-queue playback-more-panel';panel.hidden=true;document.body.append(panel);let generation=0;const close=()=>{generation++;panel.hidden=true;button.setAttribute('aria-expanded','false');};
 button.addEventListener('close-playback-more',close);
 const position=()=>{if(panel.hidden||!button.isConnected)return;const rect=button.getBoundingClientRect();const playerBar=button.closest('.player')?.getBoundingClientRect();panel.style.right=Math.max(12,window.innerWidth-rect.right)+'px';panel.style.bottom=Math.max(12,window.innerHeight-(playerBar?.top??rect.top)+10)+'px';};window.addEventListener('resize',position);
 button.onclick=async()=>{if(!panel.hidden){close();return;}panel.hidden=false;position();button.setAttribute('aria-expanded','true');const request=++generation;panel.textContent=t('正在读取歌单…');try{const item=player.current;if(!item){panel.textContent=t('请先播放一首歌曲');return;}
  const song=item.kind==='audio'?item:origin();
  const audio=song?.id??await api.audioForVideo(item.id);
  if(!audio){panel.replaceChildren();const info=document.createElement('button');info.className='menu-info-heading';info.textContent=t('文件信息');info.onclick=()=>{close();void showMediaInfo(item.id);};panel.append(info);const hint=document.createElement('p');hint.textContent=t('该视频没有关联的本地音频，暂时无法加入歌单。');panel.append(hint);return;}const lists=await api.playlists();if(request!==generation)return;panel.replaceChildren();const info=document.createElement('button');info.className='menu-info-heading';info.textContent=t('文件信息');info.onclick=()=>{close();void showMediaInfo(item.id);};panel.append(info);const heading=document.createElement('strong');heading.textContent=t('加入歌单');panel.append(heading);if(!lists.length){const hint=document.createElement('p');hint.textContent=t('还没有歌单，请先在“我的歌单”中创建。');panel.append(hint);return;}for(const list of lists){const entry=document.createElement('button');entry.type='button';const included=list.mediaIds.includes(audio);entry.textContent=list.name+(included?t(' · 已加入'):'');entry.disabled=included;entry.onclick=async()=>{entry.disabled=true;try{
   if(song && (onlineAudioId(song.id)||/^(youtube|spotify|apple):/.test(song.id)))await api.addOnlineToPlaylist(list.id,song);
   else await api.addToPlaylist(list.id,[audio]);
   window.dispatchEvent(new Event('playlists-changed'));
   notify(t('已加入 ')+list.name,2000);close();}catch{entry.disabled=false;notify(t('加入歌单失败，请重试'),3000);}};panel.append(entry);}}catch{if(request===generation)panel.textContent=t('无法读取歌单，请重试。');}};
 document.addEventListener('pointerdown',event=>{if(!panel.hidden&&!panel.contains(event.target as Node)&&event.target!==button)close();});panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();close();button.focus();}});return button;
}
