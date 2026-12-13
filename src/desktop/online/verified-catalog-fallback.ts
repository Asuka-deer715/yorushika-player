/** 已通过 QQ 官方专辑目录核对的曲目，搜索接口异常时仅用精确发行身份找回。 */
import {canonicalArtist} from './track-editions.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import type {SourceId} from './source-routing.js';
const album='だから僕は音楽を辞めた';
const ids:Record<string,string>={'8/31':'002EC1Vd1UJSEz','7/13':'000rMCWj0F9Hnn','5/6':'002dxxz43lxk5f','4/10':'001KhyPg1x1ZBJ','詩書きとコーヒー':'000e0jSO211kFh'};
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
export function verifiedCatalogFallback(platform:SourceId,title:string,artist:string,albumHint?:string):NeteaseTrack|null{
 if(platform!=='qq'||canonicalArtist(artist)!=='ヨルシカ'||(albumHint&&key(albumHint)!==key(album)))return null;
 const id=ids[title];return id?{id,title,artist:'ヨルシカ',album}:null;
}
