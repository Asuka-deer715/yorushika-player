/**
 * 首页「墨迹与断章」文学意识流视图（Home View）：
 * - 视觉结构融合《雲になる》概念 MV 的书信手稿、水彩墨晕、重力垂流墨滴与光学取景框：
 *   1. 左栏：两列竖排副文 + 开放式制图十字线竖排书法主标题（「让故事，/ 在旋律里继续」），
 *      在「故」字背后晕开主题色水彩墨斑，在「续」字下方垂流一道直连中腰电线的墨滴，并配手写体 "to be continued..."；
 *   2. 中栏：外置四角 L 形取景角标 + 内置大圆对焦环的真实封面相片（保留主页自选画廊轮播，悬停目录可换片预览）；
 *   3. 右栏：横排大字明朝体「留住的一句」书签，自动为句中核心汉字叠加水彩墨斑高光，下方配线框按钮「打开我的音乐」与「浏览作品集」；
 *   4. 下半幅：中腰微垂细电线之下，左下「拾音手記」以随听歌次数延展的正弦声波纹 + 精确次数展示最近聆听，
 *      右下「作品目録」带企划微色点与「← 正在听」实时高亮，悬停联动中间取景框换片。
 */

import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { releases, normalize, type Release } from '../catalog/catalog-data.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import { bookmarks, type Bookmark } from '../lyrics/bookmarks.js';
import { greetingAt, mountHomeGreeting } from './home-greeting.js';
import { mountHomeGallery } from './home-gallery.js';
import { mountTsukiHomeView } from './tsuki-home-view.js';
import { likedSourceLabel } from '../playlists/liked-tracks.js';
import { t } from '../localization/i18n.js';

export interface HomeViewDeps {
  /** 月夜地平线只读取播放快照、提交一次 seek，不干预音源选择。 */
  playbackOrigin?: () => string | undefined;
  playback?: import('./tsuki-home-progress.js').HomePlayback;
  records: MediaRecord[];
  recent: MediaRecord[];
  currentTrackName?: string;
  playCount: (id: string) => number;
  displayName: (raw: string) => string;
  collection: CollectionApi;
  onPlayTrack: (item: MediaRecord, queue: MediaRecord[]) => void;
  onPlayBookmark: (item: Bookmark) => void;
  onOpenRoute: (route: string, audioSource?: boolean) => void;
  onOpenRelease: (releaseId: string) => void;
  onNotify?: (message: string) => void;
}

/** 记住首页左下角「拾音手記 / 我喜欢」当前选中的标签，避免重绘时跳回 */
let homeLowerTab: 'recent' | 'liked' = 'recent';

/** 首页「作品目録」陈列的六部夜鹿核心本篇企划及其专属企划微色点。 */
const FEATURED_RELEASES: ReadonlyArray<{ id: string; roman: string; dot: string }> = [
  { id: '6', roman: 'I', dot: '#7da8c9' },
  { id: '2', roman: 'II', dot: '#6eb58c' },
  { id: '15', roman: 'III', dot: '#d4a259' },
  { id: '18', roman: 'IV', dot: '#5b8fd9' },
  { id: '30', roman: 'V', dot: '#86c2a2' },
  { id: '70', roman: 'VI', dot: '#cf5c54' },
];

const FALLBACK_COVER = '../renderer/yorushika-official-album.jpeg';

/** 无书签时的真实夜鹿开篇断章（仅在用户尚未收藏任何歌词书签时温和兜底）。 */
const DEFAULT_EPIGRAPH = {
  jp: '花ももう終わる',
  source: '03:15 · ヨルシカ - 春泥棒',
  releaseId: '18',
};

/** 将当前日期格式化为中文月日（例如「十二月七日」）。 */
function formatChineseDate(date = new Date()): string {
  const digits = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const toCn = (n: number): string => {
    if (n <= 9) return digits[n];
    if (n === 10) return '十';
    if (n < 20) return '十' + digits[n % 10];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return digits[tens] + '十' + (ones ? digits[ones] : '');
  };
  return `${toCn(date.getMonth() + 1)}月${toCn(date.getDate())}日`;
}

/** 将 YYYY-MM-DD 转为胶片日期戳（MM / DD）。 */
function formatFilmStamp(isoDate?: string): string {
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return `${isoDate.slice(5, 7)} / ${isoDate.slice(8, 10)}`;
  }
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')} / ${String(now.getDate()).padStart(2, '0')}`;
}

/** 将秒数格式化为 mm:ss。 */
function formatBookmarkTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return '';
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

/**
 * 为横排大字书签挑出 1 个最适合晕染水彩墨斑的核心汉字（优先取句末附近的汉字，避开标点与纯助词）。
 */
function pickFocalCharIndex(text: string): number {
  const chars = Array.from(text);
  if (chars.length === 0) return -1;
  // 从后向前优先寻找汉字（CJK Unified Ideographs）
  for (let i = chars.length - 1; i >= 0; i--) {
    if (/[\u4e00-\u9fff]/.test(chars[i])) return i;
  }
  // 无汉字时取倒数第二个非空白字符
  for (let i = chars.length - 1; i >= 0; i--) {
    if (chars[i].trim() && !/[，。、！？!?.\s]/.test(chars[i])) return i;
  }
  return Math.floor(chars.length / 2);
}

/**
 * 生成随听歌次数延展的正弦声波纹 SVG（1~4 次为 1 段轻波，次数越多波纹越长，最多 7 段）。
 */
function createWaveMeter(count: number): HTMLElement {
  const safe = Math.max(1, Math.floor(count));
  const cycles = safe <= 4 ? 1 : safe <= 9 ? 2 : safe <= 15 ? 3 : safe <= 22 ? 4 : safe <= 30 ? 5 : safe <= 45 ? 6 : 7;
  const segW = 11;
  const width = cycles * segW + 4;
  let d = 'M 2 7';
  for (let i = 0; i < cycles; i++) {
    const x0 = 2 + i * segW;
    d += ` Q ${x0 + segW * 0.25} 2.5, ${x0 + segW * 0.5} 7 T ${x0 + segW} 7`;
  }
  const wrap = document.createElement('span');
  wrap.className = 'home-wave-meter';
  wrap.title = `本机累计聆听 ${safe} 次`;
  wrap.setAttribute('aria-label', `播放 ${safe} 次`);
  wrap.innerHTML = `<svg class="home-wave-svg" width="${width}" height="14" viewBox="0 0 ${width} 14" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg><span class="home-wave-count">${safe} 次</span>`;
  return wrap;
}

