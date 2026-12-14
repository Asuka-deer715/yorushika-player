import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
// 451 隐藏主题专属播放场景：复刻 Live/PV 舞台激光光束、不等比明朝动效排印与歌词结束烈焰燃尽特效
import type { Player } from './player.js';
import type { SharedAudioAnalysis } from './shared-audio-analysis.js';
import type { Lyrics } from '../../shared/collection.js';

const STORAGE_OPEN = 'fire451-scene-open';
const STORAGE_ZH = 'fire451-scene-zh';

type Mood = 'verse' | 'chorus' | 'climax';
type Layout = 'center-hero' | 'diagonal' | 'vertical-hollow' | 'impact';

interface FlameParticle {
  delay: number;
  age: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  stretch: number;
  phase: number;
}

interface SparkParticle {
  isAsh: boolean;
  delay: number;
  age: number;
  life: number;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  rot: number;
  vrot: number;
}

/** 简单确定性哈希，让每一句歌词都有不可预测的“突兀放大字”分布，同时不闪烁抖动。 */
function charHash(seed: number, index: number): number {
  let x = (seed * 2654435761 + index * 374761393) >>> 0;
  x = ((x ^ (x >>> 13)) * 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

interface ChorusRange {
  start: number;
  end: number;
}

const normLyricLine = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');

/**
 * 基于已同步 LRC 歌词的重复段落识别每段副歌的精确起止时间：
 * - 找出在歌曲中间隔 ≥ 20 秒重复出现 ≥ 2 次的歌词行；
 * - 将时间间隔 ≤ 8 秒的相邻重复行合并成连续副歌区块，离线本地歌曲也能精准定位全部副歌。
 */
function detectChorusRangesFromLyrics(data: Lyrics | null): ChorusRange[] {
  const lines = (data?.tracks.original ?? []).filter(
    (line): line is { time: number; text: string } => line.time !== null && normLyricLine(line.text).length >= 3
  );
  if (lines.length < 6) return [];

  const groups = new Map<string, number[]>();
  lines.forEach((line, i) => {
    const key = normLyricLine(line.text);
    const list = groups.get(key) ?? [];
    list.push(i);
    groups.set(key, list);
  });

  // 仅保留在歌曲不同段落（至少相隔 20 秒）重复演唱的句索引
  const repeatedIdx = new Set<number>();
  for (const indices of groups.values()) {
    if (indices.length < 2) continue;
    const span = lines[indices[indices.length - 1]].time - lines[indices[0]].time;
    if (span >= 20) {
      for (const idx of indices) repeatedIdx.add(idx);
    }
  }
  if (repeatedIdx.size < 2) return [];

  const sorted = [...repeatedIdx].sort((a, b) => a - b);
  const blocks: ChorusRange[] = [];
  for (const idx of sorted) {
    const start = lines[idx].time;
    const nextTime = idx + 1 < lines.length ? lines[idx + 1].time : start + 4.5;
    const end = Math.min(start + 7, Math.max(start + 2.2, nextTime));
    const prev = blocks[blocks.length - 1];
    if (prev && start - prev.end <= 8) {
      prev.end = Math.max(prev.end, end);
    } else {
      blocks.push({ start, end });
    }
  }
  // 过滤掉过短的孤立重复单句（< 6 秒）
  return blocks.filter(b => b.end - b.start >= 6);
}

/** 合并官方平台副歌区间与歌词重复段识别结果，按起止时间去重排序。 */
function mergeChorusRanges(a: ChorusRange[], b: ChorusRange[]): ChorusRange[] {
  const valid = [...a, ...b]
    .filter(r => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start + 3)
    .sort((x, y) => x.start - y.start);
  const merged: ChorusRange[] = [];
  for (const r of valid) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end + 4) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ start: r.start, end: r.end });
    }
  }
  return merged;
}

/** 根据真实副歌区间判定当前是主歌、副歌还是最终高潮（无副歌区间时始终保持沉稳不乱抖）。 */
function moodFromChorusRanges(timeSec: number, ranges: ChorusRange[]): Mood {
  if (!ranges.length) return 'verse';
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i];
    if (timeSec >= r.start && timeSec <= r.end) {
      return i === ranges.length - 1 && ranges.length >= 2 ? 'climax' : 'chorus';
    }
  }
  return 'verse';
}

/**
 * 构建逐字流式 DOM：初始全部隐藏，由播放时间轴逐字点亮 `.is-shown`；
 * 随机挑出 1~3 个字以 1.42x–1.75x 突兀大字号呈现（不缩放回弹）。
 */
