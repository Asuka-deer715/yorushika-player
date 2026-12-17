import {macLoginStorageHint} from '../online/login-storage.js';
import {onlineAudioId} from '../../shared/track-credit.js';
import {initialSeek} from './initial-seek.js';
import {watchOnlineSeek} from './online-seek.js';
import type {PlaybackController} from './playback-interface.js';
import type { MediaRecord } from '../../shared/library.js';
export type PlaybackMode='sequence'|'list'|'single'|'shuffle';
export const playbackModes:ReadonlyArray<readonly [PlaybackMode,string]>=[['sequence','顺序播放'],['list','列表循环'],['single','单曲循环'],['shuffle','随机播放']];
/** 图录点播和实际取流失败后的换源共用，保留队列里已有录音的位置。 */
export function replaceQueueSource(queue:MediaRecord[],from:MediaRecord,to:MediaRecord) {
  if(from.atlas && from.id!==to.id && queue.some(row=>row.id===to.id)){
    return queue.filter(row=>row.id!==from.id).map(row=>row.id===to.id?to:row);
  }
  return queue.map(row=>row.id===from.id?to:row);
}

export class Player extends EventTarget implements PlaybackController {
  readonly audio = new Audio();
  readonly video = document.createElement('video');
  queue: MediaRecord[] = [];
  current: MediaRecord | null = null;
  private generation = 0;
  private preparing?: { generation:number; item:MediaRecord };
  restoring = false;
  // 读取到时长后可以保存进度，但用户点播放前仍不能因媒体错误而自动换源起播。
  private awaitingResume = false;
  startPosition=0;
  // A paused online session on macOS must not assign src (even metadata can open Keychain).
  private deferredDuration: number | null = null;
  get awaitingSource() { return this.deferredDuration !== null; }
  get displayPosition() {
    return this.restoring && this.media.readyState < 1 ? this.startPosition : this.media.currentTime;
  }
  get displayDuration() {
    return this.deferredDuration ?? this.media.duration;
  }
  prepare?: (item:MediaRecord)=>Promise<MediaRecord|null>;
  private cancelInitialSeek:()=>void=()=>{};
  private cancelOnlineSeek:()=>void=()=>{};
  private bindOnlineSeek(media:HTMLMediaElement,item:MediaRecord){
    this.cancelOnlineSeek();
    if(!/^(netease|qq|kugou)(?:-mv)?:/.test(item.id))return;
    this.cancelOnlineSeek=watchOnlineSeek(media,(message,position)=>{
      if(this.current===item){this.startPosition=position;this.dispatchEvent(new CustomEvent('failure',{detail:message}));}
    });
  }
  private async reportMediaError(media:HTMLMediaElement){
    if(media!==this.media||this.preparing?.generation===this.generation)return;
    const id=this.current?.id,generation=this.generation;
    if(!id)return;
    // Chromium can leave paused=false after a failed load. Stop this source
    // before awaiting diagnostics, while it still belongs to the current track.
    if(media.error && !media.paused)media.pause();
    if(this.awaitingResume)return;
    const platform=id.match(/^(qq|kugou):(.+)$/);
    let detail='文件无法播放，请检查路径或媒体格式。';
    try{
      const video=id.match(/^(qq|kugou)-mv:(.+)$/);
      if(video)detail=await window.platformAccounts.mvError(video[1] as 'qq'|'kugou',video[2]);
      else if(platform)detail=await window.platformAccounts.playbackError(platform[1] as 'qq'|'kugou',platform[2]);
      else if(id.startsWith('netease:')||id.startsWith('netease-mv:'))detail=await window.netease.playbackError(id.startsWith('netease-mv:')?'mv:'+id.slice(11):id.slice(8));
    }catch{detail='在线音源播放失败，请检查登录状态、歌曲权限或网络。';}
    if(generation!==this.generation||this.current?.id!==id)return;
    // A denied Keychain request must not start a cascade of attempts on other accounts.
    const hint=macLoginStorageHint(new Error(detail));
    this.dispatchEvent(hint ? new CustomEvent('account-locked',{detail:hint}) : new CustomEvent('failure',{detail}));
  }
  mode:PlaybackMode='list';
  constructor(){
    super();
    const saved=localStorage.getItem('desktop-play-mode');
    this.mode=playbackModes.some(([id])=>id===saved)?saved as PlaybackMode:localStorage.getItem('desktop-repeat')==='true'?'single':'list';
    for(const media of [this.audio,this.video]){
      media.crossOrigin='anonymous';media.volume=.75;media.loop=this.mode==='single';
      media.addEventListener('play',()=>{if(media===this.media)this.awaitingResume=false;});
      for(const name of ['timeupdate','loadedmetadata','play','pause'])media.addEventListener(name,()=>this.dispatchEvent(new Event('change')));
      media.addEventListener('ended',()=>{if(media===this.media)this.next(1,true);});
      media.addEventListener('error',()=>void this.reportMediaError(media));
    }
  }
  get media(){return this.current?.kind==='mv'?this.video:this.audio}
  async play(item:MediaRecord,queue:MediaRecord[],position=0){
    const generation=++this.generation;
    // 所有请求先通知恢复链重置尝试记录；有效条目绝不交给 prepare 改源。
    this.dispatchEvent(new CustomEvent('play-request',{detail:item}));
    if(item.missing&&this.prepare){
      this.preparing={generation,item};
      let resolved:MediaRecord|null;
      try{resolved=await this.prepare(item);}finally{if(this.preparing?.generation===generation)this.preparing=undefined;}
      if(generation!==this.generation||!resolved)return;
      queue=replaceQueueSource(queue,item,resolved);item=resolved;
    }
    this.restoring=false;
    this.deferredDuration=null;
    this.awaitingResume=false;
    this.startPosition=Number.isFinite(position)?Math.max(0,position):0;
    if(!queue.length)queue=[item];
    this.cancelInitialSeek();this.audio.pause();this.video.pause();this.current=item;this.queue=queue;
    this.dispatchEvent(new Event('play-session'));
    // 先绑定定位，再设置 src，避免热缓存的元数据事件抢先到达；切歌时撤销旧监听。
    const target=this.media;this.bindOnlineSeek(target,item);this.cancelInitialSeek=initialSeek(target,position);
    // Chromium 会复用失败的媒体请求。仅显式重试同一条在线录音时刷新请求，队列仍保存原地址。
    const retry=item.atlas && target.error && target.src.split('?')[0]===item.url &&
      /^local-media:\/\/(qq|netease|kugou)\//.test(item.url);
    target.src=retry ? item.url+'?retry='+generation : item.url;
    this.dispatchEvent(new Event('change'));
    try{await target.play()}catch(error){if(generation!==this.generation)return;this.reportPlayRejection(error as Error);}
  }
  restore(item:MediaRecord,queue:MediaRecord[],position:number,duration=0){
    ++this.generation;this.cancelInitialSeek();this.restoring=true;this.current=item;this.queue=queue;
    this.awaitingResume=true;
    this.startPosition=Number.isFinite(position)?Math.max(0,position):0;
    this.deferredDuration = window.macDesktop && onlineAudioId(item.id)
      ? (Number.isFinite(duration) && duration > 0 ? duration : 0) : null;
    if (this.deferredDuration === null) this.loadRestored(item);
    this.dispatchEvent(new Event('change'));
  }
  private loadRestored(item: MediaRecord) {
    this.deferredDuration = null;
    const target=this.media;this.bindOnlineSeek(target,item);this.cancelInitialSeek=initialSeek(target,this.startPosition);
    // A failed prepare advances the request generation without replacing this source.
    target.addEventListener('loadedmetadata',()=>{
      if(!this.restoring||this.current!==item)return;
      this.restoring=false;
      this.dispatchEvent(new Event('change'));
    },{once:true});
    target.src=item.url;
  }
  private reportPlayRejection(error:Error){
    if(['NotSupportedError','AbortError'].includes(error.name))return;
    // 自动播放被浏览器拦截不是音源失效，不能触发跨平台/本地替换。
    this.dispatchEvent(new CustomEvent(error.name==='NotAllowedError'?'playback-blocked':'failure',{detail:error.message}));
  }
  toggle(){
    if(!this.current)return;
    // 找源期间用户又操作了当前曲目，迟到的结果不能抢走播放。
    if(this.preparing?.generation===this.generation && this.preparing.item.atlas){
      ++this.generation;
      this.dispatchEvent(new CustomEvent('play-request',{detail:this.current}));
    }
    if(!this.media.paused){this.media.pause();return;}
    this.awaitingResume=false;
    if (this.deferredDuration !== null) this.loadRestored(this.current);
    // 预加载已失败时 play() 只会拒绝，通常不会再次触发 error。
    if(this.media.error){void this.reportMediaError(this.media);return;}
    this.media.play().catch(error=>this.reportPlayRejection(error));
  }
  setMode(mode:PlaybackMode){this.mode=mode;this.audio.loop=this.video.loop=mode==='single';localStorage.setItem('desktop-play-mode',mode);this.dispatchEvent(new Event('modechange'));}
  next(direction:number,automatic=false){if(!this.current||!this.queue.length)return;const index=this.queue.findIndex(item=>item.id===this.current!.id);let target=index+direction;if(this.mode==='shuffle'&&this.queue.length>1){const offset=1+Math.floor(Math.random()*(this.queue.length-1));target=(index+offset)%this.queue.length;}else if(this.mode==='sequence'&&(target<0||target>=this.queue.length)){if(automatic)this.dispatchEvent(new Event('change'));return;}else target=(target+this.queue.length)%this.queue.length;void this.play(this.queue[target],this.queue)}
  volume(value:number){this.audio.volume=this.video.volume=value}
  seek(fraction:number){
    if (!Number.isFinite(fraction) || !Number.isFinite(this.displayDuration)) return;
    const target = this.displayDuration * Math.max(0,Math.min(1,fraction));
    if (this.deferredDuration !== null) {
      if (this.deferredDuration > 0) this.startPosition = target;
      this.dispatchEvent(new Event('change'));
      return;
    }
    this.cancelInitialSeek();
    this.startPosition=0;
    this.media.currentTime=target;
  }
}
