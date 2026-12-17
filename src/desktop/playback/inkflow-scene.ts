import { inkflowMore } from './inkflow-tools.js';
import {relativeInkTop,inkCamera,inkBandColumns,inkActiveIndex,shouldShowInkFinale} from './inkflow-layout.js';
import { bindBorrowedTitle, borrowedTitleTimes } from './inkflow-borrowed-title.js';
import { InkflowWashLayer } from './inkflow-wash.js';
import { BpmEstimator } from './bpm-estimator.js';
import type { SharedAudioAnalysis } from './shared-audio-analysis.js';
import type { Player } from './player.js';
import type { Lyrics, LyricLine, LyricWord } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';
import { bindTimingPlayer, calibratedTimes } from '../lyrics/timing-session.js';
import { openCurrentLyricSearch } from '../lyrics/current-lyric-search.js';
import { openTimingCalibration } from '../lyrics/timing-calibration.js';
import { timingText } from '../../shared/lyric-timing-pack.js';

/** 夜鹿高频意象字库：优先在这些字落笔时绽放水彩墨团 */
const FOCAL_KANJI = new Set([...'花春風雲雨海夏夜月空星雪火心声夢恋嘘忘逃影光燈灯詩歌君僕青藍白黒涙傷命']);

/** 每排从右向左容纳的列数，填满一排后开启下一排并平滑向下滑动 */
const COLS_PER_BAND = 5;
/** 模仿《被生命厌恶着》MV 的自然错落纵坐标（px），打破死板齐平 */
const STAGGER_OFFSETS = [0, 52, 18, 68, 30];

interface TimedVerse {
  index: number;
  time: number;
  actual: number;
  end?: number;
  duration: number;
  jp: string;
  zh: string;
  romaji: string;
  /** 若歌词自带逐字时间轴，按 jp 字符顺序展开的每个字起唱时间（秒，已叠加 offset） */
  charTimes?: number[];
  calibrated?: boolean;
  focalIndex: number;
  drip: boolean;
}

interface RenderedCol {
  verse: TimedVerse;
  bandIndex: number;
  baseStagger: number;
  unit: HTMLElement;
  col: HTMLElement;
  cells: HTMLElement[];
  revealed: number;
  started: boolean;
  finished: boolean;
}

let opened = false;

function ensureInkBleedFilter(): void {
  if (document.getElementById('inkflow-bleed-filter')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'inkflow-bleed-filter';
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;overflow:hidden';
  svg.innerHTML = `<defs>
    <filter id="inkflow-bleed" x="-24%" y="-24%" width="148%" height="148%">
      <feTurbulence type="fractalNoise" baseFrequency="0.058" numOctaves="4" seed="11" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="6.5" xChannelSelector="R" yChannelSelector="G" result="torn"/>
      <feGaussianBlur in="torn" stdDeviation="0.55"/>
    </filter>
    <linearGradient id="inkflow-wash-outer" x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.46"/>
      <stop offset="55%" stop-color="var(--accent)" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.44"/>
    </linearGradient>
    <linearGradient id="inkflow-wash-inner" x1="35%" y1="0%" x2="55%" y2="100%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.68"/>
      <stop offset="52%" stop-color="var(--accent)" stop-opacity="0.46"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.18"/>
    </linearGradient>
    <linearGradient id="inkflow-wash-tail" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.56"/>
      <stop offset="58%" stop-color="var(--accent)" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.08"/>
    </linearGradient>
  </defs>`;
  document.body.append(svg);
}

function pickFocalIndex(text: string): number {
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) if (FOCAL_KANJI.has(chars[i])) return i;
  for (let i = 0; i < chars.length; i++) if (/[\u4e00-\u9fff]/.test(chars[i])) return i;
  return chars.length > 2 ? 1 : -1;
}

/** 清洗展示歌名（去掉常见歌手前缀） */
function cleanSongTitle(raw: string): string {
  const split = raw.indexOf(' - ');
  const base = split > 0 ? raw.slice(split + 3) : raw;
  return base.replace(/\.[^.]+$/, '').trim() || raw;
}

/** 将逐字时间轴 words 展开为与 [...jp] 一一对应的每字起唱时间（秒）。 */
function expandWordCharTimes(words: LyricWord[] | undefined, jp: string, offsetSec: number): number[] | undefined {
  if (!words?.length) return undefined;
  const times: number[] = [];
  for (const w of words) {
    const chars = [...w.text];
    if (!chars.length) continue;
    const step = chars.length > 1 ? w.duration / chars.length : 0;
    for (let i = 0; i < chars.length; i++) {
      times.push(Math.max(0, w.start + step * i + offsetSec));
    }
  }
  const expected = [...jp].length;
  if (!times.length || !expected) return undefined;
  // 若首尾 trim 导致长度略有差异，做安全对齐
  if (times.length > expected) return times.slice(0, expected);
  while (times.length < expected) times.push(times[times.length - 1]);
  return times;
}

