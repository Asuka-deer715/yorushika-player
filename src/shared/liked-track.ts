import type {MediaRecord} from './library';
import {onlineAudioId, recording, trackFields} from './track-credit.js';
/** 收藏只保存可恢复的曲目身份，不接收任意文件路径、网络地址或平台凭据。 */
export function likedTrack(input:unknown):MediaRecord{
 if(!input||typeof input!=='object')throw Error('无效的收藏曲目');
 const row=input as MediaRecord;
 if(typeof row.id!=='string'||typeof row.name!=='string'||!row.name.trim()||row.name.length>300||row.kind!=='audio')throw Error('只能收藏有效歌曲');
 const online=onlineAudioId(row.id);
 if(!online&&/^(netease|qq|kugou):/.test(row.id))throw Error('无效的平台歌曲编号');
 const external=/^(youtube|spotify|apple):[A-Za-z0-9._-]{1,80}$/.test(row.id);
 const local=/^[0-9a-f-]{36}$/i.test(row.id);
 if(!online&&!external&&!local)throw Error('不支持的歌曲编号');
 const result:MediaRecord={
  id:row.id,name:row.name,kind:'audio',missing:row.missing===true,
  url:online?'local-media://'+row.id.replace(':','/'):external?'':`local-media://library/${row.id}`,
  ...(online?recording(row.actualTrack):{}),
 };
 if(row.routing){
  const hint=trackFields(row.routing);
  if(!hint?.title||!hint.artist)throw Error('无效的歌曲信息');
  result.routing=hint;
 }
 return result;
}
