import type {MediaRecord} from '../../shared/library.js';
/** 只保存在线曲目的身份，恢复时重建固定协议地址，绝不持久化直链或凭据。 */
export function sessionRecord(item:MediaRecord):unknown {
 const match=/^(netease|qq|kugou):([A-Za-z0-9]{1,80})$/.exec(item.id);
 if(match && item.kind==='audio')return {id:item.id,name:item.name.slice(0,300),routing:item.routing};
 if(item.id.startsWith('catalog-audio:')&&item.missing&&item.routing)return {id:item.id,name:item.name.slice(0,300),routing:item.routing,catalog:true};
 return item.id;
}
export function restoreSessionRecord(raw:unknown, records:MediaRecord[]):MediaRecord|null {
 if(typeof raw==='string')return records.find(r=>r.id===raw&&!r.missing)??null;
 if(!raw||typeof raw!=='object')return null;
 const row=raw as {id?:unknown;name?:unknown;routing?:unknown;catalog?:unknown};
 if(typeof row.id!=='string'||typeof row.name!=='string'||row.name.length>300)return null;
 const match=/^(netease|qq|kugou):([A-Za-z0-9]{1,80})$/.exec(row.id);
 const route=row.routing && typeof row.routing==='object'?row.routing as {title?:unknown;artist?:unknown;album?:unknown}:null;
 const routing=route&&typeof route.title==='string'&&typeof route.artist==='string'&&route.title.length<=200&&route.artist.length<=200?{title:route.title,artist:route.artist,...(typeof route.album==='string'&&route.album.length<=200?{album:route.album}:{})}:undefined;
 if(match&&(match[1]!=='netease'||/^\d{1,20}$/.test(match[2]))&&(match[1]!=='kugou'||/^[a-f0-9]{32}$/i.test(match[2])))return {id:row.id,name:row.name,kind:'audio',url:`local-media://${match[1]}/${match[2]}`,missing:false,...(routing?{routing}:{})};
 if(row.catalog===true&&row.id.startsWith('catalog-audio:')&&row.id.length<=300&&routing)return {id:row.id,name:row.name,kind:'audio',url:'',missing:true,routing};
 return null;
}
