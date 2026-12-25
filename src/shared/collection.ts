export interface LyricCandidate { id:number; title:string; artist:string; album:string; duration:number; synced:boolean }
import type {MediaRecord} from './library';
export type LyricLanguage = 'original' | 'translation' | 'romaji';
export interface LyricWord { start: number; duration: number; text: string }
export interface LyricLine { time: number | null; end?: number; text: string; words?: LyricWord[] }
export interface Lyrics { offset: number; offsetSet?: boolean; tracks: Record<LyricLanguage, LyricLine[]> }
export interface Playlist { id: string; name: string; mediaIds: string[]; addedMediaIds:string[]; createdAt:string|null; cover:string; description:string; onlineTracks?:MediaRecord[] }
export type LyricProvider='netease'|'qq';
export interface PlatformCandidate {id:string;title:string;artist:string;album:string;cover:string;aliases?:string[]}
export interface CatalogAssignment {mediaId:string;releaseId:string;track:string}
export interface CatalogVideo {releaseId:string;track:string;videoId:string}
export interface ChorusRange {start:number;end:number}
export interface CollectionApi {
 likedTracks?():Promise<MediaRecord[]>;
 setLikedTrack?(track:MediaRecord,liked:boolean):Promise<MediaRecord[]>;
 /** 平台元信息区间，单位秒；无数据/本地曲目返回空数组。 */
 chorus?(id:string):Promise<ChorusRange[]>;
 autoMetadata(id:string):Promise<{matched:boolean;lyrics:boolean;cover:boolean}>;
 catalogVideos():Promise<CatalogVideo[]>;
 addCatalogVideo(release:string,track:string,video:string):Promise<CatalogVideo[]>;
 removeCatalogVideo(release:string,track:string,video:string):Promise<CatalogVideo[]>;
 catalogAssignments():Promise<CatalogAssignment[]>;
 assignCatalog(mediaId:string,releaseId:string,track:string):Promise<CatalogAssignment[]>;
 unassignCatalog(mediaId:string):Promise<CatalogAssignment[]>;
 audioForVideo(videoId:string):Promise<string|null>;
 videos(audioId:string):Promise<string[]>;
 linkVideo(audioId:string,videoId:string):Promise<void>;
 replaceVideoLink(audioId:string,oldVideoId:string,newVideoId:string):Promise<string[]>;
 unlinkVideo(audioId:string,videoId:string):Promise<void>;
 cover(mediaId:string):Promise<string>;
 setCover(mediaId:string,url:string):Promise<void>;
 searchPlatformLyrics(provider:LyricProvider,title:string,artist:string,page?:number):Promise<PlatformCandidate[]>;
 applyPlatformLyrics(provider:LyricProvider,mediaId:string,remoteId:string):Promise<Lyrics>;
 searchLyrics(title:string,artist:string):Promise<LyricCandidate[]>;
 applyOnlineLyrics(mediaId:string,candidateId:number):Promise<Lyrics>;
 renamePlaylist(id:string,name:string):Promise<Playlist[]>;
 setPlaylistDescription(id:string,description:string):Promise<Playlist[]>;
 setPlaylistCover(id:string,cover:string):Promise<Playlist[]>;
 playlists(): Promise<Playlist[]>;
 createPlaylist(name: string): Promise<Playlist[]>;
 importPlaylist(name:string,description:string,entries:Array<{localId:string}|{track:MediaRecord}>):Promise<Playlist[]>;
 deletePlaylist?(id: string): Promise<Playlist[]>;
 addToPlaylist(id: string, mediaIds: string[]): Promise<Playlist[]>;
 addOnlineToPlaylist(id:string, track:MediaRecord):Promise<Playlist[]>;
 addOnlineBatchToPlaylist?(id:string, tracks:MediaRecord[]):Promise<Playlist[]>;
 removeFromPlaylist(id: string, mediaIds: string[]): Promise<Playlist[]>;
 reorderPlaylist(id:string,mediaIds:string[]):Promise<Playlist[]>;
 lyrics(id: string): Promise<Lyrics>;
 importLyrics(id: string, language: LyricLanguage): Promise<Lyrics>;
 exportLyrics?(content: string, suggestedName: string): Promise<boolean>;
 setOffset(id: string, offset: number): Promise<void>;
}
/** 将 mm:ss.xx 形式的时间戳转为秒；无效格式返回 null。 */
function parseStampSeconds(min: string, sec: string): number | null {
  const s = Number(sec.replace(':', '.'));
  return Number.isFinite(s) && s < 60 ? Number(min) * 60 + s : null;
}

