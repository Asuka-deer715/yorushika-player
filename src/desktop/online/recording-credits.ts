import {canonicalArtist} from './track-editions.js';

const key=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const credits=(value:string)=>value.normalize('NFKC').split(/\s*[/、&,×]\s*/u).filter(Boolean);
const narrator=(title:string)=>{
 const m=/^(.+?)\s*\((?:narr(?:ation)?\.?|旁白|ナレーション)(?:\s*[:：]\s*|\s+)([^()]+)\)$/iu.exec(title.normalize('NFKC').trim());
 return m ? {title:m[1].trim(),person:m[2].trim()} : null;
};
function sameCredit(a:string,b:string){
 if(canonicalArtist(a)===canonicalArtist(b))return true;
 // Only compare a bilingual display name against the exact unadorned primary name.
 const bilingual=(s:string)=>/^([^()]*[^\x00-\x7F][^()]*)\s*\(([A-Za-z][A-Za-z0-9 .'-]*)\)$/u.exec(s.trim())?.[1].trim();
 const an=bilingual(a),bn=bilingual(b);
 return !!(an&&!bn&&canonicalArtist(an)===canonicalArtist(b) || bn&&!an&&canonicalArtist(a)===canonicalArtist(bn));
}
function albumNames(value:string){
 const m=/^(.+?)\s+\(([A-Za-z][A-Za-z0-9 ,.!'&-]*)\)$/u.exec(value.normalize('NFKC').trim());
 return [key(value),...(m&&/[^\x00-\x7F]/u.test(m[1])?[key(m[1]),key(m[2])]:[])].filter(Boolean);
}
/** A role tag can move between title and credited performers, not disappear without evidence. */
export function matchesNarratedRecording(track:{title:string;artist:string;album?:string},title:string,artist:string,album?:string):boolean{
 const wanted=narrator(title);
 if(!wanted)return false;
 const actual=narrator(track.title),wantCredits=credits(artist),haveCredits=credits(track.artist);
 const performers=wantCredits.filter(name=>!sameCredit(name,wanted.person));
 if(!performers.length||!performers.every(name=>haveCredits.some(found=>sameCredit(name,found))))return false;
 if(!haveCredits.every(name=>sameCredit(name,wanted.person)||performers.some(want=>sameCredit(name,want))))return false;
 const left=albumNames(album??''),right=albumNames(track.album??'');
 const sameRelease=left.some(name=>right.includes(name));
 if(left.length&&right.length&&!sameRelease)return false;
 if(actual)return key(actual.title)===key(wanted.title)&&sameCredit(actual.person,wanted.person);
 // Some search APIs omit the role tag entirely. Require the same release and
 // an explicit exact narrator credit; same song name and lead artist are not enough.
 return sameRelease&&key(track.title)===key(wanted.title)&&haveCredits.some(name=>sameCredit(name,wanted.person));
}
/** Search only; this shorter query does not waive any candidate checks. */
export function narratedRecordingSearchTitle(title:string):string|undefined{return narrator(title)?.title;}
