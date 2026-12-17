import { posix, win32 } from 'node:path';
import { backupKey, flags, linesPrefix, timingPrefix, trackStyles, type BackupSettings } from '../../shared/collection-backup';
import { validTimingPack, maxTimingBytes } from '../../shared/lyric-timing-pack';
import { fields, validPack, maxPackBytes } from '../../shared/theme-pack';
import { likedTrack } from '../../shared/liked-track';
import { onlineAudioId } from '../../shared/track-credit';
import type { StoredMedia } from '../library/library-store';

export const maxBackupBytes = 16 * 1024 * 1024;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const color=/^#[\da-f]{6}$/i;
const custom=/^custom-[\da-z-]{1,64}$/i;
const onlineVideo=/^(?:netease|qq|kugou)-mv:[\w-]{1,80}$/;
export function check(test:unknown):asserts test {
  if(!test)throw Error('Invalid or incomplete collection backup');
}
function text(value:unknown,max:number){
  return typeof value==='string' && value.length<=max && !value.includes('\0');
}
function mediaId(id:string){
  return typeof id==='string' && (uuid.test(id)||onlineAudioId(id)||onlineVideo.test(id)||
    /^(?:apple|spotify|youtube):[A-Za-z0-9._-]{1,80}$/.test(id));
}
function row(value:unknown,keys:string,optional=''){
  check(value && typeof value==='object' && !Array.isArray(value));
  const allowed=new Set((keys+' '+optional).trim().split(' '));
  check(Object.keys(value).every(k=>allowed.has(k)) && keys.split(' ').every(k=>Object.hasOwn(value,k)));
}
function unique(ids:string[]){
  check(Array.isArray(ids) && ids.length===new Set(ids).size);
}

/** Never retain even a valid MediaRecord's URL, cookies, local path, or arbitrary provider payload. */
export function portableTrack(value:unknown) {
  const {id,name,routing,actualTrack}=likedTrack(value);
  return {id,name,...(routing?{routing}:{}),...(actualTrack?{actualTrack}:{})};
}
type Track=ReturnType<typeof portableTrack>;
function validateTrack(track:Track){
  row(track,'id name','routing actualTrack');
  const parsed=portableTrack({...track,kind:'audio'});
  if(track.actualTrack!==undefined){
    check(typeof track.actualTrack.title==='string'&&track.actualTrack.title.length<=200 &&
      typeof track.actualTrack.artist==='string'&&track.actualTrack.artist.length<=200 &&
      (track.actualTrack.album===undefined||text(track.actualTrack.album,200)));
  }
  if(track.routing!==undefined)row(track.routing,'title artist','album');
  if(track.actualTrack!==undefined)row(track.actualTrack,'title artist','album');
  check(mediaId(parsed.id));
  return parsed;
}

export interface PortableFile {
  id:string; name:string; kind:'audio'|'mv'; root:number; relative:string;
  tags?:{artist:string;album:string;title:string};
}
export interface PortableCollection {
  format:'yorushika-player-collection';
  version:1;
  roots:string[];
  media:PortableFile[];
  playlists:{id:string;name:string;description:string;createdAt:string|null;
    mediaIds:string[];addedMediaIds:string[];onlineTracks:Track[]}[];
  likes:Track[];
  offsets:{id:string;offset:number}[];
  settings:BackupSettings;
}

