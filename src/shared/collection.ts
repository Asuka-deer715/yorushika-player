export interface LyricCandidate { id:number; title:string; artist:string; album:string; duration:number; synced:boolean }
import type {MediaRecord} from './library';
export type LyricLanguage = 'original' | 'translation' | 'romaji';
export interface LyricLine { time: number | null; text: string }
export interface Lyrics { offset: number; offsetSet?: boolean; tracks: Record<LyricLanguage, LyricLine[]> }
export interface Playlist { id: string; name: string; mediaIds: string[]; addedMediaIds:string[]; createdAt:string|null; cover:string; description:string; onlineTracks?:MediaRecord[] }
export type LyricProvider='netease'|'qq';
export interface PlatformCandidate {id:string;title:string;artist:string;album:string;cover:string;aliases?:string[]}
export interface CatalogAssignment {mediaId:string;releaseId:string;track:string}
export interface CatalogVideo {releaseId:string;track:string;videoId:string}
export interface ChorusRange {start:number;end:number}
export interface CollectionApi {
 likedTracks?():Promise<MediaRecord[]>;
 setLikedTrack?(track:MediaRecord,liked:boolean):Promise<MediaRecord[]>;
 /** 平台元信息区间，单位秒；无数据/本地曲目返回空数组。 */
 chorus?(id:string):Promise<ChorusRange[]>;
 autoMetadata(id:string):Promise<{matched:boolean;lyrics:boolean;cover:boolean}>;
 catalogVideos():Promise<CatalogVideo[]>;
 addCatalogVideo(release:string,track:string,video:string):Promise<CatalogVideo[]>;
 removeCatalogVideo(release:string,track:string,video:string):Promise<CatalogVideo[]>;
 catalogAssignments():Promise<CatalogAssignment[]>;
 assignCatalog(mediaId:string,releaseId:string,track:string):Promise<CatalogAssignment[]>;
 unassignCatalog(mediaId:string):Promise<CatalogAssignment[]>;
 audioForVideo(videoId:string):Promise<string|null>;
 videos(audioId:string):Promise<string[]>;
 linkVideo(audioId:string,videoId:string):Promise<void>;
 replaceVideoLink(audioId:string,oldVideoId:string,newVideoId:string):Promise<string[]>;
 unlinkVideo(audioId:string,videoId:string):Promise<void>;
 cover(mediaId:string):Promise<string>;
 setCover(mediaId:string,url:string):Promise<void>;
 searchPlatformLyrics(provider:LyricProvider,title:string,artist:string):Promise<PlatformCandidate[]>;
 applyPlatformLyrics(provider:LyricProvider,mediaId:string,remoteId:string):Promise<Lyrics>;
 searchLyrics(title:string,artist:string):Promise<LyricCandidate[]>;
 applyOnlineLyrics(mediaId:string,candidateId:number):Promise<Lyrics>;
 renamePlaylist(id:string,name:string):Promise<Playlist[]>;
 setPlaylistDescription(id:string,description:string):Promise<Playlist[]>;
 setPlaylistCover(id:string,cover:string):Promise<Playlist[]>;
 playlists(): Promise<Playlist[]>;
 createPlaylist(name: string): Promise<Playlist[]>;
 deletePlaylist?(id: string): Promise<Playlist[]>;
 addToPlaylist(id: string, mediaIds: string[]): Promise<Playlist[]>;
 addOnlineToPlaylist(id:string, track:MediaRecord):Promise<Playlist[]>;
 removeFromPlaylist(id: string, mediaIds: string[]): Promise<Playlist[]>;
 reorderPlaylist(id:string,mediaIds:string[]):Promise<Playlist[]>;
 lyrics(id: string): Promise<Lyrics>;
 importLyrics(id: string, language: LyricLanguage): Promise<Lyrics>;
 setOffset(id: string, offset: number): Promise<void>;
}
export function parseLyrics(text: string): LyricLine[] {
 const offset = Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0) / 1000;
 const result: LyricLine[] = [];
 for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
  const stamps = [...raw.matchAll(/\[(\d+):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
  const content = raw.replace(/\[[^\]]*\]/g, '').trim();
  if (!content) continue;
  if (!stamps.length) result.push({time:null,text:content});
  for(const stamp of stamps){const seconds=Number(stamp[2].replace(':','.'));if(seconds<60)result.push({time:Math.max(0,Number(stamp[1])*60+seconds+offset),text:content});}
 }
 return result.sort((a,b)=>(a.time??Infinity)-(b.time??Infinity));
}
