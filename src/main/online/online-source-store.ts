import { DatabaseSync } from 'node:sqlite';
import { parseSource, type OnlineSource, type BilibiliLibraryEntry, type BilibiliClassification } from '../../shared/online-sources';
import type { VideoCategory } from '../../shared/library';
export class OnlineSourceStore {
 private db:DatabaseSync;
 constructor(filename:string){this.db=new DatabaseSync(filename);this.db.exec('CREATE TABLE IF NOT EXISTS online_sources(key TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS bilibili_video_library(key TEXT PRIMARY KEY, data TEXT NOT NULL)');for(const row of this.db.prepare("SELECT data FROM online_sources WHERE key LIKE 'bilibili:%'").all()){try{const source=JSON.parse(row.data as string) as OnlineSource;if(!this.hasBilibiliVideo(source.key))this.rememberBilibili(source);}catch{/* Legacy malformed records remain untouched. */}}}
 list():OnlineSource[]{return this.db.prepare('SELECT data FROM online_sources ORDER BY rowid DESC').all().map(row=>JSON.parse(row.data as string));}
 add(input:string,title:string){const source=parseSource(input);source.title=title.trim()||source.title;this.db.prepare('INSERT INTO online_sources VALUES(?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data').run(source.key,JSON.stringify(source));if(source.platform==='bilibili'&&!this.hasBilibiliVideo(source.key))this.rememberBilibili(source);return this.list();}
 get(key:string){const source=this.list().find(item=>item.key===key)??this.bilibiliEntry(key)?.source;if(!source)throw new Error('此链接已移除，请刷新列表');return source;}
 rename(key:string,title:string){
   const name=title.trim();if(!name||name.length>200)throw Error("名称不能为空，且不能超过 200 个字符");
   const row=this.db.prepare("SELECT data FROM online_sources WHERE key=?").get(key);
   if(!row)throw Error("此链接已移除，请刷新列表");
   const source=JSON.parse(row.data as string) as OnlineSource;
   this.db.exec("BEGIN");try{
     this.db.prepare("UPDATE online_sources SET data=? WHERE key=?").run(JSON.stringify({...source,title:name}),key);
     if(source.platform==='bilibili'){const entry=this.bilibiliEntry(key);if(entry)this.putBilibili({...entry,customTitle:name});}
     this.db.exec("COMMIT");
   }catch(error){this.db.exec("ROLLBACK");throw error;}return this.list();
 }
 remove(key:string){this.db.prepare('DELETE FROM online_sources WHERE key=?').run(key);return this.list();}
 private bilibiliEntry(key:string):BilibiliLibraryEntry|undefined{const row=this.db.prepare('SELECT data FROM bilibili_video_library WHERE key=?').get(key);return row?JSON.parse(row.data as string):undefined;}
 bilibiliLibrary():BilibiliLibraryEntry[]{return this.db.prepare('SELECT data FROM bilibili_video_library ORDER BY rowid DESC').all().map(row=>JSON.parse(row.data as string));}
 private putBilibili(entry:BilibiliLibraryEntry){const data=JSON.stringify(entry);this.db.prepare('INSERT INTO bilibili_video_library VALUES(?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data WHERE data<>excluded.data').run(entry.source.key,data);}
 rememberBilibili(source:OnlineSource){
   if(source.platform!=='bilibili')return;
   const clean=parseSource('https://www.bilibili.com/video/'+source.remoteId+'/?p='+source.part);if(clean.key!==source.key)throw Error('无效的视频编号');
   const prior=this.bilibiliEntry(clean.key);
   clean.title=typeof source.title==='string'&&source.title.trim()?source.title.trim().slice(0,200):prior?.source.title??clean.title;
   if(typeof source.videoTitle==='string')clean.videoTitle=source.videoTitle.slice(0,200);
   else if(prior?.source.videoTitle)clean.videoTitle=prior.source.videoTitle;
   if(Number.isSafeInteger(source.cid)&&source.cid!>0)clean.cid=source.cid;
   if(Number.isFinite(source.duration)&&source.duration!>0&&source.duration!<=86400)clean.duration=source.duration;
   this.putBilibili({...prior,source:clean,category:prior?.category??'unclassified',manual:prior?.manual??false});
 }
 rememberBilibiliQueue(rows:readonly OnlineSource[]){this.db.exec('BEGIN');try{for(const row of rows.slice(0,1000))this.rememberBilibili(row);this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}}
 classifyBilibili(entries:BilibiliClassification[]){
   this.db.exec('BEGIN');try{for(const update of entries){const entry=this.bilibiliEntry(update.key);if(!entry||entry.manual)continue;
    const match=update.match;const safeMatch=match&&typeof match.title==='string'&&typeof match.artist==='string'&&match.title.trim()&&match.artist.trim()&&match.title.length<=200&&match.artist.length<=200?{title:match.title,artist:match.artist,...(typeof match.audioId==='string'&&match.audioId.length<=100?{audioId:match.audioId}:{})}:undefined;
    this.putBilibili({...entry,category:update.category,match:safeMatch});
   }this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}return this.bilibiliLibrary();
 }
 setBilibiliCategory(key:string,category:VideoCategory):BilibiliLibraryEntry{const entry=this.bilibiliEntry(key);if(!entry)throw Error('视频尚未加入曲库');const next={...entry,category,manual:true};this.putBilibili(next);return next;}
 hasBilibiliVideo(key:string):boolean{return Boolean(this.bilibiliEntry(key));}
 hasLocalAudio(key:string):boolean{return Boolean(this.db.prepare("SELECT 1 FROM media WHERE id=? AND kind='audio'").get(key));}
 close(){this.db.close();}
}
