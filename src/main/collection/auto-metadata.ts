import {isInstrumentalPlaceholder} from '../../shared/instrumental-lyrics';
import {displayMediaName,removeTrackNumber} from '../../shared/media-name';
import type {Lyrics,PlatformCandidate} from '../../shared/collection';
import type {CollectionStore} from './collection-store';
import {sameSongTitle,titleAliases} from '../../shared/song-aliases';
import {releases} from '../../desktop/catalog/catalog-data';
import {eligibleMetadataCandidates} from './metadata-match';
const key=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
function artistKey(value:string){const k=key(value);return ['yorushika','夜鹿','ヨルシカ'].includes(k)?'ヨルシカ':k;}
export function queryFromName(name:string){let title=removeTrackNumber(displayMediaName(name));let artist='';const pair=title.match(/^(.+?)\s*[-–—:：]\s*(.+)$/u);if(pair&&!/^\d+$/.test(pair[1].trim())){artist=pair[1].trim();title=pair[2].trim();}title=removeTrackNumber(title).replace(/\s*[（(]([\p{Script=Han}\s]+)[)）]\s*$/u,'').trim();return {title,artist};}
interface Search {search(provider:'netease',title:string,artist:string):Promise<PlatformCandidate[]>}
interface FetchLyrics {fetch(source:{key:string;platform:'netease';remoteId:string;url:string;title:string;part:number}):Promise<Lyrics['tracks']>}
export class AutoMetadata {
 constructor(private store:CollectionStore,private search:Search,private lyrics:FetchLyrics){}
 async run(id:string){const record=this.store.audioForMetadata(id);if(!record)throw Error('请选择本地音频');const initial=this.store.lyrics(id);if(this.store.cover(id)&&Object.values(initial.tracks).every(lines=>lines.length))return {matched:false,lyrics:false,cover:false};const query=queryFromName(record.name);if(!query.title||!query.artist)return {matched:false,lyrics:false,cover:false};let matches:PlatformCandidate[]=[];for(const title of titleAliases(query.title)){const candidates=await this.search.search('netease',title,query.artist);matches=eligibleMetadataCandidates(query,candidates);if(matches.length)break;}const unique=[...new Map(matches.map(c=>[c.id,c])).values()];let candidate=unique[0];if(unique.length>1&&artistKey(query.artist)==='ヨルシカ'){const albums=releases.filter(r=>r.category==='band'&&r.tracks.length>1&&r.tracks.some(track=>sameSongTitle(query.title,track)));if(albums.length===1){const preferred=unique.filter(c=>key(c.album)===key(albums[0].name));if(preferred.length===1)candidate=preferred[0];else return {matched:false,lyrics:false,cover:false};}else return {matched:false,lyrics:false,cover:false};}else if(unique.length!==1)return {matched:false,lyrics:false,cover:false};let savedCover=false,savedLyrics=false;
 if(candidate.cover&&!this.store.cover(id)){try{const url=new URL(candidate.cover);if(['p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net'].includes(url.hostname)&&!url.username&&!url.password&&!url.port){url.protocol='https:';if(this.store.audioForMetadata(id)?.name===record.name&&!this.store.cover(id)){this.store.setCover(id,url.href);savedCover=true;}}}catch{}}
 const missing=!isInstrumentalPlaceholder(initial.tracks.original)&&Object.values(initial.tracks).some(lines=>!lines.length);if(missing){try{const tracks=await this.lyrics.fetch({key:'',platform:'netease',remoteId:candidate.id,url:'',title:'',part:1});if(this.store.audioForMetadata(id)?.name===record.name){const current=this.store.lyrics(id);for(const language of ['original','translation','romaji'] as const)if(!isInstrumentalPlaceholder(current.tracks.original)&&!(language!=='original'&&isInstrumentalPlaceholder(tracks.original))&&!current.tracks[language].length&&tracks[language].length){this.store.saveLyrics(id,language,tracks[language]);savedLyrics=true;}}}catch{}}
 return {matched:true,lyrics:savedLyrics,cover:savedCover};
 }
}
