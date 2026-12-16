import type { Lyrics, LyricLine } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import {
  maxTimingChars, timingLabel, timingOriginals, timingText, validTimingPack,
  type TimingAnchor, type TimingPack, type TimingTrack,
} from '../../shared/lyric-timing-pack.js';

export interface TimingRow {
  original: LyricLine;
  text: string;
  start: number;
  end: number;
  index: number;
}

export function timingIdentity(item: MediaRecord) {
  const name = item.name.split(/[\\/]/).at(-1)!.replace(/\.(?:mp3|flac|wav|aac|m4a|ogg|opus|mp4|webm|mkv)$/i, '');
  const split = name.indexOf(' - ');
  const title = timingText(item.routing?.title || (split > 0 ? name.slice(split + 3) : name));
  const artist = timingText(item.routing?.artist || (split > 0 ? name.slice(0, split) : '未知歌手'));
  return {title, artist};
}

/** 取当前实际显示的行边界：单句偏移已在 tracks 内，全局偏移只加一次。 */
export function timingRows(lyrics: Lyrics, durationMs: number): TimingRow[] {
  const lines = timingOriginals(lyrics.tracks.original);
  const stamp = (seconds: number) => Math.max(0, Math.round(seconds * 1000 + lyrics.offset));
  return lines.map((line, index) => {
    const start = stamp(line.time);
    const next = lines[index + 1];
    const end = Math.min(durationMs, next ? stamp(next.time) : durationMs,
      line.end !== undefined && Number.isFinite(line.end) ? stamp(line.end) : durationMs);
    return {original: line, text: timingText(line.text), index, start, end};
  });
}

export function rowProblem(row: TimingRow | undefined): string | null {
  if (!row) return '当前歌词中没有这一行。';
  if (row.original.words?.length) return '本句已有原生逐字时间，保留原轴。';
  if (row.end <= row.start || !Number.isFinite(row.start + row.end)) return '本句没有可用的时间区间。';
  if ([...row.text].length > maxTimingChars) return '本句过长，暂不支持校准。';
  return null;
}

export function anchorProblem(row: TimingRow, anchors: readonly TimingAnchor[]): string | null {
  const issue = rowProblem(row);
  if (issue) return issue;
  if (anchors.length > 3) return '每句最多 3 个点，请先移除一个。';
  const length = [...row.text].length;
  let at = -1, ms = -1;
  for (const anchor of anchors) {
    if (!Number.isSafeInteger(anchor.at) || anchor.at <= at || anchor.at >= length) return '落点超出了原文字数或顺序不正确。';
    if (!Number.isSafeInteger(anchor.ms) || anchor.ms < row.start || anchor.ms >= row.end
      || (anchor.at > 0 && anchor.ms === row.start)) return '当前时间不在本句内，请回听这句后再打点。';
    if (anchor.ms <= ms) return '后面的字要晚于前面的字，请重新打点。';
    at = anchor.at;
    ms = anchor.ms;
  }
  return null;
}

/** 返回绝对媒体秒数；用户标记的点原样保留，其余各段独立插值，不写回原始 words。 */
export function interpolateTiming(row: TimingRow, anchors: readonly TimingAnchor[]): number[] | undefined {
  if (!anchors.length || anchorProblem(row, anchors)) return undefined;
  const length = [...row.text].length;
  const points = anchors[0].at === 0 ? [...anchors] : [{at: 0, ms: row.start}, ...anchors];
  points.push({at: length, ms: row.end});
  const seconds: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (let at = a.at; at < b.at; at++) {
      seconds.push((a.ms + (b.ms - a.ms) * (at - a.at) / (b.at - a.at)) / 1000);
    }
  }
  return seconds;
}

export function matchTimingPack(pack: TimingPack, track: TimingTrack, rows: readonly TimingRow[]): string | null {
  if (!validTimingPack(pack)) return '时间包格式无效。';
  if (pack.track.title !== track.title || pack.track.artist !== track.artist) return '歌曲或歌手与当前播放版本不符。';
  if (pack.track.durationMs !== track.durationMs) return '歌曲时长不一致，请核对版本。';
  if (pack.track.lyricsFingerprint !== track.lyricsFingerprint) return '原文歌词指纹不同，请切换到对应歌词版本。';
  for (const line of pack.lines) {
    const row = rows[line.index];
    if (!row) return '校准行超出了当前原文范围。';
    const issue = anchorProblem(row, line.anchors);
    if (issue) return '第 ' + (line.index + 1) + ' 句：' + issue;
  }
  return null;
}

export function safeTimingIdentity(item: MediaRecord) {
  const identity = timingIdentity(item);
  if (!timingLabel(identity.title, 120) || !timingLabel(identity.artist, 100)) {
    throw new Error('歌名或歌手含不支持的符号，请核对曲目信息。');
  }
  return identity;
}

