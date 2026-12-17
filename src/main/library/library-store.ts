import { DatabaseSync } from 'node:sqlite';
import { AudioFolderSync } from './audio-folder-sync';
import type { FolderUpdate } from '../../shared/library';
import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import type { CatalogTags, MediaKind, VideoCategory } from '../../shared/library';

export interface StoredMedia { id: string; name: string; kind: MediaKind; path: string; tagArtist?:string; tagAlbum?:string; tagTitle?:string }

const mediaColumns = `(
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('audio','mv')),
  path TEXT NOT NULL UNIQUE
)`;

// Rebuild only the legacy NOCASE constraint. Keep row order and IDs used by links,
// covers, playlists and lyrics. Dropping the old table must not cascade to those rows.
function upgradePathConstraint(db: DatabaseSync): void {
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='media'").get();
  if (!/path\s+TEXT\s+NOT\s+NULL\s+COLLATE\s+NOCASE\s+UNIQUE/i.test(String(schema?.sql))) return;
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    // Compare individual violations inside the same transaction. Old playlist orphans
    // must not block startup, but an equal count can still hide a newly broken link.
    db.exec(`BEGIN IMMEDIATE;
      CREATE TEMP TABLE media_upgrade_fk_before AS SELECT * FROM pragma_foreign_key_check;
      CREATE TABLE media_case_upgrade ${mediaColumns};
      INSERT INTO media_case_upgrade(rowid, id, name, kind, path) SELECT rowid, id, name, kind, path FROM media;
      DROP TABLE media;
      ALTER TABLE media_case_upgrade RENAME TO media;`);
    const added = db.prepare(`SELECT * FROM pragma_foreign_key_check
      EXCEPT SELECT * FROM temp.media_upgrade_fk_before`).get();
    if (added) throw Error('媒体库升级未通过关联完整性检查');
    db.exec('DROP TABLE temp.media_upgrade_fk_before; COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

function sameFile(a: string, b: string): boolean {
  if (a === b) return true;
  try {
    const first = statSync(a, {bigint: true});
    const second = statSync(b, {bigint: true});
    return Boolean(first.ino) && first.dev === second.dev && first.ino === second.ino;
  } catch {
    // A missing file on a disconnected volume is not proof of a duplicate.
    return false;
  }
}

export class LibraryStore {
  private db: DatabaseSync;
  constructor(filename: string) {
    this.db = new DatabaseSync(filename);
    upgradePathConstraint(this.db);
    this.db.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS media ${mediaColumns};
      CREATE INDEX IF NOT EXISTS media_path_candidates ON media(path COLLATE NOCASE);
      CREATE TABLE IF NOT EXISTS video_categories (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,category TEXT NOT NULL CHECK(category IN ('official','live','unclassified')));
      CREATE TABLE IF NOT EXISTS video_sources (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE,self_made INTEGER NOT NULL DEFAULT 0 CHECK(self_made IN (0,1)));
      CREATE TABLE IF NOT EXISTS catalog_file_tags (media_id TEXT PRIMARY KEY REFERENCES media(id) ON DELETE CASCADE, artist TEXT NOT NULL, album TEXT NOT NULL, title TEXT NOT NULL);`);
  }
  createFolderSync(extensions: readonly string[], publish: (update: FolderUpdate) => void) {
    return new AudioFolderSync(this.db, this, extensions, publish);
  }
  list(): StoredMedia[] {
    return this.db.prepare('SELECT m.*, t.artist AS tagArtist,t.album AS tagAlbum,t.title AS tagTitle FROM media m LEFT JOIN catalog_file_tags t ON t.media_id=m.id ORDER BY m.rowid').all() as unknown as StoredMedia[];
  }
  get(id: string): StoredMedia {
    const row = this.db.prepare('SELECT * FROM media WHERE id = ?').get(id);
    if (!row) throw new Error('媒体记录不存在');
    return row as unknown as StoredMedia;
  }
  // Case folding is only an indexed shortlist. Verify aliases against the actual volume.
  private hasFile(path: string, exceptId?: string): boolean {
    const candidates = this.db.prepare('SELECT id, path FROM media WHERE path COLLATE NOCASE IN (?, ?, ?)')
      .all(path, path.normalize('NFC'), path.normalize('NFD'));
    return candidates.some(row => row.id !== exceptId && sameFile(String(row.path), path));
  }
  add(path: string, name: string, kind: MediaKind): void {
    if (this.hasFile(path)) return;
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
    if (this.hasFile(path, id)) throw Error('该文件已在媒体库中');
    // Folder reconciliation may relink inside a larger atomic update.
    this.db.exec('SAVEPOINT media_relink');
    try {
      this.db.prepare('UPDATE media SET path = ? WHERE id = ?').run(path, id);
      this.db.prepare('DELETE FROM catalog_file_tags WHERE media_id=?').run(id);
      this.db.exec('RELEASE media_relink');
    } catch(error){this.db.exec('ROLLBACK TO media_relink; RELEASE media_relink');throw error;}
  }
  close(): void { this.db.close(); }
}
