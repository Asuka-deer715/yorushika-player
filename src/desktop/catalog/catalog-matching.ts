import {localRecording} from '../../shared/media-name.js';
import {normalize,type Category,type Release} from './catalog-data.js';
import type {MediaRecord} from '../../shared/library.js';
import {sameSongTitle} from '../../shared/song-aliases.js';
const artists:Record<string,Category[]>={'ヨルシカ':['band'],'yorushika':['band'],'夜鹿':['band'],'n-buna':['nbuna','collab-n'],'nabuna':['nbuna','collab-n'],'suis':['suis','collab-s']};
function identify(record:MediaRecord){
 const credit=localRecording(record);
 let title=credit.title;
 const artist=credit.artist?.trim().toLowerCase()??'';
 const categories=artists[artist]??[];
 // Chinese translations in trailing brackets are metadata; preserve version labels.
 title=title.replace(/\s*[（(]([\p{Script=Han}\s]+)[)）]\s*$/u,'').trim();
 title=title.replace(/\s*[（(]re[\s-]?recording[)）]\s*$/iu,'').trim();
 return {key:normalize(title),categories,artist};
}
export function catalogMatches(record:MediaRecord,release:Release,track:string){
 if(record.kind!=='audio')return false;
 const candidate=identify(record);
 const matchesArtist=release.artist?.split(/\s*[×&／/、]\s*/u).some(name=>normalize(name)===normalize(candidate.artist))??false;
 return !!candidate.artist&&!!candidate.key&&sameSongTitle(candidate.key,track)&&(candidate.categories.includes(release.category)||matchesArtist);
}
export function unmatchedCatalogAudio(records:MediaRecord[],catalog:Release[]){
 return records.filter(record=>record.kind==='audio'&&!catalog.some(release=>release.tracks.some(track=>catalogMatches(record,release,track))));
}
