import {localRecording} from '../../shared/media-name.js';
import {normalize,type Category,type Release} from './catalog-data.js';
import type {MediaRecord} from '../../shared/library.js';
import {sameSongTitle} from '../../shared/song-aliases.js';
const artists:Record<string,Category[]>={'ヨルシカ':['band'],'yorushika':['band'],'夜鹿':['band'],'n-buna':['nbuna','collab-n'],'nabuna':['nbuna','collab-n'],'suis':['suis','collab-s']};
// Verified secondary spellings observed on imported files. A parenthetical
// is title metadata only when both sides identify the same song.
const filenameCaptions: Readonly<Record<string, readonly string[]>> = {
 'エイミー': ['Eimy'],
 '夕凪、某、花惑い': ['傍晚风平浪静、某处、烟火'],
 '海底、月明かり': ['海底，月光'],
};
function stripKnownCaption(value:string){
 const match=value.normalize('NFKC').trim().match(/^(.+?)\s*\(([^()]+)\)$/u);
 if(!match)return value;
 const [,title,note]=match;
 const exactCaptions=Object.hasOwn(filenameCaptions,title)?filenameCaptions[title]:[];
 return sameSongTitle(title,note)||exactCaptions.some(caption=>normalize(caption)===normalize(note))?title:value;
}
function identify(record:MediaRecord){
 const credit=localRecording(record);
 let title=credit.title;
 const artist=credit.artist?.trim().toLowerCase()??'';
 const categories=artists[artist]??[];
 title=stripKnownCaption(title);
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
