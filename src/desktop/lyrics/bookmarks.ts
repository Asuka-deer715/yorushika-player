import { formatText, t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {onlineSessionRecord} from '../playback/playback-session.js';
export interface Bookmark {
 id:string;
 time:number|null;
 text:string;
 title:string;
 audioId?:string;
 online?:ReturnType<typeof onlineSessionRecord>;
}
const key='lyric-bookmarks';
export function bookmarks():Bookmark[]{try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data:[];}catch{return [];}}
export function toggleBookmark(item:Bookmark){const list=bookmarks();const index=list.findIndex(b=>b.id===item.id&&b.time===item.time&&b.text===item.text);if(index<0)list.unshift(item);else list.splice(index,1);localStorage.setItem(key,JSON.stringify(list));window.dispatchEvent(new Event('bookmarks-changed'));return index<0;}
export function mountBookmarks(host:HTMLElement, open:()=>void){
 let index=0;let generation=0;
 const button=document.createElement('button');button.className='bookmark-entry';button.setAttribute('aria-label',t('打开歌词书签管理'));button.onclick=open;
 const heading=document.createElement('span');heading.className='bookmark-heading';heading.textContent=t('留住的一句');const content=document.createElement('span');content.className='bookmark-content';button.append(heading,content);host.replaceChildren(button);
 const render=()=>{const list=bookmarks();index=Math.min(index,Math.max(0,list.length-1));const item=list[index];content.replaceChildren();const quote=document.createElement('strong');quote.textContent=item?.text||uiTextTW('听到喜欢的一句，把它留在这里。');content.append(quote);if(item){const title=document.createElement('small');title.textContent=item.title;content.append(title);}};
 const change=async(next:number)=>{const current=++generation;content.getAnimations().forEach(animation=>animation.cancel());if(matchMedia('(prefers-reduced-motion: reduce)').matches){index=next;render();return;}const exit=content.animate([{opacity:1,filter:'blur(0)'},{opacity:0,filter:'blur(7px)'}],{duration:260,easing:'ease-in',fill:'both'});try{await exit.finished;}catch{return;}if(current!==generation)return;index=next;render();exit.cancel();content.animate([{opacity:0,filter:'blur(7px)',transform:'translateY(5px) scale(.99)'},{opacity:1,filter:'blur(0)',transform:'translateY(0) scale(1)'}],{duration:750,easing:'cubic-bezier(.22,1,.36,1)'});};
 window.addEventListener('bookmarks-changed',()=>{generation++;content.getAnimations().forEach(animation=>animation.cancel());index=0;render();});setInterval(()=>{const list=bookmarks();if(list.length>1&&!document.hidden)void change((index+1)%list.length);},8000);render();
}
// 留住的一句 · 词句手账管理页：以文学摘录卡片网格呈现收藏歌词，点击句身或按钮即可从该时间点起播
export function mountBookmarkManager(host:HTMLElement,play:(item:Bookmark)=>void,back:()=>void,shareCard?:(item:Bookmark)=>void){
 const formatStamp=(sec:number|null)=>sec===null?'':`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
 const render=()=>{
  host.replaceChildren();
  const list=bookmarks();
  const shell=document.createElement('section');shell.className='bk-page';
  const head=document.createElement('header');head.className='bk-header';
  const titleWrap=document.createElement('div');titleWrap.className='bk-title-wrap';
  const eyebrow=document.createElement('span');eyebrow.className='bk-eyebrow';eyebrow.textContent=uiTextTW('KEPT LINES · 词句手账');
  const titleRow=document.createElement('div');titleRow.className='bk-title-row';
  const heading=document.createElement('h1');heading.textContent=t('留住的一句');
  const count=document.createElement('span');count.className='bk-count';count.textContent=list.length?formatText('共 {1} 句',list.length):uiTextTW('尚无摘录');
  titleRow.append(heading,count);
  titleWrap.append(eyebrow,titleRow);
  const close=document.createElement('button');close.type='button';close.className='quiet bk-back';close.textContent=t('← 返回');close.onclick=back;
  head.append(titleWrap,close);
  shell.append(head);

  if(!list.length){
   const empty=document.createElement('div');empty.className='bk-empty';
   empty.innerHTML=("<span class=\"bk-empty-mark\">「」</span><p>" + uiTextTW("还没有留住任何一句歌词。") + "</p><small>" + uiTextTW("播放歌曲时，点击歌词旁的收藏印记，便会摘录到这本手账里。") + "</small>");
   shell.append(empty);
   host.append(shell);
   return;
  }

  const grid=document.createElement('div');grid.className='bookmark-list bk-grid';
  list.forEach((item,idx)=>{
   const card=document.createElement('article');card.className='bookmark-row bk-card';
   const top=document.createElement('div');top.className='bk-card-top';
   const num=document.createElement('span');num.className='bk-num';num.textContent=`No.${String(idx+1).padStart(2,'0')}`;
   const stamp=formatStamp(item.time);
   const meta=document.createElement('small');meta.className='bk-song';meta.textContent=item.title;
   top.append(num,meta);
   if(stamp){const timeBadge=document.createElement('span');timeBadge.className='bk-time';timeBadge.textContent=stamp;top.append(timeBadge);}

   const quoteBtn=document.createElement('button');quoteBtn.type='button';quoteBtn.className='bk-quote';quoteBtn.title=uiTextTW('点击从此句起播');
   const quoteText=document.createElement('p');quoteText.textContent=`「${item.text}」`;
   quoteBtn.append(quoteText);
   quoteBtn.onclick=()=>play(item);

   const footer=document.createElement('div');footer.className='bk-card-actions';
   const listen=document.createElement('button');listen.type='button';listen.className='bk-action-play';listen.textContent=stamp?uiTextTW('从此句起播 →'):t('播放此曲 →');listen.onclick=()=>play(item);
   footer.append(listen);
   const rightActions=document.createElement('div');rightActions.className='bk-action-right';
   if(shareCard){
    const cardBtn=document.createElement('button');cardBtn.type='button';cardBtn.className='bk-action-link';cardBtn.textContent=t('生成分享卡');cardBtn.onclick=()=>shareCard(item);
    rightActions.append(cardBtn);
   }
   const remove=document.createElement('button');remove.type='button';remove.className='bk-action-remove';remove.textContent=t('移除');remove.title=uiTextTW('从手账移除此句');remove.onclick=()=>{toggleBookmark(item);render();};
   rightActions.append(remove);
   footer.append(rightActions);

   card.append(top,quoteBtn,footer);
   grid.append(card);
  });
  shell.append(grid);
  host.append(shell);
 };
 render();
}
