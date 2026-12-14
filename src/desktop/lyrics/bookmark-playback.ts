import {searchRecoveryCandidates} from '../online/recovery-search.js';
import {sourceNames,routingReason} from '../online/routing-status.js';
import {trackIdentity} from '../online/track-identity.js';
import type {MediaRecord} from '../../shared/library.js';
import type {Bookmark} from './bookmarks.js';
import type {SourceId} from '../online/source-routing.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import {onlineAudioId} from '../../shared/track-credit.js';
import {onlineAudioRecord} from '../online/source-recovery.js';
import {restoreSessionRecord} from '../playback/playback-session.js';

/** 只兼容可明确还原平台的旧写法，不把裸数字或 MV 编号猜成歌曲编号。 */
export function bookmarkOnlineMedia(raw:string,name:string):MediaRecord|null {
 if(typeof raw!=='string')return null;
 let value=raw.trim();
 if(value.startsWith('online:'))value=value.slice(7);
 const uri=/^local-media:\/\/(netease|netease-mv|qq|qq-mv|kugou|kugou-mv)\/([^/?#]+)$/.exec(value);
 if(uri)value=`${uri[1]}:${uri[2]}`;
 const match=/^(netease|netease-mv|qq|qq-mv|kugou|kugou-mv):([^:]+)(?::1)?$/.exec(value);
 if(!match)return null;
 const [,platform,id]=match;
 // 与主进程取流接口保持相同字符集；不支持的旧编号交给元数据找回，不能绕过校验。
 const valid=/^qq(?:-mv)?$/.test(platform)?/^[A-Za-z0-9]{1,80}$/.test(id):/^kugou(?:-mv)?$/.test(platform)?/^[a-f0-9]{32}$/i.test(id):/^\d{1,20}$/.test(id);
 return valid?{id:`${platform}:${id}`,name,kind:platform.endsWith('-mv')?'mv':'audio',url:`local-media://${platform}/${id}`,missing:false}:null;
}

/** 新 MV 书签同时保存关联音频；旧 MV 没有关联信息时仍能播放原 MV。 */
export function bookmarkMedia(item:Bookmark,records:MediaRecord[]):MediaRecord|null {
 const local=records.find(row=>row.id===item.id&&!row.missing);
 if(local)return local;
 const saved=restoreSessionRecord(item.online,[]);
 if(saved&&!saved.missing&&saved.id===(item.audioId??item.id))return saved;
 if(item.audioId){
  const audio=records.find(row=>row.id===item.audioId&&row.kind==='audio'&&!row.missing)??bookmarkOnlineMedia(item.audioId,item.title);
  if(audio?.kind==='audio')return audio;
 }
 return bookmarkOnlineMedia(item.id,item.title);
}

export interface BookmarkRecovery {
 preferOrder?:boolean;
 onFallback?:(message:string)=>void;
 order:SourceId[];
 connected:(platform:SourceId)=>Promise<boolean>;
 search:(platform:SourceId,title:string,artist:string)=>Promise<NeteaseTrack[]>;
 linkedAudio:(id:string)=>Promise<string|null>;
}

/** 缺失本地文件或不可直连的旧编号：仅从已登录平台找回唯一的歌名+歌手匹配。 */
export async function resolveBookmarkMedia(item:Bookmark,records:MediaRecord[],deps:BookmarkRecovery):Promise<MediaRecord|null>{
 const direct=bookmarkMedia(item,records);
 // 已明确保存的平台ID先交给真实音源接口，登录探测失败不等于无法播放。
 const platform=direct?.id.match(/^(netease|qq|kugou):/)?.[1];
 // 用户偏好只用于可按身份重找的历史在线音频；本地文件/明确MV不擅自替换。
 const preferred=deps.preferOrder&&platform?deps.order.slice(0,deps.order.indexOf(platform as SourceId)):[];
 if(direct&&!preferred.length)return direct;
 if(!direct)try{
  const linked=await deps.linkedAudio(item.id);
  if(linked){const media=bookmarkMedia({...item,audioId:linked},records);if(media)return media;}
 }catch{/* 已删除的本地条目可能没有关联，继续尝试严格元数据匹配。 */}
 // MV 的标题可能只是用户命名。已有平台署名时不从显示名猜测另一首歌。
 let identity=direct?.actualTrack??trackIdentity(item.title);
 if(!identity&&!direct)identity=trackIdentity(records.find(row=>row.id===item.id)?.name??'');
 if(!identity||!identity.title.trim()||!identity.artist.trim())return direct;
 const {title,artist}=identity;
 const reasons:string[]=[];
 for(const platform of [...new Set(direct?preferred:deps.order)]){
  try{
   if(!await deps.connected(platform))continue;
   for(const candidate of await searchRecoveryCandidates(deps.search,platform,title,artist,direct?.actualTrack?.album)){
    if(!onlineAudioId(`${platform}:${candidate.id}`))continue;
    if(reasons.length)deps.onFallback?.(`${reasons.join('；')}，正在尝试${sourceNames[platform]}。`);
    const media=onlineAudioRecord(platform,candidate);
    if(direct?.routing)media.routing=direct.routing;
    return media;
   }
   reasons.push(`${sourceNames[platform]}未找到匹配曲目`);
  }catch(error){reasons.push(`${sourceNames[platform]}${routingReason(error)}`);}
 }
 if(direct&&reasons.length)deps.onFallback?.(`${reasons.join('；')}，保留书签原音源。`);
 return direct;
}
