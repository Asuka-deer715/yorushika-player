import {cachedGalleryBlob} from './gallery-image-blob.js';
import {galleryStore} from './gallery-store.js';
import {t} from '../localization/i18n.js';
export function galleryFavorite(id:string,name:string,image:()=>Promise<Blob>,report:(message:string)=>void,already=false){
 const button=document.createElement('button');button.type='button';button.className='gallery-favorite';let saved=already;
 const sync=()=>{button.textContent=saved?'♥':'♡';button.title=t(saved?'取消收藏':'收藏');button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(saved));};sync();button.disabled=true;
 void galleryStore.list().then(items=>{saved=items.some(item=>item.id===id);sync();button.disabled=false;}).catch(()=>report(t('无法读取收藏')));
 button.onclick=()=>{button.disabled=true;void (async()=>{if(saved)await galleryStore.remove(id);else await galleryStore.add({id,name,image:await image()});saved=!saved;sync();window.dispatchEvent(new Event('gallery-favorites-changed'));})().catch(()=>report(t('收藏操作失败，请重试'))).finally(()=>{button.disabled=false;});};return button;
}
export function previewGalleryFavorite(src:string,name:string,id:string,report:(message:string)=>void,already=false,blob?:Blob){
 const dialog=document.createElement('dialog');dialog.className='gallery-preview gallery-favorite-preview';dialog.setAttribute('aria-label',name);const image=document.createElement('img');image.src=src;image.alt=name;
 const favorite=galleryFavorite(id,name,async()=>{if(blob)return blob;if(src.startsWith('data:'))return cachedGalleryBlob(src);const response=await fetch(src);if(!response.ok)throw Error('image');return response.blob();},report,already);dialog.append(image,favorite);dialog.onclick=event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();};dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}
