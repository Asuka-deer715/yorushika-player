import {t} from '../localization/i18n.js';
import {hasStoryAssociation} from './story-associations.js';
import {mountStoryMaterials} from './story-materials.js';
import {groupForSong} from './story-material-groups.js';
import {storyGroups} from './story-material-groups.js';

export function mountStoryCue(host:HTMLElement,id:string,name:string){
 const group=hasStoryAssociation(id)?'august31':groupForSong(name);if(!group||!storyGroups[group].materials.length)return;
 const listening=host.parentElement?.querySelector<HTMLElement>('.listening');if(!listening)return;
 const visual=listening.querySelector<HTMLElement>('#visual');if(!visual)return;
 const button=document.createElement('button');button.type='button';button.className='story-cue quiet';button.textContent=t('故事线索');button.title=t('查看与当前歌曲关联的特典资料');button.setAttribute('aria-expanded','false');
 const panel=document.createElement('aside');panel.className='story-reading-panel';panel.id='story-reading-panel';panel.hidden=true;panel.setAttribute('aria-label',t('故事线索'));button.setAttribute('aria-controls',panel.id);
 const header=document.createElement('div');header.className='story-reading-header';const heading=document.createElement('h2');heading.textContent=t('故事线索');const close=document.createElement('button');close.type='button';close.className='quiet';close.textContent=t('收起');header.append(heading,close);
 const content=document.createElement('div');content.className='story-reading-content';panel.append(header,content);visual.append(panel);mountStoryMaterials(content,undefined,undefined,false,group);
 let opened=false;let sequence=0;let animation:Animation|undefined;
 const setOpen=(open:boolean)=>{
  if(open===opened)return;opened=open;const revision=++sequence;animation?.cancel();
  button.setAttribute('aria-expanded',String(open));panel.inert=!open;
  if(open){panel.hidden=false;listening.classList.add('story-reading-open');}else button.focus();
  const finish=()=>{if(revision!==sequence)return;if(!open){panel.hidden=true;listening.classList.remove('story-reading-open');}};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
  const clear={opacity:1,filter:'blur(0px)',transform:'scale(1)'};
  const wash={opacity:0,filter:'blur(12px)',transform:'scale(1.025)'};
  animation=panel.animate(open?[wash,clear]:[clear,wash],{duration:500,easing:'cubic-bezier(.22,1,.36,1)'});
  void animation.finished.then(finish,()=>{});
 };
 button.onclick=()=>setOpen(!opened);close.onclick=()=>setOpen(false);
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();setOpen(false);}});
 host.insertBefore(button,host.querySelector('#close-player'));
}


