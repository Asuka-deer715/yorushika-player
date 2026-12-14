import type { VideoCategory } from '../../shared/library.js';

const STORAGE_KEY = 'video-linked-lyrics-v1';

type StorageLike = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** LIVE 与待分类视频默认不自动叠加关联歌曲歌词；官方 MV 维持原有自动关联行为。 */
export function isLinkedLyricsOptInCategory(videoCategory?: VideoCategory): boolean {
  return videoCategory === 'live' || videoCategory === 'unclassified';
}

function readMap(storage: StorageLike | null): Record<string, boolean> {
  if (!storage) return {};
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === 'boolean') result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

/** 读取指定视频是否手动开启了“显示关联歌曲歌词”，默认 false。 */
export function readVideoLinkedLyricsPreference(videoId: string, storage: StorageLike | null = defaultStorage()): boolean {
  if (!videoId) return false;
  return readMap(storage)[videoId] === true;
}

/** 按视频 ID 持久化“显示关联歌曲歌词”开关，并在浏览器环境广播变更事件。 */
export function writeVideoLinkedLyricsPreference(
  videoId: string,
  enabled: boolean,
  storage: StorageLike | null = defaultStorage()
): boolean {
  if (!videoId) return false;
  const map = readMap(storage);
  if (enabled) map[videoId] = true;
  else delete map[videoId];
  try {
    storage?.setItem?.(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // 受限环境存储失败时保持静默
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent('video-lyrics-preference-changed', { detail: { id: videoId, enabled } }));
  }
  return enabled;
}

/** 判断该视频当前是否允许读取关联歌曲歌词。 */
export function shouldUseLinkedSongLyrics(
  videoId: string,
  videoCategory?: VideoCategory,
  storage: StorageLike | null = defaultStorage()
): boolean {
  if (!isLinkedLyricsOptInCategory(videoCategory)) return true;
  return readVideoLinkedLyricsPreference(videoId, storage);
}
