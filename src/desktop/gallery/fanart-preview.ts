import {galleryFavorite} from './gallery-favorite.js';
import {t} from '../localization/i18n.js';
import {renameDialog} from '../components/rename-dialog.js';
import {galleryStore,type GalleryImage} from './gallery-store.js';

export function previewFanart(item:GalleryImage,url:string,refresh:()=>Promise<void>,report:(message:string)=>void){
 const dialog=document.createElement('dialog');dialog.className='gallery-preview fanart-preview';dialog.setAttribute('aria-label',item.name);
 const image=document.createElement('img');image.src=url;image.alt=item.name;
 const actions=document.createElement('div');actions.className='fanart-preview-actions';
 const rename=document.createElement('button');rename.type='button';rename.textContent=t('重命名');rename.onclick=()=>{dialog.close();renameDialog(t('重命名图片'),item.name,async name=>{if(!name)throw Error(t('请输入名称'));await galleryStore.rename(item.id,name);await refresh();});};
 const remove=document.createElement('button');remove.type='button';remove.textContent=t('移除');remove.onclick=()=>{dialog.close();void galleryStore.remove(item.id).then(refresh).catch(()=>report(t('移除失败，请重试')));};
 const favorite=galleryFavorite('favorite:fanart:'+item.id,item.name,async()=>item.image,report);actions.append(favorite,rename,remove);dialog.append(image,actions);dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
