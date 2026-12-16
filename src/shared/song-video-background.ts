export interface SongVideoBackground {name:string;url:string;missing?:boolean;kind?:'image'}
export interface SongVideoBackgroundApi {
  get(songId:string):Promise<SongVideoBackground|null>;
  pick(songId:string):Promise<SongVideoBackground|null>;
  clear(songId:string):Promise<void>;
}
declare global {interface Window {songVideoBackground?:SongVideoBackgroundApi}}
