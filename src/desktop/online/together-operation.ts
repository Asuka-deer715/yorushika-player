import type {TogetherPlayback} from '../../shared/listen-together.js';
/** 普通快照不触发定位；本机回声、重复操作忽略。初次接入/切歌只对齐一次。 */
export function togetherOperationAction(pb:TogetherPlayback,key:string,aligned:string,consumed:Set<string>):'align'|'seek'|'state'|'none'{
 if(key!==aligned)return 'align';
 const operation=pb.operation;
 if(!operation||operation.origin==='local'||consumed.has(operation.id))return 'none';
 return operation.type==='SEEK'||operation.type==='GOTO'?'seek':'state';
}

/** seeked 可能在缓冲结束后才到达，不能只用几百毫秒冷却判断是否为用户拖动。 */
export class TogetherSeekEcho {
 private pending:{key:string;positionMs:number}|undefined;
 expect(key:string,positionMs:number){this.pending={key,positionMs};}
 consume(key:string,positionMs:number){const pending=this.pending;this.pending=undefined;return !!pending&&pending.key===key&&Math.abs(pending.positionMs-positionMs)<=350;}
 clear(){this.pending=undefined;}
}
