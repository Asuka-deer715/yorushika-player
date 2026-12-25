export type VideoCategory = 'official'|'live'|'unclassified';
export interface AudioInfo {path:string;format:string|null;codec:string|null;sampleRate:number|null;bitDepth:number|null;channels:string|null;bitrate:number|null}
export type MediaKind = 'audio' | 'mv';
export interface CatalogTags {artist:string;album:string;title:string}
export interface MediaRecord {
  id: string;
  name: string;
  kind: MediaKind;
  url: string;
  missing: boolean;
  /** 在线找源时保留原始曲目身份和发行提示，切源后继续沿用。 */
  routing?: {title:string;artist:string;album?:string};
  /** 本次图录点播的来源页和版本约束，不用于故事解锁。 */
  atlas?: {releaseId:string;exactAlbum:boolean};
  /** 当前平台实际返回的录音，可能与找源时请求的发行不同。 */
  actualTrack?: {title:string;artist:string;album?:string};
  videoCategory?: VideoCategory;
  selfMade?: boolean;
  sourcePath?: string;
  catalogTags?: CatalogTags;
}
export interface ImportResult {
  items: MediaRecord[];
  importedIds?: string[];
  failures: { name: string; message: string }[];
  cache?: {found:number;converted:number};
  scan?: {found:number;duplicates:number};
}
export interface WatchedFolder {
  id: string;
  path: string;
  status: 'checking' | 'active' | 'offline' | 'limit';
}
export interface FolderUpdate { folders: WatchedFolder[]; mediaChanged: boolean }
export interface LibraryApi {
  audioInfo(id:string):Promise<AudioInfo>;
  list(): Promise<MediaRecord[]>;
  rescanCatalogTags():Promise<MediaRecord[]>;
  rename(id:string,name:string):Promise<MediaRecord[]>;
  removeVideo(id:string):Promise<MediaRecord[]>;
  removeMedia(id:string):Promise<MediaRecord[]>;
  subtitleTracks(id:string):Promise<{index:number;codec:string;language:string;label:string;supported:boolean;default:boolean;render:'text'|'styled'|'bitmap'|'unsupported'}[]>;
  subtitleText(id:string,index:number):Promise<string>;
  subtitleOverlay(id:string,index:number,jobId:string):Promise<string>;
  cancelSubtitleOverlay():Promise<void>;
  onSubtitleProgress(handler:(progress:{jobId:string;seconds:number;duration:number|null})=>void):()=>void;
  setVideoCategory(id:string,category:VideoCategory):Promise<MediaRecord[]>;
  setVideoSelfMade(id:string,selfMade:boolean):Promise<MediaRecord[]>;
  importFiles(kind: MediaKind,prefix?:string): Promise<ImportResult>;
  importAudioFolder(prefix:string):Promise<ImportResult|null>;
  watchedFolders(): Promise<WatchedFolder[]>;
  watchAudioFolder(prefix:string): Promise<boolean>;
  checkAudioFolder(id:string): Promise<void>;
  stopWatchingFolder(id:string): Promise<void>;
  onFolderUpdate(handler:(update:FolderUpdate)=>void): ()=>void;
  relink(id: string): Promise<MediaRecord[]>;
}
