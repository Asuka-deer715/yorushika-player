import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {t} from '../localization/i18n.js';
import {mountMaterialAssociation} from './material-association.js';

import {storyGroups,type StoryGroup,type StoryMaterial as Material} from './story-material-groups.js';

export function mountStoryMaterials(host:HTMLElement,current?:()=>{id:string;name:string}|null,changes?:EventTarget,inlinePreview=false,group:StoryGroup='august31'){
 const {materials,date:materialDate}=storyGroups[group];
 const section=document.createElement('section');section.className='story-materials';section.hidden=true;
 const head=document.createElement('div');head.className='story-materials-heading';const heading=document.createElement('h2');heading.textContent=t('特典资料');const intro=document.createElement('p');intro.textContent=t('从照片与文字中，拾起旅途的片段。');head.append(heading,intro);
 const tabs=document.createElement('nav');tabs.className='story-material-tabs';tabs.setAttribute('aria-label',t('选择特典资料'));
 const spread=document.createElement('div');spread.className='story-materials-spread';
 const figure=document.createElement('figure');figure.className='story-material-photo';const imageButton=document.createElement('button');imageButton.type='button';imageButton.className='story-material-image';const image=document.createElement('img');imageButton.append(image);const caption=document.createElement('figcaption');figure.append(imageButton,caption);
 const note=document.createElement('article');note.className='story-material-note';const date=document.createElement('span');date.className='story-material-date';date.textContent=materialDate;const title=document.createElement('h3');const description=document.createElement('p');description.className='story-material-quote';const view=document.createElement('button');view.type='button';view.className='quiet';view.textContent=t('查看原图');
 const navigation=document.createElement('nav');navigation.className='story-material-navigation';navigation.setAttribute('aria-label',t('切换特典资料'));const previous=document.createElement('button');previous.type='button';previous.className='quiet';previous.textContent='←';previous.setAttribute('aria-label',t('上一张'));const counter=document.createElement('span');counter.setAttribute('aria-live','polite');const next=document.createElement('button');next.type='button';next.className='quiet';next.textContent='→';next.setAttribute('aria-label',t('下一张'));navigation.append(previous,counter,next);note.append(date,title,description);if(group==='august31'){const credit=document.createElement('p');credit.className='story-translation-credit';credit.textContent=uiTextTW('原翻译作者：Odeinjul');note.append(credit);}note.append(view,navigation);spread.append(figure,note);section.append(head,tabs,spread);host.append(section);
 let index=0;const available:Material[]=[];
 const render=()=>{const item=available[index];if(!item)return;section.hidden=false;image.src=item.src;image.alt=t(item.alt);imageButton.setAttribute('aria-label',t('查看原图')+'：'+t(item.label));caption.textContent=t(item.label);title.textContent=t(item.title);description.textContent=t(item.description);counter.textContent=(index+1)+' / '+available.length;for(const [i,tab] of [...tabs.querySelectorAll('button')].entries())tab.setAttribute('aria-pressed',String(i===index));previous.disabled=index===0;next.disabled=index===available.length-1;};
 const show=()=>{const item=available[index];if(!item)return;if(inlinePreview){section.classList.add('story-material-expanded');back.hidden=false;back.focus();return;}const dialog=document.createElement('dialog');dialog.className=item.long?'gallery-preview story-letter-preview':'gallery-preview';const full=document.createElement('img');full.src=item.src;full.alt=t(item.alt);const close=document.createElement('button');close.type='button';close.className='story-preview-close';close.textContent=t('关闭');close.onclick=()=>dialog.close();dialog.append(full,close);dialog.onclick=event=>{if(event.target!==dialog)return;const bounds=dialog.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();};dialog.onclose=()=>{dialog.remove();imageButton.focus();};document.body.append(dialog);dialog.showModal();};
 const back=document.createElement('button');back.type='button';back.className='quiet story-material-back';back.textContent=t('返回资料');back.hidden=true;back.onclick=()=>{section.classList.remove('story-material-expanded');back.hidden=true;imageButton.focus();};section.insertBefore(back,tabs);
 let transition=0;
 const turnPage=(target:number)=>{
  if(target<0||target>=available.length||target===index)return;const direction=target>index?1:-1;
  index=target;const sequence=++transition;const parts=[figure,title,description];
  for(const part of parts)for(const animation of part.getAnimations())animation.cancel();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){render();return;}
  const exit=parts.map(part=>part.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${-direction*8}px)`}],{duration:100,easing:'ease-in',fill:'forwards'}));
  void Promise.all(exit.map(animation=>animation.finished.catch(()=>undefined))).then(()=>{
   if(sequence!==transition||!section.isConnected)return;
   render();for(const animation of exit)animation.cancel();
   for(const part of parts)part.animate([{opacity:0,transform:`translateX(${direction*10}px)`},{opacity:1,transform:'translateX(0)'}],{duration:230,easing:'cubic-bezier(.22,1,.36,1)'});
  });
 };
 imageButton.onclick=show;view.onclick=show;previous.onclick=()=>turnPage(index-1);next.onclick=()=>turnPage(index+1);
 // Wait for all assets so the first available page is stable regardless of load order.
 void Promise.all(materials.map(item=>new Promise<Material|null>(resolve=>{const probe=new Image();probe.onload=()=>resolve(item);probe.onerror=()=>resolve(null);probe.src=item.src;}))).then(results=>{available.push(...results.filter((item):item is Material=>item!==null));for(const [i,item] of available.entries()){const tab=document.createElement('button');tab.type='button';tab.textContent=t(item.label);tab.onclick=()=>turnPage(i);tabs.append(tab);}if(section.isConnected)render();});
 if(current&&group==='august31')mountMaterialAssociation(note,current,changes);
}
