import type { LyricLine, Lyrics } from '../../shared/collection.js';

export interface RoomGlyph { text: string; at?: number }
export interface RoomCue { start: number; end: number; text: string; glyphs: RoomGlyph[]; timed: boolean }

const letters = new Intl.Segmenter('ja', { granularity: 'grapheme' });
const words = new Intl.Segmenter('ja', { granularity: 'word' });
const graphemes = (text: string) => [...letters.segment(text)].map(({ segment }) => segment);

function knownTiming(line: LyricLine, glyphs: RoomGlyph[], offset: number) {
  if (!line.words?.length || line.time === null) return null;
  const events: { text: string; at: number }[] = [];
  let previous = -Infinity, tail = 0;
  for (const word of line.words) {
    if (typeof word.text !== 'string' || !Number.isFinite(word.start) || !Number.isFinite(word.duration) ||
        word.start < previous || word.start < line.time - .4 || word.duration < 0 || word.start > line.time + 120) return null;
    previous = word.start;
    const at = Math.max(0, word.start + offset);
    for (const ch of graphemes(word.text.normalize('NFC'))) {
      if (!ch.trim()) continue;
      events.push({ text: ch, at });
    }
    if (events.length > glyphs.length) return null;
    tail = Math.max(tail, word.start + word.duration + offset);
  }
  if (!events.length) return null;
  let index = 0;
  for (const glyph of glyphs) {
    if (!glyph.text.trim()) continue;
    const match = events[index++];
    if (!match || match.text !== glyph.text) return null;
  }
  if (index !== events.length) return null;
  index = 0;
  for (const glyph of glyphs) {
    glyph.at = glyph.text.trim() ? events[index++].at : events[Math.max(0, index - 1)].at;
  }
  return { first: events[0].at, tail: Math.max(tail, events.at(-1)!.at) };
}

export function roomCues(lyrics: Lyrics): RoomCue[] {
  const offset = Number.isFinite(lyrics.offset) ? lyrics.offset / 1000 : 0;
  const rows = lyrics.tracks.original
    .filter((row): row is LyricLine & { time: number } => row.time !== null && Number.isFinite(row.time) &&
      row.time >= 0 && typeof row.text === 'string' && row.text.trim().length > 0 && row.text.length <= 640)
    .slice(0, 2000).sort((a,b) => a.time-b.time);
  return rows.flatMap((line, i) => {
    const text = line.text.normalize('NFC').trim();
    const base = Math.max(0, line.time + offset);
    const glyphs: RoomGlyph[] = graphemes(text).map(text => ({ text }));
    const timing = knownTiming(line, glyphs, offset);
    const start = Math.min(base, timing?.first ?? base);
    const next = rows[i + 1];
    const explicit = typeof line.end === 'number' && Number.isFinite(line.end) && line.end + offset > start
      ? line.end + offset : null;
    // LRC without an end is held, never treated as a guessed character timeline.
    // A bounded hold lets long instrumental gaps stay clear.
    const end = Math.min(next ? Math.max(0, next.time + offset) : Infinity,
      explicit ?? (timing ? Math.max(start + .45, timing.tail + .6) : start + 7.5));
    return end > start ? [{ start, end, text, glyphs, timed: !!timing }] : [];
  });
}

export function roomCueAt(cues: readonly RoomCue[], time: number): RoomCue | undefined {
  let lo=0, hi=cues.length-1;
  while (lo<=hi) {
    const mid=(lo+hi)>>1;
    if (cues[mid].start<=time) lo=mid+1;
    else hi=mid-1;
  }
  return hi>=0 && time<cues[hi].end ? cues[hi] : undefined;
}

export type RoomLayout = { kind: 'vertical' | 'horizontal'; columns: RoomGlyph[][] };

