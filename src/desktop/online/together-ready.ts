import type {Player} from '../playback/player.js';
/** 就绪由媒体事件确认，不等待 play() 的 Promise，避免暂停房间/慢网永远卡在加载态。 */
export function waitForTogetherReady(player:Player,active:()=>boolean,timeoutMs=20000):Promise<boolean>{
 return new Promise(resolve=>{
  let started=false;
  const session=()=>{started=true;};
  let timer:ReturnType<typeof setTimeout>;
  const finish=(ok:boolean)=>{clearTimeout(timer);player.removeEventListener('play-session',session);player.removeEventListener('change',check);for(const media of [player.audio,player.video]){media.removeEventListener('loadedmetadata',check);media.removeEventListener('canplay',check);}resolve(ok);};
  const check=()=>{if(!active())finish(false);else if(started&&player.current&&player.media.readyState>=1)finish(true);};
  player.addEventListener('play-session',session);player.addEventListener('change',check);for(const media of [player.audio,player.video]){media.addEventListener('loadedmetadata',check);media.addEventListener('canplay',check);}
  timer=setTimeout(()=>finish(false),timeoutMs);queueMicrotask(check);
 });
}
