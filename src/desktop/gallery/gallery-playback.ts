import {officialGallery} from './official-gallery.js';
import {exhibitions} from './gallery-collections.js';
import {releases,normalize,type Release} from '../catalog/catalog-data.js';
import {trackIdentity,matchRecoveryTrack} from '../online/track-identity.js';
import {matchOnlineTrack} from '../online/playback-fallback.js';
import {recoverSource,type RecoverySources} from '../online/source-recovery.js';
import type {MediaRecord} from '../../shared/library.js';
import type {Player} from '../playback/player.js';

export interface GalleryTrack {title:string;artist:string;album?:string}
export type GalleryPlay=(track:GalleryTrack,active:()=>boolean)=>Promise<boolean>;
const artistOf=(release:Release)=>release.artist??({band:'ヨルシカ',nbuna:'n-buna',suis:'suis'} as Partial<Record<Release['category'],string>>)[release.category];

/** 只信任内置作品ID及原始名称，收藏保留相同ID即可复用；不从同人/本地文件名猜曲。 */
export function galleryTrack(id:string,name:string):GalleryTrack|null {
 let title='',album=false;
 const official=/^favorite:official:(\d+)$/.exec(id);
 if(official){
  const item=officialGallery[Number(official[1])];
  if(!item||item.name!==name||/LIVE|Blu-ray|DVD|書簡型小説/i.test(name))return null;
  title=/「([^」]+)」/.exec(name)?.[1]??'';
  album=/Album|\bEP\b|画集/i.test(name);
 }else{
  const item=exhibitions.find(row=>'favorite:curated:'+row.id===id&&row.name===name);
  if(!item)return null;
  if(item.id==='gentou-exhibition'){title='幻燈';album=true;}
  else if(item.id==='sun-exhibition-1'||item.id==='sun-exhibition-2')title='太陽';
 }
 if(!title)return null;
 // 整张画集/专辑没有唯一“画中歌曲”，明确以发行目录首曲为入口，不随机选曲。
 const matches=releases.filter(row=>album?!row.advanceSingleOf&&normalize(row.name)===normalize(title):(row.tracks.some(track=>normalize(track)===normalize(title))||(row.tracks.length===1&&normalize(row.name)===normalize(title))));
 const targets=matches.flatMap(row=>{
  const artist=artistOf(row),song=album?row.tracks[0]:row.tracks.find(track=>normalize(track)===normalize(title))??(row.tracks.length===1?title:undefined);
  return artist&&song?[{title:song,artist,...(album?{album:row.album??row.name}:{})}]:[];
 });
 const unique=new Map(targets.map(track=>[[normalize(track.title),normalize(track.artist),normalize(track.album??'')].join(':'),track]));
 return unique.size===1?[...unique.values()][0]:null;
}

/** 本地只接受唯一、有效、同歌手同版本的音频；重复本地记录不按数组顺序吸附。 */
export async function resolveGalleryMedia(track:GalleryTrack,sources:RecoverySources):Promise<MediaRecord|null>{
 const locals=sources.records().flatMap(row=>{
  if(row.missing||row.kind!=='audio'||/^(?:netease|qq|kugou|online):/.test(row.id)||!row.url)return [];
  const identity=trackIdentity(row.name);
  if(!identity)return [];
  return matchRecoveryTrack([{id:row.id,...identity}],track.title,track.artist)?[{id:row.id,...identity,row}]:[];
 });
 const local=matchOnlineTrack(locals,track.title,track.artist,track.album);
 if(local)return local.row;
 // 仅新建明确的“待找源”条目；后续真实播放错误继续走已有全局恢复链。
 return recoverSource({id:'gallery-unresolved',name:`${track.artist} - ${track.title}`,routing:{...track},kind:'audio',url:'',missing:true},sources);
}

/** 解析期间用户切歌/关闭凝视/再次点选时丢弃迟到结果，绝不抢回播放权。 */
export class GalleryPlayback {
 private generation=0;
 constructor(private player:Pick<Player,'play'|'addEventListener'>,private sources:RecoverySources,private report:(message:string)=>void){
  player.addEventListener('play-request',()=>{this.generation++;});
 }
 readonly play:GalleryPlay=async(track,active)=>{
  const ticket=++this.generation;
  try{
   const media=await resolveGalleryMedia(track,this.sources);
   if(ticket!==this.generation||!active())return false;
   if(!media){this.report('未找到关联曲目的可用音源，请登录音乐平台或导入对应歌曲。');return false;}
   await this.player.play(media,[media]);return true;
  }catch{
   if(ticket===this.generation&&active())this.report('关联曲目暂时无法播放，请稍后重试。');
   return false;
  }
 };
}
