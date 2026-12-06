/** 冷流的元数据可能先于可定位区间到达；保留起播目标，到 canplay 时补一次定位。 */
export function initialSeek(media:HTMLMediaElement, position:number):()=>void {
 if(!Number.isFinite(position)||position<=0)return ()=>{};
 let assigned=false;
 const cleanup=()=>{for(const event of ['loadedmetadata','durationchange','canplay'])media.removeEventListener(event,apply);media.removeEventListener('seeked',settled);media.removeEventListener('error',cleanup);};
 const target=()=>Number.isFinite(media.duration)&&media.duration>0?Math.min(position,media.duration):position;
 const settled=()=>{if(assigned&&Math.abs(media.currentTime-target())<.25)cleanup();};
 const apply=(event:Event)=>{
  if(media.readyState<1)return;
  // 部分容器的 duration 初始为 Infinity；不要因此丢掉书签定位。迟到事件不能反复拉回已开始播放的歌曲。
  if(assigned&&media.currentTime>.25){if(event.type==='canplay')settled();return;}
  try{media.currentTime=target();assigned=true;}catch{/* 区间尚不可用时，等待下一次就绪事件。 */}
  if(event.type==='canplay'&&assigned)settled();
 };
 for(const event of ['loadedmetadata','durationchange','canplay'])media.addEventListener(event,apply);
 media.addEventListener('seeked',settled);media.addEventListener('error',cleanup);
 return cleanup;
}