const inkWeight = (ch: string) => /^[、。，,！？!?…\s　]$/.test(ch) ? 1.65 : 1;

// 行级歌词沿用长卷的落笔节奏，标点换气也计入字前时长。
function estimateInkTime(verse: TimedVerse, index: number): number {
  const weights = [...verse.jp].map(inkWeight);
  const sum = (a: number, b: number) => a + b;
  return verse.actual + computeWriteSpan(verse) * weights.slice(0, index).reduce(sum, 0) / weights.reduce(sum, 0);
}

/** 计算单句落笔耗时（秒）：优先使用歌词真实结束时间，缺失时贴合句间时长并兼顾标点换气，避免长句抢跑。 */
function computeWriteSpan(verse: Pick<TimedVerse, 'jp' | 'actual' | 'end' | 'duration'>): number {
  if (verse.end !== undefined && verse.end > verse.actual) {
    return Math.max(0.25, verse.end - verse.actual);
  }
  const chars = [...verse.jp];
  if (!chars.length) return 0.65;
  const totalWeight = chars.reduce((sum, ch) => sum + inkWeight(ch), 0);
  return Math.max(0.65, Math.min(verse.duration * 0.86, totalWeight * 0.34));
}

/** 计算当前播放时刻已落笔字数：优先严格按逐字时间轴对轴（唱到哪字写哪字、停声即收笔），无逐字轴时退回贴合节奏估算。 */
function computeRevealedCount(verse: TimedVerse, now: number, reduced: boolean): number {
  const chars = [...verse.jp];
  const total = chars.length;
  if (!total || reduced) return total;
  if (verse.charTimes?.length) {
    if (verse.end !== undefined && now >= verse.end) return total;
    let count = 0;
    for (let i = 0; i < total; i++) {
      if (now >= verse.charTimes[i]) count = i + 1;
      else break;
    }
    return verse.calibrated ? count : Math.max(1, count);
  }
  const elapsed = Math.max(0, now - verse.actual);
  const weights = chars.map(inkWeight);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const writeSpan = computeWriteSpan(verse);
  const progress = elapsed / writeSpan;
  if (progress >= 1) return total;
  let acc = 0;
  for (let i = 0; i < total; i++) {
    acc += weights[i] / totalWeight;
    if (progress < acc) return Math.max(1, i + 1);
  }
  return total;
}

function buildTimedVerses(data: Lyrics): TimedVerse[] {
  const originals = data.tracks.original
    .filter((line): line is LyricLine & { time: number } => line.time !== null && line.text.trim().length > 0)
    .sort((a, b) => a.time - b.time);

  const translations = data.tracks.translation.filter(
    (line): line is LyricLine & { time: number } => line.time !== null && line.text.trim().length > 0,
  );
  const romajis = data.tracks.romaji.filter(
    (line): line is LyricLine & { time: number } => line.time !== null && line.text.trim().length > 0,
  );

  const offsetSec = data.offset / 1000;
  return originals.map((line, index) => {
    const next = originals[index + 1];
    const actual = Math.max(0, line.time + offsetSec);
    const end = line.end !== undefined ? Math.max(actual, line.end + offsetSec) : undefined;
    const nextActual = next ? Math.max(actual + 1.2, next.time + offsetSec) : actual + 5.0;
    const zh = translations.find(item => Math.abs(item.time - line.time) < 0.35)?.text.trim() ?? '';
    const romaji = romajis.find(item => Math.abs(item.time - line.time) < 0.35)?.text.trim() ?? '';
    const adjusted = calibratedTimes(line);
    const jp = adjusted ? timingText(line.text) : line.text.trim();
    const charTimes = adjusted ?? expandWordCharTimes(line.words, jp, offsetSec);
    return {
      index,
      time: line.time,
      actual,
      end,
      duration: end !== undefined ? Math.max(0.3, end - actual) : Math.max(1.3, Math.min(9.5, nextActual - actual)),
      jp,
      zh,
      romaji,
      charTimes,
      calibrated: !!adjusted,
      focalIndex: pickFocalIndex(jp),
      drip: index % 2 === 0,
    };
  });
}

/**
 * 挂载全幅「原稿墨流」沉浸长卷场景：
 * - 与「窗边聆听（电车）」同级，由播放页右上角模式切换钮统一触发；
 * - 融合书法方格逐字手写 + 焦点水彩墨团 + 重力墨滴 + 《被生命厌恶着》满屏错落排布与填满后持续向下滑动的长卷文字流；
 * - 中文字号放大且与日文同步出现，支持小号罗马音与方格线一键切换。
 */