/** 构造分层水彩墨斑 SVG；451 主题下改为「纸页灼孔」（暖焦晕 + 炭黑焦边 + 明暗交替炽红余烬缘 + 灼红微光孔心）。 */
function inkBlotSvg(cls: string): string {
  if (document.documentElement.dataset.theme === '451') {
    return `<svg class="${cls} is-burn-hole" viewBox="0 0 120 120" aria-hidden="true">
      <g filter="url(#home-ink-bleed)">
        <path class="ink-halo burn-scorch" d="M61 11 C84 9, 103 24, 107 47 C111 70, 99 95, 76 105 C54 112, 26 104, 15 83 C4 60, 12 29, 34 17 C43 12, 52 12, 61 11 Z" fill="url(#home-451-scorch-halo)"/>
        <path class="ink-core burn-void" d="M62 23 C79 22, 93 34, 95 52 C97 70, 87 87, 68 93 C50 98, 31 89, 25 72 C19 54, 27 33, 44 25 C50 23, 56 23, 62 23 Z" fill="url(#home-451-burn-core)" stroke="#ff6624" stroke-width="2.9"/>
        <path class="ink-core burn-hot-rim" d="M62 23 C79 22, 93 34, 95 52 C97 70, 87 87, 68 93 C50 98, 31 89, 25 72 C19 54, 27 33, 44 25 C50 23, 56 23, 62 23 Z" fill="none" stroke="#ffd28a" stroke-width="1.25" stroke-dasharray="16 12 7 15" stroke-linecap="round"/>
      </g>
      <circle class="ink-drop d1 burn-pinhole" cx="99" cy="26" r="2.4" fill="#ff8438"/>
      <circle class="ink-drop d2 burn-pinhole" cx="19" cy="90" r="2.0" fill="#ff5424"/>
      <circle class="ink-drop d3 burn-pinhole" cx="91" cy="99" r="1.7" fill="#ffc470"/>
      <circle class="ink-drop d4 burn-pinhole" cx="24" cy="23" r="1.5" fill="#ff9444"/>
    </svg>`;
  }
  return `<svg class="${cls} is-xuan-wash" viewBox="0 0 120 120" aria-hidden="true">
    <g filter="url(#home-xuan-wash)">
      <path class="ink-halo" d="M62 12 C83 11, 102 26, 105 49 C110 62, 106 82, 92 94 C78 106, 56 110, 39 101 C23 93, 15 74, 19 54 C21 31, 41 13, 62 12 Z" fill="url(#home-xuan-outer)" stroke="var(--accent)" stroke-opacity="0.22" stroke-width="1.1"/>
      <path class="ink-core" d="M56 14 C75 13, 93 27, 97 48 C100 68, 89 89, 70 97 C51 104, 28 96, 20 77 C12 58, 19 34, 36 22 C43 17, 49 14, 56 14 Z" fill="url(#home-xuan-inner)" stroke="var(--accent)" stroke-opacity="0.18" stroke-width="1"/>
    </g>
    <circle class="ink-drop d1" cx="25" cy="22" r="1.4" fill="var(--accent)" opacity="0.5"/>
    <circle class="ink-drop d2" cx="101" cy="36" r="1.1" fill="var(--accent)" opacity="0.44"/>
    <circle class="ink-drop d3" cx="18" cy="82" r="1.2" fill="var(--accent)" opacity="0.38"/>
  </svg>`;
}

