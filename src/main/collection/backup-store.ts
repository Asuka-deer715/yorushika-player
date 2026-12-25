import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { lstat, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import type { BackupPreview, BackupSettings } from '../../shared/collection-backup';
import { linesPrefix, timingPrefix } from '../../shared/collection-backup';
import { likedTrack } from '../../shared/liked-track';
import type { StoredMedia } from '../library/library-store';
import { check, parseCollection, portableFiles, portableTrack, mapSettings,
  type PortableCollection, type PortableFile } from './backup-format';

type MatchedFile = PortableFile & {path:string;target:string;existing?:string;relink?:string};
type Mapping = {selected:string;missing:number; files:MatchedFile[]};
type Pending = {token:string; data:PortableCollection; mappings:Map<number,Mapping>; ready?:boolean};

async function localFile(root:string,file:PortableFile){
  const candidate=join(root,file.relative);
  try{
    // Check each component before descending: don't follow a junction out of the chosen folder.
    let current=root;
    for(const part of file.relative.split('/')){
      current=join(current,part);
      const info=await lstat(current);
      if(info.isSymbolicLink())return;
      if(current===candidate?!info.isFile():!info.isDirectory())return;
    }
    const path=await realpath(candidate), rel=relative(root,path);
    if(!rel || rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))return;
    return path;
  }catch{return;}
}

async function sameFile(a:string,b:string) {
  if(a===b)return true;
  try{
    const [first,second]=await Promise.all([stat(a,{bigint:true}),stat(b,{bigint:true})]);
    return !!first.ino&&first.dev===second.dev&&first.ino===second.ino;
  }catch{return false;}
}

async function missing(path:string){
  if(/^[/\\]{2}/.test(path))return false;
  try{await stat(path);return false;}
  catch(error){return (error as NodeJS.ErrnoException).code==='ENOENT';}
}

function idsFor(files:MatchedFile[]){
  const ids=new Map(files.map(file=>[file.id,file.target]));
  check(new Set(ids.values()).size===files.length);
  return (id:string)=>ids.get(id)??id;
}

export class BackupStore {
  private pending?:Pending;
  constructor(private db:DatabaseSync){}

  /** Read selected columns only. No database copy, media bytes, login tables, or cover payloads. */
  export(settings:BackupSettings):string {
    const used=new Set<string>();
    const remember=(id:string)=>{used.add(id);return id;};
    const clean=mapSettings(settings,remember,true);
    const likes=this.db.prepare('SELECT track FROM liked_tracks ORDER BY added_at DESC,rowid DESC').all()
      .map(row=>portableTrack(JSON.parse(String(row.track))));
    for(const like of likes)remember(like.id);
    const offsets=this.db.prepare('SELECT media_id AS id,offset FROM lyric_offsets UNION ALL SELECT media_id AS id,offset FROM online_lyric_offsets')
      .all().map(row=>({id:remember(String(row.id)),offset:Number(row.offset)}));
    const query=this.db.prepare('SELECT media_id, position, NULL AS track FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT media_id,position,track FROM playlist_online_entries WHERE playlist_id=? ORDER BY position');
    const order=this.db.prepare('SELECT media_id FROM playlist_entry_added WHERE playlist_id=? ORDER BY seq');
    const playlists=this.db.prepare('SELECT p.id,p.name,d.created_at,c.description FROM playlists p LEFT JOIN playlist_details d ON d.playlist_id=p.id LEFT JOIN playlist_descriptions c ON c.playlist_id=p.id ORDER BY p.rowid')
      .all().map(row=>{
        const id=String(row.id), entries=query.all(id,id);
        const mediaIds=entries.map(e=>remember(String(e.media_id)));
        const ids=new Set(mediaIds);
        return {id,name:String(row.name),createdAt:row.created_at===null?null:String(row.created_at),
          description:String(row.description??''),mediaIds,
          addedMediaIds:order.all(id).map(e=>String(e.media_id)).filter(id=>ids.has(id)),
          onlineTracks:entries.flatMap(e=>e.track===null?[]:[portableTrack(JSON.parse(String(e.track)))])};
      });
    const rows=this.db.prepare('SELECT m.id,m.name,m.kind,m.path,t.artist AS tagArtist,t.album AS tagAlbum,t.title AS tagTitle FROM media m LEFT JOIN catalog_file_tags t ON t.media_id=m.id')
      .all() as unknown as StoredMedia[];
    const files=portableFiles(rows.filter(row=>used.has(row.id)).map(row=>({...row,tagArtist:row.tagArtist??undefined})));
    const raw=JSON.stringify({format:'yorushika-player-collection',version:1,...files,playlists,likes,offsets,settings:clean} satisfies PortableCollection);
    parseCollection(raw);
    return raw;
  }

