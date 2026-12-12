/** 用同一视觉坐标系相减，避免 offsetParent 不同时重复累加 band/unit/col 偏移。 */
export function relativeInkTop(element:Pick<HTMLElement,'getBoundingClientRect'>,root:Pick<HTMLElement,'getBoundingClientRect'>):number{
 return element.getBoundingClientRect().top-root.getBoundingClientRect().top;
}
/** 镜头目标与实际插值分别约束：平滑跟笔，但活动格不能掉进遮罩或裁剪区。 */
export function inkCamera(current:number,previousTarget:number,top:number,bottom:number,height:number,snap=false){
 const safeTop=Math.max(28,height*.12),safeBottom=Math.max(safeTop+1,height*.72);
 let target=Math.max(0,previousTarget);
 if(bottom-target>safeBottom)target=Math.max(0,bottom-safeBottom);
 else if(top-target<safeTop)target=Math.max(0,top-safeTop);
 const smooth=snap?target:current+(target-current)*.065;
 const min=Math.max(0,bottom-height*.88),max=Math.max(min,top-height*.1);
 return {target,current:Math.max(min,Math.min(max,smooth))};
}
export function inkBandColumns(width:number){return Math.max(1,Math.min(5,Math.floor(width/150)));}

/** 首句之前也保留预览列；按时间重新计算，暂停/回拖不依赖 started 的旧状态。 */
export function inkActiveIndex(times:number[],now:number){let index=0;for(let i=0;i<times.length;i++){if(times[i]<=now+.08)index=i;else break;}return times.length?index:-1;}

/** 判断墨流是否进入尾声结算态：最后一句已落笔并留出余韵，或曲目即将/已经播完。 */
export function shouldShowInkFinale(params:{
 hasVerses:boolean;
 atLastVerse:boolean;
 lastFinished:boolean;
 now:number;
 lastActual:number;
 lastWriteSpan:number;
 duration:number;
 ended:boolean;
}):boolean{
 if(!params.hasVerses||!params.atLastVerse)return false;
 if(params.ended)return true;
 if(!params.lastFinished)return false;
 const holdUntil=params.lastActual+Math.max(0.8,params.lastWriteSpan)+1.8;
 const nearEnd=Number.isFinite(params.duration)&&params.duration>0&&params.duration-params.now<=2.2;
 return params.now>=holdUntil||nearEnd;
}
