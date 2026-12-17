import { OFFICIAL_MARK_DATA_URL } from '../shell/official-mark.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';
import {favoriteButton} from './catalog-favorites.js';
import {releaseCover} from './catalog-artwork.js';
import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {t} from '../localization/i18n.js';
import type {CollectionApi} from '../../shared/collection.js';
import type {Release} from './catalog-data.js';
export function mountCatalogGrid(host:HTMLElement,items:Release[],api:CollectionApi,open:(release:Release)=>void):void{
 const grid=document.createElement('div');grid.className='catalog-grid';
 for(const release of items){const wrapper=document.createElement('div');wrapper.className='catalog-card-wrap';const card=document.createElement('button');card.className='catalog-card';const art=document.createElement('div');art.className='catalog-art';const image=document.createElement('img');image.src=OFFICIAL_MARK_DATA_URL;image.alt='';const overlay=document.createElement('span');overlay.className='catalog-hover';overlay.textContent=t('查看曲目');art.append(image,overlay);void releaseCover(api,release).then(url=>{if(url&&image.isConnected){image.src=url;image.className='catalog-cover';}});const name=document.createElement('strong');name.textContent=displayCatalogTitle(release.name);const date=document.createElement('small');date.textContent=release.advanceSingleOf?release.date+' · '+uiTextTW('先行数字单曲'):release.credit?release.date+' · '+release.credit.replace('致敬专辑',uiTextTW('致敬专辑')) :release.date;card.append(art,name,date);card.onclick=()=>open(release);wrapper.append(card,favoriteButton(release.id,displayCatalogTitle(release.name)));grid.append(wrapper);}host.append(grid);
}
