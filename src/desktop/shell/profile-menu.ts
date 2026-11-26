import {cropProfileAvatar} from './profile-avatar-crop.js';
import {t} from '../localization/i18n.js';
const key='desktop-custom-avatar';
const fallback='assets/elma.svg';
export function mountProfileMenu(openAccount:()=>void):void{
 const avatar=document.querySelector<HTMLImageElement>('.brand-avatar');if(!avatar)return;
 const button=document.createElement('button');button.type='button';button.className='profile-avatar-button';button.title=t('账号与头像');button.setAttribute('aria-label',button.title);button.setAttribute('aria-expanded','false');avatar.before(button);button.append(avatar);avatar.alt='';avatar.src=localStorage.getItem(key)||fallback;
 const menu=document.createElement('div');menu.className='profile-menu';menu.hidden=true;menu.id='profile-menu';button.setAttribute('aria-controls',menu.id);button.after(menu);
 const status=document.createElement('small');status.setAttribute('role','status');const account=document.createElement('button');account.type='button';const upload=document.createElement('button');upload.type='button';upload.textContent=t('更换头像');const reset=document.createElement('button');reset.type='button';reset.textContent=t('恢复默认头像');const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.hidden=true;menu.append(status,account,upload,reset,file);
 const close=()=>{menu.hidden=true;button.setAttribute('aria-expanded','false');};
 button.onclick=()=>{if(!menu.hidden){close();return;}menu.hidden=false;button.setAttribute('aria-expanded','true');status.textContent=t('正在检查登录状态…');account.textContent=t('登录网易云音乐');void window.netease.status().then(value=>{if(menu.hidden)return;status.textContent=value.loggedIn?t('已登录：')+(value.name??t('网易云用户')):t('未登录网易云音乐');account.textContent=value.loggedIn?t('管理网易云账号'):t('登录网易云音乐');}).catch(()=>{if(!menu.hidden)status.textContent=t('暂时无法获取登录状态');});};
 account.onclick=()=>{close();openAccount();};upload.onclick=()=>file.click();reset.onclick=()=>{localStorage.removeItem(key);avatar.src=fallback;close();};
 file.onchange=()=>{const chosen=file.files?.[0];file.value='';if(!chosen)return;if(!chosen.type.startsWith('image/')||chosen.size>10*1024*1024){status.textContent=t('请选择不超过 10 MB 的图片');return;}const reader=new FileReader();reader.onerror=()=>{status.textContent=t('无法读取图片');};reader.onload=()=>{const image=new Image();image.onerror=()=>{status.textContent=t('图片无法打开');};image.onload=()=>{close();cropProfileAvatar(image,value=>{localStorage.setItem(key,value);avatar.src=value;});};image.src=String(reader.result);};reader.readAsDataURL(chosen);};
 document.addEventListener('pointerdown',event=>{if(!button.contains(event.target as Node)&&!menu.contains(event.target as Node))close();});menu.addEventListener('keydown',event=>{if(event.key==='Escape'){close();button.focus();}});
}
