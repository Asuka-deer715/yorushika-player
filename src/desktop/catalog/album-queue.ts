import { displayCatalogTitle } from '../../shared/song-aliases.js';
import type { MediaRecord } from '../../shared/library.js';
import { releases } from './catalog-data.js';
import { taggedTitle, albumKeys, artistSignature, exactTitleRank, matchedAlbumRank, preparedSourceTitle, preparedTrackTitle } from './catalog-match-keys.js';

export function catalogAudioRequest(releaseId:string,album:string,artist:string,track:string,index:number):MediaRecord {
 return {id:'catalog-audio:'+releaseId+':'+index,name:artist+' - '+displayCatalogTitle(track),routing:{title:track,artist,album},kind:'audio',url:'',missing:true};
}

/** Keep original album order. A unique exact tagged edition can disambiguate a filename-only duplicate. */
export function buildAlbumQueue(releaseId:string,album:string,artist:string,tracks:string[],matches:(track:string)=>MediaRecord[]):MediaRecord[]{
 const release=releases.find(candidate=>candidate.id===releaseId);
 const albumIdentity=release?albumKeys(release):null;
 const artistIdentity=artistSignature(artist);
 return tracks.map((track,index)=>{
  const local=matches(track).filter(item=>item.kind==='audio'&&!item.missing);
  if(local.length===1)return local[0];
  if(local.length>1&&release&&albumIdentity&&artistIdentity){
   const expected=preparedTrackTitle(track,release);
   const verified=local.filter(({catalogTags:tags})=>tags&&artistSignature(tags.artist)===artistIdentity&&
    matchedAlbumRank(albumIdentity,tags.album)>0&&exactTitleRank(expected,preparedSourceTitle(taggedTitle(tags)))>0);
   if(verified.length===1)return verified[0];
  }
  return catalogAudioRequest(releaseId,album,artist,track,index);
 });
}
