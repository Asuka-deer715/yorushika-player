import {narratedRecordingSearchTitle} from './recording-credits.js';
import {verifiedCatalogFallback} from './verified-catalog-fallback.js';
import {titleAliases,songKey} from '../../shared/song-aliases.js';
import {recoveryTrackCandidates} from './track-identity.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import type {SourceId} from './source-routing.js';
import {distinctRecordingAlbum} from './track-editions.js';

type Search=(platform:SourceId,title:string,artist:string)=>Promise<NeteaseTrack[]>;
/** 有界追加已登记别名与纯曲名检索；每次均以原始身份校验，异常不掩盖其他查询的成功。 */
export async function searchRecoveryCandidates(search:Search,platform:SourceId,title:string,artist:string,album?:string,accept:(track:NeteaseTrack)=>boolean=()=>true):Promise<NeteaseTrack[]> {
 const edition=distinctRecordingAlbum(title,album);
 const queries:[string,string][]=edition?[[edition+' '+title,''],[title,artist]]:[[title,artist]];
 const seen=new Set([songKey(title)]);
 for(const alias of titleAliases(title)){
  const key=songKey(alias);if(!key||seen.has(key))continue;seen.add(key);queries.push([alias,artist]);
  if(queries.length===3)break;
 }
 queries.push([title,'']);
 const shortNarratedTitle=narratedRecordingSearchTitle(title);
 if(shortNarratedTitle)queries.push([shortNarratedTitle,'']);
 let succeeded=false,lastError:unknown;
 for(const [queryTitle,queryArtist] of queries){
  try{
   const rows=await search(platform,queryTitle,queryArtist);succeeded=true;
   const matches=recoveryTrackCandidates(rows.filter(accept),title,artist,album);
   if(matches.length)return matches;
  }catch(error){lastError=error;}
 }
 const verified=verifiedCatalogFallback(platform,title,artist,album);
 if(verified&&accept(verified))return [verified];
 if(!succeeded&&lastError)throw lastError;
 return [];
}
