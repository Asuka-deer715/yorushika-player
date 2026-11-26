import {t} from '../localization/i18n.js';
import {renameDialog} from '../components/rename-dialog.js';
import {galleryStore,type GalleryImage} from './gallery-store.js';

export function fanartActions(item:GalleryImage,refresh:()=>Promise<void>,report:(message:string)=>void){
 const menu=document.createElement('details');menu.className='fanart-actions';const summary=document.createElement('summary');summary.setAttribute('aria-label',t('图片操作'));summary.title=t('图片操作');summary.textContent='⋯';const panel=document.createElement('div');panel.className='fanart-actions-menu';
 const rename=document.createElement('button');rename.type='button';rename.textContent=t('重命名');rename.onclick=()=>{menu.open=false;renameDialog(t('重命名图片'),item.name,async name=>{if(!name)throw Error(t('请输入名称'));await galleryStore.rename(item.id,name);await refresh();});};
 const remove=document.createElement('button');remove.type='button';remove.textContent=t('移除');remove.onclick=()=>{menu.open=false;void galleryStore.remove(item.id).then(refresh).catch(()=>report(t('移除失败，请重试')));};
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){event.stopPropagation();menu.open=false;summary.focus();}});panel.append(rename,remove);menu.append(summary,panel);return menu;
}