export function mountInkflowScene(
  host: HTMLElement,
  player: Player,
  getLyrics: () => Lyrics,
  audioAnalysis?: SharedAudioAnalysis,
): () => void {
  bindTimingPlayer(player);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'inkflow-scene-toggle quiet';
  button.textContent = t('原稿墨流');
  button.setAttribute('aria-pressed', 'false');
  host.append(button);

  let scene: HTMLElement | null = null;
  let closeTools: (()=>void) | undefined;
  let rafId = 0;
  let verses: TimedVerse[] = [];
  let renderedCols: RenderedCol[] = [];
  let bandEls: HTMLElement[] = [];
  let scrollWall: HTMLElement | null = null;
  let viewportEl: HTMLElement | null = null;
  let finaleEl: HTMLElement | null = null;
  let finaleActive = false;
  const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let syncTitle: ReturnType<typeof bindBorrowedTitle> | undefined;
  let washLayer: InkflowWashLayer | null = null;
  const bpmEstimator = new BpmEstimator();
  let unsubscribeAudio: (() => void) | null = null;
  let cachedAvoidX: number | undefined;
  let resumeBtn: HTMLButtonElement | null = null;
  let activeIndex = -1;
  let currentTranslateY = 0;
  let targetTranslateY = 0;
  let lastTime=NaN,lastTrackId='',canvasWidth=0,colsPerBand=COLS_PER_BAND;
  let showGrid = localStorage.getItem('inkflow-show-grid') !== 'false';
  let showWash = localStorage.getItem('inkflow-show-wash') !== 'false';
  // 手动拖拽/滚轮自由浏览长卷状态：无操作 4.5 秒后自动平滑回到当前播放进度
  const MANUAL_IDLE_MS = 4500;
  let manualBrowseUntil = 0;
  let isDragging = false;
  let dragMoved = false;
  let dragStartY = 0;
  let dragStartScrollY = 0;
  let suppressNextClick = false;
  let detachBrowse: (() => void) | null = null;

  const clampScrollY = (y: number): number => {
    const wallH = scrollWall?.scrollHeight ?? 0;
    const viewH = viewportEl?.clientHeight ?? 620;
    const maxScroll = Math.max(0, wallH - viewH + 160);
    return Math.max(0, Math.min(maxScroll, y));
  };

  const enterManualBrowse = () => {
    manualBrowseUntil = Date.now() + MANUAL_IDLE_MS;
    if (resumeBtn) resumeBtn.hidden = false;
  };

  const exitManualBrowse = () => {
    manualBrowseUntil = 0;
    isDragging = false;
    viewportEl?.classList.remove('is-dragging');
    if (resumeBtn) resumeBtn.hidden = true;
  };

  const close = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    closeTools?.();
    closeTools = undefined;
    detachBrowse?.();
    detachBrowse = null;
    unsubscribeAudio?.();
    unsubscribeAudio = null;
    window.removeEventListener('playback-lyrics-ready', onLyricsReady);
    window.removeEventListener('lyric-calibration-changed', onLyricsReady);
    washLayer?.destroy();
    washLayer = null;
    scene?.remove();
    scene = null;
    scrollWall = null;
    viewportEl = null;
    finaleEl = null;
    syncTitle = undefined;
    finaleActive = false;
    resumeBtn = null;
    renderedCols = [];
    bandEls = [];
    activeIndex = -1;
    manualBrowseUntil = 0;
    isDragging = false;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = t('原稿墨流');
  };

  const rebuildCanvas = () => {
    if (!scene || !scrollWall) return;
    const data = getLyrics();
    verses = buildTimedVerses(data);
    lastTime=NaN;lastTrackId=player.current?.id??'';
    const cleanTitle = cleanSongTitle(player.current?.name ?? '');
    const trackKey = player.current?.id ?? cleanTitle;
    washLayer?.setTrack(trackKey, cleanTitle);
    washLayer?.setBpm(bpmEstimator.setTrack(trackKey));
    cachedAvoidX = undefined;
    const coverImg = document.querySelector<HTMLImageElement>('#visual img, .mini-art img');
    washLayer?.setCoverImage(coverImg);
    const title=scene.querySelector('.inkflow-title-pillar span');if(title)title.textContent=cleanTitle;
    // 同步重建尾声横排大字标题（切歌/重载歌词时重置结算态）
    finaleActive = false;
    scene.classList.remove('is-finale');
    if (finaleEl) {
      const finaleTitle = finaleEl.querySelector('.inkflow-finale-title');
      if (finaleTitle) {
        finaleTitle.replaceChildren();
        const chars = [...cleanTitle];
        finaleTitle.classList.toggle('is-long', chars.length > 11);
        const focalIdx = pickFocalIndex(cleanTitle);
        chars.forEach((ch, ci) => {
          const span = document.createElement('span');
          span.className = 'inkflow-finale-char' + (ci === focalIdx ? ' is-focal' : '');
          span.style.setProperty('--fi', String(ci));
          if (ci === focalIdx) {
            span.innerHTML = `<svg class="inkflow-finale-splash" viewBox="0 0 120 120" aria-hidden="true"><path d="M62 12 C83 11, 102 26, 105 49 C110 62, 106 82, 92 94 C78 106, 56 110, 39 101 C23 93, 15 74, 19 54 C21 31, 41 13, 62 12 Z" fill="url(#inkflow-wash-outer)" stroke="var(--accent)" stroke-opacity="0.22" stroke-width="1.1"/><path d="M56 14 C75 13, 93 27, 97 48 C100 68, 89 89, 70 97 C51 104, 28 96, 20 77 C12 58, 19 34, 36 22 C43 17, 49 14, 56 14 Z" fill="url(#inkflow-wash-inner)" stroke="var(--accent)" stroke-opacity="0.18" stroke-width="1"/></svg>`;
          }
          const glyph = document.createElement('span');
          glyph.className = 'inkflow-finale-glyph';
          glyph.textContent = ch === ' ' ? '\u00A0' : ch;
          span.append(glyph);
          finaleTitle.append(span);
        });
      }
    }
    const times = borrowedTitleTimes(player.current?.name ?? '', verses, estimateInkTime);
    syncTitle = times && title && finaleEl ? bindBorrowedTitle(title, finaleEl, times) : undefined;
    syncTitle?.(player.media.currentTime || 0, motion?.matches ?? false);
    canvasWidth=viewportEl?.clientWidth??0;
    const padding=viewportEl?getComputedStyle(viewportEl):null;
    colsPerBand=inkBandColumns(canvasWidth-parseFloat(padding?.paddingLeft||'0')-parseFloat(padding?.paddingRight||'0'));
    scrollWall.replaceChildren();
    renderedCols = [];
    bandEls = [];
    activeIndex = -1;
    currentTranslateY = 0;
    targetTranslateY = 0;
    scrollWall.style.transform = 'translate3d(0, 0px, 0)';

    const showZh = localStorage.getItem('lyrics-translation') === 'true';
    const showRomaji = localStorage.getItem('lyrics-romaji') === 'true';

    if (!verses.length) {
      const empty = document.createElement('p');
      empty.className = 'inkflow-full-empty';
      empty.textContent = t('当前曲目暂无带时间轴的歌词，无法展开原稿落笔。');
      scrollWall.append(empty);
      return;
    }

    // 按每排 COLS_PER_BAND 列分排构建长卷，每排内部从右向左错落排布
    for (let b = 0; b * colsPerBand < verses.length; b++) {
      const band = document.createElement('div');
      band.className = 'inkflow-band';
      const slice = verses.slice(b * colsPerBand, (b + 1) * colsPerBand);

      slice.forEach((verse, posInBand) => {
        const baseStagger = STAGGER_OFFSETS[posInBand % STAGGER_OFFSETS.length];
        const unit = document.createElement('div');
        unit.className = 'inkflow-unit is-unborn';
        unit.style.marginTop = `${baseStagger}px`;

        const col = document.createElement('div');
        col.className = 'inkflow-col';
        col.tabIndex = 0;
        col.setAttribute('role', 'button');
        col.title = `${t('跳转到 ')}${Math.floor(verse.actual / 60)}:${String(Math.floor(verse.actual % 60)).padStart(2, '0')}`;
        col.onclick = () => {
          if (Number.isFinite(player.media.duration) && player.media.duration > 0) {
            player.media.currentTime = Math.min(player.media.duration, verse.actual);
          } else {
            player.media.currentTime = verse.actual;
          }
        };
        col.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            col.click();
          }
        };

        // 完整保留整句歌词不截断；较长句子微调格宽并配合长卷镜头随笔尖平滑向下展开
        const chars = [...verse.jp];
        if (chars.length > 10) col.classList.add('is-compact');

        const cells: HTMLElement[] = chars.map((ch, cIdx) => {
          const cell = document.createElement('div');
          const isFocal = cIdx === verse.focalIndex;
          cell.className = 'inkflow-cell' + (isFocal ? ' is-focal' : '');
          const tilt = (((cIdx * 37 + ch.charCodeAt(0)) % 11) - 5) * 0.34;
          cell.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);

          if (isFocal) {
            cell.innerHTML = `<svg class="inkflow-splash" viewBox="0 0 120 120" aria-hidden="true"><path d="M62 12 C83 11, 102 26, 105 49 C110 62, 106 82, 92 94 C78 106, 56 110, 39 101 C23 93, 15 74, 19 54 C21 31, 41 13, 62 12 Z" fill="url(#inkflow-wash-outer)" stroke="var(--accent)" stroke-opacity="0.22" stroke-width="1.1"/><path d="M56 14 C75 13, 93 27, 97 48 C100 68, 89 89, 70 97 C51 104, 28 96, 20 77 C12 58, 19 34, 36 22 C43 17, 49 14, 56 14 Z" fill="url(#inkflow-wash-inner)" stroke="var(--accent)" stroke-opacity="0.18" stroke-width="1"/></svg>`;
          }
          const glyph = document.createElement('span');
          glyph.className = 'inkflow-glyph';
          glyph.textContent = ch;
          cell.append(glyph);
          col.append(cell);
          return cell;
        });

        if (verse.drip) {
          col.insertAdjacentHTML(
            'beforeend',
            `<svg class="inkflow-drip" viewBox="0 0 58 88" aria-hidden="true"><g class="inkflow-drip-head"><path d="M28 6 C36 6, 42 12, 41 20 C40 28, 34 33, 27 33 C20 33, 16 27, 17 19 C18 11, 22 6, 28 6 Z" fill="url(#inkflow-wash-inner)"/></g><g class="inkflow-drip-stream"><path d="M30 8 C39 8, 45 15, 43 24 C45 28, 43 35, 38 36 C36 40, 36 50, 35 74 C35 79, 33 79, 33 74 C33 51, 33 41, 31 37 C29 37, 29 47, 29 82 C29 86, 26 86, 26 82 C26 48, 26 39, 23 36 C18 34, 17 25, 20 18 C22 12, 25 8, 30 8 Z" fill="url(#inkflow-wash-tail)" stroke="var(--accent)" stroke-opacity="0.24" stroke-width="0.9"/></g></svg>`,
          );
        }

        unit.append(col);

        // 中文翻译（加大字号，与日文一块同步出现）与小号罗马音侧注
        if ((showZh && verse.zh) || (showRomaji && verse.romaji)) {
          const side = document.createElement('div');
          side.className = 'inkflow-side';
          if (showZh && verse.zh) {
            const zhEl = document.createElement('div');
            zhEl.className = 'inkflow-zh';
            zhEl.textContent = verse.zh;
            side.append(zhEl);
          }
          if (showRomaji && verse.romaji) {
            const roEl = document.createElement('div');
            roEl.className = 'inkflow-romaji';
            roEl.textContent = verse.romaji;
            side.append(roEl);
          }
          unit.append(side);
        }

        band.append(unit);
        renderedCols.push({
          verse,
          bandIndex: b,
          baseStagger,
          unit,
          col,
          cells,
          revealed: 0,
          started: false,
          finished: false,
        });
      });

      bandEls.push(band);
      scrollWall.append(band);
    }
  };

  const onLyricsReady = (event:Event) => {
    const detail = (event as CustomEvent<{ id?: string }>).detail;
    if (detail?.id && detail.id !== player.current?.id) return;
    if (scene?.isConnected) rebuildCanvas();
  };

  const syncFrame = () => {
    if (!scene?.isConnected) return;
    const reduced = motion?.matches ?? false;
    const now = player.media.currentTime || 0;
    if(lastTrackId!==(player.current?.id??'')||(viewportEl&&canvasWidth!==viewportEl.clientWidth))rebuildCanvas();
    const jumped=!Number.isFinite(lastTime)||now<lastTime-.2||now-lastTime>1.5;
    if(jumped){
     // 跳转不继承旧镜头推出来的 margin，否则回拖会反复扩大排高。
     targetTranslateY=0;
     for(const item of renderedCols){item.unit.style.marginTop=`${item.baseStagger}px`;item.started=false;item.revealed=0;item.finished=false;}
    }
    lastTime=now;
    syncTitle?.(now, reduced);

    if (renderedCols.length && scrollWall && viewportEl) {
      // 定位当前正在唱的列索引
      const idx=inkActiveIndex(renderedCols.map(item=>item.verse.actual),now);
      if (idx !== activeIndex) {
        activeIndex = idx;
      }

      // 更新每一列的显现状态（已唱过的列完整呈现并温和降暗；当前列逐字落笔且中文/罗马音同步出现！）
      for (let i = 0; i < renderedCols.length; i++) {
        const item = renderedCols[i];
        const total = item.cells.length;
        if (i < idx) {
          item.unit.style.opacity='';
          if (!item.started || item.revealed < total) {
            item.started = true;
            item.revealed = total;
            item.finished = true;
            item.unit.classList.remove('is-unborn', 'is-current');
            item.unit.classList.add('is-past', 'is-note-in');
            item.cells.forEach(c => {
              c.classList.add('is-written', 'is-instant');
              c.classList.remove('is-cursor');
            });
            if (item.verse.drip) item.col.classList.add('is-dripping', 'is-instant');
          } else {
            item.unit.classList.remove('is-current');
            item.unit.classList.add('is-past');
          }
        } else if (i === idx) {
          item.unit.classList.remove('is-unborn','is-past');item.unit.classList.add('is-current','is-note-in');item.unit.style.opacity='1';
          if (!item.started) {
            item.started = true;
            // 计算当前书写列水平位置，让水墨从另一侧平铺渗入，避开正在写的字（计白当黑）
            const sRect = scene.getBoundingClientRect();
            const cRect = item.col.getBoundingClientRect();
            cachedAvoidX = sRect.width > 0 ? (cRect.left + cRect.width * 0.5 - sRect.left) / sRect.width : undefined;
            washLayer?.trigger(performance.now(), cachedAvoidX);
            // 若前一句较长已把画面向下推展，则同排新一句直接承接当前视野范围落笔，不再把镜头猛拉回顶部！
            const curBand = bandEls[item.bandIndex];
            if (curBand && i > 0 && renderedCols[i - 1].bandIndex === item.bandIndex) {
              const scrolledIntoBand = Math.max(0, targetTranslateY - relativeInkTop(curBand,scrollWall));
              const adaptedTop = Math.max(item.baseStagger, Math.round(scrolledIntoBand + item.baseStagger * 0.65));
              item.unit.style.marginTop = `${adaptedTop}px`;
            }
            item.unit.classList.remove('is-unborn', 'is-past');
            // 关键改进：本句一开唱，中文译文与罗马音立刻与日文一块同步出现！
            item.unit.classList.add('is-current', 'is-note-in');
          }
          const target = computeRevealedCount(item.verse, now, reduced);
          if (jumped||player.media.paused)item.cells.slice(0,target).forEach(c=>c.classList.add('is-instant'));
          if (target !== item.revealed || (jumped && item.verse.calibrated)) {
            const prevRevealed = item.revealed;
            item.revealed = target;
            // 高频意象字刚落笔时，在字旁轻轻晕开一小团水墨微澜，字与纸墨统一语言
            const fi = item.verse.focalIndex;
            if (!jumped && fi >= 0 && prevRevealed <= fi && target > fi && item.cells[fi]) {
              const sRect = scene.getBoundingClientRect();
              const fRect = item.cells[fi].getBoundingClientRect();
              if (sRect.width > 0 && sRect.height > 0) {
                washLayer?.pulseFocal(
                  (fRect.left + fRect.width * 0.5 - sRect.left) / sRect.width,
                  (fRect.top + fRect.height * 0.5 - sRect.top) / sRect.height,
                );
              }
            }
            item.cells.forEach((c, ci) => {
              c.classList.toggle('is-instant',(jumped||player.media.paused)&&ci<target);
              c.classList.toggle('is-written', ci < target);
              c.classList.toggle('is-cursor', !reduced && ci === target - 1 && target < total);
            });
          }
          if(target<total){item.finished=false;item.col.classList.remove('is-dripping','is-instant');}
          if (target >= total && !item.finished) {
            item.finished = true;
            if (item.verse.drip) item.col.classList.add('is-dripping');
          }
        } else {
          // 尚未唱到的列：回拖进度条时平滑复位为未落笔态
          {
            item.unit.style.opacity='';
            item.started = false;
            item.revealed = 0;
            item.finished = false;
            item.unit.style.marginTop = `${item.baseStagger}px`;
            item.unit.classList.add('is-unborn');
            item.unit.classList.remove('is-current', 'is-past', 'is-note-in');
            item.cells.forEach(c => c.classList.remove('is-written', 'is-instant', 'is-cursor'));
            item.col.classList.remove('is-dripping', 'is-instant');
          }
        }
      }

      // 若用户切歌或拖动了播放器进度条，立即退出自由浏览态并回到新进度
      if (jumped) exitManualBrowse();

      const browsing = isDragging || Date.now() < manualBrowseUntil;
      if (resumeBtn) resumeBtn.hidden = !browsing;

      if (browsing) {
        // 自由浏览态：镜头响应用户拖拽或滚轮位置，无操作满 4.5 秒后自动回正
        const ease = reduced ? 1 : isDragging ? 0.28 : 0.16;
        currentTranslateY += (targetTranslateY - currentTranslateY) * ease;
      } else {
        // 所有测量都相对同一 wall；单元/格子的 offsetTop 不再混用。
        const cur=renderedCols[idx];
        const cell=cur?.cells[Math.max(0,cur.revealed-1)];
        if(cell){
         const vh=viewportEl.clientHeight||620;
         const paddingTop=parseFloat(getComputedStyle(viewportEl).paddingTop)||0;
         const penTop=relativeInkTop(cell,scrollWall)+paddingTop;
         const camera=inkCamera(currentTranslateY,targetTranslateY,penTop,penTop+cell.getBoundingClientRect().height,vh,reduced||jumped);
         targetTranslateY=camera.target;currentTranslateY=camera.current;
        }
      }
      scrollWall.style.transform = `translate3d(0, ${(-currentTranslateY).toFixed(1)}px, 0)`;

      // 尾声结算：最后一句歌词落笔完毕并留出余韵后，横排大字展示曲目名称；用户手动翻阅长卷时暂时让位
      const lastCol = renderedCols[renderedCols.length - 1];
      const nextFinale =
        !browsing &&
        shouldShowInkFinale({
          hasVerses: renderedCols.length > 0,
          atLastVerse: idx === renderedCols.length - 1,
          lastFinished: Boolean(lastCol?.finished),
          now,
          lastActual: lastCol?.verse.actual ?? 0,
          lastWriteSpan: lastCol ? computeWriteSpan(lastCol.verse) : 0,
          duration: player.media.duration,
          ended: Boolean(player.media.ended),
        });
      if (nextFinale !== finaleActive) {
        finaleActive = nextFinale;
        scene.classList.toggle('is-finale', finaleActive);
        washLayer?.setFinale(finaleActive);
      }
    } else if (finaleActive) {
      finaleActive = false;
      scene.classList.remove('is-finale');
      washLayer?.setFinale(false);
    }

    const coverImg = document.querySelector<HTMLImageElement>('#visual img, .mini-art img');
    washLayer?.setCoverImage(coverImg);
    washLayer?.render(performance.now(), !player.media.paused, cachedAvoidX);
    rafId = requestAnimationFrame(syncFrame);
  };

  const show = () => {
    const item = player.current;
    if (!item) return;
    ensureInkBleedFilter();

    scene = document.createElement('div');
    scene.className = 'inkflow-scene' + (showGrid ? '' : ' is-plain-paper');

    // 右侧压阵大号竖排歌名（复刻《被生命厌恶着》MV 右侧定海神针标题）
    const titlePillar = document.createElement('aside');
    titlePillar.className = 'inkflow-title-pillar';
    titlePillar.setAttribute('aria-hidden', 'true');
    const titleText = document.createElement('span');
    titleText.textContent = cleanSongTitle(item.name);
    titlePillar.append(titleText);

    viewportEl = document.createElement('div');
    viewportEl.className = 'inkflow-viewport';

    scrollWall = document.createElement('div');
    scrollWall.className = 'inkflow-scroll-wall';
    viewportEl.append(scrollWall);

    // 尾声结算层：歌词全部落笔后横排大字展示歌名
    finaleEl = document.createElement('div');
    finaleEl.className = 'inkflow-finale';
    finaleEl.setAttribute('aria-hidden', 'true');
    const finaleTitleEl = document.createElement('div');
    finaleTitleEl.className = 'inkflow-finale-title';
    const finaleRuleEl = document.createElement('div');
    finaleRuleEl.className = 'inkflow-finale-rule';
    const finaleMetaEl = document.createElement('div');
    finaleMetaEl.className = 'inkflow-finale-meta';
    finaleMetaEl.textContent = 'ヨルシカ  ·  FIN';
    finaleEl.append(finaleTitleEl, finaleRuleEl, finaleMetaEl);

    // 底部微垂细电线
    const wire = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wire.setAttribute('class', 'inkflow-wire');
    wire.setAttribute('viewBox', '0 0 1200 28');
    wire.setAttribute('preserveAspectRatio', 'none');
    wire.setAttribute('aria-hidden', 'true');
    wire.innerHTML = '<path d="M 0,6 Q 600,26 1200,8" fill="none" stroke="currentColor" stroke-width="1"/>';

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'quiet inkflow-scene-close';
    dismiss.textContent = t('返回播放页');
    dismiss.onclick = () => {
      opened = false;
      close();
    };

    // 左下角轻巧控制条（与电车场景一致的位置与交互习惯）：译 / 音 / 书法方格开关
    const controls = document.createElement('div');
    controls.className = 'inkflow-scene-controls';
    controls.style.flexWrap = 'wrap';
    controls.style.maxWidth = 'calc(100% - 48px)';

    const zhBtn = document.createElement('button');
    zhBtn.type = 'button';
    zhBtn.className = 'inkflow-ctrl';
    const syncZhBtn = () => {
      const on = localStorage.getItem('lyrics-translation') === 'true';
      zhBtn.textContent = on ? t('译：开') : t('译：关');
      zhBtn.setAttribute('aria-pressed', String(on));
    };
    syncZhBtn();
    zhBtn.onclick = () => {
      localStorage.setItem('lyrics-translation', String(localStorage.getItem('lyrics-translation') !== 'true'));
      syncZhBtn();
      rebuildCanvas();
    };

    const roBtn = document.createElement('button');
    roBtn.type = 'button';
    roBtn.className = 'inkflow-ctrl';
    const syncRoBtn = () => {
      const on = localStorage.getItem('lyrics-romaji') === 'true';
      roBtn.textContent = on ? t('音：开') : t('音：关');
      roBtn.setAttribute('aria-pressed', String(on));
    };
    syncRoBtn();
    roBtn.onclick = () => {
      localStorage.setItem('lyrics-romaji', String(localStorage.getItem('lyrics-romaji') !== 'true'));
      syncRoBtn();
      rebuildCanvas();
    };

    const gridBtn = document.createElement('button');
    gridBtn.type = 'button';
    gridBtn.className = 'inkflow-ctrl';
    const syncGridBtn = () => {
      gridBtn.textContent = showGrid ? t('方格：开') : t('方格：关');
      gridBtn.setAttribute('aria-pressed', String(showGrid));
      scene?.classList.toggle('is-plain-paper', !showGrid);
    };
    syncGridBtn();
    gridBtn.onclick = () => {
      showGrid = !showGrid;
      localStorage.setItem('inkflow-show-grid', String(showGrid));
      syncGridBtn();
    };

    resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'inkflow-ctrl is-resume';
    resumeBtn.textContent = t('回到当前句');
    resumeBtn.hidden = true;
    resumeBtn.onclick = () => exitManualBrowse();

    // 绑定长卷自由拖拽与滚轮浏览（无操作 4.5 秒后自动回正至当前唱到的歌词）
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetTranslateY = clampScrollY(targetTranslateY + e.deltaY * 0.9);
      enterManualBrowse();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      isDragging = true;
      dragMoved = false;
      dragStartY = e.clientY;
      dragStartScrollY = currentTranslateY;
      targetTranslateY = currentTranslateY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dy = e.clientY - dragStartY;
      if (!dragMoved && Math.abs(dy) > 4) {
        dragMoved = true;
        viewportEl?.classList.add('is-dragging');
      }
      if (dragMoved) {
        targetTranslateY = clampScrollY(dragStartScrollY - dy);
        enterManualBrowse();
      }
    };
    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      viewportEl?.classList.remove('is-dragging');
      if (dragMoved) {
        suppressNextClick = true;
        enterManualBrowse();
      }
    };
    const onClickCapture = (e: MouseEvent) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };
    viewportEl.addEventListener('wheel', onWheel, { passive: false });
    viewportEl.addEventListener('pointerdown', onPointerDown);
    viewportEl.addEventListener('click', onClickCapture, true);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    detachBrowse = () => {
      viewportEl?.removeEventListener('wheel', onWheel);
      viewportEl?.removeEventListener('pointerdown', onPointerDown);
      viewportEl?.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    const washBtn = document.createElement('button');
    washBtn.type = 'button';
    washBtn.className = 'inkflow-ctrl';
    const syncWashBtn = () => {
      washBtn.textContent = showWash ? t('水墨：开') : t('水墨：关');
      washBtn.setAttribute('aria-pressed', String(showWash));
    };
    syncWashBtn();
    washBtn.onclick = () => {
      showWash = !showWash;
      localStorage.setItem('inkflow-show-wash', String(showWash));
      washLayer?.setEnabled(showWash);
      syncWashBtn();
    };

    const calibrateBtn = document.createElement('button');
    calibrateBtn.type = 'button';
    calibrateBtn.className = 'inkflow-ctrl';
    calibrateBtn.textContent = t('歌词校准');
    calibrateBtn.onclick = () => void openTimingCalibration();

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'inkflow-ctrl';
    searchBtn.textContent = t('歌词搜索');
    searchBtn.onclick = () => openCurrentLyricSearch(searchBtn, getLyrics(), seconds => {
      const duration = player.media.duration;
      if (player.current?.id === item.id && Number.isFinite(duration) && duration > 0) player.seek(seconds / duration);
    });

    const recClipBtn = document.createElement('button');
    recClipBtn.type = 'button';
    recClipBtn.className = 'inkflow-ctrl';
    recClipBtn.textContent = t('录片段');
    recClipBtn.title = t('录制当前墨流画面与歌曲原声');
    recClipBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: false } }));
    };

    const recFullBtn = document.createElement('button');
    recFullBtn.type = 'button';
    recFullBtn.className = 'inkflow-ctrl';
    recFullBtn.textContent = t('录整首');
    recFullBtn.title = t('从头播放并录制整首墨流视频，曲终自动保存');
    recFullBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: true } }));
    };

    washLayer = new InkflowWashLayer(scene);
    const more = inkflowMore([calibrateBtn, searchBtn, recClipBtn, recFullBtn]);
    closeTools = more.dispose;
    controls.append(zhBtn, roBtn, gridBtn, washBtn, more.element, resumeBtn);
    scene.append(washLayer.canvas, viewportEl, titlePillar, finaleEl, wire, dismiss, controls);
    host.append(scene);
    // 确保 scene 挂载进 DOM 后再读取主题色与封面色，避免未挂载节点读不到 --accent 回退默认蓝色
    washLayer.setTrack(item.id, cleanSongTitle(item.name));
    washLayer.setBpm(bpmEstimator.setTrack(item.id));
    cachedAvoidX = undefined;
    washLayer.setCoverImage(document.querySelector<HTMLImageElement>('#visual img, .mini-art img'));
    washLayer.setEnabled(showWash);
    if (audioAnalysis) {
      unsubscribeAudio = audioAnalysis.subscribe(frame => {
        washLayer?.setAudio(frame.energy, frame.low, frame.available);
        const bpm = bpmEstimator.update(frame.low, frame.available);
        washLayer?.setBpm(bpm);
      });
    }

    button.setAttribute('aria-pressed', 'true');
    button.textContent = t('关闭墨流');

    rebuildCanvas();
    window.addEventListener('playback-lyrics-ready', onLyricsReady);
    window.addEventListener('lyric-calibration-changed', onLyricsReady);
    washLayer?.render(performance.now(), !player.media.paused);
    rafId = requestAnimationFrame(syncFrame);
  };

  button.onclick = () => {
    opened = !scene;
    if (scene) close();
    else show();
  };

  if (opened) show();
  return close;
}
