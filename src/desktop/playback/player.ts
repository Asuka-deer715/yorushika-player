import {audioQualityUrl,qualityLabel,qualitySwitchLabel,requestedAudioQuality,setChosenAudioQuality,type Quality} from './online-quality.js';
import {waitForQualityMedia,probeOnlineQuality} from './online-quality-switch.js';
import {macLoginStorageHint} from '../online/login-storage.js';
import {onlineAudioId} from '../../shared/track-credit.js';
import {initialSeek} from './initial-seek.js';
import {watchOnlineSeek} from './online-seek.js';
import type {PlaybackController} from './playback-interface.js';
import type { MediaRecord } from '../../shared/library.js';
export type PlaybackMode='sequence'|'list'|'single'|'shuffle';
export const playbackModes:ReadonlyArray<readonly [PlaybackMode,string]>=[['sequence','顺序播放'],['list','列表循环'],['single','单曲循环'],['shuffle','随机播放']];
export function replaceQueueSource(queue:MediaRecord[],from:MediaRecord,to:MediaRecord):MediaRecord[]{
  if(from.id!==to.id&&queue.some(row=>row.id===to.id)){
    let kept=false;
    return queue.flatMap(row=>{
      if(row.id===from.id)return [];
      if(row.id!==to.id)return [row];
      if(kept)return [];
      kept=true;return [to];
    });
  }
  return queue.map(row=>row.id===from.id?to:row);
}
export class Player extends EventTarget implements PlaybackController {
  readonly audio = new Audio();
  readonly video = document.createElement('video');
  queue: MediaRecord[] = [];
  current: MediaRecord | null = null;
  private generation = 0;
  private switchingQuality?: { gen:number; controller:AbortController; source:string; position:number; duration:number; resume:boolean };
  private cancelQualitySwitch(){const pending=this.switchingQuality;this.switchingQuality=undefined;pending?.controller.abort();}
  private preparing?: { generation:number; item:MediaRecord };
  restoring = false;
  private passiveRestore = false;
  startPosition=0;
  // A paused online session on macOS must not assign src (even metadata can open Keychain).
  private deferredDuration: number | null = null;
  get awaitingSource() { return this.deferredDuration !== null; }
  get displayPosition() {
    if(this.switchingQuality)return this.switchingQuality.position;
    return this.restoring && this.media.readyState < 1 ? this.startPosition : this.media.currentTime;
  }
  get displayDuration() {
    return this.switchingQuality?.duration ?? this.deferredDuration ?? this.media.duration;
  }
  prepare?: (item:MediaRecord)=>Promise<MediaRecord|null>;
  private cancelInitialSeek:()=>void=()=>{};
  private cancelOnlineSeek:()=>void=()=>{};
  private bindOnlineSeek(media:HTMLMediaElement,item:MediaRecord){
    this.cancelOnlineSeek();
    if(!/^(netease|qq|kugou)(?:-mv)?:/.test(item.id))return;
    this.cancelOnlineSeek=watchOnlineSeek(media,(message,position)=>{
      if(this.current===item&&!this.passiveRestore){this.startPosition=position;this.dispatchEvent(new CustomEvent('failure',{detail:message}));}
    });
  }
  private async reportMediaError(media:HTMLMediaElement){
    if(media!==this.media||this.switchingQuality||this.passiveRestore||this.preparing?.generation===this.generation)return;
    const id=this.current?.id,generation=this.generation;
    if(!id)return;
    // Chromium can leave paused=false after a failed load. Stop this source
    // before awaiting diagnostics, while it still belongs to the current track.
    if(media.error && !media.paused)media.pause();
    const platform=id.match(/^(qq|kugou):(.+)$/);
    let detail='文件无法播放，请检查路径或媒体格式。';
    try{
      const video=id.match(/^(qq|kugou)-mv:(.+)$/);
      if(video)detail=await window.platformAccounts.mvError(video[1] as 'qq'|'kugou',video[2]);
      else if(platform)detail=await window.platformAccounts.playbackError(platform[1] as 'qq'|'kugou',platform[2]);
      else if(id.startsWith('netease:')||id.startsWith('netease-mv:'))detail=await window.netease.playbackError(id.startsWith('netease-mv:')?'mv:'+id.slice(11):id.slice(8));
    }catch{detail='在线音源播放失败，请检查登录状态、歌曲权限或网络。';}
    if(generation!==this.generation||this.passiveRestore||this.current?.id!==id)return;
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
      media.addEventListener('play',()=>{if(media===this.media)this.passiveRestore=false;});
      for(const name of ['timeupdate','loadedmetadata','play','pause'])media.addEventListener(name,()=>this.dispatchEvent(new Event('change')));
      media.addEventListener('ended',()=>{if(media===this.media&&!this.passiveRestore)this.next(1,true);});
      media.addEventListener('error',()=>void this.reportMediaError(media));
    }
  }
  onlineQualityStatus='';
  private setMediaSource(target:HTMLMediaElement,item:MediaRecord,generation:number,retry=false){
    this.onlineQualityStatus='';const preferred=audioQualityUrl(item.url);
    let source=preferred;
    if(retry){const retryUrl=new URL(preferred);retryUrl.searchParams.set('retry',String(generation));source=retryUrl.href;}
    if(/^local-media:\/\/(?:qq|netease|kugou)\//.test(item.url)){
      const requested=requestedAudioQuality(source);
      this.onlineQualityStatus=qualityLabel(requested,'unknown');
      target.addEventListener('loadedmetadata',()=>{if(generation!==this.generation||target.src!==source)return;
        void probeOnlineQuality(source).then(quality=>{if(generation===this.generation&&target.src===source){this.onlineQualityStatus=qualityLabel(requested,quality);this.dispatchEvent(new Event('change'));}});
      },{once:true});
    }
    target.src=source;
  }
  async switchOnlineQuality(quality:Quality){
    const item=this.current,media=this.audio, previous=this.switchingQuality;
    if(!item||item.kind!=='audio'||this.awaitingSource||this.passiveRestore||this.preparing?.generation===this.generation||!/^local-media:\/\/(?:qq|netease|kugou)\//.test(item.url)||!media.src)return;
    const source=audioQualityUrl(item.url,quality), original=previous?.source??media.src;
    if(!previous&&requestedAudioQuality(original)===quality)return;
    this.cancelQualitySwitch();this.cancelInitialSeek();this.cancelOnlineSeek();
    const gen=++this.generation,controller=new AbortController();
    const pending={gen,controller,source:original,position:previous?.position??this.sessionPosition,duration:previous?.duration??this.displayDuration,resume:previous?.resume??!media.paused};
    this.switchingQuality=pending;
    this.onlineQualityStatus=qualitySwitchLabel('pending');this.dispatchEvent(new Event('change'));
    const current=()=>this.switchingQuality===pending&&this.generation===gen&&this.current===item;
    const load=async(url:string)=>{
      media.pause();
      const ready=waitForQualityMedia(media,controller.signal);
      this.cancelInitialSeek=initialSeek(media,pending.position);
      media.src=url;
      if(!await ready||!current())return false;
      if(pending.position>0&&Math.abs(media.currentTime-pending.position)>.25){try{media.currentTime=Math.min(pending.position,Number.isFinite(media.duration)?media.duration:pending.position);}catch{return false;}}
      if(pending.resume){try{await media.play();}catch{return false;}}
      return current();
    };
    let label:string|undefined;
    if(await load(source)){
      const actual=await probeOnlineQuality(source,controller.signal);
      if(!current())return;
      if(!media.error)label=qualityLabel(quality,actual);
    }
    if(label===undefined){
      if(!current())return;
      this.cancelInitialSeek();
      setChosenAudioQuality(requestedAudioQuality(original));
      const restored=await load(original);
      if(!current())return;
      label=qualitySwitchLabel(restored?'restored':'failed');
    }
    this.switchingQuality=undefined;
    this.bindOnlineSeek(media,item);
    this.onlineQualityStatus=label;this.dispatchEvent(new Event('change'));
  }
  get media(){return this.current?.kind==='mv'?this.video:this.audio}
  /** Startup previews the saved selection, but does not start a new transport session. */
  get sessionPosition(){return this.switchingQuality?.position??(this.passiveRestore||this.media.readyState<1?this.startPosition:Number.isFinite(this.media.currentTime)?this.media.currentTime:0);}
  async play(item:MediaRecord,queue:MediaRecord[],position=0,onUnavailable?:()=>void){
    this.cancelQualitySwitch();
    const generation=++this.generation;
    // 所有请求先通知恢复链重置尝试记录；有效条目绝不交给 prepare 改源。
    this.dispatchEvent(new CustomEvent('play-request',{detail:item}));
    if(item.missing&&this.prepare){
      this.preparing={generation,item};
      let resolved:MediaRecord|null;
      try{resolved=await this.prepare(item);}finally{if(this.preparing?.generation===generation)this.preparing=undefined;}
      if(generation!==this.generation)return;
      if(!resolved){onUnavailable?.();return;}
      queue=replaceQueueSource(queue,item,resolved);item=resolved;
    }
    this.restoring=false;
    this.deferredDuration=null;
    this.passiveRestore=false;
    this.startPosition=Number.isFinite(position)?Math.max(0,position):0;
    if(!queue.length)queue=[item];
    const retry=this.current?.id===item.id&&this.media.error&&this.media.src.split('?')[0]===item.url&&/^local-media:\/\/(?:qq|netease|kugou)\//.test(item.url);
    this.cancelInitialSeek();this.audio.pause();this.video.pause();this.current=item;this.queue=queue;
    this.dispatchEvent(new Event('play-session'));
    // 先绑定定位，再设置 src，避免热缓存的元数据事件抢先到达；切歌时撤销旧监听。
    const target=this.media;this.bindOnlineSeek(target,item);this.cancelInitialSeek=initialSeek(target,position);this.setMediaSource(target,item,generation,Boolean(retry));
    this.dispatchEvent(new Event('change'));
    try{await target.play()}catch(error){if(generation!==this.generation)return;this.reportPlayRejection(error as Error);}
  }
  restore(item:MediaRecord,queue:MediaRecord[],position:number,duration=0){
    this.cancelQualitySwitch();++this.generation;this.onlineQualityStatus='';this.cancelInitialSeek();this.restoring=true;this.current=item;this.queue=queue;
    this.passiveRestore=true;
    this.startPosition=Number.isFinite(position)?Math.max(0,position):0;
    this.deferredDuration = typeof window!=='undefined' && window.macDesktop && onlineAudioId(item.id)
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
    this.setMediaSource(target,item,this.generation);
  }
  private reportPlayRejection(error:Error){
    if(['NotSupportedError','AbortError'].includes(error.name))return;
    // 自动播放被浏览器拦截不是音源失效，不能触发跨平台/本地替换。
    this.dispatchEvent(new CustomEvent(error.name==='NotAllowedError'?'playback-blocked':'failure',{detail:error.message}));
  }
  toggle(){if(!this.current)return;
    if(this.switchingQuality){this.switchingQuality.resume=!this.switchingQuality.resume;if(!this.switchingQuality.resume)this.media.pause();else if(this.media.readyState>=3)void this.media.play().catch(()=>{});return;}
    if(this.preparing?.generation===this.generation){++this.generation;this.preparing=undefined;}
    this.dispatchEvent(new Event('transport-intent'));
    const wasPassive=this.passiveRestore;const position=this.sessionPosition;
    this.passiveRestore=false;
    if (this.deferredDuration !== null) this.loadRestored(this.current);
    if(this.media.error&&(wasPassive||/^local-media:\/\/(?:qq|netease|kugou)\//.test(this.current.url))){void this.play(this.current,this.queue,position);return;}
    if(this.media.error){void this.reportMediaError(this.media);return;}
    if(this.media.paused)this.media.play().catch(error=>this.reportPlayRejection(error));else this.media.pause();
  }
  setMode(mode:PlaybackMode){this.mode=mode;this.audio.loop=this.video.loop=mode==='single';localStorage.setItem('desktop-play-mode',mode);this.dispatchEvent(new Event('modechange'));}
  next(direction:number,automatic=false){
    if(!this.current||!this.queue.length)return;
    const queue=this.queue, index=queue.findIndex(item=>item.id===this.current!.id);
    let target=index+direction;
    if(this.mode==='shuffle'&&queue.length>1){const offset=1+Math.floor(Math.random()*(queue.length-1));target=(index+offset)%queue.length;}
    else if(this.mode==='sequence'&&(target<0||target>=queue.length)){if(automatic)this.dispatchEvent(new Event('change'));return;}
    else target=(target+queue.length)%queue.length;
    // Only a natural transition in album order may move past an unresolved
    // placeholder; an explicit click and shuffle/repeat keep their old behavior.
    if(!automatic||direction!==1||(this.mode!=='sequence'&&this.mode!=='list')){void this.play(queue[target],queue);return;}
    const albumEnd=this.mode==='sequence'?queue.length-target:Math.max(1,queue.length-1);
    const advance=(i:number)=>{
      if(i===albumEnd){this.dispatchEvent(new Event('change'));return;}
      const item=queue[(target+i)%queue.length];
      void this.play(item,queue,0,item.missing&&item.id.startsWith('catalog-audio:')?()=>advance(i+1):undefined);
    };
    advance(0);
  }
  volume(value:number){this.audio.volume=this.video.volume=value}
  seek(fraction:number){
    if (!Number.isFinite(fraction) || !Number.isFinite(this.displayDuration)) return;
    const target = this.displayDuration * Math.max(0,Math.min(1,fraction));
    if (this.deferredDuration !== null) {
      if (this.deferredDuration > 0) this.startPosition = target;
      this.dispatchEvent(new Event('change'));
      return;
    }
    if(this.switchingQuality){this.switchingQuality.position=target;this.dispatchEvent(new Event('change'));return;}
    this.cancelInitialSeek();
    this.startPosition=this.passiveRestore?target:0;
    this.media.currentTime=target;
  }
}