  open(raw:string) {
    this.pending=undefined;
    const data=parseCollection(raw);
    this.pending={token:randomUUID(),data,mappings:new Map()};
    return this.preview(this.pending);
  }
  private current(token:string){
    check(this.pending && this.pending.token===token);
    return this.pending;
  }
  discard(token:string){if(this.pending?.token===token)this.pending=undefined;}

  private preview({token,data,mappings}:Pending):BackupPreview {
    const {settings}=data;
    const ids=new Set(this.db.prepare('SELECT id FROM playlists').all().map(row=>row.id));
    const roots=data.roots.map((label,index)=>{
      const mapped=mappings.get(index);
      return {label,count:data.media.filter(f=>f.root===index).length,selected:mapped?.selected,missing:mapped?.missing};
    });
    return {token,roots,playlists:data.playlists.length,existing:data.playlists.filter(p=>ids.has(p.id)).length,
      likes:data.likes.length,albums:JSON.parse(settings['catalog-favorite-releases']??'[]').length,
      bookmarks:JSON.parse(settings['lyric-bookmarks']??'[]').length,
      timings:data.offsets.length+Object.keys(settings).filter(k=>k.startsWith(timingPrefix)||k.startsWith(linesPrefix)).length,
      themes:JSON.parse(settings['desktop-themes']??'[]').length,
      canApply:roots.every(r=>r.selected&&r.missing===0)};
  }

  async map(token:string,index:number,selected:string){
    const pending=this.current(token);
    check(Number.isInteger(index)&&index>=0&&index<pending.data.roots.length);
    pending.ready=false;
    check(isAbsolute(selected)&&!/^[/\\]{2}/.test(selected));
    const root=await realpath(selected);
    check(!/^[/\\]{2}/.test(root)&&(await stat(root)).isDirectory());
    const rows=pending.data.media.filter(f=>f.root===index);
    const result:Mapping={selected:root,missing:0,files:[]};
    const lookup=this.db.prepare('SELECT id,kind,path FROM media WHERE path COLLATE NOCASE IN (?,?,?)');
    const old=this.db.prepare('SELECT path,kind FROM media WHERE id=?');
    // Windows may return a long path from fs.promises.realpath even when the
    // library already stores its 8.3 alias. A lexical SQL lookup cannot match
    // those strings. Build a canonical index once, only on a direct miss; never
    // probe UNC paths or equate different files based on a normalized name.
    type ExistingFile = {id:string;kind:string;path:string};
    let canonical:Map<string,ExistingFile[]>|undefined;
    const canonicalCandidates=async(path:string)=>{
      if(!canonical){
        canonical=new Map();
        const existing=this.db.prepare('SELECT id,kind,path FROM media').all() as ExistingFile[];
        for(const entry of existing){
          if(!isAbsolute(entry.path)||/^[/\\]{2}/.test(entry.path))continue;
          try{
            const resolved=await realpath(entry.path);
            if(/^[/\\]{2}/.test(resolved))continue;
            const matches=canonical.get(resolved)??[];
            matches.push(entry);canonical.set(resolved,matches);
          }catch{/* Offline paths are not evidence of identity. */}
        }
      }
      return canonical.get(path)??[];
    };
    for(const file of rows){
      const path=await localFile(root,file);
      if(!path){result.missing++;continue;}
      const candidates=lookup.all(path,path.normalize('NFC'),path.normalize('NFD'));
      let direct=candidates.find(entry=>entry.path===path);
      if(!direct)for(const entry of candidates){
        if(await sameFile(path,String(entry.path))){direct=entry;break;}
      }
      if(!direct)for(const entry of await canonicalCandidates(path)){
        if(await sameFile(path,entry.path)){direct=entry;break;}
      }
      const previous=old.get(file.id);
      if(direct){
        check(direct.kind===file.kind);
        result.files.push({...file,path,target:String(direct.id),existing:String(direct.path)});
      }else if(previous){
        // Same library after moving a drive: only update a broken link for the same UUID.
        check(previous.kind===file.kind&&await missing(String(previous.path)));
        result.files.push({...file,path,target:file.id,relink:String(previous.path)});
      }else result.files.push({...file,path,target:file.id});
    }
    this.current(token).mappings.set(index,result);
    return this.preview(pending);
  }

