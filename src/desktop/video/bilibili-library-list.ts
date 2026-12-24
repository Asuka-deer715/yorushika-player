import {t} from '../localization/i18n.js';
import type { OnlineSource } from '../../shared/online-sources.js';
import type { VideoCategory } from '../../shared/library.js';

/** Remote videos are separate from disk-backed MediaRecords; never call local-file operations on them. */
export async function mountBilibiliVideoList(host:HTMLElement,category:VideoCategory,query:string,play:(item:OnlineSource)=>void){
 try{
 const rows=await window.sources.bilibiliLibrary();if(!host.isConnected)return;
 const filtered=rows.filter(row=>row.category===category&&[row.customTitle,row.source.title,row.match?.title,row.match?.artist].filter(Boolean).some(x=>x!.toLocaleLowerCase().includes(query.toLocaleLowerCase())));
 if(!filtered.length)return;
 const heading=document.createElement('h2');heading.textContent=t('B站在线视频');
 const list=document.createElement('div');list.className='bili-library-list';
 for(const row of filtered){const item=document.createElement('button');item.type='button';item.className='bili-library-row';const title=document.createElement('span');title.textContent=row.customTitle??row.source.title;title.title=row.source.title;const info=document.createElement('small');info.textContent=row.match?row.match.artist+' · '+row.match.title:'Bilibili · P'+row.source.part;item.append(title,info);item.onclick=()=>play(row.source);list.append(item);}
 host.replaceChildren(heading,list);
 }catch{}
}
