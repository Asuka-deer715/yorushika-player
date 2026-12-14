import {formatText,translateMarkup,t} from '../localization/i18n.js';
import {choosePlaylistCover} from '../playlists/playlist-cover-editor.js';
import {releases} from '../catalog/catalog-data.js';
import {featuredReleases,localHomeCover} from './home-cover-art.js';

export interface HomeGalleryState {hidden:string[];custom:{id:string;data:string}[]}
const builtIn = featuredReleases.flatMap(spec=>{
 const release=releases.find(item=>item.id===spec.id);
 return release?[{spec,release}]:[];
});

interface GalleryChoice {
 id:string;
 releaseId?:string;
 name:string;
 date:string;
 source:string;
 url:string;
}

export function mountHomeGallery(figure:HTMLElement,onDate:(date:string)=>void){
 const image=figure.querySelector('img')!;
 const caption=figure.querySelector('figcaption')!;
 let choices:GalleryChoice[]=[];
 let index=0;
 let previewId:string|null=null;
 let ready=false;
 const current=()=>previewId
  ? choices.find(choice=>choice.releaseId===previewId)
  : choices[index];
 const show=()=>{
  if(!ready||!figure.isConnected)return;
  const next=current();
  if(!next){
   image.hidden=true;
   image.removeAttribute('src');
   const release=previewId?releases.find(item=>item.id===previewId):undefined;
   caption.textContent=release?.name??t('请在设置中添加或启用主页封面');
   onDate(release?.date??'');
   return;
  }
  image.hidden=false;
  image.src=next.url;
  image.alt=next.name+' '+t('封面');
  caption.replaceChildren(document.createTextNode(next.name),document.createElement('br'),document.createTextNode(next.source));
  onDate(next.date);
 };
 image.onerror=()=>{image.hidden=true;};
 void window.homeGallery.get().catch(()=>({hidden:[],custom:[]} as HomeGalleryState)).then(state=>{
  if(!figure.isConnected)return;
  const enabled=builtIn.filter(({spec})=>!state.hidden.includes(spec.galleryId));
  choices=[
   ...enabled.map(({spec,release})=>({
    id:spec.galleryId,releaseId:release.id,name:release.name,date:release.date,
    url:localHomeCover(spec.galleryId),source:t('官方作品封面'),
   })),
   ...state.custom.map((item,i)=>({id:item.id,name:formatText('我的封面 {1}',i+1),date:'',source:t('用户添加'),url:item.data})),
  ];
  ready=true;
  show();
 });
 const timer=setInterval(()=>{
  if(!figure.isConnected){clearInterval(timer);return;}
  if(!previewId&&choices.length>1){index=(index+1)%choices.length;show();}
 },7000);
 return {
  preview(releaseId:string|null){previewId=releaseId;show();},
  releaseId(){return previewId??current()?.releaseId;},
 };
}

export async function mountHomeGallerySettings(host:HTMLElement){
 host.className='home-gallery-settings';host.innerHTML=translateMarkup('<h2>主页封面</h2><p>内置作品封面可离线展示。取消勾选即可从首页隐藏，随后也可以重新启用。</p><div class="home-gallery-list"></div><button type="button" class="quiet">添加图片</button><p role="status"></p>');const list=host.querySelector<HTMLElement>('.home-gallery-list')!;const add=host.querySelector<HTMLButtonElement>('button')!;const status=host.querySelector<HTMLElement>('[role=status]')!;let state:HomeGalleryState;try{state=await window.homeGallery.get();}catch{status.textContent=t('无法读取主页封面设置');return;}if(!host.isConnected)return;
 const render=()=>{list.replaceChildren();for(const {spec,release} of builtIn){const row=document.createElement('label');row.className='home-gallery-row';const check=document.createElement('input');check.type='checkbox';check.checked=!state.hidden.includes(spec.galleryId);check.onchange=()=>{const hidden=check.checked?state.hidden.filter(id=>id!==spec.galleryId):[...state.hidden,spec.galleryId];void window.homeGallery.set({...state,hidden}).then(saved=>{state=saved;status.textContent='';}).catch(()=>{check.checked=!check.checked;status.textContent=t('保存失败，请重试');});};const text=document.createElement('span');text.textContent=release.name+' · '+t('内置');const img=document.createElement('img');img.src=localHomeCover(spec.galleryId);img.alt='';row.append(check,img,text);list.append(row);}state.custom.forEach((item,index)=>{const row=document.createElement('div');row.className='home-gallery-row';const img=document.createElement('img');img.src=item.data;img.alt='';const text=document.createElement('span');text.textContent=formatText("我的封面 {1}",index+1);const remove=document.createElement('button');remove.type='button';remove.className='quiet';remove.textContent=t('移除');remove.onclick=()=>{void window.homeGallery.set({...state,custom:state.custom.filter(x=>x.id!==item.id)}).then(saved=>{state=saved;render();}).catch(()=>{status.textContent=t('移除失败，请重试');});};row.append(img,text,remove);list.append(row);});add.disabled=state.custom.length>=20;};
 add.onclick=()=>choosePlaylistCover(async data=>{state=await window.homeGallery.set({...state,custom:[...state.custom,{id:crypto.randomUUID(),data}]});render();},'主页封面');render();
}