/** 为 451 主题首页铺设克制的全幅背景余烬微尘 Canvas（不压字、不突兀，离开首页自动停止）。 */
function startHomeRealFire(root: HTMLElement): void {
  if (document.documentElement.dataset.theme !== '451') return;
  if (root.querySelector('.home-451-ambient-canvas') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'home-451-ambient-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => {
    const rect = root.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    h = canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(root);

  const embers = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.00018,
    vy: -(0.00018 + Math.random() * 0.00042),
    r: 0.9 + Math.random() * 1.9,
    alpha: 0.25 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
  }));

  const tick = (t: number) => {
    if (!canvas.isConnected) {
      ro.disconnect();
      return;
    }
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.x += e.vx + Math.sin(t * 0.001 + e.phase) * 0.00012;
      e.y += e.vy;
      if (e.y < -0.04) { e.y = 1.04; e.x = Math.random(); }
      if (e.x < -0.02) e.x = 1.02;
      if (e.x > 1.02) e.x = -0.02;
      const flicker = 0.5 + 0.5 * Math.sin(t * 0.0045 + e.phase * 3);
      const a = e.alpha * flicker * Math.min(1, e.y * 1.4);
      const gx = e.x * w;
      const gy = e.y * h;
      const gr = e.r * 3.4 * dpr;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, `rgba(255, 224, 178, ${a})`);
      g.addColorStop(0.38, `rgba(232, 74, 42, ${a * 0.72})`);
      g.addColorStop(1, 'rgba(180, 18, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** 判断某部专辑是否包含当前正在播放的曲目（用于点亮「← 正在听」标记）。 */
function matchPlayingReleaseId(trackName?: string): string | null {
  if (!trackName) return null;
  const cleaned = normalize(trackName.replace(/^[^-–—]+[-–—]\s*/, ''));
  if (!cleaned) return null;
  for (const item of FEATURED_RELEASES) {
    const rel = releases.find(r => r.id === item.id);
    if (!rel) continue;
    if (rel.tracks.some(tr => {
      const key = normalize(tr);
      return key && (cleaned === key || cleaned.includes(key) || key.includes(cleaned));
    })) {
      return rel.id;
    }
  }
  return null;
}

/**
 * 触发首页三处夜鹿墨水点落与纸面毛细侵染动画（Web Animations API）：
 * - 在「故」与右侧「留住的一句」核心字处：墨滴自上方坠落触纸 → 向纸纤维慢速晕开 + 微墨点径向溅落 + 字色随浸透反相；
 * - 在「续」字下方：墨池坠落积聚 → 两条粘稠墨流沿重力缓缓垂流直抵中腰电线；
 * - 遵循系统 prefers-reduced-motion，开启减少动态效果时直接呈现最终稳态。
 */
export function playHomeInkAnimation(scope: ParentNode = document): void {
  const root = scope instanceof Element && scope.matches('.home-literary')
    ? scope
    : scope.querySelector<HTMLElement>('.home-literary');
  if (!root) return;
  root.classList.remove('is-ink-waiting');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const isFire451 = document.documentElement.dataset.theme === '451';

  const animateBlot = (svg: Element | null, glyph: Element | null, delay: number) => {
    if (!svg) return;
    const cores = svg.querySelectorAll<SVGElement>('.ink-core');
    const halo = svg.querySelector<SVGElement>('.ink-halo');
    const drops = svg.querySelectorAll<SVGElement>('.ink-drop');

    cores.forEach(c => c.getAnimations().forEach(a => a.cancel()));
    halo?.getAnimations().forEach(a => a.cancel());
    drops.forEach(d => d.getAnimations().forEach(a => a.cancel()));
    glyph?.getAnimations().forEach(a => a.cancel());

    if (isFire451) {
      // 451 主题：灼孔保持高饱和清晰度，文字保持高对比暖象牙白（不再反相成深黑背景色）
      cores.forEach(core => {
        core.animate([
          { opacity: 0, transform: 'scale(0.28)' },
          { opacity: 1, transform: 'scale(1.06)', offset: 0.65 },
          { opacity: 0.98, transform: 'scale(1)' },
        ], { duration: 760, delay, easing: 'cubic-bezier(0.16, 0.9, 0.25, 1)', fill: 'both' });
      });
      halo?.animate([
        { opacity: 0, transform: 'scale(0.24)' },
        { opacity: 0.88, transform: 'scale(1.04)' },
      ], { duration: 1120, delay: delay + 90, easing: 'cubic-bezier(0.14, 0.96, 0.24, 1)', fill: 'both' });
      const vectors = ['translate(-12px, 10px)', 'translate(12px, -10px)', 'translate(-9px, -10px)', 'translate(10px, 9px)'];
      drops.forEach((drop, idx) => {
        drop.animate([
          { opacity: 0, transform: `${vectors[idx % vectors.length]} scale(0)` },
          { opacity: 0.95, transform: 'translate(0, 0) scale(1.25)', offset: 0.65 },
          { opacity: 0.85, transform: 'translate(0, 0) scale(1)' },
        ], { duration: 580, delay: delay + 140 + idx * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
      });
      glyph?.animate([
        { color: '#ece7df' },
        { color: '#fff8ee' },
      ], { duration: 540, delay: delay + 80, easing: 'ease-out', fill: 'both' });
      return;
    }

    const core = cores[0] ?? null;

    // 1. 主水彩云团清透晕开
    core?.animate([
      { opacity: 0, transform: 'scale(0.56)' },
      { opacity: 0.92, transform: 'scale(1.03)', offset: 0.65 },
      { opacity: 0.88, transform: 'scale(1)' },
    ], { duration: 1080, delay, easing: 'cubic-bezier(0.16, 0.92, 0.26, 1)', fill: 'both' });

    // 2. 右下错位叠色水彩层随后浮现，形成透明水彩叠加层次
    halo?.animate([
      { opacity: 0, transform: 'scale(0.52)' },
      { opacity: 0.82, transform: 'scale(1.04)', offset: 0.72 },
      { opacity: 0.78, transform: 'scale(1.01)' },
    ], { duration: 1450, delay: delay + 140, easing: 'cubic-bezier(0.14, 0.96, 0.24, 1)', fill: 'both' });

    // 3. 边缘极细微水花微尘轻落
    drops.forEach((drop, idx) => {
      drop.animate([
        { opacity: 0, transform: 'scale(0.3)' },
        { opacity: 0.52, transform: 'scale(1)' },
      ], { duration: 540, delay: delay + 220 + idx * 60, easing: 'ease-out', fill: 'both' });
    });

    // 4. 文字保持清晰墨色，浮于透明水彩之上
    glyph?.animate([
      { color: 'var(--text)' },
      { color: 'var(--text)' },
    ], { duration: 700, delay: delay + 100, easing: 'ease-out', fill: 'both' });
  };

  // ① 左栏「故」字落墨（140ms）
  const calCell = root.querySelector('.home-cal-cell.has-ink-blot');
  animateBlot(calCell?.querySelector('.home-cell-blot') ?? null, calCell?.querySelector('.home-cal-glyph') ?? null, 140);

  // ② 右栏核心字（如「終」）落墨（480ms）
  const quoteFocus = root.querySelector('.home-ink-focus');
  animateBlot(quoteFocus?.querySelector('.home-quote-blot') ?? null, quoteFocus?.querySelector('.home-ink-glyph') ?? null, 480);

  // ③ 左栏「续」下方墨池点落 + 两条粘稠墨流沿重力缓缓下垂（740ms ~ 2.4s）
  const drip = root.querySelector('.home-ink-drip');
  if (drip) {
    const pool = drip.querySelector<SVGElement>('.drip-pool');
    const halo = drip.querySelector<SVGElement>('.drip-halo');
    const longStream = drip.querySelector<SVGElement>('.drip-long');
    const shortStream = drip.querySelector<SVGElement>('.drip-short');
    const dot = drip.querySelector<SVGElement>('.drip-dot');

    [pool, halo, longStream, shortStream, dot].forEach(el => el?.getAnimations().forEach(a => a.cancel()));

    pool?.animate([
      { opacity: 0, transform: 'translateY(-16px) scale(0.12)' },
      { opacity: 0.9, transform: 'translateY(1px) scale(1.1)', offset: 0.6 },
      { opacity: 0.84, transform: 'translateY(0) scale(1)' },
    ], { duration: 760, delay: 720, easing: 'cubic-bezier(0.18, 0.9, 0.28, 1)', fill: 'both' });

    halo?.animate([
      { opacity: 0, transform: 'scale(0.15)' },
      { opacity: 0.36, transform: 'scale(1.06)' },
    ], { duration: 1350, delay: 840, easing: 'cubic-bezier(0.14, 0.96, 0.24, 1)', fill: 'both' });

    longStream?.animate([
      { strokeDashoffset: 80, opacity: 0 },
      { strokeDashoffset: 72, opacity: 0.86, offset: 0.14 },
      { strokeDashoffset: 0, opacity: 0.84 },
    ], { duration: 1620, delay: 1020, easing: 'cubic-bezier(0.24, 0.82, 0.28, 1)', fill: 'both' });

    shortStream?.animate([
      { strokeDashoffset: 80, opacity: 0 },
      { strokeDashoffset: 70, opacity: 0.84, offset: 0.16 },
      { strokeDashoffset: 0, opacity: 0.8 },
    ], { duration: 1220, delay: 1200, easing: 'cubic-bezier(0.24, 0.82, 0.28, 1)', fill: 'both' });

    dot?.animate([
      { opacity: 0, transform: 'translate(-8px, -10px) scale(0)' },
      { opacity: 0.8, transform: 'translate(0, 0) scale(1.25)', offset: 0.65 },
      { opacity: 0.64, transform: 'translate(0, 0) scale(1)' },
    ], { duration: 560, delay: 980, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
  }
}

/** 挂载首页「墨迹与断章」文学界面并绑定所有真实数据与交互。 */
export function mountHomeView(host: HTMLElement, deps: HomeViewDeps): void {
  if (document.documentElement.dataset.theme === 'tsuki') {
    mountTsukiHomeView(host, deps);
    return;
  }
  const root = document.createElement('div');
  root.className = 'home-literary';

  // 共享纸面纤维侵染滤镜（轻量 SVG feTurbulence + feDisplacementMap，让墨斑边缘自然毛刺晕开）
  const inkFilterHost = document.createElement('div');
  inkFilterHost.className = 'home-ink-defs';
  inkFilterHost.setAttribute('aria-hidden', 'true');
  inkFilterHost.innerHTML = `<svg width="0" height="0" focusable="false">
    <defs>
      <filter id="home-ink-bleed" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="7" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="7" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="home-xuan-wash" x="-24%" y="-24%" width="148%" height="148%">
        <feTurbulence type="fractalNoise" baseFrequency="0.058" numOctaves="4" seed="11" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="6.5" xChannelSelector="R" yChannelSelector="G" result="torn"/>
        <feGaussianBlur in="torn" stdDeviation="0.55"/>
      </filter>
      <linearGradient id="home-xuan-outer" x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.5"/>
        <stop offset="55%" stop-color="var(--accent)" stop-opacity="0.36"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.46"/>
      </linearGradient>
      <linearGradient id="home-xuan-inner" x1="35%" y1="0%" x2="55%" y2="100%">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.72"/>
        <stop offset="52%" stop-color="var(--accent)" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.2"/>
      </linearGradient>
      <linearGradient id="home-xuan-tail" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.62"/>
        <stop offset="58%" stop-color="var(--accent)" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.08"/>
      </linearGradient>
      <radialGradient id="home-451-scorch-halo" cx="50%" cy="50%" r="52%">
        <stop offset="48%" stop-color="#a82c16" stop-opacity="0.88"/>
        <stop offset="76%" stop-color="#6b1a10" stop-opacity="0.56"/>
        <stop offset="100%" stop-color="#2c0b09" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="home-451-burn-core" cx="50%" cy="50%" r="54%">
        <stop offset="0%" stop-color="#070404" stop-opacity="0.96"/>
        <stop offset="68%" stop-color="#1c0807" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#7c1e12" stop-opacity="0.98"/>
      </radialGradient>
    </defs>
  </svg>`;
  root.append(inkFilterHost);

  // 1. 顶部页面主标题「首页」（与其他功能页保持统一）+ 右侧中文日期
  const topMeta = document.createElement('div');
  topMeta.className = 'home-top-meta';
  const pageTitle = document.createElement('h1');
  pageTitle.className = 'home-page-title';
  pageTitle.textContent = t('首页');
  const dateEl = document.createElement('span');
  dateEl.className = 'home-date';
  dateEl.textContent = formatChineseDate();
  topMeta.append(pageTitle, dateEl);
  root.append(topMeta);

  // 2. 上半幅海报级三栏构成：左「竖排副文 + 制图线墨滴书法柱」 × 中「四角取景封面」 × 右「横排大字墨斑书签 + 线框入口」
  const stage = document.createElement('section');
  stage.className = 'home-stage';

  // 2A. 左栏：竖排副文 + 开放式制图线竖排书法柱（「让故事，/ 在旋律里继续」+ 墨晕 + 垂流墨滴）
  const calCol = document.createElement('div');
  calCol.className = 'home-cal-zone';

  // 保留 4 秒后平滑渐隐的问候语（「夜深了」等）
  const greetingWrap = document.createElement('div');
  greetingWrap.className = 'home-greeting';
  greetingWrap.setAttribute('data-home-greeting', '');
  const greetingSpan = document.createElement('span');
  greetingSpan.textContent = greetingAt();
  greetingWrap.append(greetingSpan);
  calCol.append(greetingWrap);

  const calLayout = document.createElement('div');
  calLayout.className = 'home-cal-layout';

  // 最左侧两列极轻竖排副文
  const verticalLead = document.createElement('p');
  verticalLead.className = 'home-vertical-lead';
  verticalLead.innerHTML = `<span>${t('鸣笛消散，')}</span><span>${t('花火已然谢幕。')}</span>`;

  // 开放式制图线竖排书法双列
  const calligraphy = document.createElement('div');
  calligraphy.className = 'home-calligraphy';
  calligraphy.setAttribute('role', 'heading');
  calligraphy.setAttribute('aria-level', '2');
  calligraphy.setAttribute('aria-label', `${t('让故事，')}${t('在旋律里继续。')}`);

  // 右列：让 · 故（叠水彩墨晕）· 事 · ，+ 斜体 to be continued...
  const colRight = document.createElement('div');
  colRight.className = 'home-cal-col is-right';
  const rightChars = Array.from(t('让故事，'));
  rightChars.forEach((ch, idx) => {
    const cell = document.createElement('span');
    cell.className = 'home-cal-cell';
    if (ch === '，' || ch === '。') cell.classList.add('is-punct');
    if (idx === 1) {
      cell.classList.add('has-ink-blot');
      cell.innerHTML = `${inkBlotSvg('home-cell-blot')}<span class="home-cal-glyph">${ch}</span>`;
    } else {
      cell.innerHTML = `<span class="home-cal-glyph">${ch}</span>`;
    }
    colRight.append(cell);
  });
  const tbc = document.createElement('span');
  tbc.className = 'home-cal-tbc';
  tbc.setAttribute('aria-hidden', 'true');
  tbc.innerHTML = 'to be<br>conti-<br>nued...';
  colRight.append(tbc);

  // 左列：在 · 旋 · 律 · 里 · 继 · 续 + 下方重力垂流墨滴直连中腰电线
  const colLeft = document.createElement('div');
  colLeft.className = 'home-cal-col is-left';
  for (const ch of Array.from(t('在旋律里继续'))) {
    const cell = document.createElement('span');
    cell.className = 'home-cal-cell';
    cell.innerHTML = `<span class="home-cal-glyph">${ch}</span>`;
    colLeft.append(cell);
  }
  const drip = document.createElement('div');
  const isFire451 = document.documentElement.dataset.theme === '451';
  drip.className = isFire451 ? 'home-ink-drip is-burn-fissure' : 'home-ink-drip';
  drip.setAttribute('aria-hidden', 'true');
  drip.innerHTML = isFire451
    ? `<svg viewBox="0 0 48 92">
    <g filter="url(#home-ink-bleed)">
      <path class="drip-halo burn-scorch" d="M23 4 C34 4, 41 11, 40 20 C39 29, 32 34, 23 34 C14 34, 8 28, 8 19 C8 10, 15 4, 23 4 Z" fill="url(#home-451-scorch-halo)"/>
      <path class="drip-pool burn-void" d="M23 9 C30 9, 34 14, 33 20 C32 25, 28 28, 23 28 C17 28, 14 24, 14 19 C14 13, 18 9, 23 9 Z" fill="url(#home-451-burn-core)" stroke="#ff6a26" stroke-width="2.1"/>
      <path class="drip-stream drip-long burn-crack" d="M19 24 L21 48 L18 76 L20 87" fill="none" stroke="#080404" stroke-width="4.6" stroke-linecap="round"/>
      <path class="drip-stream drip-long burn-crack-glow" d="M19 24 L21 48 L18 76 L20 87" fill="none" stroke="#ff6c2b" stroke-width="1.65" stroke-linecap="round"/>
      <path class="drip-stream drip-short burn-crack-glow" d="M27 25 L26 56" fill="none" stroke="#f04624" stroke-width="1.35" stroke-linecap="round"/>
    </g>
    <circle class="drip-dot burn-pinhole" cx="35" cy="40" r="1.9" fill="#ff9e4a"/>
  </svg>`
    : `<svg viewBox="0 0 48 92">
    <g filter="url(#home-xuan-wash)">
      <path class="drip-halo" d="M25 6 C34 6, 40 13, 39 22 C41 27, 38 34, 33 35 C31 38, 31 48, 30 74 C30 79, 28 79, 28 74 C28 50, 28 39, 26 36 C24 36, 24 46, 24 84 C24 89, 21 89, 21 84 C21 48, 21 38, 18 35 C13 33, 12 24, 15 17 C17 10, 20 6, 25 6 Z" fill="url(#home-xuan-tail)" stroke="var(--accent)" stroke-opacity="0.24" stroke-width="0.9"/>
      <path class="drip-pool" d="M23 5 C31 5, 37 11, 36 20 C35 28, 29 33, 22 33 C15 33, 11 27, 12 19 C13 11, 17 5, 23 5 Z" fill="url(#home-xuan-inner)"/>
    </g>
    <circle class="drip-dot" cx="38" cy="14" r="1.1" fill="var(--accent)" opacity="0.44"/>
  </svg>`;
  colLeft.append(drip);

  // 制图十字准星角标
  const draftCrosses = document.createElement('span');
  draftCrosses.className = 'home-cal-crosses';
  draftCrosses.setAttribute('aria-hidden', 'true');
  draftCrosses.innerHTML = '<i class="c-tl">+</i><i class="c-tr">+</i><i class="c-br">+</i>';

  calligraphy.append(colRight, colLeft, draftCrosses);
  calLayout.append(verticalLead, calligraphy);
  calCol.append(calLayout);

  // 2B. 中栏：外置四角 L 形取景角标 + 内置大圆对焦环的真实封面相片
  const photoCol = document.createElement('div');
  photoCol.className = 'home-photo-col';

  const figure = document.createElement('figure');
  figure.className = 'home-film-figure';

  const frameWrap = document.createElement('div');
  frameWrap.className = 'home-film-frame-wrap';

  const frame = document.createElement('div');
  frame.className = 'home-film-frame';
  frame.tabIndex = 0;
  frame.setAttribute('role', 'button');
  frame.setAttribute('aria-label', t('查看专辑与作品'));

  const img = document.createElement('img');
  img.src = FALLBACK_COVER;
  img.alt = 'だから僕は音楽を辞めた 专辑封面';
  img.className = 'home-film-img';

  const vignette = document.createElement('span');
  vignette.className = 'home-film-vignette';
  vignette.setAttribute('aria-hidden', 'true');

  const focusRing = document.createElement('div');
  focusRing.className = 'home-film-ring';
  focusRing.setAttribute('aria-hidden', 'true');
  focusRing.innerHTML = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="76" fill="none" stroke="rgba(255,250,240,0.34)" stroke-width="0.9"/></svg>';

  frame.append(img, vignette, focusRing);

  // 外置四角 L 形取景裁切标
  const brackets = document.createElement('span');
  brackets.className = 'home-film-brackets';
  brackets.setAttribute('aria-hidden', 'true');
  brackets.innerHTML = '<i class="b-tl"></i><i class="b-tr"></i><i class="b-bl"></i><i class="b-br"></i>';

  frameWrap.append(frame, brackets);

  const captionMeta = document.createElement('div');
  captionMeta.className = 'home-film-meta';
  const figcaption = document.createElement('figcaption');
  figcaption.className = 'home-film-caption';
  figcaption.innerHTML = 'だから僕は音楽を辞めた<br>ヨルシカ · 官方作品封面';
  const stamp = document.createElement('span');
  stamp.className = 'home-film-date-inline';
  stamp.textContent = formatFilmStamp('2019-04-10');
  captionMeta.append(figcaption, stamp);

  figure.append(frameWrap, captionMeta);
  photoCol.append(figure);

  let previewReleaseId: string | null = null;
  let coverRequestToken = 0;
  let galleryDefaultSrc = FALLBACK_COVER;
  let galleryDefaultCaptionHtml = figcaption.innerHTML;

  const triggerShutter = (el: HTMLElement) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.classList.remove('is-shuttering');
    void el.offsetWidth;
    el.classList.add('is-shuttering');
  };

  const openCurrentPhotoTarget = () => {
    if (previewReleaseId) deps.onOpenRelease(previewReleaseId);
    else deps.onOpenRoute('catalog');
  };
  frame.onclick = openCurrentPhotoTarget;
  frame.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openCurrentPhotoTarget();
    }
  };

  // 2C. 右栏：横排大字明朝体「留住的一句」+ 核心字水彩墨斑高光 + 极简线框入口按钮
  const quoteCol = document.createElement('div');
  quoteCol.className = 'home-quote-col';

  let bookmarkIndex = 0;

  const renderQuote = (blink = false) => {
    quoteCol.replaceChildren();
    const list = bookmarks();
    const hasBookmark = list.length > 0;
    if (hasBookmark) bookmarkIndex = bookmarkIndex % list.length;
    const activeBookmark = hasBookmark ? list[bookmarkIndex] : null;

    // 顶部细眉：左「留住的一句」+ 右斜体编号「01 / 06」
    const head = document.createElement('div');
    head.className = 'home-quote-head';
    const label = document.createElement('span');
    label.textContent = t('留住的一句');
    const counter = document.createElement('span');
    counter.className = 'home-quote-counter';
    counter.textContent = hasBookmark
      ? `${String(bookmarkIndex + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`
      : '01 / 01';
    head.append(label, counter);

    // 横排大字明朝书签，自动为句中核心汉字叠加水彩墨斑
    const rawText = activeBookmark ? activeBookmark.text : DEFAULT_EPIGRAPH.jp;
    const chars = Array.from(rawText);
    const focalIdx = pickFocalCharIndex(rawText);

    const quoteDisplay = document.createElement('div');
    quoteDisplay.className = 'home-quote-display';
    if (chars.length > 16) quoteDisplay.classList.add('is-long');
    else if (chars.length > 10) quoteDisplay.classList.add('is-medium');
    quoteDisplay.tabIndex = 0;
    quoteDisplay.setAttribute('role', 'button');
    quoteDisplay.title = activeBookmark ? t('点击从此句时间点起播') : t('前往专辑与作品');

    chars.forEach((ch, idx) => {
      if (idx === focalIdx) {
        const focus = document.createElement('span');
        focus.className = 'home-ink-focus';
        focus.innerHTML = `${inkBlotSvg('home-quote-blot')}<span class="home-ink-glyph"></span>`;
        focus.querySelector<HTMLElement>('.home-ink-glyph')!.textContent = ch;
        quoteDisplay.append(focus);
      } else {
        quoteDisplay.append(document.createTextNode(ch));
      }
    });

    const playCurrentQuote = () => {
      if (activeBookmark) deps.onPlayBookmark(activeBookmark);
      else deps.onOpenRelease(DEFAULT_EPIGRAPH.releaseId);
    };
    quoteDisplay.onclick = playCurrentQuote;
    quoteDisplay.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        playCurrentQuote();
      }
    };

    // 出处与细微控制行（从此句起播 → · 换一句）
    const meta = document.createElement('div');
    meta.className = 'home-quote-meta';
    const timeLabel = activeBookmark ? formatBookmarkTime(activeBookmark.time) : '';
    const songLabel = activeBookmark ? deps.displayName(activeBookmark.title || activeBookmark.id) : DEFAULT_EPIGRAPH.source;
    const sourceText = document.createElement('span');
    sourceText.className = 'home-quote-source';
    sourceText.textContent = timeLabel ? `${timeLabel}  ${songLabel}` : songLabel;

    const subActions = document.createElement('div');
    subActions.className = 'home-quote-links';
    const playLink = document.createElement('button');
    playLink.type = 'button';
    playLink.className = 'home-text-link';
    playLink.textContent = activeBookmark ? t('从此句起播 →') : t('翻阅作品 →');
    playLink.onclick = playCurrentQuote;
    subActions.append(playLink);

    if (list.length > 1) {
      const nextLink = document.createElement('button');
      nextLink.type = 'button';
      nextLink.className = 'home-text-link is-muted';
      nextLink.textContent = t('换一句');
      nextLink.onclick = () => {
        if (
          document.documentElement.dataset.theme === '451'
          && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          if (quoteDisplay.classList.contains('is-451-burning')) return;
          quoteDisplay.classList.add('is-451-burning');
          setTimeout(() => {
            bookmarkIndex = (bookmarkIndex + 1) % list.length;
            renderQuote(true);
          }, 210);
          return;
        }
        bookmarkIndex = (bookmarkIndex + 1) % list.length;
        renderQuote(true);
      };
      subActions.append(nextLink);
    }

    const manageLink = document.createElement('button');
    manageLink.type = 'button';
    manageLink.className = 'home-text-link is-muted';
    manageLink.textContent = t('全部书签');
    manageLink.onclick = () => deps.onOpenRoute('bookmarks');
    subActions.append(manageLink);

    meta.append(sourceText, subActions);

    // 底部极简线框主按钮（[ 打开我的音乐 ] + 浏览作品集 →）
    const ctaRow = document.createElement('div');
    ctaRow.className = 'home-cta-row';
    const myMusicBtn = document.createElement('button');
    myMusicBtn.type = 'button';
    myMusicBtn.className = 'home-outline-btn';
    myMusicBtn.textContent = t('打开我的音乐');
    myMusicBtn.onclick = () => deps.onOpenRoute('imports', true);

    const browseBtn = document.createElement('button');
    browseBtn.type = 'button';
    browseBtn.className = 'home-text-link';
    browseBtn.textContent = `${t('浏览作品集')} →`;
    browseBtn.onclick = () => deps.onOpenRoute('catalog');

    ctaRow.append(myMusicBtn, browseBtn);

    quoteCol.append(head, quoteDisplay, meta, ctaRow);
    if (blink) {
      const is451 = document.documentElement.dataset.theme === '451';
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (is451 && !reduceMotion) {
        // 451 主题：切换书签时以火星灼燃浮现替代墨水滴落
        quoteDisplay.classList.add('is-451-igniting');
        const blot = quoteDisplay.querySelector('.home-quote-blot');
        blot?.querySelector<SVGElement>('.burn-void')?.animate([
          { opacity: 0, transform: 'scale(0.32)' },
          { opacity: 0.96, transform: 'scale(1.06)', offset: 0.65 },
          { opacity: 0.94, transform: 'scale(1)' },
        ], { duration: 480, easing: 'cubic-bezier(0.16, 0.9, 0.25, 1)', fill: 'both' });
        blot?.querySelector<SVGElement>('.burn-scorch')?.animate([
          { opacity: 0, transform: 'scale(0.28)' },
          { opacity: 0.68, transform: 'scale(1.04)' },
        ], { duration: 680, delay: 60, easing: 'cubic-bezier(0.16, 0.9, 0.25, 1)', fill: 'both' });
      } else {
        triggerShutter(quoteDisplay);
        // 切换书签时立刻在新句核心汉字上重新点落墨水侵染
        const focus = quoteDisplay.querySelector('.home-ink-focus');
        const blot = focus?.querySelector('.home-quote-blot') ?? null;
        const glyph = focus?.querySelector('.home-ink-glyph') ?? null;
        if (blot && !reduceMotion) {
          blot.querySelector<SVGElement>('.ink-core')?.animate([
            { opacity: 0, transform: 'translateY(-24px) scale(0.14)' },
            { opacity: 0.72, transform: 'translateY(0) scale(1.1)', offset: 0.62 },
            { opacity: 0.58, transform: 'translateY(0) scale(1)' },
          ], { duration: 840, easing: 'cubic-bezier(0.16, 0.92, 0.26, 1)', fill: 'both' });
          blot.querySelector<SVGElement>('.ink-halo')?.animate([
            { opacity: 0, transform: 'scale(0.14)' },
            { opacity: 0.38, transform: 'scale(1.05)' },
          ], { duration: 1450, delay: 110, easing: 'cubic-bezier(0.14, 0.96, 0.24, 1)', fill: 'both' });
          glyph?.animate([
            { color: 'var(--text)' },
            { color: 'var(--bg)' },
          ], { duration: 760, delay: 100, easing: 'ease-out', fill: 'both' });
        }
      }
    }
  };

  renderQuote(false);

  const onBookmarksChanged = () => {
    if (!root.isConnected) {
      window.removeEventListener('bookmarks-changed', onBookmarksChanged);
      return;
    }
    bookmarkIndex = 0;
    renderQuote(true);
  };
  window.addEventListener('bookmarks-changed', onBookmarksChanged);

  stage.append(calCol, photoCol, quoteCol);
  root.append(stage);

  // 3. 中腰微垂电线分割线（承接上方垂流墨滴）
  const wire = document.createElement('div');
  wire.className = 'home-wire';
  wire.setAttribute('aria-hidden', 'true');
  wire.innerHTML = '<svg viewBox="0 0 1000 18" preserveAspectRatio="none"><path d="M 0 3 Q 500 17 1000 4" fill="none" stroke="currentColor" stroke-width="1"/></svg>';
  root.append(wire);

  // 4. 下半幅：左下「拾音手記（声波纹 + 精确次数）」 × 右下「作品目録（企划色点 + 实时正在听）」
  const lower = document.createElement('section');
  lower.className = 'home-lower';

  // 4A. 左下：拾音手記 × 我喜欢（支持实时响应底栏点红心）
  const recentSec = document.createElement('div');
  recentSec.className = 'home-recent-section';

  const recentHead = document.createElement('div');
  recentHead.className = 'home-lower-head';
  const lowerTabs = document.createElement('div');
  lowerTabs.className = 'home-lower-tabs';
  lowerTabs.setAttribute('role', 'tablist');
  lowerTabs.setAttribute('aria-label', t('首页曲目栏'));

  const recentTabBtn = document.createElement('button');
  recentTabBtn.type = 'button';
  recentTabBtn.className = 'home-lower-tab';
  recentTabBtn.setAttribute('role', 'tab');
  recentTabBtn.textContent = t('拾音手記');

  const likedTabBtn = document.createElement('button');
  likedTabBtn.type = 'button';
  likedTabBtn.className = 'home-lower-tab';
  likedTabBtn.setAttribute('role', 'tab');
  likedTabBtn.textContent = `♥ ${t('我喜欢')}`;

  lowerTabs.append(recentTabBtn, likedTabBtn);
  const recentSub = document.createElement('small');
  recentSub.textContent = t('播放记录保存在本机');
  recentHead.append(lowerTabs, recentSub);
  recentSec.append(recentHead);

  const recentBody = document.createElement('div');
  recentBody.className = 'home-lower-body';
  recentSec.append(recentBody);

  const renderRecentList = () => {
    recentBody.replaceChildren();
    if (deps.recent.length > 0) {
      const listEl = document.createElement('div');
      listEl.className = 'home-anthology-list';
      const shown = deps.recent.slice(0, 6);
      shown.forEach((item, idx) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'home-anthology-row';
        row.disabled = false; // 缺失文件交给统一播放恢复入口。
        const display = item.kind === 'audio' ? deps.displayName(item.name) : item.name;
        row.setAttribute('aria-label', `${t('播放')} ${display}`);

        const num = document.createElement('span');
        num.className = 'home-row-no';
        num.textContent = String(idx + 1).padStart(2, '0');

        const title = document.createElement('span');
        title.className = 'home-row-title';
        title.textContent = display;

        const spacer = document.createElement('span');
        spacer.className = 'home-row-spacer';

        row.append(num, title, spacer);
        if (item.missing) {
          const missing = document.createElement('small');
          missing.className = 'home-row-missing';
          missing.textContent = t('文件不可用');
          row.append(missing);
        } else {
          row.append(createWaveMeter(deps.playCount(item.id)));
        }

        row.onclick = () => deps.onPlayTrack(item, shown.filter(entry => !entry.missing));
        listEl.append(row);
      });
      recentBody.append(listEl);
    } else {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'home-empty';
      const emptyLead = document.createElement('p');
      emptyLead.className = 'home-empty-lead';
      emptyLead.textContent = t('纸页尚白，还没有留下听歌的刻痕。');
      const emptyDesc = document.createElement('p');
      emptyDesc.className = 'home-empty-desc';
      emptyDesc.textContent = t('导入本机收藏，或在我的主页连接在线音乐账号后，最近听过的歌曲会显示在这里。');

      const actions = document.createElement('div');
      actions.className = 'home-empty-actions';
      const importBtn = document.createElement('button');
      importBtn.type = 'button';
      importBtn.className = 'home-outline-btn';
      importBtn.textContent = t('导入本地音乐');
      importBtn.onclick = () => deps.onOpenRoute('imports', true);

      const onlineBtn = document.createElement('button');
      onlineBtn.type = 'button';
      onlineBtn.className = 'home-text-link';
      onlineBtn.textContent = `${t('连接在线账号')} →`;
      onlineBtn.onclick = () => deps.onOpenRoute('profile');

      actions.append(importBtn, onlineBtn);
      emptyBox.append(emptyLead, emptyDesc, actions);
      recentBody.append(emptyBox);
    }
  };

  let likedRows: MediaRecord[] = [];
  let likedTicket = 0;

  const renderLikedList = () => {
    recentBody.replaceChildren();
    if (!likedRows.length) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'home-empty';
      const emptyLead = document.createElement('p');
      emptyLead.className = 'home-empty-lead';
      emptyLead.textContent = t('还没有点亮喜欢的歌曲。');
      const emptyDesc = document.createElement('p');
      emptyDesc.className = 'home-empty-desc';
      emptyDesc.textContent = t('播放任意曲目时，点击底部播放栏歌名旁的爱心即可收进这里。');
      emptyBox.append(emptyLead, emptyDesc);
      recentBody.append(emptyBox);
      return;
    }

    const listEl = document.createElement('div');
    listEl.className = 'home-anthology-list home-liked-list';
    const queue = likedRows.map(item => deps.records.find(r => r.id === item.id) ?? item);
    queue.forEach((item, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'home-liked-row';

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'home-anthology-row';
      const display = item.kind === 'audio' ? deps.displayName(item.name) : item.name;
      row.setAttribute('aria-label', `${t('播放')} ${display}`);

      const num = document.createElement('span');
      num.className = 'home-row-no';
      num.textContent = String(idx + 1).padStart(2, '0');

      const title = document.createElement('span');
      title.className = 'home-row-title';
      title.textContent = display;

      const spacer = document.createElement('span');
      spacer.className = 'home-row-spacer';

      const src = document.createElement('small');
      src.className = 'home-liked-source';
      src.textContent = likedSourceLabel(item.id);

      row.append(num, title, spacer, src);
      row.onclick = () => deps.onPlayTrack(item, queue);

      const unlike = document.createElement('button');
      unlike.type = 'button';
      unlike.className = 'home-liked-heart';
      unlike.textContent = '♥';
      unlike.title = t('取消喜欢');
      unlike.setAttribute('aria-label', `${t('取消喜欢')} ${display}`);
      unlike.onclick = async () => {
        if (!deps.collection.setLikedTrack) return;
        unlike.disabled = true;
        try {
          await deps.collection.setLikedTrack(item, false);
          window.dispatchEvent(new Event('liked-tracks-changed'));
        } catch (error) {
          unlike.disabled = false;
          deps.onNotify?.((error as Error).message);
        }
      };

      wrap.append(row, unlike);
      listEl.append(wrap);
    });
    recentBody.append(listEl);
  };

  const syncLowerTab = () => {
    recentTabBtn.setAttribute('aria-selected', String(homeLowerTab === 'recent'));
    likedTabBtn.setAttribute('aria-selected', String(homeLowerTab === 'liked'));
    likedTabBtn.textContent = likedRows.length ? `♥ ${t('我喜欢')} (${likedRows.length})` : `♥ ${t('我喜欢')}`;
    recentSub.textContent = homeLowerTab === 'liked' ? t('已点亮红心的曲目') : t('播放记录保存在本机');
    if (homeLowerTab === 'liked') renderLikedList();
    else renderRecentList();
  };

  const refreshLiked = async () => {
    if (!deps.collection.likedTracks) return;
    const ticket = ++likedTicket;
    try {
      const saved = await deps.collection.likedTracks();
      if (!root.isConnected || ticket !== likedTicket) return;
      likedRows = saved;
      syncLowerTab();
    } catch {
      /* 读取失败静默保持现状 */
    }
  };

  recentTabBtn.onclick = () => {
    homeLowerTab = 'recent';
    syncLowerTab();
  };
  likedTabBtn.onclick = () => {
    homeLowerTab = 'liked';
    syncLowerTab();
  };

  const onLikedChanged = () => {
    if (!root.isConnected) {
      window.removeEventListener('liked-tracks-changed', onLikedChanged);
      return;
    }
    void refreshLiked();
  };
  window.addEventListener('liked-tracks-changed', onLikedChanged);

  syncLowerTab();
  void refreshLiked();

  // 4B. 右下：作品目録（企划微色点 + 实时「← 正在听」标记 + 悬停联动中间取景相片）
  const indexSec = document.createElement('div');
  indexSec.className = 'home-index-section';

  const indexHead = document.createElement('div');
  indexHead.className = 'home-lower-head';
  const indexTitle = document.createElement('h2');
  indexTitle.textContent = t('作品目録');
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'home-text-link';
  allBtn.textContent = `${t('全部作品')} →`;
  allBtn.onclick = () => deps.onOpenRoute('catalog');
  indexHead.append(indexTitle, allBtn);
  indexSec.append(indexHead);

  const playingReleaseId = matchPlayingReleaseId(deps.currentTrackName);
  const indexList = document.createElement('div');
  indexList.className = 'home-album-index';

  const previewRelease = (rel: Release) => {
    if (previewReleaseId === rel.id) return;
    if (!previewReleaseId) {
      galleryDefaultSrc = img.src || FALLBACK_COVER;
      galleryDefaultCaptionHtml = figcaption.innerHTML;
    }
    previewReleaseId = rel.id;
    const token = ++coverRequestToken;

    stamp.textContent = formatFilmStamp(rel.date);
    figcaption.replaceChildren(
      document.createTextNode(rel.name),
      document.createElement('br'),
      document.createTextNode(`ヨルシカ · ${rel.date.slice(0, 4)}`)
    );
    triggerShutter(frame);

    void window.catalogCoverCache.get(rel.id).catch(() => '').then(cached => {
      if (token !== coverRequestToken || !root.isConnected) return;
      if (cached) {
        img.src = cached;
        img.alt = `${rel.name} 封面`;
        return;
      }
      return releaseCover(deps.collection, rel).then(url => {
        if (token !== coverRequestToken || !root.isConnected) return;
        img.src = url || galleryDefaultSrc || FALLBACK_COVER;
        img.alt = `${rel.name} 封面`;
      }).catch(() => {});
    });
  };

  for (const spec of FEATURED_RELEASES) {
    const rel = releases.find(r => r.id === spec.id);
    if (!rel) continue;
    const isPlaying = playingReleaseId === rel.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'home-album-row';
    if (isPlaying) btn.classList.add('is-playing');

    const left = document.createElement('span');
    left.className = 'home-album-left';
    const roman = document.createElement('span');
    roman.className = 'home-album-roman';
    roman.textContent = spec.roman;
    const dot = document.createElement('span');
    dot.className = 'home-album-dot';
    dot.style.background = spec.dot;
    dot.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'home-album-name';
    name.textContent = rel.name;
    left.append(roman, dot, name);

    if (isPlaying) {
      const tag = document.createElement('span');
      tag.className = 'home-album-playing';
      tag.textContent = `← ${t('正在听')}`;
      left.append(tag);
    }

    const year = document.createElement('span');
    year.className = 'home-album-year';
    year.textContent = rel.date.slice(0, 4);

    btn.append(left, year);
    btn.onmouseenter = () => previewRelease(rel);
    btn.onfocus = () => previewRelease(rel);
    btn.onclick = () => deps.onOpenRelease(rel.id);
    indexList.append(btn);
  }

  indexList.onmouseleave = () => {
    if (!previewReleaseId) return;
    previewReleaseId = null;
    coverRequestToken++;
    img.src = galleryDefaultSrc || FALLBACK_COVER;
    figcaption.innerHTML = galleryDefaultCaptionHtml;
    stamp.textContent = formatFilmStamp('2019-04-10');
  };

  indexSec.append(indexList);
  lower.append(recentSec, indexSec);
  root.append(lower);

  host.replaceChildren(root);

  // 点击书法区可随时重播一次落墨侵染动效
  calligraphy.title = t('点击重看墨水侵染动效');
  calligraphy.style.cursor = 'pointer';
  calligraphy.onclick = () => playHomeInkAnimation(root);
  startHomeRealFire(root);

  // 若开场动画仍在遮挡屏幕，先保持待落墨态，待开场结束由 app.ts 正式触发；否则立刻播放落墨侵染
  const waitingForIntro = document.body.classList.contains('boot-pending') || Boolean(document.querySelector('.intro'));
  if (waitingForIntro && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('is-ink-waiting');
  } else {
    playHomeInkAnimation(root);
  }

  // 延续原有启动问候渐隐与主页封面轮播
  mountHomeGreeting();
  void mountHomeGallery(figure);
}
