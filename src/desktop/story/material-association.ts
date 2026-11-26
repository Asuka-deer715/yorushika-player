import {t} from '../localization/i18n.js';
import {hasStoryAssociation,setStoryAssociation} from './story-associations.js';

export function mountMaterialAssociation(host:HTMLElement,current:()=>{id:string;name:string}|null,changes?:EventTarget){
 const container=document.createElement('div');container.className='story-material-association';const info=document.createElement('small');const button=document.createElement('button');button.type='button';button.className='quiet';container.append(info,button);host.append(container);
 const update=()=>{if(!container.isConnected){changes?.removeEventListener('change',update);return;}const item=current();button.disabled=!item;info.textContent=item?t('当前歌曲：')+item.name:t('先播放一首歌，再关联这份资料。');button.textContent=t(item&&hasStoryAssociation(item.id)?'取消关联当前歌曲':'关联当前歌曲');};
 button.onclick=()=>{const item=current();if(!item)return;setStoryAssociation(item.id,!hasStoryAssociation(item.id));update();};changes?.addEventListener('change',update);update();
}
