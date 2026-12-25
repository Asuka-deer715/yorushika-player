// 多平台在线账号与歌单接口的共享类型定义（供主进程 preload 与渲染进程共同引用）
import type { Lyrics } from './collection.js';

export type PlatformId = 'qq' | 'kugou';
export type PlatformLoginMode = 'default' | 'wechat';

/** 会员状态采用保守三态：无法确认时一律使用 unknown，避免误判。 */
export type MemberStatus = 'yes' | 'no' | 'unknown';

export interface PlatformAccountStatus {
  loggedIn: boolean;
  /** 状态探测异常时保留本机会话存在性，不代表已验证会员/音源权限。 */
  hasSession?: boolean;
  statusError?: string;
  name?: string;
  member?: MemberStatus;
}

export interface PlatformPlaylist {
  id: string;
  name: string;
  count: number;
  /** 歌单归属分类：账户默认我喜欢 / 自建歌单 / 收藏歌单。 */
  category?: 'liked' | 'created' | 'collected';
}

export interface PlatformTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  cover?: string;
}

export interface QqArtistRelease {id:string;title:string;artist:string;date:string;cover:string}
export interface ArtistCatalogChoice {id:string;name:string;description?:string;releaseCount?:number}
export interface QqArtistReleases {artist:{id:string;name:string};items:QqArtistRelease[];total:number|null;next:number|null;choices?:ArtistCatalogChoice[]}
export interface QqReleaseTracks {items:PlatformTrack[];total:number|null;complete:boolean}
export interface PlatformAccountsApi {
  artistReleases?(query:string,offset:number,provider?:'qq'|'netease'|'kugou',selectedId?:string):Promise<QqArtistReleases|null>;
  releaseTracks?(id:string,provider?:'qq'|'netease'|'kugou'):Promise<QqReleaseTracks>;
  songMv(platform:PlatformId,id:string,query:string):Promise<string|null>;
  mvError(platform:PlatformId,id:string):Promise<string>;
  hasSession(platform:PlatformId, intent?: 'background'):Promise<boolean>;
  qr(platform: PlatformId, mode?: PlatformLoginMode): Promise<string>;
  cancelQr(platform: PlatformId): Promise<void>;
  poll(platform: PlatformId): Promise<number>;
  status(platform: PlatformId, force?: boolean): Promise<PlatformAccountStatus>;
  playlists(platform: PlatformId, force?: boolean): Promise<PlatformPlaylist[]>;
  tracks(platform: PlatformId, id: string): Promise<PlatformTrack[]>;
  logout(platform: PlatformId): Promise<void>;
  /** 多平台在线搜索接口（QQ/酷狗按用户顺位调用）。 */
  search(platform: PlatformId, query: string, intent?: 'background', page?: number): Promise<PlatformTrack[]>;
  /** 多平台在线歌词读取接口（带主进程磁盘轻缓存）。 */
  lyrics(platform: PlatformId, id: string, title?: string, artist?: string): Promise<Lyrics>;
  playbackError(platform: PlatformId, id: string): Promise<string>;
}
