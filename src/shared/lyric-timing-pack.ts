import type { LyricLine } from './collection.js';

/** v1 只交换落字锚点，不包含原文、音频、账号标识、下载地址或脚本。 */
export interface TimingAnchor { at: number; ms: number }
export interface TimingLine { index: number; anchors: TimingAnchor[] }
export interface TimingTrack { title: string; artist: string; durationMs: number; lyricsFingerprint: string }
export interface TimingPack {
  format: 'yorushika-lyric-timing';
  version: 1;
  name: string;
  author: string;
  track: TimingTrack;
  lines: TimingLine[];
}
export const maxTimingBytes = 128 * 1024;
export const maxTimingLines = 2000;
export const maxTimingChars = 512;
export const maxTimingDurationMs = 6 * 60 * 60 * 1000;

export function timingText(text: string): string {
  return text.normalize('NFC').trim();
}

/** 原文、有效非负时间、非空；按播放秒数稳定排序，同秒保留输入顺序。 */
export function timingOriginals(lines: readonly LyricLine[]) {
  return lines
    .filter((line): line is LyricLine & {time: number} =>
      line.time !== null && Number.isFinite(line.time) && line.time >= 0 && !!line.text.trim())
    .sort((a, b) => a.time - b.time);
}

/** 逐行 NFC 后 trim，以 LF 连接（末尾不追加换行），UTF-8 SHA-256 小写十六进制。 */
export async function lyricsFingerprint(lines: readonly LyricLine[]): Promise<string> {
  const texts = timingOriginals(lines).map(line => timingText(line.text));
  if (!texts.length || texts.length > maxTimingLines || texts.some(text => /[\r\n]/.test(text))) {
    throw new Error('缺少有效的原文时间轴，或歌词超出支持范围。');
  }
  const bytes = new TextEncoder().encode(texts.join('\n'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function exact(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function integer(value: unknown, exclusiveMax: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < exclusiveMax;
}

export function timingLabel(value: unknown, max = 40): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max && value === timingText(value)
    && /^[\p{L}\p{M}\p{N} ·・ー（）()「」『』_—–,，、。!！?？＆&'’…-]+$/u.test(value)
    && /[\p{L}\p{N}]/u.test(value) && !/\d{7}/u.test(value);
}

/** 文件读取方还须在解码前检查原始字节上限；此处校验正文及通过 IPC 传来的对象。 */
export function timingPackProblem(value: unknown): string | null {
  if (!exact(value, ['format', 'version', 'name', 'author', 'track', 'lines'])) return 'fields';
  if (value.format !== 'yorushika-lyric-timing' || value.version !== 1) return 'version';
  if (!timingLabel(value.name) || !timingLabel(value.author)) return 'label';
  const {track, lines} = value;
  if (!exact(track, ['title', 'artist', 'durationMs', 'lyricsFingerprint'])
    || !timingLabel(track.title, 120) || !timingLabel(track.artist, 100)
    || !integer(track.durationMs, maxTimingDurationMs + 1) || !track.durationMs
    || typeof track.lyricsFingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(track.lyricsFingerprint)) return 'track';
  if (!Array.isArray(lines) || !lines.length || lines.length > 1000) return 'lines';
  let lastLine = -1, lastMs = -1;
  for (const line of lines) {
    if (!exact(line, ['index', 'anchors']) || !integer(line.index, maxTimingLines) || line.index <= lastLine
      || !Array.isArray(line.anchors) || line.anchors.length < 1 || line.anchors.length > 3) return 'line';
    lastLine = line.index;
    let lastAt = -1;
    for (const point of line.anchors) {
      if (!exact(point, ['at', 'ms']) || !integer(point.at, maxTimingChars) || point.at <= lastAt
        || !integer(point.ms, track.durationMs) || point.ms <= lastMs) return 'anchor';
      lastAt = point.at;
      lastMs = point.ms;
    }
  }
  return new TextEncoder().encode(JSON.stringify(value)).length > maxTimingBytes ? 'size' : null;
}

export function validTimingPack(value: unknown): value is TimingPack {
  return timingPackProblem(value) === null;
}

