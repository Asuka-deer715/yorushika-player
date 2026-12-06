export interface NeteaseAccount {loggedIn:boolean;name?:string;member?:'yes'|'no'|'unknown'}
export interface NeteasePlaylist {id:string;name:string;count:number}
export interface NeteaseTrack {id:string;title:string;artist:string;cover?:string;album?:string}
export interface NeteaseApi {songMv(id:string):Promise<string|null>;lyrics(id:string):Promise<import('./collection').Lyrics>;status():Promise<NeteaseAccount>;qr():Promise<string>;poll():Promise<{code:number;account?:NeteaseAccount}>;loginWeb():Promise<NeteaseAccount|null>;sendCaptcha(phone:string):Promise<void>;loginCaptcha(phone:string,captcha:string):Promise<NeteaseAccount>;playbackError(id:string):Promise<string>;logout():Promise<void>;playlists(force?:boolean):Promise<NeteasePlaylist[]>;tracks(id:string):Promise<NeteaseTrack[]>}
