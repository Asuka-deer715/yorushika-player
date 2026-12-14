import type {MediaRecord} from './library';
/** 收藏只保存可恢复的曲目身份，不接收任意文件路径、网络地址或平台凭据。 */
export function likedTrack(input:unknown):MediaRecord{
 if(!input||typeof input!=='object')throw Error('无效的收藏曲目');
 const row=input as MediaRecord;
 if(typeof row.id!=='string'||typeof row.name!=='string'||!row.name.trim()||row.name.length>300||row.kind!=='audio')throw Error('只能收藏有效歌曲');
 const online=/^(netease|qq|kugou):([A-Za-z0-9_-]{1,80})$/.exec(row.id);
 if(online&&!(online[1]==='netease'?/^\d{1,20}$/:online[1]==='qq'?/^[A-Za-z0-9]{1,80}$/:/^[a-f0-9]{32}$/i).test(online[2]))throw Error('无效的平台歌曲编号');
 // 支持 YouTube / Spotify / Apple Music 外部歌单导入曲目的安全身份标识（不含任意 URL 或凭据）
 const external=/^(youtube|spotify|apple):([A-Za-z0-9._-]{1,80})$/.exec(row.id);
 const local=/^[0-9a-f-]{36}$/i.test(row.id);
 if(!online&&!external&&!local)throw Error('不支持的歌曲编号');
 const result:MediaRecord={id:row.id,name:row.name,kind:'audio',missing:row.missing===true,url:online?`local-media://${online[1]}/${online[2]}`:external?'':`local-media://library/${row.id}`};
 if(row.routing){const {title,artist,album}=row.routing;if(typeof title!=='string'||!title||title.length>200||typeof artist!=='string'||!artist||artist.length>200||(album!==undefined&&(typeof album!=='string'||album.length>200)))throw Error('无效的歌曲信息');result.routing={title,artist,...(album?{album}:{})};}
 return result;
}
