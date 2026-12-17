import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { BackupStore } from './backup-store';
import {likedTrack} from '../../shared/liked-track';
import type {MediaRecord} from '../../shared/library';
import type { Playlist, Lyrics, LyricLanguage, LyricLine } from '../../shared/collection';
export class CollectionStore {
 readonly backup: BackupStore;
 private db: DatabaseSync;
 likedTracks():MediaRecord[]{return this.db.prepare('SELECT track FROM liked_tracks ORDER BY added_at DESC,rowid DESC').all().flatMap(row=>{try{return [likedTrack(JSON.parse(row.track as string))];}catch{return [];}});}
 setLikedTrack(input:unknown,liked:boolean){const track=likedTrack(input);if(liked)this.db.prepare('INSERT INTO liked_tracks VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET track=excluded.track').run(track.id,JSON.stringify(track),Date.now());else this.db.prepare('DELETE FROM liked_tracks WHERE id=?').run(track.id);return this.likedTracks();}
 constructor(filename: string) {
  this.db=new DatabaseSync(filename);
  this.backup=new BackupStore(this.db);
  this.db.exec(`PRAGMA foreign_keys=ON;
   CREATE TABLE IF NOT EXISTS video_categories(media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,category TEXT NOT NULL CHECK(category IN ('official','live','unclassified')));
   CREATE TABLE IF NOT EXISTS media_video_links(audio_id TEXT NOT NULL REFERENCES media(id),video_id TEXT NOT NULL REFERENCES media(id),is_primary INTEGER NOT NULL DEFAULT 1 CHECK(is_primary IN (0,1)),selected_seq INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(audio_id,video_id));
   CREATE TABLE IF NOT EXISTS media_covers(media_id TEXT PRIMARY KEY REFERENCES media(id),url TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS playlists(id TEXT PRIMARY KEY,name TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS liked_tracks(id TEXT PRIMARY KEY,track TEXT NOT NULL,added_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS playlist_details(playlist_id TEXT PRIMARY KEY REFERENCES playlists(id) ON DELETE CASCADE,created_at TEXT,cover TEXT NOT NULL DEFAULT '');
   CREATE TABLE IF NOT EXISTS playlist_descriptions(playlist_id TEXT PRIMARY KEY REFERENCES playlists(id) ON DELETE CASCADE,description TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS playlist_entries(playlist_id TEXT REFERENCES playlists(id) ON DELETE CASCADE,media_id TEXT REFERENCES media(id),position INTEGER NOT NULL,PRIMARY KEY(playlist_id,media_id));
   CREATE TABLE IF NOT EXISTS playlist_online_entries(playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,media_id TEXT NOT NULL,track TEXT NOT NULL,position INTEGER NOT NULL,PRIMARY KEY(playlist_id,media_id));
   CREATE TABLE IF NOT EXISTS playlist_entry_added(seq INTEGER PRIMARY KEY AUTOINCREMENT,playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,media_id TEXT NOT NULL,UNIQUE(playlist_id,media_id));
   CREATE TABLE IF NOT EXISTS lyric_tracks(media_id TEXT REFERENCES media(id),language TEXT NOT NULL,lines TEXT NOT NULL,PRIMARY KEY(media_id,language));
   CREATE TABLE IF NOT EXISTS lyric_offsets(media_id TEXT PRIMARY KEY REFERENCES media(id),offset REAL NOT NULL);
   CREATE TABLE IF NOT EXISTS online_lyric_tracks(media_id TEXT NOT NULL,language TEXT NOT NULL,lines TEXT NOT NULL,PRIMARY KEY(media_id,language));
   CREATE TABLE IF NOT EXISTS online_lyric_offsets(media_id TEXT PRIMARY KEY,offset REAL NOT NULL);
   CREATE TABLE IF NOT EXISTS online_media_covers(media_id TEXT PRIMARY KEY,url TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS catalog_videos(release_id TEXT NOT NULL,track TEXT NOT NULL,video_id TEXT NOT NULL REFERENCES media(id),PRIMARY KEY(release_id,track,video_id));
   CREATE TABLE IF NOT EXISTS catalog_assignments(media_id TEXT PRIMARY KEY REFERENCES media(id),release_id TEXT NOT NULL,track TEXT NOT NULL);`);
  // 旧歌单的添加顺序按原有 rowid 一次性回填，不修改原表及本地记录。
  this.db.exec('INSERT OR IGNORE INTO playlist_entry_added(playlist_id,media_id) SELECT playlist_id,media_id FROM playlist_entries ORDER BY rowid');
  this.migrateVideoLinks();
 }
 private migrateVideoLinks(){
  const cols=(this.db.prepare('PRAGMA table_info(media_video_links)').all() as {name:string}[]).map(col=>col.name);
  this.db.exec('BEGIN');
  try{
   if(!cols.includes('is_primary'))this.db.exec('ALTER TABLE media_video_links ADD COLUMN is_primary INTEGER NOT NULL DEFAULT 1 CHECK(is_primary IN (0,1))');
   if(!cols.includes('selected_seq'))this.db.exec('ALTER TABLE media_video_links ADD COLUMN selected_seq INTEGER NOT NULL DEFAULT 0');
   // 旧库存在同视频多首歌曲冲突时保留全部关系记录，按现有关联顺序选最后一条为主归属。
   this.db.exec('UPDATE media_video_links SET is_primary=0 WHERE is_primary=1 AND rowid NOT IN (SELECT MAX(rowid) FROM media_video_links WHERE is_primary=1 GROUP BY video_id)');
   this.db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_media_video_links_primary_video ON media_video_links(video_id) WHERE is_primary=1');
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 private nextVideoSelectionSeq():number{
  return Number((this.db.prepare('SELECT COALESCE(MAX(selected_seq),0) AS n FROM media_video_links').get() as {n:number}).n)+1;
 }
 private promoteHistoricalVideoLink(video:string):void{
  const next=this.db.prepare('SELECT rowid FROM media_video_links WHERE video_id=? AND is_primary=0 ORDER BY selected_seq DESC,rowid DESC LIMIT 1').get(video) as {rowid:number}|undefined;
  if(next)this.db.prepare('UPDATE media_video_links SET is_primary=1 WHERE rowid=?').run(next.rowid);
 }
 catalogVideos(){return this.db.prepare('SELECT release_id AS releaseId,track,video_id AS videoId FROM catalog_videos').all().map(row=>({releaseId:row.releaseId as string,track:row.track as string,videoId:row.videoId as string}));}
 addCatalogVideo(releaseId:string,track:string,videoId:string){const video=this.db.prepare('SELECT kind FROM media WHERE id=?').get(videoId);if(!video||video.kind!=='mv')throw new Error('请选择本地视频');this.db.prepare('INSERT INTO catalog_videos VALUES(?,?,?) ON CONFLICT DO NOTHING').run(releaseId,track,videoId);return this.catalogVideos();}
 removeCatalogVideo(releaseId:string,track:string,videoId:string){this.db.prepare('DELETE FROM catalog_videos WHERE release_id=? AND track=? AND video_id=?').run(releaseId,track,videoId);return this.catalogVideos();}
 catalogAssignments(){return this.db.prepare('SELECT media_id AS mediaId,release_id AS releaseId,track FROM catalog_assignments').all().map(row=>({mediaId:row.mediaId as string,releaseId:row.releaseId as string,track:row.track as string}));}
 assignCatalog(mediaId:string,releaseId:string,track:string){const media=this.db.prepare('SELECT kind FROM media WHERE id=?').get(mediaId);if(!media||media.kind!=='audio')throw new Error('请选择本地歌曲');this.db.prepare('INSERT INTO catalog_assignments VALUES(?,?,?) ON CONFLICT(media_id) DO UPDATE SET release_id=excluded.release_id,track=excluded.track').run(mediaId,releaseId,track);return this.catalogAssignments();}
 unassignCatalog(mediaId:string){this.db.prepare('DELETE FROM catalog_assignments WHERE media_id=?').run(mediaId);return this.catalogAssignments();}
 audioForMetadata(id:string){const row=this.db.prepare("SELECT name FROM media WHERE id=? AND kind='audio'").get(id);return row?{name:row.name as string}:null;}
 audioForVideo(id:string):string|null{const row=this.db.prepare('SELECT audio_id FROM media_video_links WHERE video_id=? AND is_primary=1 LIMIT 1').get(id);return row?row.audio_id as string:null;}
 videos(id:string):string[]{return this.db.prepare(`SELECT mvl.video_id FROM media_video_links mvl LEFT JOIN video_categories vc ON vc.media_id=mvl.video_id WHERE mvl.audio_id=? AND mvl.is_primary=1 ORDER BY CASE WHEN mvl.selected_seq>0 THEN 0 ELSE 1 END ASC,mvl.selected_seq DESC,CASE COALESCE(vc.category,'unclassified') WHEN 'official' THEN 0 WHEN 'live' THEN 1 ELSE 2 END ASC,mvl.rowid ASC`).all(id).map(row=>row.video_id as string);}
 linkVideo(audio:string,video:string){
  const pair=this.db.prepare('SELECT id,kind FROM media WHERE id IN (?,?)').all(audio,video);
  if(!pair.some(row=>row.id===audio&&row.kind==='audio')||!pair.some(row=>row.id===video&&row.kind==='mv'))throw new Error('请选择本地音频与视频');
  this.db.exec('BEGIN');
  try{
   const seq=this.nextVideoSelectionSeq();
   this.db.prepare('UPDATE media_video_links SET is_primary=0 WHERE video_id=? AND audio_id!=? AND is_primary=1').run(video,audio);
   this.db.prepare('INSERT INTO media_video_links(audio_id,video_id,is_primary,selected_seq) VALUES(?,?,1,?) ON CONFLICT(audio_id,video_id) DO UPDATE SET is_primary=1,selected_seq=excluded.selected_seq').run(audio,video,seq);
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 replaceVideoLink(audio:string,oldVideo:string,newVideo:string):string[]{
  const rows=this.db.prepare('SELECT id,kind FROM media WHERE id IN (?,?,?)').all(audio,oldVideo,newVideo);
  if(!rows.some(row=>row.id===audio&&row.kind==='audio')||!rows.some(row=>row.id===oldVideo&&row.kind==='mv')||!rows.some(row=>row.id===newVideo&&row.kind==='mv'))throw new Error('请选择本地音频与视频');
  this.db.exec('BEGIN');
  try{
   const current=this.db.prepare('SELECT 1 FROM media_video_links WHERE audio_id=? AND video_id=? AND is_primary=1').get(audio,oldVideo);
   if(!current)throw new Error('当前视频未关联到该歌曲');
   const seq=this.nextVideoSelectionSeq();
   if(oldVideo===newVideo){
    this.db.prepare('UPDATE media_video_links SET selected_seq=? WHERE audio_id=? AND video_id=?').run(seq,audio,oldVideo);
   }else{
    this.db.prepare('DELETE FROM media_video_links WHERE audio_id=? AND video_id=? AND is_primary=1').run(audio,oldVideo);
    this.promoteHistoricalVideoLink(oldVideo);
    this.db.prepare('UPDATE media_video_links SET is_primary=0 WHERE video_id=? AND audio_id!=? AND is_primary=1').run(newVideo,audio);
    this.db.prepare('INSERT INTO media_video_links(audio_id,video_id,is_primary,selected_seq) VALUES(?,?,1,?) ON CONFLICT(audio_id,video_id) DO UPDATE SET is_primary=1,selected_seq=excluded.selected_seq').run(audio,newVideo,seq);
   }
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
  return this.videos(audio);
 }
 unlinkVideo(audio:string,video:string){
  this.db.exec('BEGIN');
  try{
   const result=this.db.prepare('DELETE FROM media_video_links WHERE audio_id=? AND video_id=? AND is_primary=1').run(audio,video);
   if(result.changes)this.promoteHistoricalVideoLink(video);
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 cover(id:string):string{const table=this.isOnlineMedia(id)?'online_media_covers':'media_covers';return (this.db.prepare(`SELECT url FROM ${table} WHERE media_id=?`).get(id)?.url as string|undefined)??'';}
 setCover(id:string,url:string){const table=this.isOnlineMedia(id)?'online_media_covers':'media_covers';this.db.prepare(`INSERT INTO ${table} VALUES(?,?) ON CONFLICT(media_id) DO UPDATE SET url=excluded.url`).run(id,url);}
 playlists():Playlist[]{return (this.db.prepare('SELECT * FROM playlists ORDER BY rowid').all() as unknown as {id:string;name:string}[]).map(row=>{const onlineTracks=this.db.prepare('SELECT track FROM playlist_online_entries WHERE playlist_id=? ORDER BY position').all(row.id).flatMap(entry=>{try{return [likedTrack(JSON.parse(entry.track as string))];}catch{return [];}});return {...row,...this.playlistDetails(row.id),mediaIds:this.db.prepare('SELECT media_id FROM (SELECT media_id,position FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT media_id,position FROM playlist_online_entries WHERE playlist_id=?) ORDER BY position').all(row.id,row.id).map(entry=>entry.media_id as string),addedMediaIds:this.db.prepare('SELECT media_id FROM playlist_entry_added WHERE playlist_id=? ORDER BY seq').all(row.id).map(entry=>entry.media_id as string),...(onlineTracks.length?{onlineTracks}:{})};});}
 private playlistDetails(id:string){const row=this.db.prepare('SELECT created_at,cover FROM playlist_details WHERE playlist_id=?').get(id);const description=this.db.prepare('SELECT description FROM playlist_descriptions WHERE playlist_id=?').get(id);return {createdAt:(row?.created_at as string|undefined)??null,cover:(row?.cover as string|undefined)??'',description:(description?.description as string|undefined)??''};}
 setPlaylistDescription(id:string,description:string){if(!this.db.prepare('SELECT 1 FROM playlists WHERE id=?').get(id))throw new Error('歌单不存在');this.db.prepare('INSERT INTO playlist_descriptions VALUES(?,?) ON CONFLICT(playlist_id) DO UPDATE SET description=excluded.description').run(id,description);return this.playlists();}
 create(name:string){const id=randomUUID();this.db.exec('BEGIN');try{this.db.prepare('INSERT INTO playlists VALUES(?,?)').run(id,name);this.db.prepare('INSERT INTO playlist_details(playlist_id,created_at) VALUES(?,?)').run(id,new Date().toISOString());this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();}
 importPlaylist(name:string,description:string,inputs:unknown[]){
  const entries=inputs.map(input=>{if(!input||typeof input!=='object')throw new Error('无效的歌单曲目');const item=input as {localId?:unknown;track?:unknown};if(typeof item.localId==='string'&&item.localId.length>0&&item.localId.length<=100&&!item.track)return {localId:item.localId};if(item.track&&!item.localId){const track=likedTrack(item.track);if(!/^(netease|qq|kugou|youtube|spotify|apple):/.test(track.id))throw new Error('请选择在线歌曲');return {track};}throw new Error('无效的歌单曲目');});
  const id=randomUUID();this.db.exec('BEGIN');try{
   this.db.prepare('INSERT INTO playlists VALUES(?,?)').run(id,name);
   this.db.prepare('INSERT INTO playlist_details(playlist_id,created_at) VALUES(?,?)').run(id,new Date().toISOString());
   this.db.prepare('INSERT INTO playlist_descriptions VALUES(?,?)').run(id,description);
   const local=this.db.prepare('INSERT INTO playlist_entries VALUES(?,?,?)');const online=this.db.prepare('INSERT INTO playlist_online_entries VALUES(?,?,?,?)');const added=this.db.prepare('INSERT INTO playlist_entry_added(playlist_id,media_id) VALUES(?,?)');
   entries.forEach((entry,index)=>{const mediaId=entry.localId??entry.track!.id;if(entry.localId)local.run(id,mediaId,index);else online.run(id,mediaId,JSON.stringify(entry.track),index);added.run(id,mediaId);});
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();
 }
 renamePlaylist(id:string,name:string){const result=this.db.prepare('UPDATE playlists SET name=? WHERE id=?').run(name,id);if(!result.changes)throw new Error('歌单不存在');return this.playlists();}
 deletePlaylist(id:string){this.db.exec('BEGIN');try{this.db.prepare('DELETE FROM playlist_entries WHERE playlist_id=?').run(id);this.db.prepare('DELETE FROM playlist_descriptions WHERE playlist_id=?').run(id);this.db.prepare('DELETE FROM playlist_details WHERE playlist_id=?').run(id);const result=this.db.prepare('DELETE FROM playlists WHERE id=?').run(id);if(!result.changes)throw new Error('歌单不存在');this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();}
 setPlaylistCover(id:string,cover:string){this.db.prepare('INSERT INTO playlist_details(playlist_id,cover) VALUES(?,?) ON CONFLICT(playlist_id) DO UPDATE SET cover=excluded.cover').run(id,cover);return this.playlists();}
 add(id:string,mediaIds:string[]){
  this.db.exec('BEGIN');
  try {const max=this.db.prepare('SELECT COALESCE(MAX(position),-1) AS n FROM (SELECT position FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT position FROM playlist_online_entries WHERE playlist_id=?)').get(id,id)!.n as number;
   const insert=this.db.prepare('INSERT INTO playlist_entries VALUES(?,?,?) ON CONFLICT DO NOTHING');const added=this.db.prepare('INSERT OR IGNORE INTO playlist_entry_added(playlist_id,media_id) VALUES(?,?)');mediaIds.forEach((mediaId,i)=>{insert.run(id,mediaId,max+i+1);added.run(id,mediaId);});this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();
 }
 /** 在线歌曲只持久化校验过的平台身份和曲目信息，不保存链接或账号凭证；支持单次事务批量写入。 */
 addOnlineBatch(id:string,inputs:unknown[]){
  if(!Array.isArray(inputs)||inputs.length>10000)throw new Error('无效的在线曲目列表');
  const tracks=inputs.map(input=>{const track=likedTrack(input);if(!/^(netease|qq|kugou|youtube|spotify|apple):/.test(track.id))throw new Error('请选择在线歌曲');return track;});
  if(!this.db.prepare('SELECT 1 FROM playlists WHERE id=?').get(id))throw new Error('歌单不存在');
  if(!tracks.length)return this.playlists();
  this.db.exec('BEGIN');
  try{
   const max=this.db.prepare('SELECT COALESCE(MAX(position),-1) AS n FROM (SELECT position FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT position FROM playlist_online_entries WHERE playlist_id=?)').get(id,id)!.n as number;
   const insert=this.db.prepare('INSERT INTO playlist_online_entries VALUES(?,?,?,?) ON CONFLICT(playlist_id,media_id) DO UPDATE SET track=excluded.track');
   const added=this.db.prepare('INSERT OR IGNORE INTO playlist_entry_added(playlist_id,media_id) VALUES(?,?)');
   tracks.forEach((track,i)=>{insert.run(id,track.id,JSON.stringify(track),max+i+1);added.run(id,track.id);});
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
  return this.playlists();
 }
 addOnline(id:string,input:unknown){return this.addOnlineBatch(id,[input]);}
 remove(id:string,mediaIds:string[]){this.db.exec('BEGIN');try{const local=this.db.prepare('DELETE FROM playlist_entries WHERE playlist_id=? AND media_id=?');const online=this.db.prepare('DELETE FROM playlist_online_entries WHERE playlist_id=? AND media_id=?');const added=this.db.prepare('DELETE FROM playlist_entry_added WHERE playlist_id=? AND media_id=?');mediaIds.forEach(mediaId=>{local.run(id,mediaId);online.run(id,mediaId);added.run(id,mediaId);});this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();}
 reorder(id:string,mediaIds:string[]){
  const current=this.db.prepare('SELECT media_id FROM playlist_entries WHERE playlist_id=? UNION ALL SELECT media_id FROM playlist_online_entries WHERE playlist_id=?').all(id,id).map(row=>row.media_id as string);
  const existing=new Set(current);if(!this.db.prepare('SELECT 1 FROM playlists WHERE id=?').get(id)||mediaIds.length!==current.length||new Set(mediaIds).size!==current.length||mediaIds.some(item=>!existing.has(item)))throw new Error('歌单内容已变化，请刷新后重试');
  this.db.exec('BEGIN');try{const update=this.db.prepare('UPDATE playlist_entries SET position=? WHERE playlist_id=? AND media_id=?');const online=this.db.prepare('UPDATE playlist_online_entries SET position=? WHERE playlist_id=? AND media_id=?');mediaIds.forEach((media,index)=>{update.run(index,id,media);online.run(index,id,media);});this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}return this.playlists();
 }
 private isOnlineMedia(id:string){return /^(?:netease|qq|kugou)(?:-mv)?:/.test(id)||/^bilibili:BV[0-9A-Za-z]{10}:[1-9][0-9]{0,4}$/.test(id);}
 lyrics(id:string):Lyrics{const online=this.isOnlineMedia(id);const trackTable=online?'online_lyric_tracks':'lyric_tracks';const offsetTable=online?'online_lyric_offsets':'lyric_offsets';const result:Lyrics={offset:0,tracks:{original:[],translation:[],romaji:[]}};const offset=this.db.prepare(`SELECT offset FROM ${offsetTable} WHERE media_id=?`).get(id);if(offset){result.offset=offset.offset as number;result.offsetSet=true;}for(const row of this.db.prepare(`SELECT language,lines FROM ${trackTable} WHERE media_id=?`).all(id))result.tracks[row.language as LyricLanguage]=JSON.parse(row.lines as string) as LyricLine[];return result;}
 saveLyrics(id:string,language:LyricLanguage,lines:LyricLine[]){const table=this.isOnlineMedia(id)?'online_lyric_tracks':'lyric_tracks';this.db.prepare(`INSERT INTO ${table} VALUES(?,?,?) ON CONFLICT(media_id,language) DO UPDATE SET lines=excluded.lines`).run(id,language,JSON.stringify(lines));return this.lyrics(id);}
 saveLyricsBundle(id:string,tracks:Lyrics['tracks']){this.db.exec('BEGIN');try{for(const language of ['original','translation','romaji'] as const){if(tracks[language].length)this.saveLyrics(id,language,tracks[language]);}this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}return this.lyrics(id);}
 setOffset(id:string,offset:number){const table=this.isOnlineMedia(id)?'online_lyric_offsets':'lyric_offsets';this.db.prepare(`INSERT INTO ${table} VALUES(?,?) ON CONFLICT(media_id) DO UPDATE SET offset=excluded.offset`).run(id,offset);}
 close(){this.db.close();}
}
