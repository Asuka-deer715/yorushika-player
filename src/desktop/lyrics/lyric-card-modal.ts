import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {loadCardCover} from './card-cover.js';
import {ensureCardFonts} from './card-font-loading.js';
import type { LyricLine, Lyrics } from '../../shared/collection.js';
import { playbackLyricRows } from './lyric-row-alignment.js';
import type { LyricCardAssetsApi } from '../../shared/sharing.js';
import { isOfficialMarkSrc } from '../shell/official-mark.js';
import { syncDialogTitlebar } from '../shell/dialog-titlebar.js';
void (0 as unknown as LyricCardAssetsApi);
import { analyzeCover, FALLBACK_SEED } from './card-generator/color.js';
import {
  fallbackAnalysis,
  FONT_PRESETS,
  groupsOf,
  makeDefaultCover,
  prepareCover,
  ratioFor,
  renderCard,
  TEMPLATE_INFO,
  TEMPLATE_ORDER,
} from './card-generator/render/index.js';

export interface LyricCardLaunchInput {
  /** 曲名 */
  title: string;
  /** 歌手 */
  artist: string;
  /** 完整歌词轨道或预置歌词文本 */
  lyricsData?: Lyrics;
  /** 指定初始歌词文本（如从歌词书签进入时） */
  initialLyricsText?: string;
  /** 当前播放秒数（用于自动截取附近歌词片段并填充进度条） */
  currentTimeSec?: number;
  /** 总时长秒数 */
  durationSec?: number;
  /** 当前封面原始地址（local-media:// / https:// / assets/） */
  coverUrl?: string;
  /** 可选歌曲链接（用于卡片二维码） */
  shareUrl?: string;
  /** 全局提示回调 */
  onNotify: (message: string, duration?: number) => void;
}

type CardTemplateId = 'compact' | 'classic' | 'immersive' | 'depth' | 'quiet';
type CardVariant = 'content' | 'tonal' | 'vibrant' | 'mono';
type CardDarkMode = 'auto' | 'light' | 'dark';
type CardBlurLevel = 'light' | 'mid' | 'heavy';

interface CoverSwatch {
  hex: string;
  L: number;
  C: number;
  H: number;
  share: number;
  role: string;
}

interface CoverAnalysis {
  swatches: CoverSwatch[];
  defaultIndex: number;
  accent: string | null;
  meanL: number;
  focus: { x: number; y: number };
  edges: { top: string; bottom: string };
}