export function roomLayout(input: readonly RoomGlyph[], capacity: number, preference:'auto'|'horizontal'='auto'): RoomLayout {
  const cap = Math.max(3, Math.min(30, Math.floor(capacity) || 3));
  const visible: RoomGlyph[] = [];
  const breaks = new Map<number, number>();
  let newline = false;
  for (const g of input) {
    if (/[\r\n]/u.test(g.text)) {
      breaks.set(visible.length, 0);
      newline = true;
      continue;
    }
    visible.push(g);
    if (/^[、，。！？…；：,.?!;:\s]+$/u.test(g.text)) breaks.set(visible.length, 1);
  }
  if (preference === 'horizontal') return { kind: 'horizontal', columns: [visible] };
  if (visible.length <= cap && !newline) return { kind: 'vertical', columns: [visible] };
  if (visible.length > cap*3) return { kind: 'horizontal', columns: [visible] };
  const text = visible.map(g=>g.text).join('');
  const positions = new Map<number, number>();
  let codeOffset = 0;
  visible.forEach((g, i) => { codeOffset += g.text.length; positions.set(codeOffset, i+1); });
  for (const segment of words.segment(text)) {
    const where = positions.get(segment.index + segment.segment.length);
    if (where && segment.isWordLike && !breaks.has(where)) breaks.set(where, 3);
  }
  const sites = [...breaks.keys()].filter(i=>i>0 && i<visible.length).sort((a,b)=>a-b);
  let best: number[] | undefined, score = Infinity;
  function consider(indices: number[]) {
    const points = [0, ...indices, visible.length];
    const sizes = points.slice(1).map((n,i)=>n-points[i]);
    if (sizes.some(n=>n>cap || n<2)) return;
    const average = visible.length/sizes.length;
    const imbalance = sizes.reduce((s,n)=>s+(n-average)**2,0)*.055;
    const cost = indices.reduce((s,n)=>s+(breaks.get(n) ?? 8),0) + imbalance + (sizes.length-2)*1.6;
    if (cost < score) { best=indices; score=cost; }
  }
  for (const [i,a] of sites.entries()) {
    consider([a]);
    for (const b of sites.slice(i+1)) consider([a,b]);
  }
  if (!best) return { kind: 'horizontal', columns: [visible] };
  const split=best as number[];
  return { kind: 'vertical', columns: [...split,visible.length].map((end,i)=>visible.slice(i ? split[i-1] : 0,end)) };
}

/** The real painted picture inside an object-fit:contain stage, excluding letterboxing. */
export function roomMediaRect(width: number, height: number, mediaWidth: number, mediaHeight: number) {
  if (!(width>0 && height>0) || !Number.isFinite(width) || !Number.isFinite(height)) return null;
  if (!(mediaWidth>0 && mediaHeight>0) || !Number.isFinite(mediaWidth) || !Number.isFinite(mediaHeight)) {
    return { x:0,y:0,width,height };
  }
  const scale=Math.min(width/mediaWidth,height/mediaHeight);
  const paintedWidth=Math.min(width,mediaWidth*scale), paintedHeight=Math.min(height,mediaHeight*scale);
  return { x:(width-paintedWidth)/2,y:(height-paintedHeight)/2,width:paintedWidth,height:paintedHeight };
}
export function roomFontPx(pictureWidth: number): number {
  return Math.max(16,Math.min(34,pictureWidth*.0225));
}

export function roomOpacity(now: number, start: number, reduced: boolean, window = .28): number {
  if (now < start) return 0;
  if (reduced) return 1;
  const p = Math.min(1, (now - start)/window);
  return p*p*(3-2*p);
}

/** Decorative timing, evaluated from song time so pause and seek are reproducible. */
export function roomColumnMotion(now: number, start: number, end: number, lastAt: number, reduced: boolean) {
  const status = now < start || now >= end ? 0 : 1;
  if (reduced || !status) return { opacity: status, scale: 1, wipe: 1, rule: status };
  const enter = roomOpacity(now, start, false, .31);
  const elapsed = Math.max(0, now-start);
  const ruleDuration = Math.max(.42,Math.min(1.6,lastAt-start+.32));
  const fill = roomOpacity(now,start,false,ruleDuration);
  const timeLeft = end-now;
  const wipe = roomOpacity(timeLeft,.07,false,.23);
  const ruleExit = roomOpacity(timeLeft,0,false,.16);
  return { opacity: Math.min(1,elapsed/.10), scale: 1.22-.22*enter, wipe, rule: fill*ruleExit };
}
