import type { SongVideoBackground } from './song-video-background';
export interface FilmPackImage {id:string;title:string;url:string}
export interface FilmPackApi {
 list():Promise<FilmPackImage[]>;
 install():Promise<FilmPackImage[]|null>;
 apply(songId:string,imageId:string):Promise<SongVideoBackground>;
}
declare global {interface Window {filmPack?:FilmPackApi}}