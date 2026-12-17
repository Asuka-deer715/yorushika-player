import type { LyricLine, Lyrics } from '../../shared/collection.js';
import { isInstrumentalPlaceholder } from '../../shared/instrumental-lyrics.js';
import { localizeLyricTranslation, t } from '../localization/i18n.js';
import { applyLineOffsets } from '../lyrics/lyric-line-offsets.js';
import { playbackLyricRows, type PlaybackLyricRow } from '../lyrics/lyric-row-alignment.js';
import { loadPlaybackLyrics } from '../lyrics/playback-lyrics.js';
import { renderPlaybackFurigana } from '../lyrics/playback-furigana.js';
import { toubouPresentationFor } from '../playback/toubou-presentation.js';
import type { HomeViewDeps } from './home-view.js';

export function homeLyricIndex(rows: readonly {time: number}[], position: number, offsetMs: number): number {
  if (!Number.isFinite(position)) return -1;
  const adjusted = position - (Number.isFinite(offsetMs) ? offsetMs : 0) / 1000;
  let lo = 0, hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid].time <= adjusted) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

// Some lyric providers return a timed recording notice instead of a lyric.
export function homeInstrumentalLyrics(lines: LyricLine[]): boolean {
  const content = lines.filter(line => line.text.trim());
  if (isInstrumentalPlaceholder(content)) return true;
  if (content.length !== 1) return false;
  const normalized = content[0].text.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '');
  return /^此歌曲(?:为|為)(?:没有填词的|沒有填詞的)(?:纯音乐|純音樂)(?:请|請)您(?:欣赏|欣賞)$/u.test(normalized);
}

/** Home subscribes to the real playback clock. This view has no seek, source
 * choice, or provider of its own; it is independent of the turntable preview. */
export function mountTousakuHomeLyrics(
  host: HTMLElement, deps: HomeViewDeps, signal: AbortSignal,
) {
  const player = deps.playback;
  if (!player) { host.hidden = true; return; }
  host.setAttribute('aria-label', t('同步歌词'));
  const node = (tag: 'p' | 'div' | 'small', classes: string) => {
    const el = document.createElement(tag); el.className = classes; return el;
  };
  const heading = node('div', 'tb-lyric-song');
  const name = node('p', 'tb-lyric-track');
  const state = node('small', 'tb-lyric-state');
  heading.append(name, state);
  const body = node('div', 'tb-lyric-lines');
  host.append(heading, body);
  let id = '', generation = 0;
  let rows: PlaybackLyricRow[] = [];
  let lyrics: Lyrics | undefined;
  let pending = false;
  let index: number | undefined;
  let displayState = '';
  const currentAudio = () => document.body.classList.contains('bilibili-playing') ? null
    : player.current?.kind === 'audio' ? player.current : null;
  const placeholder = (key: string, caption: string) => {
    if (displayState === key) return;
    displayState = key;
    index = undefined;
    const note = node('p', 'tb-lyric-note');
    note.textContent = t(caption);
    body.replaceChildren(note);
  };

  const paint = () => {
    if (host.hidden) return;
    if (!rows.length) {
      placeholder(pending ? 'pending' : 'none', pending ? '正在读取歌词…' : '暂无同步歌词');
      return;
    }
    const next = homeLyricIndex(rows, player.media.readyState >= 1 ? player.media.currentTime : 0, lyrics?.offset ?? 0);
    if (next === index && displayState === 'lines') return;
    const animate = displayState === 'lines' && index !== undefined && next >= 0 && next !== index
      && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    index = next;
    displayState = 'lines';
    const activeRow = rows[next];
    const active = node('p', 'tb-lyric-current');
    if (activeRow) {
      active.setAttribute('aria-current', 'true');
      const showFurigana = localStorage.getItem('lyrics-furigana') !== 'false';
      for (const entry of activeRow.tracks.original) {
        const piece = document.createElement('span');
        piece.className = 'tb-lyric-piece';
        renderPlaybackFurigana(piece, entry.text, showFurigana);
        active.append(piece);
      }
    } else {
      active.textContent = t('等待歌词开始');
      active.classList.add('tb-lyric-preamble');
    }
    const currentWrap = node('div', 'tb-lyric-current-wrap');
    currentWrap.append(active);
    const translation = activeRow?.tracks.translation.map(line => line.text).join('　');
    if (translation) {
      const sub = node('small', 'tb-lyric-translation');
      sub.textContent = translation;
      currentWrap.append(sub);
    }
    body.replaceChildren(currentWrap);
    if (animate) currentWrap.animate(
      [{opacity: .65, transform: 'translateY(3px)'}, {opacity: 1, transform: 'none'}],
      {duration: 240, easing: 'ease-out'},
    );
  };
  const compile = () => {
    rows = [];
    if (lyrics && !homeInstrumentalLyrics(lyrics.tracks.original)) {
      const tracks = applyLineOffsets(id, lyrics.tracks);
      const translation = localStorage.getItem('lyrics-translation') === 'true';
      rows = playbackLyricRows({
        ...tracks,
        original: tracks.original.filter(line => line.text.trim()),
        translation: tracks.translation.map(line => ({...line, text: localizeLyricTranslation(line.text)})),
      }, translation ? ['original', 'translation'] : ['original'])
        .filter(row => !row.secondary && row.tracks.original.length);
    }
    index = undefined;
    displayState = '';
    paint();
  };
  const load = (refresh = false) => {
    const item = currentAudio();
    // A paused/restored track still has a real playhead. An exhibit alone does not.
    host.hidden = !item;
    if (!item) {
      if (id) { id = ''; lyrics = undefined; rows = []; generation++; body.replaceChildren(); }
      return;
    }
    const title = deps.displayName(item.name);
    if (name.textContent !== title) name.textContent = title;
    const label = t(player.media.paused || player.media.ended ? '已暂停' : '正在播放');
    if (state.textContent !== label) state.textContent = label;
    if (!refresh && item.id === id) { paint(); return; }
    const changed = item.id !== id;
    id = item.id;
    const ticket = ++generation;
    pending = true;
    if (changed) { lyrics = undefined; rows = []; index = undefined; displayState = ''; }
    if (toubouPresentationFor(item).instrumental) {
      pending = false; lyrics = undefined; compile(); return;
    }
    paint();
    void loadPlaybackLyrics(deps.collection, item.id, item.name).then(result => {
      if (signal.aborted || ticket !== generation || currentAudio()?.id !== item.id) return;
      pending = false; lyrics = result.lyrics; compile();
    }).catch(() => {
      if (signal.aborted || ticket !== generation || currentAudio()?.id !== item.id) return;
      pending = false; compile();
    });
  };
  player.addEventListener('change', () => load(), { signal });
  for (const event of ['timeupdate', 'seeked', 'loadedmetadata', 'playing', 'ended']) {
    // The same Player owns audio and video. Listen to the stable clock of its
    // active audio once it becomes available rather than the previous video.
    const media = 'audio' in player ? player.audio : player.media;
    if (media instanceof HTMLMediaElement) media.addEventListener(event, () => load(), { signal });
  }
  for (const event of ['lyrics-updated', 'lyrics-offset-changed']) {
    window.addEventListener(event, () => load(true), { signal });
  }
  window.addEventListener('lyric-calibration-changed', compile, { signal });
  window.addEventListener('playback-lyrics-ready', event => {
    // The main player broadcasts this after single-line changes. Its data is
    // already presentation-shifted, so refresh from source instead of applying offsets twice.
    if ((event as CustomEvent<{id: string}>).detail?.id === id && id) void load(true);
  }, { signal });
  load();
}