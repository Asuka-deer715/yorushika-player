import {relativeInkTop,inkCamera,inkBandColumns,inkActiveIndex} from './inkflow-layout.js';
import type { Player } from './player.js';
import type { Lyrics } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';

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
  duration: number;
  jp: string;
  zh: string;
  romaji: string;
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
  svg.innerHTML = `<defs><filter id="inkflow-bleed" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="7" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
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

/** 按字数封顶单字落笔速度 + 标点自然换气权重，避免短句后接长间奏时落笔过慢拖尾。 */
function computeRevealedCount(jp: string, elapsed: number, duration: number, reduced: boolean): number {
  const chars = [...jp];
  const total = chars.length;
  if (!total || reduced) return total;
  // 标点与空格给予轻微换气停顿权重，汉字/假名保持自然手书节奏
  const weights = chars.map(ch => (/^[、。，,！？!?…\s　]$/.test(ch) ? 1.35 : 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  // 取「句间时长的 72%」与「按字数估算的合理唱完时长（约 0.25s/字）」两者较小值
  const writeSpan = Math.max(0.65, Math.min(duration * 0.72, totalWeight * 0.25));
  const progress = Math.max(0, elapsed) / writeSpan;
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
    .filter((line): line is { time: number; text: string } => line.time !== null && line.text.trim().length > 0)
    .sort((a, b) => a.time - b.time);

  const translations = data.tracks.translation.filter(
    (line): line is { time: number; text: string } => line.time !== null && line.text.trim().length > 0,
  );
  const romajis = data.tracks.romaji.filter(
    (line): line is { time: number; text: string } => line.time !== null && line.text.trim().length > 0,
  );

  return originals.map((line, index) => {
    const next = originals[index + 1];
    const actual = Math.max(0, line.time + data.offset / 1000);
    const nextActual = next ? Math.max(actual + 1.2, next.time + data.offset / 1000) : actual + 5.0;
    const zh = translations.find(item => Math.abs(item.time - line.time) < 0.35)?.text.trim() ?? '';
    const romaji = romajis.find(item => Math.abs(item.time - line.time) < 0.35)?.text.trim() ?? '';
    const jp = line.text.trim();
    return {
      index,
      time: line.time,
      actual,
      duration: Math.max(1.3, Math.min(9.5, nextActual - actual)),
      jp,
      zh,
      romaji,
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
): () => void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'inkflow-scene-toggle quiet';
  button.textContent = t('原稿墨流');
  button.setAttribute('aria-pressed', 'false');
  host.append(button);

  let scene: HTMLElement | null = null;
  let rafId = 0;
  let verses: TimedVerse[] = [];
  let renderedCols: RenderedCol[] = [];
  let bandEls: HTMLElement[] = [];
  let scrollWall: HTMLElement | null = null;
  let viewportEl: HTMLElement | null = null;
  let resumeBtn: HTMLButtonElement | null = null;
  let activeIndex = -1;
  let currentTranslateY = 0;
  let targetTranslateY = 0;
  let lastTime=NaN,lastTrackId='',canvasWidth=0,colsPerBand=COLS_PER_BAND;
  let showGrid = localStorage.getItem('inkflow-show-grid') !== 'false';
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
    detachBrowse?.();
    detachBrowse = null;
    window.removeEventListener('playback-lyrics-ready', onLyricsReady);
    scene?.remove();
    scene = null;
    scrollWall = null;
    viewportEl = null;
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
    const title=scene.querySelector('.inkflow-title-pillar span');if(title)title.textContent=cleanSongTitle(player.current?.name??'');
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
            cell.innerHTML = `<svg class="inkflow-splash" viewBox="0 0 94 94" aria-hidden="true"><circle cx="47" cy="47" r="34" fill="var(--inkflow-halo)"/><circle cx="47" cy="47" r="24" fill="var(--accent)"/><circle cx="78" cy="24" r="3.2" fill="var(--accent)"/><circle cx="18" cy="70" r="2.6" fill="var(--accent)"/></svg>`;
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
            `<svg class="inkflow-drip" viewBox="0 0 58 88" aria-hidden="true"><g class="inkflow-drip-head"><circle cx="29" cy="15" r="15" fill="var(--inkflow-halo)"/><circle cx="29" cy="14" r="10" fill="var(--accent)"/><circle cx="43" cy="29" r="2.4" fill="var(--accent)"/></g><g class="inkflow-drip-stream" stroke="var(--accent)" stroke-linecap="round"><line x1="25" y1="18" x2="25" y2="82" stroke-width="3.6"/><line x1="33" y1="18" x2="33" y2="60" stroke-width="2.2"/></g></svg>`,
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
    const id=(event as CustomEvent<{id?:string}>).detail?.id;
    if(id&&id!==player.current?.id)return;
    if (scene?.isConnected) rebuildCanvas();
  };

  const syncFrame = () => {
    if (!scene?.isConnected) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = player.media.currentTime || 0;
    if(lastTrackId!==(player.current?.id??'')||(viewportEl&&canvasWidth!==viewportEl.clientWidth))rebuildCanvas();
    const jumped=!Number.isFinite(lastTime)||now<lastTime-.2||now-lastTime>1.5;
    if(jumped){
     // 跳转不继承旧镜头推出来的 margin，否则回拖会反复扩大排高。
     targetTranslateY=0;
     for(const item of renderedCols){item.unit.style.marginTop=`${item.baseStagger}px`;item.started=false;item.revealed=0;item.finished=false;}
    }
    lastTime=now;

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
          const elapsed = Math.max(0, now - item.verse.actual);
          const target = computeRevealedCount(item.verse.jp, elapsed, item.verse.duration, reduced);
          if (jumped||player.media.paused)item.cells.slice(0,target).forEach(c=>c.classList.add('is-instant'));
          if (target !== item.revealed) {
            item.revealed = target;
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
    }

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

    controls.append(zhBtn, roBtn, gridBtn, resumeBtn);
    scene.append(viewportEl, titlePillar, wire, dismiss, controls);
    host.append(scene);

    button.setAttribute('aria-pressed', 'true');
    button.textContent = t('关闭墨流');

    rebuildCanvas();
    window.addEventListener('playback-lyrics-ready', onLyricsReady);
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
