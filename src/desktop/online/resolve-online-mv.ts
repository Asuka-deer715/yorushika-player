import type {MediaRecord} from '../../shared/library.js';
import {recoverSource} from './source-recovery.js';
import {trackIdentity} from './track-identity.js';
import {loadSourceOrder} from './source-routing.js';
import {recoverySearchQuery} from './track-editions.js';
/** 当前源有精确ID时先用它关联MV；否则按用户顺位严格匹配曲目后查MV。 */
export async function resolveOnlineMv(item:MediaRecord, intent?: 'background'):Promise<string|null>{
 const identity=item.routing??trackIdentity(item.name);if(!identity)return null;
 const media=await recoverSource({...item,id:'mv-request',missing:true,kind:'mv',routing:identity},{records:()=>[],order:loadSourceOrder,
  connected:p=>p==='netease'?window.netease.hasSession(intent):window.platformAccounts.hasSession(p,intent),
  search:async(p,title,artist)=>{const own=new RegExp('^'+p+':(.+)$').exec(item.id);if(own)return [{id:own[1],title,artist}];return p==='netease'?window.collection.searchPlatformLyrics('netease',title,artist):window.platformAccounts.search(p,recoverySearchQuery(title,artist,p));},
  mv:(p,track)=>p==='netease'?window.netease.songMv(track.id):window.platformAccounts.songMv(p,track.id,recoverySearchQuery(track.title,track.artist)),prefetch:()=>{},
 });return media?.kind==='mv'?media.url:null;
}
