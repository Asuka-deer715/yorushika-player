import {randomUUID} from 'node:crypto';
import {constants, watch, watchFile, unwatchFile, type BigIntStats, type FSWatcher} from 'node:fs';
import {access, lstat, opendir, realpath} from 'node:fs/promises';
import {basename, dirname, extname, join, parse, relative, sep, isAbsolute} from 'node:path';
import {homedir} from 'node:os';
import type {DatabaseSync} from 'node:sqlite';
import type {CatalogTags, FolderUpdate, WatchedFolder} from '../../shared/library';
import {applyAudioPrefix} from '../../shared/media-name';
import {readFlacCatalogTags} from './flac-catalog-tags';
import type {LibraryStore} from './library-store';

type Root = {id:string; path:string; prefix:string};
type Running = Root & {
  status: WatchedFolder['status'];
  watchers: Map<string, FSWatcher>;
  dirty: Set<string>;
  directories: Set<string>;
  timer?: NodeJS.Timeout;
  unwatch?: () => void;
  check?: NodeJS.Timeout;
  run?: Promise<void>;
  generation: number;
};
type Entry = {path:string; signature:string; missing:number};
type Change = {path:string; signature:string; from?:string; tags:CatalogTags|null};
class TooLarge extends Error {}
// Native Windows recursion uses one directory handle. Watching each subfolder there
// can lock its parent and prevent a user from moving the folder in Explorer.
const recursive = process.platform === 'win32';
const maxRoots = 8, maxEntries = 50_000, maxDirs = 1_000, maxWatches = 128;
const within = (parent:string, path:string) => {
  const diff = relative(parent, path);
  return !isAbsolute(diff) && diff !== '..' && !diff.startsWith('..' + sep);
};
const title = (path:string, prefix:string) => applyAudioPrefix(basename(path, extname(path)), prefix);

/** Explicit opt-in only. Watch events are hints; a periodic pass also catches missed events,
 * changes while closed, and volumes which disappear without a final event. */
export class AudioFolderSync {
  private roots = new Map<string, Running>();
  private closed = false;

  constructor(private db: DatabaseSync, private store: LibraryStore,
    private extensions: readonly string[], private publish: (update: FolderUpdate) => void) {
    db.exec(`CREATE TABLE IF NOT EXISTS watched_audio_roots (
      id TEXT PRIMARY KEY, path TEXT UNIQUE NOT NULL, prefix TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS watched_audio_files (
      root_id TEXT NOT NULL REFERENCES watched_audio_roots(id) ON DELETE CASCADE,
      path TEXT NOT NULL, signature TEXT NOT NULL, missing INTEGER NOT NULL,
      PRIMARY KEY (root_id,path));
      CREATE INDEX IF NOT EXISTS watched_missing_files ON watched_audio_files(root_id,signature) WHERE missing=1;`);
    const saved = db.prepare('SELECT * FROM watched_audio_roots LIMIT ?').all(maxRoots) as Root[];
    for (const row of saved) {
      const root = this.register(row);
      this.schedule(root, 1200 + 500 * this.roots.size);
    }
  }

  private register(row:Root) {
    const root:Running = {...row, status:'checking', watchers:new Map(), dirty:new Set(), directories:new Set(), generation:0};
    this.roots.set(root.id, root);
    return root;
  }

  list():WatchedFolder[] {
    return [...this.roots.values()].map(({id,path,status}) => ({id,path,status}));
  }

  private notify(mediaChanged=false) {
    if (!this.closed) this.publish({folders:this.list(), mediaChanged});
  }

  private get(id:unknown) {
    const root = typeof id === 'string' && this.roots.get(id);
    if (!root) throw Error('未找到自动更新的文件夹');
    return root;
  }

  async add(folder:string, prefix:string) {
    const path = await realpath(folder);
    if (path === parse(path).root || !relative(path, homedir()) || !(await lstat(path)).isDirectory())
      throw Error('请选择具体的音乐文件夹');
    if (this.closed) return;
    for (const row of this.roots.values()) {
      if (!relative(row.path, path)) return this.refresh(row.id);
      if (within(row.path, path) || within(path, row.path)) throw Error('已包含该文件夹或其子文件夹');
    }
    if (this.roots.size >= maxRoots) throw Error('最多可自动更新 8 个文件夹');
    const id = randomUUID();
    this.db.prepare('INSERT INTO watched_audio_roots VALUES (?,?,?)').run(id, path, prefix);
    const root = this.register({id,path,prefix});
    this.notify();
    await this.scan(root);
  }

  refresh(id:unknown) {
    const root = this.get(id);
    clearTimeout(root.timer);
    root.timer = undefined;
    root.dirty.clear();
    if (!root.run && root.status !== 'offline') {
      root.status = 'checking';
      this.notify();
    }
    return this.scan(root);
  }

