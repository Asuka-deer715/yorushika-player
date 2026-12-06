import type {MediaRecord} from '../../shared/library.js';
import type {Bookmark} from './bookmarks.js';

/** 书签只保存歌曲标识；在线歌曲不依赖本地文件，也不跨平台猜测同名歌曲。 */
export function bookmarkMedia(item:Bookmark, records:MediaRecord[]):MediaRecord|null {
 const local=records.find(row=>row.id===item.id&&!row.missing);
 if(local)return local;
 const match=/^(netease|qq|kugou):(.+)$/.exec(item.id);
 if(!match)return null;
 const [,platform,id]=match;
 const valid=platform==='netease'?/^\d{1,20}$/.test(id):platform==='qq'?/^[A-Za-z0-9]{1,80}$/.test(id):/^[a-f0-9]{32}$/i.test(id);
 return valid?{id:item.id,name:item.title,kind:'audio',url:`local-media://${platform}/${id}`,missing:false}:null;
}
