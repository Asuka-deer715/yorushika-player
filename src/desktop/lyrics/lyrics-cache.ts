import type { Lyrics } from '../../shared/collection.js';
import { trackIdentity } from '../online/track-identity.js';

const CACHE_KEY = 'playback-lyrics-cache-v1';
const MAX_ENTRIES = 120;

interface CachedLyricEntry {
  updatedAt: number;
  lyrics: Lyrics;
}

interface LyricsCacheStore {
  byId: Record<string, CachedLyricEntry>;
  byTrack: Record<string, CachedLyricEntry>;
}

const hasTracks = (lyrics?: Lyrics | null): lyrics is Lyrics =>
  Boolean(lyrics && lyrics.tracks && Object.values(lyrics.tracks).some(lines => Array.isArray(lines) && lines.length > 0));

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 将曲目标题规范化为稳定的跨平台缓存键（歌手::歌名），确保音频与在线 MV 共享同一份歌词缓存。 */
export function lyricsTrackCacheKey(title: string): string {
  const id = trackIdentity(title);
  if (!id) return '';
  return `${id.artist.toLowerCase()}::${id.title.toLowerCase()}`;
}

function readStore(): LyricsCacheStore {
  const store = storage();
  if (!store) return { byId: {}, byTrack: {} };
  try {
    const raw = JSON.parse(store.getItem(CACHE_KEY) ?? '{}') as Partial<LyricsCacheStore>;
    return {
      byId: raw && typeof raw.byId === 'object' && raw.byId ? raw.byId : {},
      byTrack: raw && typeof raw.byTrack === 'object' && raw.byTrack ? raw.byTrack : {},
    };
  } catch {
    return { byId: {}, byTrack: {} };
  }
}

function pruneMap(map: Record<string, CachedLyricEntry>): Record<string, CachedLyricEntry> {
  const entries = Object.entries(map);
  if (entries.length <= MAX_ENTRIES) return map;
  entries.sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0));
  return Object.fromEntries(entries.slice(0, MAX_ENTRIES));
}

function writeStore(data: LyricsCacheStore): void {
  const store = storage();
  if (!store) return;
  const trimmed: LyricsCacheStore = {
    byId: pruneMap(data.byId),
    byTrack: pruneMap(data.byTrack),
  };
  try {
    store.setItem(CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // 若超出本地存储上限，仅保留最近 40 首避免写入异常
    try {
      const compact = (m: Record<string, CachedLyricEntry>) =>
        Object.fromEntries(
          Object.entries(m)
            .sort((a, b) => (b[1]?.updatedAt ?? 0) - (a[1]?.updatedAt ?? 0))
            .slice(0, 40),
        );
      store.setItem(CACHE_KEY, JSON.stringify({ byId: compact(trimmed.byId), byTrack: compact(trimmed.byTrack) }));
    } catch {
      // 忽略受限环境存储失败
    }
  }
}

/** 按精确 ID 或规范化曲目身份（歌手+歌名）读取已缓存的歌词。 */
export function readCachedPlaybackLyrics(ids: string[], title: string, includeTrackKey = true): Lyrics | null {
  const data = readStore();
  for (const id of ids) {
    if (!id) continue;
    const hit = data.byId[id];
    if (hasTracks(hit?.lyrics)) return hit.lyrics;
  }
  if (!includeTrackKey) return null;
  const trackKey = lyricsTrackCacheKey(title);
  if (trackKey) {
    const hit = data.byTrack[trackKey];
    if (hasTracks(hit?.lyrics)) return hit.lyrics;
  }
  return null;
}

/** 将首次拉取或本地已有的有效歌词持久化写入双键缓存，供后续书签/MV/跨平台播放直接复用。 */
export function writeCachedPlaybackLyrics(ids: string[], title: string, lyrics: Lyrics, includeTrackKey = true): void {
  if (!hasTracks(lyrics) || !storage()) return;
  const data = readStore();
  const entry: CachedLyricEntry = { updatedAt: Date.now(), lyrics };
  for (const id of ids) {
    if (id) data.byId[id] = entry;
  }
  if (includeTrackKey) {
    const trackKey = lyricsTrackCacheKey(title);
    if (trackKey) data.byTrack[trackKey] = entry;
  }
  writeStore(data);
}