function buildKineticChars(str: string, lineSeed = 1): string {
  const chars = [...str];
  const len = chars.length;
  const spikeSet = new Set<number>();
  const targetSpikes = len <= 3 ? 1 : len <= 8 ? 2 : 3;
  for (let pass = 0; pass < 2 && spikeSet.size < targetSpikes; pass++) {
    for (let i = 0; i < len && spikeSet.size < targetSpikes; i++) {
      if (spikeSet.has(i) || spikeSet.has(i - 1) || spikeSet.has(i + 1)) continue;
      const isKanji = /[\u4E00-\u9FFF々]/.test(chars[i]);
      const h = charHash(lineSeed + pass * 97, i);
      if ((pass === 0 && isKanji && h > 0.52) || (pass === 1 && h > 0.65)) {
        spikeSet.add(i);
      }
    }
  }
  if (!spikeSet.size && len > 0) spikeSet.add(Math.floor(charHash(lineSeed, 0) * len));

  return chars
    .map((ch, i) => {
      const safe = ch.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const isSpike = spikeSet.has(i);
      const baseCls = /[\u4E00-\u9FFF々]/.test(ch)
        ? 'f451-ch f451-kanji'
        : /[をがのにへはもっゃゅょ、。]/.test(ch)
          ? 'f451-ch f451-small'
          : 'f451-ch f451-kana';
      const cls = isSpike ? `${baseCls} is-spike` : baseCls;

      const h1 = charHash(lineSeed + 13, i);
      const h2 = charHash(lineSeed + 41, i);
      // 突兀放大字：1.42x ~ 1.75x 固定大尺幅（不缩放回弹）
      const spikeScale = isSpike ? (1.42 + h1 * 0.33).toFixed(2) : (0.94 + h1 * 0.12).toFixed(2);
      const by = ((h1 - 0.5) * (isSpike ? 8 : 3)).toFixed(1);
      const br = ((h2 - 0.5) * (isSpike ? 6 : 1.5)).toFixed(1);
      const bd = Math.min(320, i * 28);
      const bx = ((h1 - 0.5) * 24).toFixed(1);
      return `<span class="${cls}" style="--s:${spikeScale};--by:${by}px;--br:${br}deg;--bd:${bd}ms;--bx:${bx}px">${safe}</span>`;
    })
    .join('');
}

/** 仅在明确空格或标点处拆出对角双行，绝不从词组/动词中间强行截断。 */
function splitDiagonal(text: string): [string, string] | null {
  const clean = text.trim();
  const spaceIdx = clean.search(/[\s　、，]+/);
  if (spaceIdx > 0 && spaceIdx < clean.length - 1) {
    const a = clean.slice(0, spaceIdx).trim();
    const b = clean.slice(spaceIdx).replace(/^[\s　、，]+/, '').trim();
    if (a && b && a.length <= 12 && b.length <= 14) return [a, b];
  }
  return null;
}

/** 从歌词中提取最醒目的汉字作为竖排两侧巨型空心轮廓字，默认回退「火」。 */
function pickHollowKanji(text: string): string {
  const m = text.match(/[\u4E00-\u9FFF]/);
  return m ? m[0] : '火';
}

function drawAggressiveLaser(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  alpha: number,
  coreColor: string,
  glowColor: string
) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  c.strokeStyle = glowColor.replace('A', (alpha * 0.22).toFixed(3));
  c.lineWidth = width * 7.5;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();

  c.strokeStyle = glowColor.replace('A', (alpha * 0.58).toFixed(3));
  c.lineWidth = width * 2.5;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();

  c.strokeStyle = coreColor.replace('A', Math.min(1, alpha * 1.05).toFixed(3));
  c.lineWidth = width * 0.85;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.restore();
}