interface RenderHitBox {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const formatClock = (seconds: number | undefined): string => {
  if (!Number.isFinite(seconds) || !seconds || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * 从播放器结构化双语歌词中提取适合分享卡片排版的文本：
 * - 若每句都有译文，按原文/译文两行一组排列；部分缺译时使用空行分段，避免后续原文被误当译文；
 * - 若仅有原文，则单语逐行排列（对应 `parseMode: 'single'`）；
 * - `aroundSec` 存在时默认截取当前播放句前后共 4~5 句，避免整首歌过长难以阅读。
 */
export function buildInitialCardLyrics(
  data: Lyrics | undefined,
  aroundSec?: number,
  fullSong = false
): { text: string; parseMode: 'bilingual' | 'blocks' | 'single'; focusIndex: number | null } {
  if (!data) return { text: '', parseMode: 'bilingual', focusIndex: null };
  const originals = data.tracks.original.filter(l => l.text.trim());
  if (!originals.length) return { text: '', parseMode: 'bilingual', focusIndex: null };

  const hasTimedTrans = data.tracks.translation.some(l => l.time !== null && l.text.trim());
  const plainTrans = data.tracks.translation.filter(l => l.time === null && l.text.trim());
  // A source line is one card line even if its provider text contains line breaks.
  const cardLine = (text: string) => text.trim().replace(/\s*[\r\n]+\s*/g, ' ');

  let sliceStart = 0;
  let sliceEnd = originals.length;
  let activeIdxInOriginal = -1;

  if (typeof aroundSec === 'number' && Number.isFinite(aroundSec)) {
    const adjusted = aroundSec - (data.offset || 0) / 1000;
    for (let i = 0; i < originals.length; i++) {
      const t = originals[i].time;
      if (t !== null && t <= adjusted) activeIdxInOriginal = i;
    }
    if (!fullSong && originals.length > 5) {
      const center = activeIdxInOriginal >= 0 ? activeIdxInOriginal : 0;
      sliceStart = Math.max(0, Math.min(originals.length - 5, center - 1));
      sliceEnd = Math.min(originals.length, sliceStart + 5);
    }
  } else if (!fullSong && originals.length > 6) {
    sliceEnd = 6;
  }

  const picked = originals.slice(sliceStart, sliceEnd);
  const focusIndex =
    activeIdxInOriginal >= sliceStart && activeIdxInOriginal < sliceEnd
      ? activeIdxInOriginal - sliceStart
      : null;

  if (hasTimedTrans) {
    // Use the same source-time matching as playback, including timing adjustments
    // and unambiguous nearby translations. Never attach auxiliary-only rows.
    const translations = new Map<LyricLine, string>();
    const tracks = {
      ...data.tracks,
      original: originals,
      translation: data.tracks.translation.filter(l => l.text.trim()),
    };
    for (const row of playbackLyricRows(tracks, ['original', 'translation'])) {
      if (row.secondary || !row.tracks.original.length) continue;
      const translation = row.tracks.translation.map(l => cardLine(l.text)).filter(Boolean).join(' ');
      for (const original of row.tracks.original) translations.set(original, translation);
    }

    const pairs = picked.map(row => ({
      original: cardLine(row.text),
      translation: translations.get(row) ?? '',
    }));
    if (pairs.every(pair => !pair.translation)) {
      return { text: pairs.map(pair => pair.original).join('\n'), parseMode: 'single', focusIndex };
    }
    if (pairs.every(pair => pair.translation)) {
      return {
        text: pairs.map(pair => pair.original + '\n' + pair.translation).join('\n'),
        parseMode: 'bilingual',
        focusIndex,
      };
    }
    // Bilingual mode drops empty lines, so a missing translation would shift
    // every subsequent pair. Existing blocks mode preserves original-only rows.
    return {
      text: pairs.map(pair => pair.translation ? pair.original + '\n' + pair.translation : pair.original).join('\n\n'),
      parseMode: 'blocks',
      focusIndex,
    };
  }

  if (plainTrans.length === originals.length) {
    const lines: string[] = [];
    for (let i = sliceStart; i < sliceEnd; i++) {
      lines.push(originals[i].text.trim());
      lines.push(plainTrans[i].text.trim());
    }
    return { text: lines.join('\n'), parseMode: 'bilingual', focusIndex };
  }

  return {
    text: picked.map(r => r.text.trim()).join('\n'),
    parseMode: 'single',
    focusIndex,
  };
}

/**
 * 安全加载可用于 Canvas 导出的无跨域污染（Untainted）封面图像：
 * - `local-media://` 走特权协议 `fetch -> blob URL`；
 * - 在线白名单封面或内置资源走主进程 `window.lyricCardAssets.readCover` 转为安全 DataURL；
 * - 兜底使用合作项目内置的夜空月色电线杆默认封面。
 */
async function loadUntaintedCoverImage(
  sourceUrl: string | undefined
): Promise<{ element: HTMLImageElement | HTMLCanvasElement; revoke?: () => void }> {
  if (!sourceUrl || isOfficialMarkSrc(sourceUrl)) {
    return { element: makeDefaultCover() as HTMLCanvasElement };
  }

  try {
    if (sourceUrl.startsWith('local-media://') || sourceUrl.startsWith('blob:')) {
      const response = await fetch(sourceUrl);
      if (!response.ok) throw new Error('local cover fetch failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.src = objectUrl;
      await img.decode();
      return { element: img, revoke: () => URL.revokeObjectURL(objectUrl) };
    }

    if (sourceUrl.startsWith('data:') || window.lyricCardAssets) {
      return { element: await loadCardCover(sourceUrl, source => window.lyricCardAssets.readCover(source)) };
    }
  } catch {
    throw new Error('封面读取失败，可用“更换封面”重试');
  }

  return { element: makeDefaultCover() as HTMLCanvasElement };
}

/**
 * 打开「歌词分享卡片生成器」弹窗工作台（合作授权自 spacedge/lyric-card-generator · Lyrics 4U）。
 */
export function openLyricCardModal(input: LyricCardLaunchInput): void {
  document.querySelector<HTMLDialogElement>('dialog.lyric-card-dialog')?.remove();

  const initialExtract = input.initialLyricsText
    ? {
        text: input.initialLyricsText.trim(),
        parseMode: (input.initialLyricsText.includes('\n') ? 'bilingual' : 'single') as 'bilingual' | 'single',
        focusIndex: 0 as number | null,
      }
    : buildInitialCardLyrics(input.lyricsData, input.currentTimeSec, false);

  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;

  const cardState = {
    template: 'classic' as CardTemplateId,
    ratio: 'auto' as 'auto' | '4:5' | '9:16' | '1:1',
    title: input.title || '未知曲目',
    artist: input.artist || 'ヨルシカ',
    lyrics: initialExtract.text,
    parseMode: initialExtract.parseMode as 'bilingual' | 'blocks' | 'single',
    focus: initialExtract.focusIndex !== null ? [initialExtract.focusIndex] : ([] as number[]),
    seed: FALLBACK_SEED as string,
    variant: 'content' as CardVariant,
    dark: {
      compact: 'auto' as CardDarkMode,
      classic: 'auto' as CardDarkMode,
      immersive: 'auto' as CardDarkMode,
      depth: 'auto' as CardDarkMode,
      quiet: 'auto' as CardDarkMode,
    },
    blur: {
      immersive: 'mid' as CardBlurLevel,
      depth: 'mid' as CardBlurLevel,
    },
    depthX: null as number | null,
    font: 'serif' as 'sans' | 'serif' | 'round' | 'hand',
    scale: 1,
    lineGap: 'normal' as 'tight' | 'normal' | 'loose',
    align: 'left' as 'left' | 'center',
    showTrans: true,
    showRuby: true,
    watermark: true,
    extras: {
      date: false,
      dateText: dateStr,
      note: false,
      noteText: 'Yorushika Player',
      progress: Boolean(input.durationSec && input.durationSec > 0),
      cur: formatClock(input.currentTimeSec),
      dur: formatClock(input.durationSec),
      qr: Boolean(input.shareUrl),
      link: input.shareUrl ?? '',
      source: '',
    },
  };

  const defaultCanvas = makeDefaultCover() as HTMLCanvasElement;
  let coverRevoke: (() => void) | undefined;
  let coverPrepared = prepareCover(defaultCanvas);
  let analysis: CoverAnalysis = (fallbackAnalysis() as CoverAnalysis);
  let lastHits: RenderHitBox[] = [];
  let lastDesignWidth = 540;
  let lastDesignHeight = 675;

  const dialog = document.createElement('dialog');
  dialog.className = 'edit-dialog lyric-card-dialog';
  dialog.setAttribute('aria-label', uiTextTW('生成歌词分享卡片'));

  const esc = (s: string) =>
    s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

  dialog.innerHTML = `
    <div class="lyric-card-head">
      <div>
        <h2>${uiTextTW("生成歌词分享卡片")}</h2>
        <small>${uiTextTW("点击左侧预览中的任意歌词可设为「重点句」高亮 · 支持直接 Ctrl+V 粘贴新封面").replace('Ctrl+V', window.macDesktop ? '⌘V' : 'Ctrl+V')}</small>
      </div>
      <button type="button" class="together-close" data-lc-close aria-label="${uiTextTW("关闭窗口")}">×</button>
    </div>

    <div class="lyric-card-body">
      <div class="lyric-card-preview-pane">
        <div class="lyric-card-stage" data-lc-stage>
          <canvas class="lyric-card-canvas"></canvas>
        </div>
        <div class="lyric-card-export-bar">
          <button type="button" class="primary" data-lc-save="2">${uiTextTW("保存高清 PNG (1080p)")}</button>
          <button type="button" class="secondary" data-lc-save="4">超清 (2160p)</button>
          <button type="button" class="quiet" data-lc-copy>${uiTextTW("复制图片")}</button>
        </div>
      </div>

      <div class="lyric-card-controls" tabindex="0" role="region" aria-label="${uiTextTW("歌词卡片设置，可向下滚动")}">
        <section class="lc-group">
          <div class="lc-group-head">
            <strong>${uiTextTW("模板与画幅")}</strong>
            <div class="lc-inline-btns">
              <button type="button" class="quiet" data-lc-cover-upload>${uiTextTW("更换封面")}</button>
              <input type="file" accept="image/png,image/jpeg,image/webp" data-lc-file hidden>
            </div>
          </div>
          <div class="lc-pills" data-lc-templates></div>
          <div class="lc-subrow">
            <span>${uiTextTW("画幅比例")}</span>
            <div class="lc-pills" data-lc-ratios></div>
          </div>
        </section>

        <section class="lc-group">
          <div class="lc-group-head">
            <strong>${uiTextTW("封面动态取色与风格")}</strong>
            <label class="lc-color-pick" title="${uiTextTW("自选主题种子色")}">
              <span>${uiTextTW("自选色")}</span>
              <input type="color" data-lc-custom-color value="${esc(cardState.seed)}">
            </label>
          </div>
          <div class="lc-swatches" data-lc-swatches></div>
          <div class="lc-subrow" data-lc-style-row>
            <span>${uiTextTW("色彩风格")}</span>
            <div class="lc-pills" data-lc-variants>
              <button type="button" data-variant="content">${uiTextTW("忠实")}</button>
              <button type="button" data-variant="tonal">柔和</button>
              <button type="button" data-variant="vibrant">${uiTextTW("鲜明")}</button>
              <button type="button" data-variant="mono">${uiTextTW("单色")}</button>
            </div>
          </div>
          <div class="lc-subrow">
            <span>明暗模式</span>
            <div class="lc-pills" data-lc-dark>
              <button type="button" data-dark="auto">${uiTextTW("自动")}</button>
              <button type="button" data-dark="light">${uiTextTW("浅色")}</button>
              <button type="button" data-dark="dark">深色</button>
            </div>
          </div>
          <div class="lc-subrow" data-lc-blur-row hidden>
            <span>背景模糊</span>
            <div class="lc-pills" data-lc-blur>
              <button type="button" data-blur="light">${uiTextTW("轻")}</button>
              <button type="button" data-blur="mid">中</button>
              <button type="button" data-blur="heavy">重</button>
            </div>
          </div>
        </section>

        <section class="lc-group">
          <div class="lc-group-head">
            <strong>${uiTextTW("歌名与歌词内容")}</strong>
            ${
              input.lyricsData && input.lyricsData.tracks.original.length > 0
                ? `<div class="lc-inline-btns">
                    <button type="button" class="quiet" data-lc-fill-excerpt>${uiTextTW("当前片段")}</button>
                    <button type="button" class="quiet" data-lc-fill-all>${uiTextTW("整首歌词")}</button>
                  </div>`
                : ''
            }
          </div>
          <div class="lc-meta-inputs">
            <input type="text" data-lc-title placeholder="歌名" value="${esc(cardState.title)}">
            <input type="text" data-lc-artist placeholder="歌手" value="${esc(cardState.artist)}">
          </div>
          <textarea data-lc-lyrics rows="5" placeholder="输入或粘贴歌词；支持 漢字《かんじ》 或 {八月|はちがつ} 日文振假名注音">${esc(cardState.lyrics)}</textarea>
          <div class="lc-subrow">
            <span>分行解析</span>
            <div class="lc-pills" data-lc-parse>
              <button type="button" data-parse="bilingual">${uiTextTW("交替双语")}</button>
              <button type="button" data-parse="blocks">空行分段</button>
              <button type="button" data-parse="single">${uiTextTW("纯单语")}</button>
            </div>
          </div>
        </section>

        <section class="lc-group">
          <div class="lc-group-head"><strong>${uiTextTW("字体与版式细节")}</strong></div>
          <div class="lc-subrow">
            <span>${uiTextTW("内置字体")}</span>
            <div class="lc-pills" data-lc-fonts></div>
          </div>
          <div class="lc-subrow">
            <span>${uiTextTW("字号缩放")}</span>
            <input type="range" data-lc-scale min="75" max="130" value="100">
          </div>
          <div class="lc-checks">
            <label><input type="checkbox" data-lc-trans checked>${uiTextTW(" 显示译文")}</label>
            <label><input type="checkbox" data-lc-ruby checked> 日文注音</label>
            <label><input type="checkbox" data-lc-center>${uiTextTW(" 居中对齐")}</label>
            <label><input type="checkbox" data-lc-progress ${cardState.extras.progress ? 'checked' : ''}>${uiTextTW(" 播放进度波纹")}</label>
            <label><input type="checkbox" data-lc-date> 今日日期</label>
            <label><input type="checkbox" data-lc-watermark checked>${uiTextTW(" 保留角标")}</label>
          </div>
        </section>

        <footer class="lc-credit-bar">
          <span>${uiTextTW("歌词卡片引擎合作授权自 ")}<strong>spacedge / lyric-card-generator</strong> (Lyrics 4U)</span>
          <button type="button" class="quiet" data-lc-partner>${uiTextTW("访问合作仓库")}</button>
        </footer>
      </div>
    </div>
  `;

  document.body.append(dialog);
  syncDialogTitlebar();

  const canvas = dialog.querySelector<HTMLCanvasElement>('.lyric-card-canvas')!;
  const tplBox = dialog.querySelector<HTMLElement>('[data-lc-templates]')!;
  const ratioBox = dialog.querySelector<HTMLElement>('[data-lc-ratios]')!;
  const swatchBox = dialog.querySelector<HTMLElement>('[data-lc-swatches]')!;
  const fontBox = dialog.querySelector<HTMLElement>('[data-lc-fonts]')!;
  const styleRow = dialog.querySelector<HTMLElement>('[data-lc-style-row]')!;
  const blurRow = dialog.querySelector<HTMLElement>('[data-lc-blur-row]')!;
  const colorInput = dialog.querySelector<HTMLInputElement>('[data-lc-custom-color]')!;
  const titleInput = dialog.querySelector<HTMLInputElement>('[data-lc-title]')!;
  const artistInput = dialog.querySelector<HTMLInputElement>('[data-lc-artist]')!;
  const lyricsInput = dialog.querySelector<HTMLTextAreaElement>('[data-lc-lyrics]')!;
  const fileInput = dialog.querySelector<HTMLInputElement>('[data-lc-file]')!;

  // 渲染静态模板与内置字体按钮组
  for (const tid of TEMPLATE_ORDER as CardTemplateId[]) {
    const info = (TEMPLATE_INFO as Record<string, { label: string }>)[tid];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.template = tid;
    btn.textContent = info.label;
    btn.onclick = () => {
      cardState.template = tid;
      cardState.ratio = ratioFor(tid, cardState.ratio) as typeof cardState.ratio;
      syncControls();
      scheduleDraw();
    };
    tplBox.append(btn);
  }

  for (const fid of ['sans', 'serif', 'round', 'hand'] as const) {
    const label = (FONT_PRESETS as Record<string, { label: string }>)[fid]?.label ?? fid;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.font = fid;
    btn.textContent = label;
    btn.onclick = () => {
      cardState.font = fid;
      syncControls();
      scheduleDraw();
      void ensureCardFonts(fid).then(scheduleDraw).catch(() => input.onNotify('字体加载失败，请重试', 2800));
    };
    fontBox.append(btn);
  }

  /** 刷新封面色板与取色结果 */
  const applyCoverElement = (el: HTMLImageElement | HTMLCanvasElement, revoke?: () => void) => {
    coverRevoke?.();
    coverRevoke = revoke;
    coverPrepared = prepareCover(el);
    analysis = (analyzeCover(el) as CoverAnalysis) || (fallbackAnalysis() as CoverAnalysis);
    const defaultSwatch = analysis.swatches[analysis.defaultIndex] ?? analysis.swatches[0];
    if (defaultSwatch) {
      cardState.seed = defaultSwatch.hex;
      colorInput.value = defaultSwatch.hex;
    }
    cardState.depthX = null;
    renderSwatches();
    scheduleDraw();
  };

  const renderSwatches = () => {
    swatchBox.replaceChildren();
    for (const sw of analysis.swatches) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lc-swatch';
      btn.style.setProperty('--sw', sw.hex);
      btn.title = sw.hex;
      btn.setAttribute('aria-label', `使用封面提取色 ${sw.hex}`);
      btn.setAttribute('aria-pressed', String(cardState.seed.toUpperCase() === sw.hex.toUpperCase()));
      btn.onclick = () => {
        cardState.seed = sw.hex;
        colorInput.value = sw.hex;
        renderSwatches();
        scheduleDraw();
      };
      swatchBox.append(btn);
    }
  };

  /** 同步右侧按钮高亮状态与模板专属控件显隐 */
  const syncControls = () => {
    const info = (TEMPLATE_INFO as Record<
      CardTemplateId,
      { ratios: string[]; supports: { style: boolean; blur: boolean; progress: boolean } }
    >)[cardState.template];

    tplBox.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.template === cardState.template));
    });

