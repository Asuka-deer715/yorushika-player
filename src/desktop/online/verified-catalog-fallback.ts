/** 已通过 QQ 官方专辑目录核对的曲目，搜索接口异常时仅用精确发行身份找回。 */
import {canonicalArtist,verifiedQqEdition} from './track-editions.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import type {SourceId} from './source-routing.js';
const album='だから僕は音楽を辞めた';
const ids:Record<string,string>={'8/31':'002EC1Vd1UJSEz','7/13':'000rMCWj0F9Hnn','5/6':'002dxxz43lxk5f','4/10':'001KhyPg1x1ZBJ','詩書きとコーヒー':'000e0jSO211kFh'};
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
export function verifiedCatalogFallback(platform:SourceId,title:string,artist:string,albumHint?:string):NeteaseTrack|null{
 if(platform!=='qq')return null;
 const edition=verifiedQqEdition(title,artist,albumHint);if(edition)return edition;
 // QQ's public title/singer record does not expose an album field. Keep it absent.
 // The arranged single is verified by https://yorushika.com/news/detail/11275.
 if(key(title)===key('真夏のダイナソー')&&canonicalArtist(artist)===key('日食なつこ')&&(!albumHint||key(albumHint)===key('真夏のダイナソー')))
  return {id:'004U7Avu1NVphk',title:'真夏のダイナソー',artist:'日食なつこ'};
 if(canonicalArtist(artist)!=='ヨルシカ'||(albumHint&&key(albumHint)!==key(album)))return null;
 const id=ids[title];return id?{id,title,artist:'ヨルシカ',album}:null;
}
