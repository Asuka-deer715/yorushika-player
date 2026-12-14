import type { Lyrics, LyricLine } from '../../shared/collection.js';

const STORAGE_PREFIX = 'lyric-line-offsets:';

function keyOf(time: number): string {
  return time.toFixed(2);
}

/** 读取指定歌曲或视频的单句独立偏移映射（单位：秒，按 mediaId 完全隔离）。 */
export function readLineOffsets(mediaId: string, tracks?: Lyrics['tracks']): Record<string, number> {
  if (!mediaId) return {};
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + mediaId);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v !== 0) clean[k] = v;
    }
    return tracks ? repairOutOfOrderOffsets(clean, tracks) : clean;
  } catch {
    return {};
  }
}

/** 兼容旧版单句偏移：仅在时间倒序时向后修正，不覆盖磁盘中的原始偏移。 */
function repairOutOfOrderOffsets(offsets: Record<string, number>, tracks: Lyrics['tracks']): Record<string, number> {
  const result = { ...offsets };
  const originals = tracks.original.flatMap(line => line.time === null ? [] : [line.time]).sort((a,b) => a-b);
  const corrections = new Map<string, number>();
  let previousBase: number | undefined;
  let previousTime = -Infinity;
  let previousOffset = 0;
  for (const time of originals) {
    const key = keyOf(time);
    const offset = result[key] ?? 0;
    if (previousBase !== undefined && time > previousBase && time + offset <= previousTime) {
      result[key] = previousOffset;
      corrections.set(key, previousOffset - offset);
    }
    previousBase = time;
    previousOffset = result[key] ?? 0;
    previousTime = time + previousOffset;
  }
  if (!corrections.size) return result;
  const updated = new Set<string>();
  for (const lines of [tracks.translation, tracks.romaji]) for (const line of lines) {
    if (line.time === null) continue;
    const nearest = originals.reduce<number | undefined>((best, time) => best === undefined || Math.abs(time-line.time!) < Math.abs(best-line.time!) ? time : best, undefined);
    if (nearest === undefined || Math.abs(nearest-line.time) > 0.3) continue;
    const anchor = keyOf(nearest), key = keyOf(line.time), correction = corrections.get(anchor) ?? 0;
    if (key === anchor || updated.has(key)) continue;
    result[key] = Math.round(((offsets[key] ?? offsets[anchor] ?? 0) + correction) * 1000) / 1000;
    updated.add(key);
  }
  return result;
}

/** 从选中句起整体移动时间轴，保留后续歌词之间的间隔。 */
export function adjustLineOffset(mediaId: string, baseTime: number, deltaSec: number, reset = false, tracks?: Lyrics['tracks']): number {
  if (!mediaId) return 0;
  const map = readLineOffsets(mediaId, tracks);
  const k = keyOf(baseTime);
  const current = map[k] ?? 0;
  const requested = reset ? -current : Math.round(deltaSec * 10) / 10;
  let change = requested;
  if (tracks && change < 0) {
    const previous = tracks.original.filter(line => line.time !== null && line.time < baseTime)
      .map(line => line.time! + (map[keyOf(line.time!)] ?? 0));
    const minimum = previous.length ? Math.max(...previous) + 0.01 : 0;
    const available = baseTime + current - minimum;
    // 调整以 0.1 秒精度存储；向上取整以避免越过上一句。
    change = Math.max(change, Math.ceil(-available * 10 - 1e-8) / 10);
    change = Math.min(0, change);
  }
  const keys = new Set<string>([k]);
  if (tracks) {
    const originals = tracks.original.flatMap(line => line.time === null ? [] : [line.time]).sort((a,b) => a-b);
    const belongsToFollowing = (time: number): boolean => {
      // 平台翻译时间可能比原句略早，按就近的原句分组，避免拆散两种语言。
      let lo = 0, hi = originals.length;
      while (lo < hi) { const mid = (lo + hi) >>> 1; if (originals[mid] < time) lo = mid + 1; else hi = mid; }
      const nearest = [originals[lo - 1], originals[lo]].filter((value): value is number => value !== undefined)
        .sort((a,b) => Math.abs(a-time)-Math.abs(b-time))[0];
      return nearest !== undefined && Math.abs(nearest-time) <= 0.3 ? nearest >= baseTime : time >= baseTime;
    };
    for (const line of tracks.original) if (line.time !== null && line.time >= baseTime) keys.add(keyOf(line.time));
    for (const lines of [tracks.translation, tracks.romaji]) for (const line of lines) {
      if (line.time !== null && belongsToFollowing(line.time)) keys.add(keyOf(line.time));
    }
  }
  for (const key of keys) {
    const value = Math.round(((map[key] ?? 0) + change) * 10) / 10;
    if (value === 0) delete map[key];
    else map[key] = value;
  }
  const next = map[k] ?? 0;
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
  const map = readLineOffsets(mediaId, tracks);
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
