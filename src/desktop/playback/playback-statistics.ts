import type {Player} from './player.js';
import type {MediaRecord} from '../../shared/library.js';

type Entry={lastPlayed:number;plays:number};
const storageKey='playback-statistics-v1';
export class PlaybackStatistics {
 private entries:Record<string,Entry>={};
 private id='';private previous:number|null=null;private seconds=0;private counted=false;private started=false;private beforeSeek:number|null=null;
 constructor(private player:Player,private changed:()=>void){
  try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))this.entries=saved;}catch{}
  player.addEventListener('play-session',()=>this.reset(player.current?.id??''));
  for(const media of [player.audio,player.video]){
   media.addEventListener('playing',()=>{if(media!==player.media||player.current?.kind!=='audio')return;if(this.id!==player.current.id)this.reset(player.current.id);if(!this.started){this.started=true;this.update(player.current.id,false);}this.previous=media.currentTime;});
   media.addEventListener('pause',()=>{if(media===player.media)this.previous=null;});
   media.addEventListener('seeking',()=>{if(media===player.media){this.beforeSeek=this.previous;this.previous=null;}});
   media.addEventListener('seeked',()=>{if(media!==player.media)return;const duration=media.duration;if(player.mode==='single'&&Number.isFinite(duration)&&this.beforeSeek!==null&&this.beforeSeek>duration-2&&media.currentTime<1){this.seconds=0;this.counted=false;}this.beforeSeek=null;this.previous=media.currentTime;});
   media.addEventListener('timeupdate',()=>{if(media!==player.media||player.current?.kind!=='audio'||media.paused||media.seeking)return;if(this.id!==player.current.id)this.reset(player.current.id);const now=media.currentTime;if(this.previous!==null){const delta=now-this.previous;if(delta>0&&delta<3)this.seconds+=delta;}this.previous=now;const threshold=Number.isFinite(media.duration)&&media.duration>0?Math.min(30,media.duration/2):30;if(!this.counted&&this.seconds>=threshold){this.counted=true;this.update(player.current.id,true);}});
  }
 }
 private reset(id:string){this.id=id;this.previous=null;this.seconds=0;this.counted=false;this.started=false;this.beforeSeek=null;}
 private update(id:string,count:boolean){const old=this.entries[id];this.entries[id]={lastPlayed:count?(old?.lastPlayed??Date.now()):Date.now(),plays:(Number.isSafeInteger(old?.plays)&&old.plays>=0?old.plays:0)+(count?1:0)};try{localStorage.setItem(storageKey,JSON.stringify(this.entries));}catch{}this.changed();}
 count(id:string){const value=this.entries[id]?.plays;return Number.isSafeInteger(value)&&value>=0?value:0;}
 recent(records:MediaRecord[]){return records.filter(record=>record.kind==='audio'&&Number.isFinite(this.entries[record.id]?.lastPlayed)).sort((a,b)=>this.entries[b.id].lastPlayed-this.entries[a.id].lastPlayed);}
}