  private dispose(root:Running) {
    root.generation++;
    root.unwatch?.();
    root.unwatch = undefined;
    clearTimeout(root.check);
    clearTimeout(root.timer);
    root.timer = undefined;
    root.dirty.clear();
    for (const watcher of root.watchers.values()) watcher.close();
    root.watchers.clear();
    root.directories.clear();
  }

  stop(id:unknown) {
    const root = this.get(id);
    this.db.prepare('DELETE FROM watched_audio_roots WHERE id=?').run(root.id);
    this.roots.delete(root.id);
    this.dispose(root);
    this.notify();
  }

  close() {
    this.closed = true;
    for (const root of this.roots.values()) this.dispose(root);
    this.roots.clear();
  }

  private schedule(root:Running, delay:number) {
    clearTimeout(root.check);
    root.check = setTimeout(() => void this.scan(root), delay).unref();
  }

  private unavailable(root:Running, error:unknown) {
    const changed = root.status !== 'offline' && root.status !== 'limit';
    this.dispose(root);
    root.status = error instanceof TooLarge ? 'limit' : 'offline';
    if (root.status === 'offline') this.schedule(root, 30_000);
    this.notify(changed);
  }

  private observe(root:Running, dir:string) {
    if ((recursive && dir !== root.path) || root.watchers.has(dir) || root.watchers.size >= maxWatches) return;
    const watcher = watch(dir, {persistent:false,recursive}, (_kind,name) => {
      if (root.watchers.get(dir) !== watcher) return;
      // A nameless event or storm requests a full pass; never follow an event outside
      // a directory already enumerated under this root.
      const path = name && root.dirty.size < 256 ? join(dir,name) : root.path;
      root.dirty.add(root.directories.has(dirname(path)) ? path : root.path);
      // Coalesce bursts in a bounded window. A second event during a scan runs afterwards.
      root.timer ??= setTimeout(() => {
        root.timer = undefined;
        if (!root.run) void this.scan(root, true);
      }, 850).unref();
    });
    watcher.on('error', error => {
      if (root.watchers.get(dir) === watcher) this.unavailable(root, error);
    });
    root.watchers.set(dir, watcher);
    if (dir === root.path && !root.unwatch) {
      // A native handle can follow a renamed directory rather than its original path.
      // Stat only the root, not the library, to detect a silent move or unplug.
      const check = (now:BigIntStats, before:BigIntStats) => {
        if (root.watchers.get(dir) !== watcher) return;
        if (!now.nlink || now.ino !== before.ino || now.dev !== before.dev) this.unavailable(root, null);
      };
      watchFile(dir,{bigint:true, persistent:false, interval:15_000},check);
      root.unwatch = () => unwatchFile(dir,check);
    }
  }

  private scan(root:Running, partial=false): Promise<void> {
    if (root.run) return root.run;
    clearTimeout(root.check);
    const generation = root.generation;
    const cancelled = () => root.generation !== generation;
    const paths = partial && !root.dirty.has(root.path) ? new Set(root.dirty) : undefined;
    root.dirty.clear();
    root.run = this.collect(root, paths, cancelled).then(async snapshot => {
      if (!snapshot || cancelled()) return;
      const wasOffline = root.status === 'offline';
      const changed = await this.reconcile(root, snapshot, cancelled);
      if (cancelled()) return;
      const pending = root.status !== 'active';
      root.status = 'active';
      if (pending || changed) this.notify(changed || wasOffline);
      this.schedule(root, snapshot.poll ? 60_000 : 300_000);
    }).catch(error => {
      if (!cancelled()) this.unavailable(root, error);
    }).finally(() => {
      root.run = undefined;
      if (!cancelled() && root.dirty.size && !root.timer) void this.scan(root, true);
    });
    return root.run;
  }

