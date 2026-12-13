import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {t} from '../localization/i18n.js';
let dock:HTMLElement|undefined;
/** Keep the platform-owned player mounted while navigating inside the application. */
export function closeOnlinePlayer(){dock?.remove();dock=undefined;}
export function openNeteasePlayer(id:string,title:string){
 if(!/^\d{1,20}$/.test(id))throw new Error('无效的歌曲编号');closeOnlinePlayer();
 const panel=document.createElement('section');panel.className='online-player-dock';panel.setAttribute('aria-label',t('网易云播放器'));const heading=document.createElement('div');heading.className='online-player-dock-heading';const name=document.createElement('strong');name.textContent=title;const close=document.createElement('button');close.type='button';close.className='quiet';close.textContent=t('关闭');close.onclick=closeOnlinePlayer;heading.append(name,close);
 const frame=document.createElement('iframe');frame.title=title+uiTextTW(' · 网易云播放器');frame.src=`https://music.163.com/outchain/player?type=2&id=${id}&auto=0&height=66`;frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-popups');frame.allow='autoplay';const note=document.createElement('small');note.textContent=t('请使用网易云控件播放；播放范围由平台决定。');panel.append(heading,frame,note);document.body.append(panel);dock=panel;
}
