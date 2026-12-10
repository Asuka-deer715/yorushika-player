/** 只消费带身份的操作，不能把心跳进度变化当作 SEEK。按发送者去重/拒绝倒序。 */
class OperationGate {
 constructor(){this.seen=new Set();this.latest=new Map();}
 accept(raw){
  if(!raw||typeof raw!=='object')return null;
  const type=String(raw.commandType??raw.type??'').toUpperCase();
  if(!['PLAY','PAUSE','GOTO','SEEK'].includes(type))return null;
  const actor=String(raw.userId??raw.operatorId??'server').slice(0,80);
  const sequence=raw.serverSeq??raw.clientSeq;
  const stamp=raw.commandTime??raw.timestamp;
  const id=raw.commandId??raw.eventId??(Number.isSafeInteger(sequence)?`${actor}:seq:${sequence}`:Number.isSafeInteger(stamp)?`${actor}:time:${stamp}`:null);
  if(id===null||String(id).length>200)return null;
  const key=actor+':'+String(id),order=Number.isSafeInteger(stamp)?stamp:Number.isSafeInteger(sequence)?sequence:undefined;
  // 随机操作ID只能去重，无法判断先后；SEEK缺少顺序信息时宁可不跳转。
  if(type==='SEEK'&&order===undefined)return null;
  const orderKey=actor+(Number.isSafeInteger(stamp)?':time':':seq');
  if(this.seen.has(key)||(order!==undefined&&order<=(this.latest.get(orderKey)??-1)))return null;
  this.seen.add(key);if(order!==undefined)this.latest.set(orderKey,order);
  if(this.seen.size>500)this.seen.delete(this.seen.values().next().value);
  if(this.latest.size>200)this.latest.delete(this.latest.keys().next().value);
  return {id:key,type,origin:'remote'};
 }
}
module.exports={OperationGate};
