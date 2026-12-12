import {initialSeek} from './initial-seek.js';

/** 在线定位缺少 error/seeked 时的有界恢复，不以慢网等待冒充“无版权”。 */
export function watchOnlineSeek(media:HTMLMediaElement,onFailure:(message:string,position:number)=>void,options:{
 delayMs?:number;setTimer?:(work:()=>void,ms:number)=>unknown;clearTimer?:(timer:unknown)=>void;
}={}):()=>void {
 const schedule=options.setTimer??((work,ms)=>setTimeout(work,ms));
 const cancel=options.clearTimer??(timer=>clearTimeout(timer as ReturnType<typeof setTimeout>));
 let timer:unknown,target=0,attempts=0,waiting=false,stopped=false;
 let cancelPosition=()=>{};
 const clear=()=>{if(timer!==undefined)cancel(timer);timer=undefined;};
 const arm=()=>{
  clear();timer=schedule(()=>{
   timer=undefined;if(stopped||!waiting||media.paused)return;
   if(!media.seeking&&media.readyState>=3&&Math.abs(media.currentTime-target)<1){waiting=false;return;}
   if(attempts++===0){
    // 同一src只重载一次，重新发Range；保持曲目/队列/音质/权限与用户目标时间。
    cancelPosition();cancelPosition=initialSeek(media,target);
    arm();media.load();
    void media.play().catch(error=>{if(!stopped&&error.name!=='AbortError'){clear();waiting=false;onFailure('在线跳转恢复失败，请重试或切换音源。',target);}});
   }else{
    waiting=false;cancelPosition();
    onFailure('在线跳转缓冲超时，正在尝试其他可用音源。',target);
   }
  },options.delayMs??20000);
 };
 const seeking=()=>{
  const next=media.currentTime;if(!Number.isFinite(next))return;
  if(!waiting||Math.abs(next-target)>.5)attempts=0;
  target=next;waiting=true;arm();
 };
 const ready=()=>{
  if(waiting&&!media.seeking&&media.readyState>=3&&Math.abs(media.currentTime-target)<1){waiting=false;attempts=0;clear();cancelPosition();}
 };
 const resume=()=>{if(waiting)arm();};
 const cleanup=()=>{stopped=true;clear();cancelPosition();media.removeEventListener('seeking',seeking);for(const event of ['seeked','canplay','playing'])media.removeEventListener(event,ready);media.removeEventListener('play',resume);media.removeEventListener('error',cleanup);};
 media.addEventListener('seeking',seeking);
 for(const event of ['seeked','canplay','playing'])media.addEventListener(event,ready);
 media.addEventListener('error',cleanup);
 media.addEventListener('play',resume);
 return cleanup;
}
