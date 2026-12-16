import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import type { CatalogTags, MediaKind, VideoCategory } from '../../shared/library';

export interface StoredMedia { id: string; name: string; kind: MediaKind; path: string; tagArtist?:string; tagAlbum?:string; tagTitle?:string }

// 数据库只负责记录，不执行文件操作或控制播放器。
export class LibraryStore {
  private db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS media (
        id TEXT PRIMARY KEY, name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('audio','mv')),
        path TEXT NOT NULL COLLATE NOCASE UNIQUE
      );
      CREATE TABLE IF NOT EXISTS video_categories (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,category TEXT NOT NULL CHECK(category IN ('official','live','unclassified')));
      CREATE TABLE IF NOT EXISTS video_sources (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,self_made INTEGER NOT NULL DEFAULT 0 CHECK(self_made IN (0,1)));
      CREATE TABLE IF NOT EXISTS catalog_file_tags (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE, artist TEXT NOT NULL, album TEXT NOT NULL, title TEXT NOT NULL);`);
  }
  list(): StoredMedia[] {
    return this.db.prepare('SELECT m.*, t.artist AS tagArtist,t.album AS tagAlbum,t.title AS tagTitle FROM media m LEFT JOIN catalog_file_tags t ON t.media_id=m.id ORDER BY m.rowid').all() as unknown as StoredMedia[];
  }
  get(id: string): StoredMedia {
    const row = this.db.prepare('SELECT * FROM media WHERE id = ?').get(id);
    if (!row) throw new Error('媒体记录不存在');
    return row as unknown as StoredMedia;
  }
  add(path: string, name: string, kind: MediaKind): void {
    this.db.prepare('INSERT INTO media VALUES (?, ?, ?, ?) ON CONFLICT(path) DO NOTHING')
      .run(randomUUID(), name, kind, path);
  }
  setCatalogTags(path:string,tags:CatalogTags|null):void {
    if(!tags){this.db.prepare("DELETE FROM catalog_file_tags WHERE media_id IN (SELECT id FROM media WHERE kind='audio' AND path=?)").run(path);return;}
    this.db.prepare("INSERT INTO catalog_file_tags(media_id,artist,album,title) SELECT id,?,?,? FROM media WHERE kind='audio' AND path=? ON CONFLICT(media_id) DO UPDATE SET artist=excluded.artist,album=excluded.album,title=excluded.title WHERE artist<>excluded.artist OR album<>excluded.album OR title<>excluded.title").run(tags.artist,tags.album,tags.title,path);
  }
  videoCategory(id:string):VideoCategory {return (this.db.prepare('SELECT category FROM video_categories WHERE media_id=?').get(id)?.category as VideoCategory|undefined)??'unclassified';}
  setVideoCategory(id:string,category:VideoCategory):void {if(this.get(id).kind!=='mv')throw new Error('请选择本地视频');this.db.prepare('INSERT INTO video_categories VALUES(?,?) ON CONFLICT(media_id) DO UPDATE SET category=excluded.category').run(id,category);}
  videoSelfMade(id:string):boolean {return Number(this.db.prepare('SELECT self_made FROM video_sources WHERE media_id=?').get(id)?.self_made??0)===1;}
  setVideoSelfMade(id:string,selfMade:boolean):void {if(this.get(id).kind!=='mv')throw new Error('请选择本地视频');this.db.prepare('INSERT INTO video_sources VALUES(?,?) ON CONFLICT(media_id) DO UPDATE SET self_made=excluded.self_made').run(id,selfMade?1:0);}
  rename(id:string,name:string):void {this.get(id);this.db.prepare('UPDATE media SET name=? WHERE id=?').run(name,id);}
  removeVideo(id:string):void {
    if(this.get(id).kind!=='mv')throw new Error('请选择本地视频');
    this.removeMedia(id);
  }
  removeMedia(id:string):void {
    this.get(id);
    this.db.exec('BEGIN');
    try {
      const hasLinks=Boolean(this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='media_video_links'").get());
      const linkColumns=hasLinks?(this.db.prepare('PRAGMA table_info(media_video_links)').all() as {name:string}[]).map(col=>col.name):[];
      const hasPrimary=linkColumns.includes('is_primary');
      const affectedVideos=hasPrimary
        ?(this.db.prepare('SELECT video_id FROM media_video_links WHERE audio_id=? AND is_primary=1').all(id) as {video_id:string}[]).map(row=>row.video_id)
        :[];
      for(const [table,column] of [['media_video_links','video_id'],['media_video_links','audio_id'],['catalog_videos','video_id'],['media_covers','media_id'],['playlist_entries','media_id'],['lyric_tracks','media_id'],['lyric_offsets','media_id'],['catalog_assignments','media_id']]){
        if(this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))this.db.prepare(`DELETE FROM ${table} WHERE ${column}=?`).run(id);
      }
      if(hasPrimary&&affectedVideos.length){
        const hasSelectedSeq=linkColumns.includes('selected_seq');
        const nextStmt=this.db.prepare(hasSelectedSeq?'SELECT rowid FROM media_video_links WHERE video_id=? AND is_primary=0 ORDER BY selected_seq DESC,rowid DESC LIMIT 1':'SELECT rowid FROM media_video_links WHERE video_id=? AND is_primary=0 ORDER BY rowid DESC LIMIT 1');
        const promoteStmt=this.db.prepare('UPDATE media_video_links SET is_primary=1 WHERE rowid=?');
        for(const videoId of affectedVideos){const next=nextStmt.get(videoId) as {rowid:number}|undefined;if(next)promoteStmt.run(next.rowid);}
      }
      this.db.prepare('DELETE FROM media WHERE id=?').run(id);
      this.db.exec('COMMIT');
    } catch(error) {this.db.exec('ROLLBACK');throw error;}
  }
  relink(id: string, path: string): void {
    this.get(id);
    this.db.exec('BEGIN');
    try {
      this.db.prepare('UPDATE media SET path = ? WHERE id = ?').run(path, id);
      this.db.prepare('DELETE FROM catalog_file_tags WHERE media_id=?').run(id);
      this.db.exec('COMMIT');
    } catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  close(): void { this.db.close(); }
}