function validateFile(file:PortableFile,rootCount:number) {
  row(file,'id name kind root relative','tags');
  check(typeof file.id==='string'&&uuid.test(file.id)&&text(file.name,1024)&&file.name.trim());
  check(Number.isInteger(file.root)&&file.root>=0&&file.root<rootCount);
  check(text(file.relative,4096)&&file.relative.split('/').every(part=>
    part && part!=='.' && part!=='..' && !/[<>:"\\|?*\x00-\x1f]|[. ]$/.test(part) &&
    !/^(con|aux|prn|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)));
  check(file.kind==='audio'?/\.(mp3|flac|m4a|wav|ogg|aac|opus)$/i.test(file.relative):
    file.kind==='mv'&&/\.(mp4|webm|mkv|mov)$/i.test(file.relative));
  if(file.tags!==undefined){
    row(file.tags,'artist album title');
    check(Object.values(file.tags).every(s=>text(s,1024)));
  }
}

/** Use the deepest shared directory per volume. Imported labels are display-only. */
export function portableFiles(rows:StoredMedia[]){
  const groups=new Map<string,{prefix:string[];index:number}>();
  const parts=rows.map(file=>{
    const path=/^[a-z]:[\\/]/i.test(file.path)?win32:posix;
    check(path.isAbsolute(file.path)&&!/^[/\\]{2}/.test(file.path));
    const volume=path.parse(file.path).root;
    const items=path.normalize(file.path).slice(volume.length).split(path.sep);
    const group=groups.get(volume)??{prefix:items.slice(0,-1),index:groups.size};
    let common=0;
    while(common<group.prefix.length && common<items.length-1 && group.prefix[common]===items[common])common++;
    group.prefix.length=common;
    groups.set(volume,group);
    return {file,group,items};
  });
  const roots=[...groups].map(([volume,{prefix}])=>(volume.startsWith('/')?posix:win32).join(volume,...prefix));
  const media=parts.map(({file,items,group})=>({
    id:file.id, name:file.name, kind:file.kind, root:group.index, relative:items.slice(group.prefix.length).join('/'),
    ...(file.tagArtist===undefined?{}:{tags:{artist:file.tagArtist,album:file.tagAlbum??'',title:file.tagTitle??''}}),
  }));
  return {roots,media};
}

type Bookmark={id:string;audioId?:string;time:number|null;text:string;title:string;online?:Track};
export function mapSettings(settings:BackupSettings, mapId:(id:string)=>string, exporting=false){
  const result:BackupSettings={};
  check(settings && typeof settings==='object' && !Array.isArray(settings));
  for(const [key,raw] of Object.entries(settings)){
    check(backupKey(key)&&typeof raw==='string');
    if(key==='lyric-bookmarks'){
      const bookmarks:Bookmark[]=JSON.parse(raw);
      check(Array.isArray(bookmarks));
      result[key]=JSON.stringify(bookmarks.map(b=>{
        if(!exporting)row(b,'id time text title','audioId online');
        check(mediaId(b.id)&&text(b.title,1024)&&text(b.text,8192)&&
          (b.time===null||Number.isFinite(b.time)&&b.time>=0));
        if(b.audioId!==undefined)check(mediaId(b.audioId));
        const online=b.online===undefined?undefined:exporting?
          portableTrack({...b.online,kind:'audio'}):validateTrack(b.online);
        if(online)check(onlineAudioId(online.id)&&(online.id===b.id||online.id===b.audioId));
        return {id:mapId(b.id),time:b.time,text:b.text,title:b.title,
          ...(b.audioId?{audioId:mapId(b.audioId)}:{}),...(online?{online}:{})};
      }));
      continue;
    }
    if(key.startsWith(timingPrefix)){
      check(Buffer.byteLength(raw)<=maxTimingBytes);
      const pack=JSON.parse(raw);
      check(validTimingPack(pack));
      const suffix=':'+pack.track.durationMs+':'+pack.track.lyricsFingerprint;
      const id=key.slice(timingPrefix.length,-suffix.length);
      check(mediaId(id)&&key.endsWith(suffix));
      result[timingPrefix+mapId(id)+suffix]=JSON.stringify(pack);
      continue;
    }
    if(key.startsWith(linesPrefix)){
      const id=key.slice(linesPrefix.length), offsets=JSON.parse(raw);
      check(mediaId(id)&&offsets&&typeof offsets==='object'&&!Array.isArray(offsets));
      for(const [stamp,value] of Object.entries(offsets))
        check(/^\d{1,9}\.\d{2}$/.test(stamp)&&typeof value==='number'&&Math.abs(value)<=600000);
      result[linesPrefix+mapId(id)]=JSON.stringify(offsets);
      continue;
    }
    if(trackStyles.includes(key)){
      const list=JSON.parse(raw);
      check(Array.isArray(list)&&list.length<=128);
      unique(list.map(pair=>pair[0]));
      result[key]=JSON.stringify(list.map(pair=>{
        check(Array.isArray(pair)&&pair.length===2&&mediaId(pair[0]));
        const [id,value]=pair;
        if(key==='toubou-title-sizes-v1')check(Number.isInteger(value)&&value>=24&&value<=132);
        else if(key==='toubou-title-colors-v1')check(typeof value==='string'&&color.test(value));
        else check(['auto','horizontal','toubou'].includes(value));
        return [mapId(id),value];
      }));
      continue;
    }
    if(key==='desktop-themes'){
      const themes=JSON.parse(raw);
      check(Array.isArray(themes));
      unique(themes.map(p=>p.id));
      for(const p of themes){
        row(p,'id name '+fields.join(' '),'pack');
        check(typeof p.id==='string'&&custom.test(p.id)&&text(p.name,40)&&p.name.trim()&&
          fields.every(k=>typeof p[k]==='string'&&color.test(p[k])));
        if(p.pack!==undefined)check(validPack(p.pack)&&Buffer.byteLength(JSON.stringify(p.pack))<=maxPackBytes);
      }
    }else if(key==='catalog-favorite-releases'){
      const ids=JSON.parse(raw);
      unique(ids);
      check(ids.every((id:unknown)=>typeof id==='string'&&/^[\w.-]{1,120}$/.test(id)));
    }else if(key==='desktop-theme'||key==='desktop-previous-theme'){
      check(['paper','charcoal','rain','haru-hisagi','blue-hour','makeinu','manuscript','tsuki','toubou','451'].includes(raw)||custom.test(raw));
    }else if(key==='desktop-font')check(['sans','serif','genryu','genwan','zhuque','pearl'].includes(raw));
    else if(flags.includes(key))check(raw==='true'||raw==='false');
    else if(key.endsWith('-strength'))check(Number(raw)>=3&&Number(raw)<=20);
    else if(key==='lyric-font-bold')check(raw.trim()&&Number(raw)>=0&&Number(raw)<=2.4);
    else if(key.startsWith('lyric-font-'))check(Number(raw)>=12&&Number(raw)<=48);
    else check(color.test(raw));
    result[key]=raw;
  }
  return result;
}

export function parseCollection(raw:string):PortableCollection {
  check(Buffer.byteLength(raw)<=maxBackupBytes);
  const data:PortableCollection=JSON.parse(raw);
  row(data,'format version roots media playlists likes offsets settings');
  check(data.format==='yorushika-player-collection' && data.version===1);
  check(Array.isArray(data.roots)&&data.roots.length<=64&&data.roots.every(root=>
    text(root,4096)&&root.length&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(root)));
  check([data.media,data.playlists,data.likes,data.offsets].every(list=>Array.isArray(list)&&list.length<=50000));
  unique(data.media.map(f=>f.id));
  unique(data.media.map(f=>f.root+':'+f.relative));
  const files=new Map(data.media.map(f=>[f.id,f]));
  for(const f of files.values())validateFile(f,data.roots.length);
  check(new Set(data.media.map(f=>f.root)).size===data.roots.length);
  unique(data.playlists.map(p=>p.id));
  for(const p of data.playlists){
    row(p,'id name description createdAt mediaIds addedMediaIds onlineTracks');
    check(typeof p.id==='string'&&uuid.test(p.id)&&text(p.name,80)&&p.name.trim()&&text(p.description,2000));
    check(p.createdAt===null||typeof p.createdAt==='string'&&new Date(p.createdAt).toISOString()===p.createdAt);
    unique(p.mediaIds);unique(p.addedMediaIds);
    check(Array.isArray(p.onlineTracks));
    unique(p.onlineTracks.map(t=>t.id));
    const online=new Set(p.onlineTracks.map(t=>validateTrack(t).id)), ids=new Set(p.mediaIds);
    check([...online].every(id=>!uuid.test(id)&&ids.has(id))&&p.addedMediaIds.every(id=>ids.has(id)));
    check(p.mediaIds.every(id=>files.has(id)||online.has(id)));
  }
  unique(data.likes.map(l=>l.id));
  for(const like of data.likes){
    validateTrack(like);
    if(files.has(like.id))check(files.get(like.id)?.kind==='audio');
  }
  unique(data.offsets.map(o=>o.id));
  for(const offset of data.offsets){
    row(offset,'id offset');
    check((files.has(offset.id)||typeof offset.id==='string'&&(onlineAudioId(offset.id)||onlineVideo.test(offset.id)))&&
      typeof offset.offset==='number'&&Math.abs(offset.offset)<=600000);
  }
  data.settings=mapSettings(data.settings,id=>id);
  return data;
}