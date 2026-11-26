import {previewGalleryFavorite} from './gallery-favorite.js';
import {t} from '../localization/i18n.js';
import {galleryStore} from './gallery-store.js';
import {previewFanart} from './fanart-preview.js';
import {chooseGalleryImages} from './batch-image-picker.js';
import {mountFanartDisplay} from './fanart-display.js';

export function mountLocalGallery(host:HTMLElement, category:'mine'|'fanart') {
 const add=document.createElement('button');add.className='primary';add.textContent=t(category==='fanart'?'添加同人图':'添加画作');
 const picker=document.createElement('input');picker.type='file';picker.accept='image/png,image/jpeg,image/webp,image/gif';picker.multiple=true;picker.hidden=true;
 const status=document.createElement('p');status.setAttribute('role','status');
 const grid=document.createElement('div');grid.className=category==='fanart'?'gallery-grid fanart-grid':'gallery-grid';
 if(category==='fanart')host.append(add,picker);host.append(status,grid);
 const stopDisplay=category==='fanart'?mountFanartDisplay(add,grid):()=>{};
 let urls:string[]=[];
 const release=()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls=[];};
 const render=async()=>{
  const all=await galleryStore.list();if(!host.isConnected)return;
  const items=all.filter(item=>category==='fanart'?item.category==='fanart':item.category!=='fanart');
  release();grid.replaceChildren();
  status.textContent=items.length?'':t(category==='fanart'?'还没有同人图，添加图片开始收藏。':'还没有收藏，打开画作后点击爱心即可收藏。');
  for(const item of items){
   const card=document.createElement('article');card.className='gallery-card';
   const view=document.createElement('button');view.className='gallery-image-button';view.setAttribute('aria-label',item.name);
   const image=document.createElement('img');const url=URL.createObjectURL(item.image);urls.push(url);image.src=url;image.alt=item.name;view.append(image);
   if(category==='fanart')image.onload=()=>{const ratio=image.naturalWidth/image.naturalHeight;if(Number.isFinite(ratio)&&ratio>0){card.style.setProperty('--fanart-ratio',String(ratio));card.style.setProperty('--fanart-basis',Math.max(90,Math.min(720,ratio*200))+'px');grid.dispatchEvent(new Event('fanart-layout'));}};
   view.onclick=()=>{if(category==='fanart'){previewFanart(item,url,render,message=>status.textContent=message);return;}previewGalleryFavorite(url,item.name,item.id,message=>status.textContent=message,true,item.image);};
   const footer=document.createElement('div');const name=document.createElement('span');name.textContent=item.name;if(category==='fanart'){name.className='fanart-name';name.hidden=localStorage.getItem('fanart-show-names')!=='true';}
   const remove=document.createElement('button');remove.className='quiet';remove.textContent=t('移除');remove.onclick=()=>{void galleryStore.remove(item.id).then(render).catch(()=>{status.textContent=t('移除失败，请重试');});};
   if(category==='fanart')footer.append(name);else footer.append(name,remove);card.append(view,footer);grid.append(card);
  }
  if(category==='fanart')grid.dispatchEvent(new Event('fanart-layout'));
 };
 add.onclick=()=>picker.click();
 picker.onchange=()=>{const files=Array.from(picker.files??[]);picker.value='';void (async()=>{const selected=category==='fanart'&&files.length?await chooseGalleryImages(files):files;if(!selected.length)return;await galleryStore.addMany(selected.map(file=>({id:crypto.randomUUID(),name:file.name,image:file,...(category==='fanart'?{category:'fanart' as const}:{})})));await render();})().catch(()=>{status.textContent=t('保存失败，请重试');});};
 const refreshFavorites=()=>{if(category==='mine')void render();};window.addEventListener('gallery-favorites-changed',refreshFavorites);
 void render().catch(()=>{status.textContent=t('无法读取画作，请重试。');});
 return ()=>{window.removeEventListener('gallery-favorites-changed',refreshFavorites);stopDisplay();release();};
}
