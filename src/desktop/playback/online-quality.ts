import {interfaceLanguage} from '../localization/i18n.js';
const key='online-audio-quality';
export const choices=['default','standard','high','lossless'] as const;
export type Quality=typeof choices[number];
export function setChosenAudioQuality(quality:Quality){localStorage.setItem(key,quality);}
export function requestedAudioQuality(source:string):Quality {const q=new URL(source).searchParams.get('quality');return choices.includes(q as Quality)?q as Quality:'default';}
export function chosenAudioQuality():Quality {const v=localStorage.getItem(key);return choices.includes(v as Quality)?v as Quality:'default';}
export function audioQualityUrl(source:string,q=chosenAudioQuality()):string {
if(q==='default'||!/^local-media:\/\/(?:qq|netease|kugou)\//.test(source))return source;
 const url=new URL(source);url.searchParams.set('quality',q);return url.href;
}
const messages={
 'zh-CN':['在线音质','兼容默认','标准','高音质','无损','适用于网易云、QQ 音乐和酷狗音乐。切换后立即验证实际音质；档位不可用时会尝试同一首的较低音质。','平台返回','已降低音质'],
 'zh-TW':['線上音質','相容預設','標準','高音質','無損','適用於網易雲、QQ 音樂與酷狗音樂。切換後立即驗證實際音質；檔位不可用時會嘗試同一首的較低音質。','平台回傳','已降低音質'],
 'ja':['オンライン音質','既定値','標準','高音質','ロスレス','NetEase・QQ Music・KuGou に対応。切り替え後に実際の音質を確認します。利用できない場合は同じ曲の低い音質を試します。','配信元の情報','音質を下げて再生'],
 'en':['Online audio quality','Default','Standard','High','Lossless','NetEase, QQ Music and KuGou. Checks the actual quality after switching. If unavailable, the player tries a lower quality of the same track.','Provider reports','Reduced quality'],
} as const;
function words(){return messages[interfaceLanguage() as keyof typeof messages]??messages['zh-CN'];}
export function qualityLabel(requested:string,actual:string){const m=words();const a=choices.indexOf(actual as Quality),r=choices.indexOf(requested as Quality);return a>0?m[6]+': '+m[a+1]+(r>a?' · '+m[7]:''):'';}
const switchWords={
 'zh-CN':['正在切换并验证音质…','切换失败，已恢复原音质','音质切换失败'],
 'zh-TW':['正在切換並驗證音質…','切換失敗，已恢復原音質','音質切換失敗'],
 ja:['音質を切り替えて確認中…','切り替えに失敗し、元の音質に戻しました','音質の切り替えに失敗しました'],
 en:['Switching and checking quality…','Switch failed; original quality restored','Could not switch audio quality'],
} as const;
export function qualitySwitchLabel(state:'pending'|'restored'|'failed'){const m=switchWords[interfaceLanguage() as keyof typeof switchWords]??switchWords['zh-CN'];return m[state==='pending'?0:state==='restored'?1:2];}
export function mountPlayerOnlineQuality(openPlayer: HTMLElement, provider: HTMLElement, changed?: (quality:Quality)=>void) {
 // The quality menu is a sibling, never an interactive child of Now Playing.
 let current = openPlayer.parentElement!;
 if (!current.classList.contains("player-current-wrap")) {
  current = document.createElement("div"); current.className = "player-current-wrap";
  openPlayer.before(current); current.append(openPlayer);
 }
 const m=words(), row=document.createElement("div"), picker=document.createElement("div"), trigger=document.createElement("button"), menu=document.createElement("div"), status=document.createElement("span");
 row.className="player-current-meta"; picker.className="player-online-quality";
 trigger.type="button"; trigger.className="player-quality-trigger"; trigger.title=m[5];
 trigger.setAttribute("aria-haspopup","menu"); trigger.setAttribute("aria-expanded","false");
 trigger.setAttribute("aria-controls","player-quality-menu");
 menu.id="player-quality-menu"; menu.className="play-mode-menu player-quality-menu";
 menu.setAttribute("role","menu"); menu.setAttribute("aria-label",m[0]); menu.hidden=true;
 const options:HTMLButtonElement[]=[];
 const close=(restore=false)=>{menu.hidden=true;trigger.setAttribute("aria-expanded","false");if(restore)trigger.focus();};
 let lastPaint='';
 const paint=()=>{const selected=choices.indexOf(chosenAudioQuality());const label=words(),signature=label[0]+selected;if(lastPaint===signature)return;lastPaint=signature;
  trigger.textContent=label[selected+1];trigger.setAttribute("aria-label",label[0]+": "+label[selected+1]);
  options.forEach((option,i)=>{option.textContent=label[i+1];option.setAttribute("aria-checked",String(selected===i));});
 };
 const open=()=>{menu.hidden=false;trigger.setAttribute("aria-expanded","true");options[choices.indexOf(chosenAudioQuality())]?.focus();};
 choices.forEach((quality)=>{const option=document.createElement("button");option.type="button";option.dataset.quality=quality;
  option.setAttribute("role","menuitemradio");option.tabIndex=-1;
  option.onclick=()=>{if(chosenAudioQuality()!==quality){setChosenAudioQuality(quality);changed?.(quality);}paint();close(true);};options.push(option);menu.append(option);
 });
 trigger.onclick=()=>{if(menu.hidden)open();else close(true);};
 picker.onkeydown=(event)=>{
  if(event.key==="Escape"&&!menu.hidden){event.preventDefault();event.stopPropagation();close(true);return;}
  if(!["ArrowUp","ArrowDown","Home","End"].includes(event.key))return;
  event.preventDefault();event.stopPropagation();if(menu.hidden){open();return;}
  const i=options.indexOf(document.activeElement as HTMLButtonElement);
  const next=event.key==="Home"?0:event.key==="End"?options.length-1:(i+(event.key==="ArrowDown"?1:-1)+options.length)%options.length;
  options[next]?.focus();
 };
 picker.addEventListener("focusout",event=>{if(event.relatedTarget&&!picker.contains(event.relatedTarget as Node))close();});
 document.addEventListener("pointerdown",event=>{if(!menu.hidden&&!picker.contains(event.target as Node))close();});
 status.dataset.onlineQualityStatus=""; status.setAttribute("role","status");
 picker.append(trigger,menu); row.append(provider,picker,status); current.append(row); paint();
 return (available: boolean, actual = "") => {
  paint();picker.hidden=!available;if(!available&&!menu.hidden)close();
  const caption=provider.textContent??"";
  if(provider.title!==caption)provider.title=caption;
  const text=available?actual:"";
  if(status.textContent!==text){status.textContent=text;status.title=text;}
  status.hidden=!text;
 };
}