  private async inspect(path:string, files:Map<string,string>) {
    let info;
    try { info = await lstat(path, {bigint:true}); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    if (info.isDirectory()) return 'directory';
    if (!info.isFile() || !info.size || !this.extensions.includes(extname(path).slice(1).toLowerCase())) return;
    await access(path, constants.R_OK);
    // Without a stable inode we can update a path, but never infer moves from a title or size.
    files.set(path,[info.dev,info.ino || path,info.birthtimeNs,info.size,info.mtimeNs].join(':'));
  }

  /** Only inspect changed files on ordinary events. New/moved directories
   * trigger a bounded tree pass; never recurse into symbolic links or junctions. */
  private async collect(root:Running, dirty:Set<string>|undefined, cancelled:()=>boolean):
      Promise<{files:Map<string,string>; dirty?:Set<string>; poll:boolean}|undefined> {
    const files = new Map<string,string>();
    if (dirty) {
      for (const path of dirty) {
        if (cancelled()) return;
        const parent = dirname(path);
        if (root.directories.has(path) || (await realpath(parent).catch(() => null)) !== parent ||
            await this.inspect(path,files) === 'directory') return this.collect(root,undefined,cancelled);
      }
      return {files, dirty, poll:root.watchers.size >= maxWatches};
    }
    const pending = [root.path];
    const visited = new Set<string>();
    let count = 0;
    while (pending.length) {
      const dir = pending.pop()!;
      if (cancelled()) return;
      if (await realpath(dir) !== dir || !(await lstat(dir)).isDirectory()) throw Error('文件夹不可用');
      if (cancelled()) return;
      visited.add(dir);
      if (visited.size > maxDirs) throw new TooLarge();
      this.observe(root, dir);
      for await (const entry of await opendir(dir)) {
        if (cancelled()) return;
        if (++count > maxEntries) throw new TooLarge();
        const path = join(dir, entry.name);
        if (entry.isDirectory()) pending.push(path);
        else if (entry.isFile() && this.extensions.includes(extname(path).slice(1).toLowerCase()))
          await this.inspect(path,files);
      }
    }
    root.directories = visited;
    for (const [dir, watcher] of root.watchers) {
      if (!visited.has(dir)) { root.watchers.delete(dir); watcher.close(); }
    }
    return {files, dirty, poll: root.watchers.size >= maxWatches};
  }

  private async reconcile(root:Running, {files,dirty}:{files:Map<string,string>;dirty?:Set<string>}, cancelled:()=>boolean) {
    const select = 'SELECT path,signature,missing FROM watched_audio_files WHERE root_id=?';
    // On a single add, only inspect its previous row and missing files with the same identity.
    const before = (dirty
      ? this.db.prepare(select + ' AND path IN (SELECT value FROM json_each(?)) UNION ALL ' +
          select + ' AND missing=1 AND signature IN (SELECT value FROM json_each(?))')
          .all(root.id,JSON.stringify([...dirty]),root.id,JSON.stringify([...files.values()]))
      : this.db.prepare(select).all(root.id)) as Entry[];
    const existing = new Map(before.map(f => [f.path,f]));
    const removed = before.filter(f => (!dirty || dirty.has(f.path)) && !files.has(f.path) && !f.missing);
    const absent = new Set(removed.map(f => f.path));
    const moves = new Map<string,string|null>();
    for (const old of existing.values()) {
      if ((old.missing || absent.has(old.path)) && !files.has(old.path))
        moves.set(old.signature, moves.has(old.signature) ? null : old.path);
    }
    const changes:Change[] = [];
    for (const [path, signature] of files) {
      if (cancelled()) return false;
      const previous = existing.get(path);
      if (previous?.signature === signature && !previous.missing) continue;
      const from = !previous ? moves.get(signature) ?? undefined : undefined;
      if (from) moves.delete(signature);
      const tags = /\.flac$/i.test(path) ? await readFlacCatalogTags(path) : null;
      changes.push({path,signature,from,tags});
    }
    if (cancelled() || (!changes.length && !removed.length)) return false;
    // No deletion of media, playlist entries, favorites or source files. Track absences
    // separately to restore the same ID after a removable disk or file returns.
    const lookup = this.db.prepare("SELECT id,name FROM media WHERE path=? AND kind='audio'");
    const remember = this.db.prepare(`INSERT INTO watched_audio_files VALUES(?,?,?,0)
      ON CONFLICT(root_id,path) DO UPDATE SET signature=excluded.signature,missing=0`);
    const mark = this.db.prepare('UPDATE watched_audio_files SET missing=1 WHERE root_id=? AND path=?');
    const forget = this.db.prepare('DELETE FROM watched_audio_files WHERE root_id=? AND path=?');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const old of removed) mark.run(root.id,old.path);
      for (const {path,signature,from,tags} of changes) {
        const media = lookup.get(path);
        const prior = from && lookup.get(from);
        if (!media && from && prior) {
          const id = String(prior.id);
          this.store.relink(id,path);
          if (prior.name === title(from,root.prefix)) this.store.rename(id,title(path,root.prefix));
          forget.run(root.id,from);
        } else if (!media && !existing.has(path) && !from) {
          // A manually removed or manually relinked file must not be resurrected by a rescan.
          this.store.add(path,title(path,root.prefix),'audio');
        }
        if (tags || existing.has(path)) this.store.setCatalogTags(path,tags);
        remember.run(root.id,path,signature);
      }
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return true;
  }
}
