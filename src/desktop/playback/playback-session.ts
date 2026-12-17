import type {MediaRecord} from '../../shared/library.js';
import {onlineAudioId, recording, trackFields} from '../../shared/track-credit.js';

export function onlineSessionRecord(item:MediaRecord) {
 if(item.kind!=='audio'||!onlineAudioId(item.id))return;
 return {id:item.id,name:item.name.slice(0,300),routing:trackFields(item.routing),...recording(item.actualTrack)};
}

/** 只保存在线曲目的身份，恢复时重建固定协议地址，绝不持久化直链或凭据。 */
export function sessionRecord(item:MediaRecord):unknown {
 const online=onlineSessionRecord(item);
 if(online)return online;
 if(item.id.startsWith('catalog-audio:')&&item.missing&&item.routing)return {id:item.id,name:item.name.slice(0,300),routing:trackFields(item.routing),catalog:true};
 return item.id;
}
export function restoreSessionQueue(raw:unknown, records:MediaRecord[]):MediaRecord[] {
 if(!Array.isArray(raw)||!raw.length)return [];
 // 本地曲库只索引一次，保留长队列的顺序和重复项。
 const local=new Map<string,MediaRecord>();
 for(const record of records)if(!record.missing)local.set(record.id,record);
 const queue:MediaRecord[]=[];
 for(const row of raw){
  const item=typeof row==='string'?local.get(row):restoreSessionRecord(row,records);
  if(item)queue.push(item);
 }
 return queue;
}

export function restoreSessionRecord(raw:unknown, records:MediaRecord[]):MediaRecord|null {
 if(typeof raw==='string')return records.find(r=>r.id===raw&&!r.missing)??null;
 if(!raw||typeof raw!=='object')return null;
 const row=raw as {id?:unknown;name?:unknown;routing?:unknown;actualTrack?:unknown;catalog?:unknown};
 if(typeof row.id!=='string'||typeof row.name!=='string'||row.name.length>300)return null;
 const routing=trackFields(row.routing);
 if(onlineAudioId(row.id))return {id:row.id,name:row.name,kind:'audio',url:'local-media://'+row.id.replace(':','/'),missing:false,...recording(row.actualTrack),...(routing?{routing}:{})};
 if(row.catalog===true&&row.id.startsWith('catalog-audio:')&&row.id.length<=300&&routing)return {id:row.id,name:row.name,kind:'audio',url:'',missing:true,routing};
 return null;
}