  async prepare(token:string) {
    const pending=this.current(token);
    check(this.preview(pending).canApply);
    const files=[...pending.mappings.values()].flatMap(m=>m.files);
    check(files.length===pending.data.media.length);
    check(new Set(files.map(f=>f.path)).size===files.length);
    for(const file of files){
      const root=pending.mappings.get(file.root)!.selected;
      check(await localFile(root,file)===file.path);
      if(file.relink)check(await missing(file.relink));
      if(file.existing)check(await sameFile(file.existing,file.path));
    }
    const settings=mapSettings(pending.data.settings,idsFor(files));
    this.current(token).ready=true;
    return settings;
  }

  commit(token:string){
    const pending=this.current(token);
    check(pending.ready);
    this.pending=undefined;
    const files=[...pending.mappings.values()].flatMap(m=>m.files);
    const id=idsFor(files);
    this.db.exec('BEGIN IMMEDIATE');
    try{
      const get=this.db.prepare('SELECT id,path,kind FROM media WHERE id=? OR path=?');
      const add=this.db.prepare('INSERT INTO media(id,name,kind,path) VALUES(?,?,?,?)');
      const relink=this.db.prepare('UPDATE media SET path=? WHERE id=? AND path=?');
      const tags=this.db.prepare('INSERT INTO catalog_file_tags(media_id,artist,album,title) VALUES(?,?,?,?)');
      for(const file of files){
        const entries=get.all(file.target,file.path);
        if(entries.length){
          const [current]=entries;
          check(entries.length===1 && current.id===file.target && current.kind===file.kind);
          if(file.relink)check(relink.run(file.path,file.target,file.relink).changes===1);
          else check(current.path===file.existing);
          continue;
        }
        check(file.target===file.id && !file.relink && !file.existing);
        add.run(file.id,file.name,file.kind,file.path);
        if(file.tags)tags.run(file.id,file.tags.artist,file.tags.album,file.tags.title);
      }
      this.mergeLists(pending.data,id);
      const liked=this.db.prepare('INSERT INTO liked_tracks(id,track,added_at) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING');
      const now=Date.now();
      pending.data.likes.forEach((track,index)=>{
        const key=id(track.id);
        liked.run(key,JSON.stringify(likedTrack({...track,id:key,kind:'audio'})),now-index);
      });
      const local=this.db.prepare('INSERT INTO lyric_offsets VALUES(?,?) ON CONFLICT(media_id) DO NOTHING');
      const online=this.db.prepare('INSERT INTO online_lyric_offsets VALUES(?,?) ON CONFLICT(media_id) DO NOTHING');
      for(const item of pending.data.offsets)(item.id.includes(':')?online:local).run(id(item.id),item.offset);
      this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');throw error;}
  }

  private mergeLists(data:PortableCollection,id:(source:string)=>string){
    const list=this.db.prepare('INSERT INTO playlists(id,name) VALUES(?,?) ON CONFLICT(id) DO NOTHING');
    const details=this.db.prepare('INSERT INTO playlist_details(playlist_id,created_at) VALUES(?,?)');
    const descriptions=this.db.prepare('INSERT INTO playlist_descriptions VALUES(?,?)');
    const entries=this.db.prepare('SELECT media_id,position FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT media_id,position FROM playlist_online_entries WHERE playlist_id=?');
    const local=this.db.prepare('INSERT INTO playlist_entries VALUES(?,?,?)');
    const online=this.db.prepare('INSERT INTO playlist_online_entries VALUES(?,?,?,?)');
    const order=this.db.prepare('INSERT INTO playlist_entry_added(playlist_id,media_id) VALUES(?,?) ON CONFLICT DO NOTHING');
    for(const p of data.playlists){
      if(list.run(p.id,p.name).changes){
        details.run(p.id,p.createdAt);
        descriptions.run(p.id,p.description);
      }
      let next=0;
      const seen=new Set<string>(), fresh=new Set<string>();
      for(const e of entries.all(p.id,p.id)){
        seen.add(String(e.media_id));next=Math.max(next,Number(e.position)+1);
      }
      const tracks=new Map(p.onlineTracks.map(t=>[t.id,t]));
      for(const original of p.mediaIds){
        const key=id(original);
        if(seen.has(key))continue;
        const t=tracks.get(original);
        if(t)online.run(p.id,key,JSON.stringify(likedTrack({...t,kind:'audio'})),next++);
        else local.run(p.id,key,next++);
        fresh.add(key);seen.add(key);
      }
      for(const key of [...p.addedMediaIds,...p.mediaIds].map(id))if(fresh.delete(key))order.run(p.id,key);
    }
  }
}