import {t} from '../localization/i18n.js';

export function chooseGalleryImages(files:File[]):Promise<File[]>{
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.className='edit-dialog batch-image-dialog';const title=document.createElement('h2');title.textContent=t('选择要导入的同人图');const hint=document.createElement('p');hint.textContent=t('勾选需要保存的图片，可以在导入前取消选择。');
  const toolbar=document.createElement('label');toolbar.className='batch-image-select-all';const all=document.createElement('input');all.type='checkbox';all.checked=true;const allLabel=document.createElement('span');allLabel.textContent=t('全选');const count=document.createElement('output');toolbar.append(all,allLabel,count);
  const grid=document.createElement('div');grid.className='batch-image-grid';const urls:string[]=[];const checks:HTMLInputElement[]=[];let chosen:File[]=[];
  const update=()=>{const selected=checks.filter(check=>check.checked).length;all.checked=selected===checks.length;all.indeterminate=selected>0&&selected<checks.length;count.textContent=`${selected} / ${checks.length}`;submit.disabled=selected===0;};
  files.forEach(file=>{const label=document.createElement('label');label.className='batch-image-item';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=true;checkbox.setAttribute('aria-label',file.name);checkbox.onchange=update;checks.push(checkbox);const image=document.createElement('img');const url=URL.createObjectURL(file);urls.push(url);image.src=url;image.alt='';const name=document.createElement('span');name.textContent=file.name;name.title=file.name;label.append(image,checkbox,name);grid.append(label);});
  all.onchange=()=>{checks.forEach(check=>check.checked=all.checked);update();};
  const actions=document.createElement('div');actions.className='actions';const submit=document.createElement('button');submit.className='primary';submit.type='button';submit.textContent=t('导入所选');submit.onclick=()=>{chosen=files.filter((_,index)=>checks[index].checked);dialog.close();};const cancel=document.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent=t('取消');cancel.onclick=()=>dialog.close();actions.append(submit,cancel);dialog.append(title,hint,toolbar,grid,actions);dialog.onclose=()=>{urls.forEach(url=>URL.revokeObjectURL(url));dialog.remove();resolve(chosen);};document.body.append(dialog);dialog.showModal();update();
 });
}
