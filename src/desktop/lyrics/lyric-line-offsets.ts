import type { Lyrics, LyricLine } from '../../shared/collection.js';

const STORAGE_PREFIX = 'lyric-line-offsets:';

function keyOf(time: number): string {
  return time.toFixed(2);
}

/** 读取指定歌曲或视频的单句独立偏移映射（单位：秒，按 mediaId 完全隔离）。 */
export function readLineOffsets(mediaId: string): Record<string, number> {
  if (!mediaId) return {};
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + mediaId);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v !== 0) clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

/** 调整单句歌词的独立时间偏移（支持 ±0.5s 微调或 0 归零），并持久化到本地。 */
export function adjustLineOffset(mediaId: string, baseTime: number, deltaSec: number, reset = false): number {
  if (!mediaId) return 0;
  const map = readLineOffsets(mediaId);
  const k = keyOf(baseTime);
  const next = reset ? 0 : Math.max(-60, Math.min(60, Math.round(((map[k] ?? 0) + deltaSec) * 10) / 10));
  if (next === 0) delete map[k];
  else map[k] = next;
  try {
    if (Object.keys(map).length) localStorage.setItem(STORAGE_PREFIX + mediaId, JSON.stringify(map));
    else localStorage.removeItem(STORAGE_PREFIX + mediaId);
  } catch {
    /* 忽略存储受限环境 */
  }
  return next;
}

/** 将单句独立偏移应用到歌词轨道副本（同时平移逐字轴 words 与句尾 end，不修改原缓存）。 */
export function applyLineOffsets(mediaId: string, tracks: Lyrics['tracks']): Lyrics['tracks'] {
  const map = readLineOffsets(mediaId);
  const hasOffsets = Object.keys(map).length > 0;
  const shiftLine = (line: LyricLine): LyricLine & { baseTime?: number } => {
    if (line.time === null) return line;
    const base = line.time;
    const delta = hasOffsets ? (map[keyOf(base)] ?? 0) : 0;
    if (!delta) return { ...line, baseTime: base };
    const shifted = Math.max(0, Math.round((base + delta) * 1000) / 1000);
    return {
      ...line,
      time: shifted,
      baseTime: base,
      ...(line.end !== undefined ? { end: Math.max(shifted, Math.round((line.end + delta) * 1000) / 1000) } : {}),
      ...(line.words
        ? {
            words: line.words.map(w => ({
              ...w,
              start: Math.max(0, Math.round((w.start + delta) * 1000) / 1000),
            })),
          }
        : {}),
    };
  };
  return {
    original: tracks.original.map(shiftLine).sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity)),
    translation: tracks.translation.map(shiftLine).sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity)),
    romaji: tracks.romaji.map(shiftLine).sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity)),
  };
}