function drawEmitterFlare(c: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number, isWhite = false) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  if (isWhite) {
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.28, `rgba(230,242,255,${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(200,220,255,0)');
  } else {
    g.addColorStop(0, `rgba(255,232,226,${alpha})`);
    g.addColorStop(0.24, `rgba(255,36,44,${alpha * 0.78})`);
    g.addColorStop(0.55, `rgba(210,12,24,${alpha * 0.32})`);
    g.addColorStop(1, 'rgba(180,0,16,0)');
  }
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawSoftCone(
  c: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  halfW: number,
  alpha: number,
  r: number,
  g: number,
  b: number,
  dpr: number
) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const dx = ex - sx;
  const dy = ey - sy;
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);
  c.translate(sx, sy);
  c.rotate(angle);
  for (const [scaleW, multA] of [
    [1.5, 0.2],
    [1.0, 0.42],
    [0.42, 0.8],
  ] as const) {
    const grad = c.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgba(${r},${g},${b},${alpha * multA})`);
    grad.addColorStop(0.48, `rgba(${r},${g},${b},${alpha * multA * 0.45})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, -3 * dpr);
    c.lineTo(0, 3 * dpr);
    c.lineTo(len, halfW * scaleW);
    c.lineTo(len, -halfW * scaleW);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** 挂载 451 隐藏主题专属 PV 舞台场景，仅在 data-theme="451" 时生效。 */
export function mountFire451Scene(
  host: HTMLElement,
  player: Player,
  getLyrics: () => Lyrics | null,
  analysis?: SharedAudioAnalysis
): () => void {
  if (document.documentElement.dataset.theme !== '451') return () => {};
  const page = host.closest<HTMLElement>('#page') ?? host.parentElement;
  if (!page) return () => {};

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'quiet fire451-scene-toggle';
  toggle.textContent = '451';
  toggle.setAttribute('aria-pressed', 'false');
  page.append(toggle);

  // 确保全局只注入一次 SVG 火焰热浪滤镜定义
  if (!document.getElementById('fire451-heat-burn-svg')) {
    const svgWrap = document.createElement('div');
    svgWrap.id = 'fire451-heat-burn-svg';
    svgWrap.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    svgWrap.innerHTML =
      '<svg width="0" height="0" aria-hidden="true"><defs>' +
      '<filter id="fire451-heat-burn" x="-25%" y="-25%" width="150%" height="150%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.028 0.09" numOctaves="3" seed="11" result="noise">' +
      '<animate attributeName="baseFrequency" values="0.022 0.07;0.05 0.18;0.022 0.07" dur="0.45s" repeatCount="indefinite"/>' +
      '</feTurbulence>' +
      '<feDisplacementMap in="SourceGraphic" in2="noise" scale="22" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter></defs></svg>';
    document.body.append(svgWrap);
  }

  let open = false;
  let sceneEl: HTMLElement | null = null;
  let rafId = 0;
  let lastLineKey = '';
  let preBurnedKey = '';
  let lineCounter = 0;
  let activeCharNodes: HTMLElement[] = [];
  let activeLineStart = 0;
  let activeRevealDur = 2.0;
  let shownCharCount = 0;
  let chorusTrackId = '';
  let chorusLyricsRef: Lyrics | null = null;
  let officialChorus: ChorusRange[] = [];
  let lyricChorus: ChorusRange[] = [];
  let mergedChorus: ChorusRange[] = [];
  let showZh = localStorage.getItem(STORAGE_ZH) !== 'false';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  void analysis;

  const restoreNativeBar = () => {
    const style = getComputedStyle(document.documentElement);
    const bg = style.getPropertyValue('--bg').trim();
    const fg = style.getPropertyValue('--text').trim();
    if (/^#[0-9a-f]{6}$/i.test(bg) && /^#[0-9a-f]{6}$/i.test(fg)) {
      void window.appearance?.setColors(bg, fg).catch(() => {});
    }
  };

  const closeScene = () => {
    open = false;
    localStorage.setItem(STORAGE_OPEN, 'false');
    toggle.setAttribute('aria-pressed', 'false');
    host.classList.remove('fire451-active');
    document.body.classList.remove('fire451-shell-active');
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    sceneEl?.remove();
    sceneEl = null;
    activeCharNodes = [];
    shownCharCount = 0;
    chorusTrackId = '';
    chorusLyricsRef = null;
    officialChorus = [];
    lyricChorus = [];
    mergedChorus = [];
    lastLineKey = '';
    preBurnedKey = '';
    restoreNativeBar();
  };

  const openScene = () => {
    if (open) return;
    open = true;
    localStorage.setItem(STORAGE_OPEN, 'true');
    toggle.setAttribute('aria-pressed', 'true');
    host.classList.add('fire451-active');
    document.body.classList.add('fire451-shell-active');
    void window.appearance?.setColors('#090809', '#ece7df').catch(() => {});

    const root = document.createElement('section');
    root.className = 'fire451-scene';
    root.dataset.mood = 'verse';
    root.dataset.layout = 'center-hero';

    const stageCanvas = document.createElement('canvas');
    stageCanvas.className = 'fire451-stage-canvas';
    const burnCanvas = document.createElement('canvas');
    burnCanvas.className = 'fire451-burn-canvas';

    const hollow = document.createElement('div');
    hollow.className = 'fire451-hollow-backdrop';
    hollow.setAttribute('aria-hidden', 'true');
    const hollowL = document.createElement('span');
    hollowL.className = 'fire451-hollow-glyph left';
    hollowL.textContent = '火';
    const hollowR = document.createElement('span');
    hollowR.className = 'fire451-hollow-glyph right';
    hollowR.textContent = '火';
    hollow.append(hollowL, hollowR);

    const pvLayer = document.createElement('div');
    pvLayer.className = 'fire451-pv-layer';

    const zhCaption = document.createElement('div');
    zhCaption.className = 'fire451-zh-caption';
    zhCaption.hidden = !showZh;

    const controls = document.createElement('div');
    controls.className = 'fire451-controls';
    const zhBtn = document.createElement('button');
    zhBtn.type = 'button';
    zhBtn.className = 'fire451-ctrl-btn';
    const syncZhBtn = () => {
      zhBtn.textContent = showZh ? uiTextTW('译：开') : uiTextTW('译：关');
      zhCaption.hidden = !showZh;
    };
    syncZhBtn();
    zhBtn.onclick = () => {
      showZh = !showZh;
      localStorage.setItem(STORAGE_ZH, String(showZh));
      syncZhBtn();
    };
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'fire451-ctrl-btn';
    exitBtn.textContent = uiTextTW('返回播放页');
    exitBtn.onclick = closeScene;
    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.className = 'fire451-ctrl-btn';
    recordBtn.textContent = uiTextTW('录制视频');
    recordBtn.title = uiTextTW('设置清晰度并将当前主题画面导出为视频');
    recordBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: false } }));
    };
    controls.append(zhBtn, recordBtn, exitBtn);

    root.append(stageCanvas, hollow, pvLayer, zhCaption, burnCanvas, controls);
    host.append(root);
    sceneEl = root;

    const sctx = stageCanvas.getContext('2d')!;
    const bctx = burnCanvas.getContext('2d')!;
    let W = 0;
    let H = 0;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      const r = root.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = stageCanvas.width = burnCanvas.width = Math.max(1, Math.floor(r.width * dpr));
      H = stageCanvas.height = burnCanvas.height = Math.max(1, Math.floor(r.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    const dust = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00022,
      vy: -(0.00014 + Math.random() * 0.00038),
      size: 0.7 + Math.random() * 1.7,
      alpha: 0.14 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
    }));
    const flames: FlameParticle[] = [];
    const sparks: SparkParticle[] = [];

    const spawnBurnFromPhrase = (phraseEl: HTMLElement | null) => {
      if (reduced || !phraseEl) return;
      const stageRect = root.getBoundingClientRect();
      const chars = phraseEl.querySelectorAll<HTMLElement>('.f451-ch');
      chars.forEach((el, ci) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const baseDelay = ci * 28;
        const flameCount = Math.min(10, Math.max(5, Math.floor(rect.width / 15)));
        for (let f = 0; f < flameCount; f++) {
          flames.push({
            delay: baseDelay + Math.random() * 120,
            age: 0,
            life: 420 + Math.random() * 340,
            x: (rect.left - stageRect.left + (0.1 + Math.random() * 0.8) * rect.width) * dpr,
            y: (rect.top - stageRect.top + (0.25 + Math.random() * 0.65) * rect.height) * dpr,
            vx: (Math.random() - 0.5) * 1.3 * dpr,
            vy: -(2.1 + Math.random() * 3.4) * dpr,
            radius: (15 + Math.random() * 24) * dpr,
            stretch: 1.5 + Math.random() * 1.0,
            phase: Math.random() * Math.PI * 2,
          });
        }
        const count = Math.min(38, Math.max(16, Math.floor((rect.width * rect.height) / 220)));
        for (let i = 0; i < count; i++) {
          const rx = (rect.left - stageRect.left + Math.random() * rect.width) * dpr;
          const ry = (rect.top - stageRect.top + Math.random() * rect.height) * dpr;
          const isAsh = Math.random() < 0.24;
          const boost = isAsh ? 0.75 : 1.3 + Math.random() * 1.15;
          sparks.push({
            isAsh,
            delay: baseDelay + Math.random() * 150,
            age: 0,
            life: isAsh ? 980 + Math.random() * 680 : 580 + Math.random() * 680,
            x: rx,
            y: ry,
            px: rx,
            py: ry,
            vx: (Math.random() - 0.5) * 3.4 * boost * dpr,
            vy: -(1.9 + Math.random() * 4.8) * boost * dpr,
            size: (isAsh ? 2.4 + Math.random() * 4.4 : 1.2 + Math.random() * 2.5) * dpr,
            phase: Math.random() * Math.PI * 2,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.18,
          });
        }
      });
    };

    const mountPhrase = (text: string, zh: string, mood: Mood, lineStartSec: number, lineDurationSec: number) => {
      lineCounter++;
      const clean = text.trim();
      const diag = splitDiagonal(clean);
      let layout: Layout = 'center-hero';
      if (clean.length <= 6 && mood !== 'verse') {
        layout = lineCounter % 2 === 0 ? 'vertical-hollow' : 'impact';
      } else if (clean.length <= 7 && lineCounter % 3 === 0) {
        layout = 'vertical-hollow';
      } else if (diag && lineCounter % 2 === 1) {
        layout = 'diagonal';
      }

      root.dataset.layout = layout;
      if (layout === 'vertical-hollow') {
        const k = pickHollowKanji(clean);
        hollowL.textContent = k;
        hollowR.textContent = k;
      }

      // 移除已结束的旧句，但保留正在独立燃尽的残影层，做到新句 0ms 零延迟登场
      pvLayer.querySelectorAll('.fire451-phrase:not(.is-burning)').forEach(el => el.remove());
      const box = document.createElement('div');
      box.className = `fire451-phrase layout-${layout}`;
      if (layout === 'center-hero' && clean.length > 8) {
        box.style.setProperty('--f451-len-scale', String(Math.max(0.4, 8.2 / clean.length)));
      }

      const seed = lineCounter * 131 + clean.charCodeAt(0);
      if (layout === 'diagonal' && diag) {
        box.innerHTML =
          `<div class="f451-line-top">${buildKineticChars(diag[0], seed)}</div>` +
          `<div class="f451-line-bottom">${buildKineticChars(diag[1], seed + 19)}</div>`;
      } else if (layout === 'impact') {
        box.innerHTML =
          `<div class="f451-ghost-upper" aria-hidden="true">${buildKineticChars(clean, seed + 7)}</div>` +
          `<div class="f451-main-giant">${buildKineticChars(clean, seed)}</div>`;
      } else {
        box.innerHTML = buildKineticChars(clean, seed);
      }

      pvLayer.append(box);
      // 收集本句要按时间轴逐字流式显示的字符节点（impact 模式同步点亮主字与背景虚影）
      activeCharNodes = Array.from(box.querySelectorAll<HTMLElement>(layout === 'impact' ? '.f451-main-giant .f451-ch' : '.f451-ch'));
      activeLineStart = lineStartSec;
      // 用整句可唱时长的 78% 匀速铺开逐字显示（确保在句末 0.42s 预燃前全部写完）
      activeRevealDur = Math.max(0.55, Math.min(4.8, (lineDurationSec - 0.44) * 0.85));
      shownCharCount = 0;

      if (reduced) {
        box.querySelectorAll('.f451-ch').forEach(el => el.classList.add('is-shown'));
        shownCharCount = activeCharNodes.length;
      }

      zhCaption.textContent = zh;
      zhCaption.classList.remove('fading');
    };

    /** 像墨流一样按当前播放时间精确推进本句逐字流式显影（支持暂停与拖动进度条）。 */
    const syncCharStream = (timeSec: number) => {
      const total = activeCharNodes.length;
      if (!total || reduced) return;
      const elapsed = Math.max(0, timeSec - activeLineStart);
      const ratio = Math.min(1, elapsed / activeRevealDur);
      const target = Math.max(1, Math.min(total, Math.ceil(ratio * total)));
      if (target === shownCharCount) return;

      const box = pvLayer.querySelector<HTMLElement>('.fire451-phrase:not(.is-burning)');
      const ghostNodes = box ? Array.from(box.querySelectorAll<HTMLElement>('.f451-ghost-upper .f451-ch')) : [];
      for (let i = 0; i < total; i++) {
        const show = i < target;
        activeCharNodes[i].classList.toggle('is-shown', show);
        if (ghostNodes[i]) ghostNodes[i].classList.toggle('is-shown', show);
      }
      shownCharCount = target;
    };

    /** 触发指定歌词元素的非阻塞独立燃尽退场（620ms 后自动清理）。 */
    const ignitePhraseBurn = (phraseEl: HTMLElement | null) => {
      if (!phraseEl || phraseEl.classList.contains('is-burning')) return;
      phraseEl.classList.add('is-burning');
      spawnBurnFromPhrase(phraseEl);
      setTimeout(() => phraseEl.remove(), 650);
    };

    const updateLyrics = (mood: Mood) => {
      const data = getLyrics();
      const tracks = data?.tracks;
      const originalList = tracks?.original ?? [];
      if (!originalList.length) {
        const fallbackKey = 'empty:' + (player.current?.name ?? '');
        if (lastLineKey !== fallbackKey) {
          lastLineKey = fallbackKey;
          preBurnedKey = '';
          mountPhrase(player.current?.name?.replace(/^.+?\s*[-—]\s*/, '') || '451', '等待同步歌词…', mood, 0, 2.4);
          syncCharStream(999);
        }
        return;
      }
      const time = (player.media.currentTime || 0) - (data?.offset ?? 0) / 1000;
      const timed = originalList.filter(line => line.time !== null);
      let curIdx = -1;
      for (let i = 0; i < timed.length; i++) {
        if ((timed[i].time as number) <= time) curIdx = i;
        else break;
      }
      const cur = curIdx >= 0 ? timed[curIdx] : originalList[0];
      const nextLine = curIdx >= 0 && curIdx + 1 < timed.length ? timed[curIdx + 1] : null;
      const text = cur?.text?.trim() || '';
      if (!text) return;
      const key = `${cur.time ?? 'plain'}:${text}`;

      // 同一句内：持续按当前播放时间逐字流式显影，并在下一句前 0.42s 预燃
      if (key === lastLineKey) {
        syncCharStream(time);
        if (
          !reduced &&
          nextLine?.time !== null &&
          nextLine?.time !== undefined &&
          preBurnedKey !== key &&
          nextLine.time - time > 0 &&
          nextLine.time - time <= 0.42
        ) {
          preBurnedKey = key;
          const activeEl = pvLayer.querySelector<HTMLElement>('.fire451-phrase:not(.is-burning)');
          if (activeEl) {
            zhCaption.classList.add('fading');
            ignitePhraseBurn(activeEl);
          }
        }
        return;
      }

      const zh =
        cur.time !== null
          ? (tracks?.translation.find(line => line.time === cur.time)?.text ?? '')
          : '';

      const prevEl = pvLayer.querySelector<HTMLElement>('.fire451-phrase:not(.is-burning)');
      if (prevEl && !reduced) ignitePhraseBurn(prevEl);
      lastLineKey = key;
      preBurnedKey = '';
      const lineStart = cur.time ?? time;
      const lineDur =
        cur.time !== null && nextLine?.time !== null && nextLine?.time !== undefined
          ? Math.max(0.9, Math.min(6.0, nextLine.time - cur.time))
          : 2.8;
      mountPhrase(text, zh, mood, lineStart, lineDur);
      syncCharStream(time);
    };

    /** 同步当前曲目的官方平台副歌时间戳（若后端已就绪）与歌词重复段副歌区间。 */
    const syncChorusSources = (data: Lyrics | null) => {
      const curId = player.current?.id ?? '';
      if (curId !== chorusTrackId) {
        chorusTrackId = curId;
        officialChorus = [];
        mergedChorus = mergeChorusRanges(officialChorus, lyricChorus);
        // 消费后端暴露的官方副歌时间戳接口 window.collection.chorus(id)（网易云 /song/chorus & QQ try_begin~try_end）
        const chorusApi = (
          window.collection as unknown as { chorus?: (id: string) => Promise<ChorusRange[]> }
        )?.chorus;
        if (curId && typeof chorusApi === 'function') {
          void chorusApi(curId)
            .then(ranges => {
              if (chorusTrackId !== curId || !Array.isArray(ranges)) return;
              officialChorus = ranges;
              mergedChorus = mergeChorusRanges(officialChorus, lyricChorus);
            })
            .catch(() => {});
        }
      }
      if (data !== chorusLyricsRef) {
        chorusLyricsRef = data;
        lyricChorus = detectChorusRangesFromLyrics(data);
        mergedChorus = mergeChorusRanges(officialChorus, lyricChorus);
      }
    };

    let lastTime = performance.now();
    const frame = (t: number) => {
      if (!open || !root.isConnected) {
        ro.disconnect();
        return;
      }
      const dt = Math.min(40, t - lastTime);
      lastTime = t;

      const playing = !player.media.paused;
      const lyricsData = getLyrics();
      syncChorusSources(lyricsData);
      const syncedTime = (player.media.currentTime || 0) - (lyricsData?.offset ?? 0) / 1000;
      // 仅在官方副歌时间戳或歌词重复副歌段内触发副歌/高潮，其余时间 100% 静止不抖
      const mood: Mood = playing ? moodFromChorusRanges(syncedTime, mergedChorus) : 'verse';
      if (root.dataset.mood !== mood) root.dataset.mood = mood;

      // 仅在副歌 / 高潮时间区间内产生强烈抖动；平时 100% 静止
      const beatEnergy =
        mood === 'climax'
          ? 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.012), 2)
          : mood === 'chorus'
            ? 0.35 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.01), 2)
            : 0;
      if (!reduced && playing && (mood === 'chorus' || mood === 'climax')) {
        const amp = (mood === 'climax' ? 2.8 : 1.5) + beatEnergy * (mood === 'climax' ? 2.6 : 1.4);
        const sx = (Math.random() - 0.5) * 2 * amp;
        const sy = (Math.random() - 0.5) * 2 * amp;
        const sr = (Math.random() - 0.5) * (mood === 'climax' ? 0.55 : 0.3);
        pvLayer.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) rotate(${sr.toFixed(2)}deg)`;
      } else if (pvLayer.style.transform) {
        pvLayer.style.transform = '';
      }

      updateLyrics(mood);

      // 1. 舞台光影（精简数量但保留锋利攻击性的白红激光刃 + 柔边光锥）
      sctx.clearRect(0, 0, W, H);
      const isHot = mood === 'chorus' || mood === 'climax';
      const power = (mood === 'climax' ? 1.2 : mood === 'chorus' ? 0.92 : 0.14) + beatEnergy * 0.45;

      if (isHot && beatEnergy > 0.06) {
        sctx.save();
        sctx.globalCompositeOperation = 'lighter';
        const surge = sctx.createRadialGradient(W * 0.5, H * 0.88, 0, W * 0.5, H * 0.72, W * 0.72);
        surge.addColorStop(0, `rgba(255,22,34,${beatEnergy * 0.24})`);
        surge.addColorStop(0.55, `rgba(180,10,22,${beatEnergy * 0.1})`);
        surge.addColorStop(1, 'rgba(120,0,12,0)');
        sctx.fillStyle = surge;
        sctx.fillRect(0, 0, W, H);
        sctx.restore();
      }

      // 底部 9 盏克制柔边红光锥
      const lampCount = 9;
      for (let i = 0; i < lampCount; i++) {
        const px = ((i + 0.5) / lampCount) * W;
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 0.0038 + i * 1.4), 2);
        const a = (0.05 + 0.18 * pulse) * power;
        const sway = Math.sin(t * 0.002 + i * 0.9) * 52 * dpr;
        drawSoftCone(sctx, px, H, px + sway, H * 0.12, 42 * dpr, a, 232, 18, 30, dpr);
        if (isHot) drawEmitterFlare(sctx, px, H - 2 * dpr, (15 + 10 * pulse) * dpr, a * 1.5);
      }

      // 左右仅保留 2 组发射源 × 2 根锋利红激光刀刃（不杂乱，极具冲击力）
      if (isHot) {
        const emitters = [
          { x: W * 0.02, y: H * 0.78, base: -0.46 },
          { x: W * 0.98, y: H * 0.78, base: Math.PI + 0.46 },
        ];
        emitters.forEach((em, ei) => {
          drawEmitterFlare(sctx, em.x, em.y, (28 + beatEnergy * 20) * dpr, 0.82 * Math.min(1.15, power));
          for (let r = 0; r < 2; r++) {
            const sweep = Math.sin(t * (0.0028 + r * 0.0008) + ei * 1.9 + r * 1.1) * 0.22;
            const spread = (r - 0.5) * 0.18;
            const ang = em.base + sweep + spread;
            const len = Math.hypot(W, H) * 1.15;
            const ex = em.x + Math.cos(ang) * len;
            const ey = em.y + Math.sin(ang) * len;
            const strobe = 0.72 + 0.28 * Math.sin(t * 0.015 + ei * 3 + r * 2);
            drawAggressiveLaser(
              sctx,
              em.x,
              em.y,
              ex,
              ey,
              (1.6 + r * 0.7) * dpr,
              (0.5 + beatEnergy * 0.4) * strobe,
              'rgba(255,225,222,A)',
              'rgba(255,18,32,A)'
            );
          }
        });

        // 一束斜穿红雾的冷白强聚光灯
        const spotTopX = W * (0.72 + Math.sin(t * 0.001) * 0.045);
        const spotBotX = W * (0.46 + Math.cos(t * 0.0008) * 0.035);
        drawSoftCone(sctx, spotTopX, 0, spotBotX, H, 84 * dpr, 0.24 + beatEnergy * 0.12, 235, 245, 255, dpr);
        drawAggressiveLaser(sctx, spotTopX, 0, spotBotX, H, 1.8 * dpr, 0.36 + beatEnergy * 0.22, 'rgba(255,255,255,A)', 'rgba(210,232,255,A)');
        drawEmitterFlare(sctx, spotTopX, 4 * dpr, (32 + beatEnergy * 16) * dpr, 0.9, true);
      }

      // 逆光微尘
      for (const d of dust) {
        d.x += d.vx + Math.sin(t * 0.001 + d.phase) * 0.00012;
        d.y += d.vy * (isHot ? 1.8 : 0.9);
        if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
        if (d.x < -0.02) d.x = 1.02;
        if (d.x > 1.02) d.x = -0.02;
        const fl = 0.55 + 0.45 * Math.sin(t * 0.004 + d.phase * 4);
        const a = d.alpha * fl * (isHot ? 1.1 : 0.65);
        sctx.fillStyle = isHot ? `rgba(255,224,218,${a})` : `rgba(218,224,228,${a * 0.8})`;
        sctx.beginPath();
        sctx.arc(d.x * W, d.y * H, d.size * dpr, 0, Math.PI * 2);
        sctx.fill();
      }

      // 2. 前景烈焰火舌 + 高速拖尾火星 + 炙边焦灰
      bctx.clearRect(0, 0, W, H);
      if (flames.length) {
        bctx.save();
        bctx.globalCompositeOperation = 'lighter';
        for (let i = flames.length - 1; i >= 0; i--) {
          const f = flames[i];
          if (f.delay > 0) { f.delay -= dt; continue; }
          f.age += dt;
          if (f.age >= f.life) { flames.splice(i, 1); continue; }
          const p = f.age / f.life;
          f.phase += 0.14;
          f.x += f.vx + Math.sin(f.phase) * 1.3 * dpr;
          f.y += f.vy;
          f.vy *= 0.99;
          const fade = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.35);
          const r = f.radius * (0.65 + p * 0.72);
          bctx.save();
          bctx.translate(f.x, f.y);
          bctx.scale(0.85, f.stretch);
          const g = bctx.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, `rgba(255,246,200,${0.7 * fade})`);
          g.addColorStop(0.28, `rgba(255,132,28,${0.56 * fade})`);
          g.addColorStop(0.65, `rgba(214,24,28,${0.3 * fade})`);
          g.addColorStop(1, 'rgba(180,14,18,0)');
          bctx.fillStyle = g;
          bctx.beginPath();
          bctx.arc(0, 0, r, 0, Math.PI * 2);
          bctx.fill();
          bctx.restore();
        }
        bctx.restore();
      }

      if (sparks.length) {
        bctx.save();
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          if (s.delay > 0) { s.delay -= dt; continue; }
          s.age += dt;
          if (s.age >= s.life) { sparks.splice(i, 1); continue; }
          const p = s.age / s.life;
          s.px = s.x;
          s.py = s.y;
          s.phase += 0.1;
          s.x += s.vx + Math.sin(s.phase) * 1.3 * dpr;
          s.y += s.vy;
          s.vx *= 0.985;
          s.vy *= 0.982;
          s.rot += s.vrot;
          const fade = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.3);
          if (s.isAsh) {
            bctx.save();
            bctx.translate(s.x, s.y);
            bctx.rotate(s.rot);
            bctx.fillStyle = `rgba(52,34,30,${0.78 * fade})`;
            bctx.fillRect(-s.size * 0.6, -s.size * 0.34, s.size * 1.2, s.size * 0.68);
            if (p < 0.55) {
              bctx.strokeStyle = `rgba(255,118,36,${(0.55 - p) * 1.4 * fade})`;
              bctx.lineWidth = dpr;
              bctx.strokeRect(-s.size * 0.6, -s.size * 0.34, s.size * 1.2, s.size * 0.68);
            }
            bctx.restore();
          } else {
            bctx.save();
            bctx.globalCompositeOperation = 'lighter';
            bctx.strokeStyle = `rgba(255,168,72,${0.8 * fade})`;
            bctx.lineWidth = s.size * 0.72;
            bctx.lineCap = 'round';
            bctx.beginPath();
            bctx.moveTo(s.px, s.py);
            bctx.lineTo(s.x, s.y);
            bctx.stroke();

            const r = s.size * (2.8 - p * 1.3);
            const g = bctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
            g.addColorStop(0, `rgba(255,250,224,${fade})`);
            g.addColorStop(0.32, `rgba(255,128,34,${fade * 0.94})`);
            g.addColorStop(0.7, `rgba(214,24,32,${fade * 0.56})`);
            g.addColorStop(1, 'rgba(214,24,32,0)');
            bctx.fillStyle = g;
            bctx.beginPath();
            bctx.arc(s.x, s.y, r, 0, Math.PI * 2);
            bctx.fill();
            bctx.restore();
          }
        }
        bctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
  };

  toggle.onclick = () => {
    if (open) closeScene();
    else openScene();
  };

  // 默认首次进入 451 主题播放页时直接展开 451 PV 舞台（用户关闭后记住偏好）
  if (localStorage.getItem(STORAGE_OPEN) !== 'false') {
    openScene();
  }

  return () => {
    closeScene();
    toggle.remove();
  };
}
