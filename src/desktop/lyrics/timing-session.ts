import type { LyricLine, Lyrics } from '../../shared/collection.js';
import {
  lyricsFingerprint, maxTimingBytes, maxTimingDurationMs, validTimingPack, type TimingPack, type TimingTrack,
} from '../../shared/lyric-timing-pack.js';
import type { Player } from '../playback/player.js';
import { interpolateTiming, matchTimingPack, safeTimingIdentity, timingRows, type TimingRow } from './timing-model.js';

export interface TimingSession {
  id: string;
  track: TimingTrack;
  rows: TimingRow[];
  media: HTMLMediaElement;
  key: string;
  saved?: TimingPack;
}

const needLyrics = '请先打开当前歌曲的播放页，载入带时间的原文歌词。';
let current: TimingSession | undefined;
let waiting: Promise<void> | undefined;
let problem = needLyrics;
let overlays = new WeakMap<LyricLine, number[]>();
let attached: Player | undefined;
let listeners: AbortController | undefined;

export function calibratedTimes(line: LyricLine): number[] | undefined {
  return line.words?.length ? undefined : overlays.get(line);
}

function activate(session: TimingSession, pack?: TimingPack) {
  const mapped = new WeakMap<LyricLine, number[]>();
  for (const {index, anchors} of pack?.lines ?? []) {
    const row = session.rows[index];
    const times = interpolateTiming(row, anchors);
    if (times) mapped.set(row.original, times);
  }
  session.saved = pack;
  overlays = mapped;
  window.dispatchEvent(new Event('lyric-calibration-changed'));
}

/** 播放器与歌词视图已有的就绪事件是唯一数据源；离开播放页后仍可在广场核对同一首歌。 */
export function bindTimingPlayer(player: Player) {
  if (attached === player) return;
  listeners?.abort();
  attached = player;
  const signal = (listeners = new AbortController()).signal;
  let source: {id: string; lyrics: Lyrics} | undefined;
  let revision = 0, duration = 0;
  const refresh = () => {
    const version = ++revision;
    const data = source, item = player.current, media = player.media;
    duration = Math.round(media.duration * 1000);
    const hadSaved = current?.saved;
    current = undefined;
    overlays = new WeakMap();
    waiting = undefined;
    problem = needLyrics;
    window.dispatchEvent(new Event('lyric-calibration-reset'));
    if (hadSaved) window.dispatchEvent(new Event('lyric-calibration-changed'));
    if (!item || !data || data.id !== item.id || !data.lyrics.tracks.original.length) return;
    if (!Number.isSafeInteger(duration) || duration < 1 || duration > maxTimingDurationMs) {
      problem = '暂时无法取得有效的歌曲时长，请等待音频载入。';
      return;
    }
    const durationMs = duration;
    waiting = (async () => {
      const identity = safeTimingIdentity(item);
      const fingerprint = await lyricsFingerprint(data.lyrics.tracks.original);
      if (version !== revision || signal.aborted || player.current?.id !== data.id) return;
      const track = {...identity, durationMs, lyricsFingerprint: fingerprint};
      // 存储键中的本机歌曲标识永远不进入时间包。
      const key = 'lyric-timing:v1:' + data.id + ':' + durationMs + ':' + fingerprint;
      const rows = timingRows(data.lyrics, durationMs);
      current = {id: data.id, key, rows, media, track};
      try {
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > maxTimingBytes) return;
        const pack: unknown = JSON.parse(raw);
        if (validTimingPack(pack) && !matchTimingPack(pack, track, rows)) activate(current, pack);
      } catch { /* 不信任损坏的本地副本，仍使用原始歌词。 */ }
    })().catch(error => {
      if (version === revision && !signal.aborted) problem = error instanceof Error ? error.message : needLyrics;
    });
  };
  window.addEventListener('playback-lyrics-ready', (event: Event) => {
    const detail = (event as CustomEvent<{id: string; lyrics: Lyrics}>).detail;
    if (detail?.id !== player.current?.id || !detail?.lyrics) return;
    source = detail;
    refresh();
  }, {signal});
  player.addEventListener('change', () => {
    if (!source) return;
    if (source.id !== player.current?.id) { source = undefined; refresh(); }
    else if (!Object.is(duration, Math.round(player.media.duration * 1000))) refresh();
  }, {signal});
  refresh();
}

function stillCurrent(session: TimingSession) {
  return session === current && attached?.current?.id === session.id && attached.media === session.media
    && Math.round(session.media.duration * 1000) === session.track.durationMs;
}

export async function timingSession(): Promise<TimingSession> {
  await waiting;
  if (!current || !stillCurrent(current)) throw new Error(problem);
  return current;
}

export function saveTiming(session: TimingSession, pack?: TimingPack): string | null {
  if (!stillCurrent(session)) {
    return '播放版本已变化，请重新打开校准。';
  }
  if (pack) {
    const issue = matchTimingPack(pack, session.track, session.rows);
    if (issue) return issue;
  }
  try {
    if (pack) localStorage.setItem(session.key, JSON.stringify(pack));
    else localStorage.removeItem(session.key);
  } catch { return '本地存储不可用，未更改原来的校准。'; }
  activate(session, pack);
  return null;
}

async function verify(pack: TimingPack, apply: boolean): Promise<string | null> {
  if (!validTimingPack(pack)) return '时间包格式无效。';
  try {
    const session = await timingSession();
    return apply ? saveTiming(session, pack) : matchTimingPack(pack, session.track, session.rows);
  } catch (error) { return error instanceof Error ? error.message : needLyrics; }
}

export const checkTimingPack = (pack: TimingPack) => verify(pack, false);
/** 仅由用户点击确认的入口调用，应用前重新核对曲目、时长、歌词和行内边界。 */
export const applyTimingPack = (pack: TimingPack) => verify(pack, true);

