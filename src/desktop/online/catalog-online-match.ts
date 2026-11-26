import type {PlatformCandidate} from '../../shared/collection.js';

const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
export function findCatalogOnlineMatch(items:PlatformCandidate[],title:string,artist:string){
 if(!artist.trim())return null;
 const wantedTitle=normalize(title),wantedArtist=normalize(artist);
 const artistNames=wantedArtist==='ヨルシカ'||wantedArtist==='yorushika'?['ヨルシカ','yorushika','夜鹿'].map(normalize):[wantedArtist];
 const matches=items.filter(item=>/^\d{1,20}$/.test(item.id)&&[item.title,...(item.aliases??[])].some(name=>normalize(name)===wantedTitle)&&item.artist.split(/\s*[\/／、&,，&×]\s*/u).some(name=>artistNames.includes(normalize(name))));
 return matches.length===1?matches[0]:null;
}