/** 解析单行毫秒级逐字格式：支持网易云 YRC、QQ QRC、酷狗 KRC 明文。 */
function parseMsWordTimedLine(raw: string, offsetSec: number): LyricLine | null {
  const head = raw.match(/^\[(\d+),(\d+)\](.*)$/);
  if (!head) return null;
  const lineStartMs = Number(head[1]);
  const lineDurMs = Number(head[2]);
  const body = head[3];
  const words: LyricWord[] = [];

  // 1. 网易云 YRC: (startMs,durMs,0)字
  if (/^\(\d+,\d+(?:,\d+)?\)/.test(body)) {
    const tokenRe = /\((\d+),(\d+)(?:,\d+)?\)([^()]*)/g;
    for (const m of body.matchAll(tokenRe)) {
      if (!m[3]) continue;
      words.push({
        start: Math.max(0, Number(m[1]) / 1000 + offsetSec),
        duration: Math.max(0, Number(m[2]) / 1000),
        text: m[3],
      });
    }
  } else if (/^<\d+,\d+,\d+>/.test(body)) {
    // 2. 酷狗 KRC 明文: <offsetMs,durMs,0>字（时间相对行起始偏移）
    const tokenRe = /<(\d+),(\d+),\d+>([^<]*)/g;
    for (const m of body.matchAll(tokenRe)) {
      if (!m[3]) continue;
      words.push({
        start: Math.max(0, (lineStartMs + Number(m[1])) / 1000 + offsetSec),
        duration: Math.max(0, Number(m[2]) / 1000),
        text: m[3],
      });
    }
  } else if (/\(\d+,\d+\)/.test(body)) {
    // 3. QQ 音乐 QRC: 字(startMs,durMs)
    const tokenRe = /([^()]+)\((\d+),(\d+)\)/g;
    for (const m of body.matchAll(tokenRe)) {
      if (!m[1]) continue;
      words.push({
        start: Math.max(0, Number(m[2]) / 1000 + offsetSec),
        duration: Math.max(0, Number(m[3]) / 1000),
        text: m[1],
      });
    }
  }

  const text = (words.length ? words.map(w => w.text).join('') : body).trim();
  if (!text) return null;
  const time = Math.max(0, lineStartMs / 1000 + offsetSec);
  const end = Math.max(time, (lineStartMs + lineDurMs) / 1000 + offsetSec);
  return words.length ? { time, end, text, words } : { time, end, text };
}

/** 解析 Enhanced LRC 行内逐字标签：<mm:ss.xx>字... */
function parseEnhancedLrcWords(content: string, lineStart: number, offsetSec: number): { text: string; end?: number; words?: LyricWord[] } {
  const tagRe = /<(\d+):(\d{1,2}(?:[.:]\d{1,3})?)>([^<]*)/g;
  const matches = [...content.matchAll(tagRe)];
  if (!matches.length) return { text: content };
  const rawWords: Array<{ start: number; text: string }> = [];
  for (const m of matches) {
    const t = parseStampSeconds(m[1], m[2]);
    if (t === null || !m[3]) continue;
    rawWords.push({ start: Math.max(0, t + offsetSec), text: m[3] });
  }
  if (!rawWords.length) return { text: content.replace(/<\d+:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim() };
  const words: LyricWord[] = rawWords.map((w, i) => {
    const nextStart = rawWords[i + 1]?.start ?? Math.max(w.start + 0.35, lineStart + 0.35);
    return { start: w.start, duration: Math.max(0.05, nextStart - w.start), text: w.text };
  });
  const last = words[words.length - 1];
  return {
    text: words.map(w => w.text).join('').trim(),
    end: last.start + last.duration,
    words,
  };
}

/** 统一解析多平台歌词：支持标准 LRC、Enhanced LRC、网易云 YRC、QQ QRC、酷狗 KRC 明文。 */
export function parseLyrics(text: string): LyricLine[] {
  const offset = Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1] ?? 0) / 1000;
  const result: LyricLine[] = [];
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    // 忽略网易云 YRC 顶部的 JSON 制作人员元数据行（如 {"t":0,"c":[...]}）
    if (trimmed.startsWith('{') && trimmed.endsWith('}') && /"c"\s*:\s*\[/.test(trimmed)) continue;
    const msLine = parseMsWordTimedLine(trimmed, offset);
    if (msLine) {
      result.push(msLine);
      continue;
    }
    const stamps = [...raw.matchAll(/\[(\d+):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    const content = raw.replace(/\[[^\]]*\]/g, '').trim();
    if (!content) continue;
    if (!stamps.length) {
      result.push({ time: null, text: content });
      continue;
    }
    for (const stamp of stamps) {
      const seconds = parseStampSeconds(stamp[1], stamp[2]);
      if (seconds === null) continue;
      const lineTime = Math.max(0, seconds + offset);
      const enhanced = parseEnhancedLrcWords(content, lineTime, offset);
      if (!enhanced.text) continue;
      result.push(
        enhanced.words
          ? { time: lineTime, end: enhanced.end, text: enhanced.text, words: enhanced.words }
          : { time: lineTime, text: enhanced.text },
      );
    }
  }
  return result.sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
}

/** 将微调后的歌词轨道格式化为标准 LRC 文本（已把全局 offset 合并进每行绝对时间，他人导入即准）。 */
export function formatLyricsLrc(lyrics: Lyrics, title = ''): string {
  const offsetSec = (lyrics.offset || 0) / 1000;
  const header = title.trim() ? `[ti:${title.trim().replace(/[\r\n\]]+/g, ' ')}]\n` : '';
  const fmt = (sec: number) => {
    const safe = Math.max(0, sec);
    const m = Math.floor(safe / 60);
    const s = safe - m * 60;
    return `[${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}]`;
  };
  const lines = lyrics.tracks.original
    .filter(line => line.text.trim().length > 0)
    .map(line => (line.time === null ? line.text.trim() : `${fmt(line.time + offsetSec)}${line.text.trim()}`));
  return header + lines.join('\n') + (lines.length ? '\n' : '');
}