    const ratioLabels: Record<string, string> = { auto: '自适应长图', '4:5': '4:5', '9:16': '9:16 竖屏', '1:1': '1:1 方卡' };
    ratioBox.replaceChildren();
    const activeRatio = ratioFor(cardState.template, cardState.ratio);
    for (const r of info.ratios) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = ratioLabels[r] ?? r;
      btn.setAttribute('aria-pressed', String(r === activeRatio));
      btn.onclick = () => {
        cardState.ratio = r as typeof cardState.ratio;
        syncControls();
        scheduleDraw();
      };
      ratioBox.append(btn);
    }

    styleRow.hidden = !info.supports.style;
    blurRow.hidden = !info.supports.blur;

    dialog.querySelectorAll<HTMLButtonElement>('[data-lc-variants] button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.variant === cardState.variant));
    });
    dialog.querySelectorAll<HTMLButtonElement>('[data-lc-dark] button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.dark === cardState.dark[cardState.template]));
    });
    if (cardState.template === 'immersive' || cardState.template === 'depth') {
      const curBlur = cardState.blur[cardState.template];
      dialog.querySelectorAll<HTMLButtonElement>('[data-lc-blur] button').forEach(b => {
        b.setAttribute('aria-pressed', String(b.dataset.blur === curBlur));
      });
    }
    dialog.querySelectorAll<HTMLButtonElement>('[data-lc-parse] button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.parse === cardState.parseMode));
    });
    fontBox.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.font === cardState.font));
    });
  };

  let rafId = 0;
  const drawNow = () => {
    rafId = 0;
    if (!dialog.isConnected) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1.5);
    const res = renderCard(
      canvas,
      cardState,
      { cover: coverPrepared, analysis },
      { scale: Math.max(1.5, dpr), purpose: 'preview' }
    ) as { width: number; height: number; hits: RenderHitBox[] };
    lastDesignWidth = res.width;
    lastDesignHeight = res.height;
    lastHits = res.hits;
    canvas.style.aspectRatio = `${res.width} / ${res.height}`;
  };

  const scheduleDraw = () => {
    if (!rafId) rafId = requestAnimationFrame(drawNow);
  };

  // 左侧预览交互：点击歌词切换重点句高亮；在「景深」模板下横向拖动调整封面取景重心
  let draggingDepth = false;
  let dragStartX = 0;
  let dragMoved = false;
  let startDepthX = 0.5;

  canvas.addEventListener('pointerdown', event => {
    if (cardState.template === 'depth') {
      draggingDepth = true;
      dragMoved = false;
      dragStartX = event.clientX;
      startDepthX = cardState.depthX ?? analysis.focus?.x ?? 0.5;
      canvas.setPointerCapture(event.pointerId);
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (!draggingDepth) return;
    const dx = event.clientX - dragStartX;
    if (Math.abs(dx) > 4) dragMoved = true;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && dragMoved) {
      cardState.depthX = Math.max(0, Math.min(1, startDepthX - dx / rect.width));
      scheduleDraw();
    }
  });
  canvas.addEventListener('pointerup', event => {
    const wasDragging = draggingDepth && dragMoved;
    draggingDepth = false;
    if (wasDragging) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * lastDesignWidth;
    const y = ((event.clientY - rect.top) / rect.height) * lastDesignHeight;
    const hit = lastHits.find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
    if (!hit) return;
    const idx = cardState.focus.indexOf(hit.index);
    if (idx >= 0) cardState.focus.splice(idx, 1);
    else cardState.focus.push(hit.index);
    scheduleDraw();
  });

  // 右侧表单与切换器绑定
  dialog.querySelectorAll<HTMLButtonElement>('[data-lc-variants] button').forEach(btn => {
    btn.onclick = () => {
      cardState.variant = btn.dataset.variant as CardVariant;
      syncControls();
      scheduleDraw();
    };
  });
  dialog.querySelectorAll<HTMLButtonElement>('[data-lc-dark] button').forEach(btn => {
    btn.onclick = () => {
      cardState.dark[cardState.template] = btn.dataset.dark as CardDarkMode;
      syncControls();
      scheduleDraw();
    };
  });
  dialog.querySelectorAll<HTMLButtonElement>('[data-lc-blur] button').forEach(btn => {
    btn.onclick = () => {
      if (cardState.template === 'immersive' || cardState.template === 'depth') {
        cardState.blur[cardState.template] = btn.dataset.blur as CardBlurLevel;
        syncControls();
        scheduleDraw();
      }
    };
  });
  dialog.querySelectorAll<HTMLButtonElement>('[data-lc-parse] button').forEach(btn => {
    btn.onclick = () => {
      cardState.parseMode = btn.dataset.parse as typeof cardState.parseMode;
      const maxLen = groupsOf(cardState).length;
      cardState.focus = cardState.focus.filter(i => i < maxLen);
      syncControls();
      scheduleDraw();
    };
  });

  colorInput.oninput = () => {
    cardState.seed = colorInput.value;
    renderSwatches();
    scheduleDraw();
  };
  titleInput.oninput = () => {
    cardState.title = titleInput.value;
    scheduleDraw();
  };
  artistInput.oninput = () => {
    cardState.artist = artistInput.value;
    scheduleDraw();
  };
  lyricsInput.oninput = () => {
    cardState.lyrics = lyricsInput.value;
    scheduleDraw();
  };

  dialog.querySelector<HTMLButtonElement>('[data-lc-fill-excerpt]')?.addEventListener('click', () => {
    const next = buildInitialCardLyrics(input.lyricsData, input.currentTimeSec, false);
    cardState.lyrics = next.text;
    cardState.parseMode = next.parseMode;
    cardState.focus = next.focusIndex !== null ? [next.focusIndex] : [];
    lyricsInput.value = next.text;
    syncControls();
    scheduleDraw();
  });
  dialog.querySelector<HTMLButtonElement>('[data-lc-fill-all]')?.addEventListener('click', () => {
    const next = buildInitialCardLyrics(input.lyricsData, input.currentTimeSec, true);
    cardState.lyrics = next.text;
    cardState.parseMode = next.parseMode;
    cardState.focus = next.focusIndex !== null ? [next.focusIndex] : [];
    lyricsInput.value = next.text;
    syncControls();
    scheduleDraw();
  });

  const scaleSlider = dialog.querySelector<HTMLInputElement>('[data-lc-scale]')!;
  scaleSlider.oninput = () => {
    cardState.scale = Number(scaleSlider.value) / 100;
    scheduleDraw();
  };

  const bindCheck = (sel: string, apply: (checked: boolean) => void) => {
    const box = dialog.querySelector<HTMLInputElement>(sel);
    if (box) {
      box.onchange = () => {
        apply(box.checked);
        scheduleDraw();
      };
    }
  };
  bindCheck('[data-lc-trans]', v => { cardState.showTrans = v; });
  bindCheck('[data-lc-ruby]', v => { cardState.showRuby = v; });
  bindCheck('[data-lc-center]', v => { cardState.align = v ? 'center' : 'left'; });
  bindCheck('[data-lc-progress]', v => { cardState.extras.progress = v; });
  bindCheck('[data-lc-date]', v => { cardState.extras.date = v; });
  bindCheck('[data-lc-watermark]', v => { cardState.watermark = v; });

  // 上传或 Ctrl+V 粘贴自定义封面图片
  let userCoverSelected = false;
  const loadUserFile = async (file: File) => {
    userCoverSelected = true;
    if (!file.type.startsWith('image/')) return;
    const objUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = objUrl;
      await img.decode();
      applyCoverElement(img, () => URL.revokeObjectURL(objUrl));
    } catch {
      URL.revokeObjectURL(objUrl);
      input.onNotify('无法读取所选图片，请选择 PNG、JPEG 或 WebP 格式。', 3000);
    }
  };

  dialog.querySelector<HTMLButtonElement>('[data-lc-cover-upload]')?.addEventListener('click', () => fileInput.click());
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (file) void loadUserFile(file);
    fileInput.value = '';
  };

  const onPaste = (event: ClipboardEvent) => {
    if (!dialog.open) return;
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void loadUserFile(file);
          input.onNotify('已从剪贴板应用新封面并提取配色！', 2400);
          break;
        }
      }
    }
  };
  dialog.addEventListener('paste', onPaste);

  /** 渲染离屏导出画布并转为 PNG Blob（scale=2 对应 1080px 宽，scale=4 对应 2160px 宽） */
  const renderExportPngBlob = async (scale: number): Promise<Blob> => {
    await initialCoverReady;
    await ensureCardFonts(cardState.font);
    const outCanvas = document.createElement('canvas');
    renderCard(
      outCanvas,
      cardState,
      { cover: coverPrepared, analysis },
      { scale, maxArea: 24_000_000, purpose: 'export' }
    );
    const blob = await new Promise<Blob | null>(resolve => outCanvas.toBlob(resolve, 'image/png'));
    outCanvas.width = 1;
    outCanvas.height = 1;
    if (!blob) throw new Error('生成 PNG 图像失败');
    return blob;
  };

  dialog.querySelectorAll<HTMLButtonElement>('[data-lc-save]').forEach(btn => {
    btn.onclick = async () => {
      const scale = Number(btn.dataset.lcSave) || 2;
      btn.disabled = true;
      try {
        const blob = await renderExportPngBlob(scale);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const fileLabel = [cardState.artist, cardState.title, '歌词卡片'].filter(Boolean).join(' - ');
        const res = await window.lyricCardAssets.savePng(bytes, fileLabel);
        if (!res.canceled) {
          input.onNotify('歌词分享卡片已保存！', 2800);
        }
      } catch (error) {
        const msg = (error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        input.onNotify(`保存失败：${msg}`, 3400);
      } finally {
        btn.disabled = false;
      }
    };
  });

  dialog.querySelector<HTMLButtonElement>('[data-lc-copy]')?.addEventListener('click', async event => {
    const btn = event.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const blob = await renderExportPngBlob(2);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      input.onNotify('已复制 1080p 歌词分享图片，可直接粘贴发送！', 2800);
    } catch {
      input.onNotify('当前环境无法直接写入剪贴板图片，请使用「保存高清 PNG」。', 3200);
    } finally {
      btn.disabled = false;
    }
  });

  dialog.querySelector<HTMLButtonElement>('[data-lc-partner]')?.addEventListener('click', () => {
    void window.projectLinks?.open('lyricCardPartner').catch(() => {});
  });

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    coverRevoke?.();
    coverRevoke = undefined;
    dialog.remove();
    syncDialogTitlebar();
  };

  dialog.querySelector<HTMLButtonElement>('[data-lc-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', cleanup);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  renderSwatches();
  syncControls();
  dialog.showModal();
  syncDialogTitlebar();
  drawNow();
  void ensureCardFonts(cardState.font).then(scheduleDraw).catch(() => input.onNotify('字体加载失败，请重试', 2800));

  // 异步拉取当前歌曲真实封面并动态提取 OKLCH 主题色板
  const initialCoverReady = loadUntaintedCoverImage(input.coverUrl).then(({ element, revoke }) => {
    if (!dialog.isConnected || userCoverSelected) {
      revoke?.();
      return;
    }
    applyCoverElement(element, revoke);
  }).catch(() => { if (dialog.isConnected) input.onNotify('在线封面未能载入，暂用默认封面；可点“更换封面”重试', 4200); });
}
