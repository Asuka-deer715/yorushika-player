import { displayCatalogTitle } from '../../shared/song-aliases.js';
import type {MediaRecord} from '../../shared/library.js';
export function catalogAudioRequest(releaseId:string,album:string,artist:string,track:string,index:number):MediaRecord {
 return {id:`catalog-audio:${releaseId}:${index}`,name:`${artist} - ${displayCatalogTitle(track)}`,
  routing:{title:track,artist,album},kind:'audio',url:'',missing:true};
}
/** 专辑顺序保留全部曲目，唯一有效本地文件优先；其他曲目延迟解析。 */
export function buildAlbumQueue(releaseId:string,album:string,artist:string,tracks:string[],matches:(track:string)=>MediaRecord[]):MediaRecord[]{
 return tracks.map((track,index)=>{
  const local=matches(track).filter(item=>item.kind==='audio'&&!item.missing);
  return local.length===1?local[0]:catalogAudioRequest(releaseId,album,artist,track,index);
 });
}
