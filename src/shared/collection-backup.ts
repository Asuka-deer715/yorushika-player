/** Only these entries may cross the renderer/main boundary. No session or account snapshots. */
const arrays = ['lyric-bookmarks', 'catalog-favorite-releases', 'desktop-themes'];
export const trackStyles = ['toubou-title-colors-v1', 'toubou-title-sizes-v1', 'inkflow-visual-lyric-layouts-v1'];
export const flags = ['inkflow-show-grid','inkflow-show-wash','player-spectrum-enabled','player-breath-enabled'];
const appearance = ['desktop-theme', 'desktop-previous-theme', 'desktop-font',
  'lyric-active-color', 'seek-track-played', 'seek-track-remaining', 'lyric-font-bold',
  'lyric-font-original','lyric-font-translation','lyric-font-romaji',
  'player-spectrum-strength','player-breath-strength',...trackStyles,...flags];
export const timingPrefix = 'lyric-timing:v1:';
export const linesPrefix = 'lyric-line-offsets:';
export function backupKey(key: string) {
  return arrays.includes(key) || appearance.includes(key) ||
    key.startsWith(timingPrefix) || key.startsWith(linesPrefix);
}
export type BackupSettings = Record<string,string>;
export interface BackupPreview {
  token: string;
  roots: {label:string; count:number; selected?:string; missing?:number}[];
  playlists:number; existing:number; likes:number; albums:number; bookmarks:number;
  timings:number; themes:number; canApply:boolean;
}
export interface CollectionBackupApi {
  save(settings:BackupSettings):Promise<boolean>;
  open():Promise<BackupPreview|null>;
  map(token:string, index:number):Promise<BackupPreview|null>;
  prepare(token:string):Promise<BackupSettings>;
  commit(token:string):Promise<void>;
  discard(token:string):Promise<void>;
}
declare global {interface Window {collectionBackup?:CollectionBackupApi}}

export function collectBackupSettings(storage:Storage) {
  const data:BackupSettings = {};
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(key && backupKey(key)){
      const value=storage.getItem(key);
      if(value!==null)data[key]=value;
    }
  }
  return data;
}

/** Keep the current copy on conflicts. Applying a new active palette is explicitly opt-in. */
export async function mergeBackupSettings(storage:Storage, incoming:BackupSettings, applyStyle:boolean, commit:()=>Promise<void>){
  const writes=new Map<string,string>(), before=new Map<string,string|null>();
  for(const [key,raw] of Object.entries(incoming)){
    if(!backupKey(key))throw Error('Unexpected backup key');
    const cur=storage.getItem(key);
    if(arrays.includes(key)){
      const old:unknown[]=JSON.parse(cur??'[]'), extra:unknown[]=JSON.parse(raw);
      if(!Array.isArray(old)||!Array.isArray(extra))throw Error('Invalid list');
      const identity=(item:unknown)=>{
        if(key==='catalog-favorite-releases')return item;
        const row=item as {id:string;time?:number;text?:string};
        return key==='desktop-themes'?row.id:JSON.stringify([row.id,row.time,row.text]);
      };
      const seen=new Set(old.map(identity)), merged=[...old];
      for(const item of extra){
        const id=identity(item);
        if(!seen.has(id)){merged.push(item);seen.add(id);}
      }
      if(merged.length!==old.length)writes.set(key,JSON.stringify(merged));
    }else if(trackStyles.includes(key)&&cur!==null){
      const present=JSON.parse(cur), incoming=JSON.parse(raw);
      if(!Array.isArray(present))throw Error('Invalid track settings');
      const merged=new Map(applyStyle?[...present,...incoming]:[...incoming,...present]);
      const known=new Set(present.map(([id])=>id));
      const added=[...merged].filter(([id])=>!known.has(id)).slice(0,Math.max(0,128-present.length));
      writes.set(key,JSON.stringify([...added,...present.map(([id])=>[id,merged.get(id)])]));
    }else if(key.startsWith(linesPrefix) && cur!==null){
      const present=JSON.parse(cur);
      if(!present||typeof present!=='object'||Array.isArray(present))throw Error('Invalid offsets');
      writes.set(key,JSON.stringify({...JSON.parse(raw),...present}));
    }else if(cur===null || (applyStyle && appearance.includes(key)))writes.set(key,raw);
  }
  try{
    for(const [key,value] of writes){
      const old=storage.getItem(key);
      if(value===old)continue;
      storage.setItem(key,value);
      before.set(key,old);
    }
    await commit();
  }catch(error){
    // A quota error occurs before SQL starts. On SQL failure undo only our own writes.
    for(const [key,old] of [...before].reverse()){
      if(storage.getItem(key)!==writes.get(key))continue;
      if(old===null)storage.removeItem(key);
      else storage.setItem(key,old);
    }
    throw error;
  }
}
