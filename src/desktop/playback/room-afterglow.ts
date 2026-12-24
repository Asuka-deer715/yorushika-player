import type { RoomAfterglowFontId } from '../../shared/room-afterglow-font.js';
import type { Lyrics } from '../../shared/collection.js';
import {
  DEFAULT_TOUBOU_FONT_BOUNDS,
  TOUBOU_FONT_LIMIT,
  createVisualLyricLayoutSelection,
  normalizeToubouFontBounds,
  createToubouTitleColorSelection,
  DEFAULT_TOUBOU_TITLE_COLOR,
  DARK_TOUBOU_TITLE_COLOR,
  DEFAULT_TOUBOU_TITLE_SIZE,
  TOUBOU_TITLE_SIZE_LIMIT,
  toubouAutoTitleColor,
  toubouTitleGeometry,
  toubouIntrinsicTitleFit,
  toubouRenderedTitleSize,
  type ToubouTitleMode,
  toubouTitleScale,
  toubouCascadeColumnEnd,
  toubouCascadeGlyphMask,
  toubouOrderedCascadeExit,
  toubouClassifyMotion,
  toubouColumnPose,
  toubouColumnSchedule,
  toubouFilmDrift,
  toubouFontPx,
  toubouGlyphStarts,
  toubouGroupCues,
  toubouRailGlyphFade,
  toubouRailGlyphProgress,
  toubouRailGroupOffset,
  toubouRailLead,
  toubouStageFor,
  toubouStanzaAt,
  toubouTitleOpacity,
  toubouTitleWindow,
  type ToubouFontBounds,
  type ToubouMotion,
  type ToubouStage,
  type ToubouStanza,
  type ToubouTitleWindow,
  type VisualLyricLayout,
} from './toubou-scene.js';
import { visualCopy as copy } from './inkflow-visual-settings.js';
import { readLyricBoldPx, setLyricBoldPx } from '../lyrics/lyric-font-settings.js';
import { roomCueAt, roomLayout, roomOpacity, roomColumnMotion, roomMediaRect, roomFontPx, type RoomCue, type RoomGlyph } from './room-afterglow-model.js';
import { toubouOriginalCues, type ToubouPresentation } from './toubou-presentation.js';

type Anchor = 'left' | 'right';
let visualSelections: ReturnType<typeof createVisualLyricLayoutSelection> | undefined;
function visualSongSelections() {
  if (!visualSelections) {
    let storage: Storage | undefined;
    try { storage = window.localStorage; } catch { /* Keep a session-only choice. */ }
    visualSelections = createVisualLyricLayoutSelection(storage);
  }
  return visualSelections;
}
let titleColorSelections: ReturnType<typeof createToubouTitleColorSelection> | undefined;
function visualTitleColors() {
  if (!titleColorSelections) {
    let storage: Storage | undefined;
    try { storage = window.localStorage; } catch { /* Keep a session-only choice. */ }
    titleColorSelections = createToubouTitleColorSelection(storage);
  }
  return titleColorSelections;
}
let anchorForThisWindow: Anchor = 'right';
type ToubouPlacement = 'auto' | ToubouStage;
let toubouPlacementForThisWindow: ToubouPlacement = 'auto';
let toubouFontBoundsForThisWindow: ToubouFontBounds = { ...DEFAULT_TOUBOU_FONT_BOUNDS };
const roomFonts = [['shippori','しっぽり明朝 B1'],['yuji','Yuji Syuku'],['wenkai','霞鹜文楷']] as const;
let fontForThisWindow = 0;

const extraFamilies={shippori:'Room Afterglow Lyric',yuji:'Room Afterglow Brush',wenkai:'Room Afterglow WenKai'} as const;
const extraSizes={shippori:'15.2 MB',yuji:'8.4 MB',wenkai:'25.9 MB'} as const;
type ExtraFont=RoomAfterglowFontId;
const appliedRoomFonts=new Set<ExtraFont>();
const checkingFonts=new Set<ExtraFont>();
const downloadingFonts=new Set<ExtraFont>();
async function applyRoomFont(id:ExtraFont,bytes:Uint8Array) {
  if(appliedRoomFonts.has(id))return;
  if(bytes.byteLength<12||bytes.byteLength>28*1024*1024)throw new Error('Invalid font data');
  const fontFace=new FontFace(extraFamilies[id],new Uint8Array(bytes).buffer);
  await fontFace.load();
  document.fonts.add(fontFace);
  appliedRoomFonts.add(id);
}
export function mountRoomAfterglow(scene: HTMLElement, initial: ToubouPresentation, initialLyrics?: Lyrics) {
  if (!document.querySelector('link[data-room-afterglow]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'playback/room-afterglow.css';
    css.dataset.roomAfterglow = '';
    document.head.append(css);
  }
  const songSelections = visualSongSelections();
  const titleColors = visualTitleColors();
  let layoutPreference = songSelections.get(initial.id);
  let treatment: ToubouMotion | undefined;
  let frameWidth = 0;
  let frameHeight = 0;
  let anchor = anchorForThisWindow;
  let toubouPlacement: ToubouPlacement = toubouPlacementForThisWindow;
  let toubouFontBounds: ToubouFontBounds = { ...toubouFontBoundsForThisWindow };
  let font = fontForThisWindow;
  let presentation = initial;
  let titleFitKey = '';
  let titleMetrics: ReturnType<typeof toubouTitleGeometry> | undefined;
  let titleFitCap = 0;
  let fullTitle = '';
  let lastPaintTime = 0;
  let previewUntil = 0;
  let automaticColor = DEFAULT_TOUBOU_TITLE_COLOR;
  let nextSample = 0;
  let sampledMedia: HTMLCanvasElement | HTMLVideoElement | undefined;
  let sampledVideoTime = -1;
  let failedMedia: HTMLCanvasElement | HTMLVideoElement | undefined;
  let sampleContext: CanvasRenderingContext2D | null = null;
  let titleWin: ToubouTitleWindow = toubouTitleWindow([]);
  let cue: RoomCue | undefined;
  let activeStanza: ToubouStanza<RoomCue> | undefined;
  let stanzas: ToubouStanza<RoomCue>[] = [];
  let stanzasCapacity = 0;
  let capacity = 16;
  let fittedCapacity: number | undefined;
  let fittedHorizontal = false;
  let railGroupTop = 0;
  let railGroupLastAt = 0;
  let hasRendered = false;
  let lines = toubouOriginalCues(initialLyrics, initial.instrumental);
  let timing: { element: HTMLElement; at: number; reducedAt?: number; opacity: number }[] = [];
  let vertical = true;
  let orderedCascade: ReturnType<typeof toubouOrderedCascadeExit> | undefined;
  let columns: { element: HTMLElement; start: number; end: number; writeDuration: number; lastAt: number; glyphs: number; glyphEls: HTMLElement[]; timingRange: readonly [number, number]; railStarts?: readonly number[]; railLabel?: string; railDeadline: number; hasReveal: boolean; exitDir: 'up' | 'down'; seed: number; pose: string }[] = [];
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  const canvas = document.createElement('div');
  canvas.className = 'room-afterglow-layer';
  canvas.setAttribute('lang','ja');
  // 零模糊、高锐度活字擦墨镂空滤镜：保留明朝体清晰锐利边缘，仅在笔画内部切出干脆的细微干墨镂空斑点
  const filterSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  filterSvg.setAttribute('aria-hidden', 'true');
  filterSvg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  // 片头大字活字压印擦墨滤镜：以低频墨压起伏 + 极轻笔画边缘磨损替代高频雪花噪点，保持字心完整饱满、透出自然干墨感
  filterSvg.innerHTML =
    '<defs><filter id="toubou-film-grain" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">' +
    '<feMorphology in="SourceAlpha" operator="erode" radius="1.25" result="fCore"/>' +
    '<feComposite in="SourceAlpha" in2="fCore" operator="out" result="fEdge"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.14 0.17" numOctaves="2" seed="17" result="fNoise"/>' +
    '<feColorMatrix in="fNoise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 3.2 -1.25" result="fBite"/>' +
    '<feComposite in="fEdge" in2="fBite" operator="in" result="fRaggedEdge"/>' +
    '<feComposite in="fCore" in2="fRaggedEdge" operator="over" result="fMask"/>' +
    '<feComposite in="SourceGraphic" in2="fMask" operator="in"/>' +
    '</filter>' +
    // 《逃亡》竖排歌词：字心 100% 实心光滑无坑洞，仅外轮廓呈活字压印自然凹凸
    '<filter id="toubou-vertical-ink" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">' +
    '<feMorphology in="SourceAlpha" operator="erode" radius="0.95" result="lCore"/>' +
    '<feComposite in="SourceAlpha" in2="lCore" operator="out" result="lEdge"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.18 0.22" numOctaves="2" seed="23" result="lNoise"/>' +
    '<feColorMatrix in="lNoise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 3.1 -1.2" result="lBite"/>' +
    '<feComposite in="lEdge" in2="lBite" operator="in" result="lRaggedEdge"/>' +
    '<feComposite in="lCore" in2="lRaggedEdge" operator="over" result="lMask"/>' +
    '<feComposite in="SourceGraphic" in2="lMask" operator="in"/>' +
    '</filter>' +
    // 《逃亡》片头大标题：同样保持字心 100% 实心光滑，仅外部边缘产生清晰自然的活字坑洼轮廓
    '<filter id="toubou-title-ink" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">' +
    '<feMorphology in="SourceGraphic" operator="dilate" radius="1" result="tExpanded"/>' +
    '<feComposite in="tExpanded" in2="SourceGraphic" operator="arithmetic" k2="0" k3="1" result="tWeight" data-title-weight=""/>' +
    '<feMorphology in="tWeight" operator="erode" radius="1.35" result="tCore"/>' +
    '<feComposite in="tWeight" in2="tCore" operator="out" result="tEdge"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.14 0.17" numOctaves="2" seed="19" result="tNoise"/>' +
    '<feColorMatrix in="tNoise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 3.2 -1.25" result="tBite"/>' +
    '<feComposite in="tEdge" in2="tBite" operator="in" result="tRaggedEdge"/>' +
    '<feComposite in="tCore" in2="tRaggedEdge" operator="over" result="tMask"/>' +
    '<feComposite in="tWeight" in2="tMask" operator="in"/>' +
    '</filter><filter id="toubou-title-footer-weight" color-interpolation-filters="sRGB">' +
    '<feMorphology in="SourceGraphic" operator="dilate" radius="1" result="tExpanded"/>' +
    '<feComposite in="tExpanded" in2="SourceGraphic" operator="arithmetic" k2="0" k3="1" result="tWeight" data-title-weight=""/>' +
    '</filter></defs>';
  const titleWeightFilters = filterSvg.querySelectorAll('[data-title-weight]');
  const group = document.createElement('div');
  group.className = 'room-afterglow-lines';
  group.setAttribute('role','group');
  const titleCard = document.createElement('div');
  titleCard.className = 'room-afterglow-title';
  titleCard.setAttribute('aria-hidden', 'true');
  titleCard.hidden = true;
  const titleProbe = document.createElement('div');
  titleProbe.className = 'room-afterglow-title room-afterglow-title-probe';
  titleProbe.setAttribute('aria-hidden', 'true');
  canvas.append(filterSvg, titleCard, group, titleProbe);

  const settings = document.createElement('div');
  settings.className = 'inkflow-visual-subtitle-fields';
  const select = (name: string, options: readonly (readonly [string,string])[]) => {
    const label = document.createElement('label');
    const caption = document.createElement('span');
    caption.textContent = name;
    const input = document.createElement('select');
    for (const [value,text] of options) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      input.append(option);
    }
    label.append(caption,input);
    settings.append(label);
    return {label,input};
  };
  // 三段式分段胶囊排版切换（竖排 / 横排 / 《逃亡》），替代原生下拉并移除「只看素材」
  const layoutRow = document.createElement('div');
  layoutRow.className = 'inkflow-visual-seg-row';
  const layoutCaption = document.createElement('span');
  layoutCaption.textContent = copy('排版', '組み方', 'Layout');
  const layoutSeg = document.createElement('div');
  layoutSeg.className = 'inkflow-visual-segmented';
  layoutSeg.setAttribute('role', 'group');
  layoutSeg.dataset.visualLyricLayout = '';
  const layoutModes: readonly (readonly [VisualLyricLayout, string])[] = [
    ['auto', copy('竖排', '縦書き', 'Vertical')],
    ['horizontal', copy('横排', '横書き', 'Horizontal')],
    ['toubou', copy('《盗作》', '盗作', 'Tousaku')],
  ];
  const layoutButtons = new Map<VisualLyricLayout, HTMLButtonElement>();
  const setLayoutMode = (mode: VisualLyricLayout) => {
    if (!presentation.id) return;
    songSelections.set(presentation.id, mode);
    layoutPreference = mode;
    wipe();
    measure();
    rebuildStanzas();
    paintControls();
  };
  for (const [mode, labelText] of layoutModes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = labelText;
    btn.dataset.layoutOption = mode;
    btn.onclick = () => setLayoutMode(mode);
    layoutButtons.set(mode, btn);
    layoutSeg.append(btn);
  }
  layoutRow.append(layoutCaption, layoutSeg);
  settings.append(layoutRow);
  const toubouHint=document.createElement('p');
  toubouHint.className='inkflow-toubou-note';
  settings.append(toubouHint);
  const placement = select(copy('竖排位置','縦書きの位置','Vertical placement'), [
    ['left',copy('左侧','左側','Left')], ['right',copy('右侧','右側','Right')],
  ]);
  placement.input.dataset.roomAfterglowPlacement = '';
  const toubouStageControl = select(copy('题字位置','題字の位置','Position'), [
    ['auto',copy('随段构图（左/中/右）','段落ごとに配置','Follow composition')],
    ['left',copy('固定左侧','左側固定','Left')],
    ['center',copy('固定居中','中央固定','Center')],
    ['right',copy('固定右侧','右側固定','Right')],
  ]);
  toubouStageControl.input.dataset.toubouStagePlacement = '';

  // 用户自定义字号范围（最小 ~ 最大 px）：设成相同即为固定字号，设成区间则按乐段随机错落
  const sizeRow = document.createElement('div');
  sizeRow.className = 'inkflow-visual-range-row';
  const sizeLabel = document.createElement('span');
  sizeLabel.textContent = copy('歌词字号范围', '歌詞の文字サイズ', 'Lyric font size range');
  const sizeBody = document.createElement('div');
  sizeBody.className = 'inkflow-visual-range-body';

  const sizeInputs = document.createElement('div');
  sizeInputs.className = 'inkflow-visual-range-inputs';
  const mkNum = (val: number, aria: string) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(TOUBOU_FONT_LIMIT.min);
    input.max = String(TOUBOU_FONT_LIMIT.max);
    input.step = '1';
    input.value = String(val);
    input.setAttribute('aria-label', aria);
    return input;
  };
  const minNum = mkNum(toubouFontBounds.minPx, copy('最小字号', '最小サイズ', 'Min font size'));
  const maxNum = mkNum(toubouFontBounds.maxPx, copy('最大字号', '最大サイズ', 'Max font size'));
  const tilde = document.createElement('span');
  tilde.textContent = '~';
  const unit = document.createElement('span');
  unit.textContent = 'px';
  sizeInputs.append(minNum, tilde, maxNum, unit);

  const sizeSliders = document.createElement('div');
  sizeSliders.className = 'inkflow-visual-range-sliders';
  const mkRange = (val: number, aria: string) => {
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(TOUBOU_FONT_LIMIT.min);
    input.max = String(TOUBOU_FONT_LIMIT.max);
    input.step = '1';
    input.value = String(val);
    input.setAttribute('aria-label', aria);
    return input;
  };
  const minSlider = mkRange(toubouFontBounds.minPx, copy('最小字号滑块', '最小スライダー', 'Min size slider'));
  const maxSlider = mkRange(toubouFontBounds.maxPx, copy('最大字号滑块', '最大スライダー', 'Max size slider'));
  sizeSliders.append(minSlider, maxSlider);

  const presetRow = document.createElement('div');
  presetRow.className = 'inkflow-visual-range-presets';
  const presets: readonly (readonly [string, number, number])[] = [
    [copy('固定 28', '固定 28', 'Fixed 28'), 28, 28],
    [copy('错落 22–40', '映画 22–40', '22–40'), 22, 40],
    [copy('张力 18–52', '強弱 18–52', '18–52'), 18, 52],
  ];
  const applyFontBounds = (minVal: number, maxVal: number) => {
    const nextBounds = normalizeToubouFontBounds(minVal, maxVal);
    toubouFontBounds = toubouFontBoundsForThisWindow = nextBounds;
    canvas.style.setProperty('--room-font-scale', String(toubouTitleScale(nextBounds)));
    fitHorizontalLyrics();
    minNum.value = minSlider.value = String(nextBounds.minPx);
    maxNum.value = maxSlider.value = String(nextBounds.maxPx);
    if (cue && treatment) {
      const idx = Math.max(0, activeStanza ? stanzas.indexOf(activeStanza) : lines.indexOf(cue));
      const px = toubouFontPx(columns.map(c => c.glyphs), toubouFontBounds, idx, { width: frameWidth, height: frameHeight });
      group.style.setProperty('--room-toubou-font-px', `${px}px`);
    }
  };
  for (const [labelText, lo, hi] of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = labelText;
    btn.onclick = () => applyFontBounds(lo, hi);
    presetRow.append(btn);
  }
  minNum.onchange = () => applyFontBounds(Number(minNum.value), Math.max(Number(minNum.value), Number(maxNum.value)));
  maxNum.onchange = () => applyFontBounds(Math.min(Number(minNum.value), Number(maxNum.value)), Number(maxNum.value));
  minSlider.oninput = () => applyFontBounds(Number(minSlider.value), Math.max(Number(minSlider.value), toubouFontBounds.maxPx));
  maxSlider.oninput = () => applyFontBounds(Math.min(toubouFontBounds.minPx, Number(maxSlider.value)), Number(maxSlider.value));

  sizeBody.append(sizeInputs, sizeSliders, presetRow);
  sizeRow.append(sizeLabel, sizeBody);
  settings.append(sizeRow);
  const titleSettings = document.createElement('fieldset');
  titleSettings.className = 'room-title-settings';
  const titleLegend = document.createElement('legend');
  titleLegend.textContent = copy('标题', '題字', 'Title');
  const titleSizeRow = document.createElement('label');
  const titleSizeLabel = document.createElement('span');
  titleSizeLabel.textContent = copy('标题字号', '題字のサイズ', 'Title size');
  const titleSize = document.createElement('input');
  titleSize.type = 'range';
  titleSize.min = String(TOUBOU_TITLE_SIZE_LIMIT.min);
  titleSize.max = String(TOUBOU_TITLE_SIZE_LIMIT.max);
  titleSize.step = '1';
  titleSize.setAttribute('aria-label', titleSizeLabel.textContent);
  const titleSizeValue = document.createElement('input');
  titleSizeValue.type = 'number';
  titleSizeValue.min = titleSize.min;
  titleSizeValue.max = titleSize.max;
  titleSizeValue.step = titleSize.step;
  titleSizeValue.setAttribute('aria-label', copy('标题字号数值', '題字サイズの数値', 'Title size value'));
  const titleFitNote = document.createElement('span');
  titleFitNote.className = 'room-title-fit-note';
  titleFitNote.dataset.limited = 'false';
  const resetTitleSize = document.createElement('button');
  resetTitleSize.type = 'button';
  resetTitleSize.textContent = copy('默认字号', '既定サイズ', 'Default size');
  const titleSizeControls = document.createElement('span');
  titleSizeControls.className = 'room-title-size-controls';
  titleSizeControls.append(titleSize, titleSizeValue, resetTitleSize);
  titleSizeRow.append(titleSizeLabel, titleSizeControls, titleFitNote);

  const colorRow = document.createElement('div');
  colorRow.className = 'room-title-color-row';
  const colorCaption = document.createElement('span');
  colorCaption.textContent = copy('标题颜色', '題字の色', 'Title color');
  const titleColor = document.createElement('input');
  titleColor.type = 'color';
  titleColor.setAttribute('aria-label', colorCaption.textContent);
  const makeTitleColorButton = (label: string, color?: string) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => {
      if (color) titleColors.set(presentation.id, color);
      else titleColors.reset(presentation.id);
      previewTitle();
    };
    return button;
  };
  const autoTitleColor = makeTitleColorButton(copy('自动', '自動', 'Auto'));
  const darkTitleColor = makeTitleColorButton(copy('墨色', '墨色', 'Ink'), DARK_TOUBOU_TITLE_COLOR);
  const lightTitleColor = makeTitleColorButton(copy('米白', '生成り', 'Ivory'), DEFAULT_TOUBOU_TITLE_COLOR);
  const colorControls = document.createElement('span');
  colorControls.className = 'room-title-color-controls';
  colorControls.append(autoTitleColor, darkTitleColor, lightTitleColor, titleColor);
  colorRow.append(colorCaption, colorControls);
  titleSettings.append(titleLegend, titleSizeRow, colorRow);
  settings.append(titleSettings);

  titleSize.oninput = () => {
    titleColors.setSize(presentation.id, Number(titleSize.value));
    previewTitle();
  };
  titleSizeValue.onchange = () => {
    const value = titleSizeValue.valueAsNumber;
    if (Number.isFinite(value)) titleColors.setSize(presentation.id, value);
    titleSizeValue.value = String(titleColors.getSize(presentation.id));
    previewTitle();
  };
  resetTitleSize.onclick = () => {
    titleSizeValue.value = String(DEFAULT_TOUBOU_TITLE_SIZE);
    titleColors.setSize(presentation.id, DEFAULT_TOUBOU_TITLE_SIZE);
    previewTitle();
  };
  titleColor.oninput = () => {
    titleColors.set(presentation.id, titleColor.value);
    previewTitle();
  };

  function previewTitle() {
    nextSample = 0;
    previewUntil = performance.now() + 2300;
    paintTitleStyle();
    paintTitle(lastPaintTime);
  }

  function paintTitleStyle() {
    const size = titleColors.getSize(presentation.id);
    const color = titleColors.getExplicit(presentation.id);
    if (titleSize.value !== String(size)) titleSize.value = String(size);
    if (document.activeElement !== titleSizeValue && titleSizeValue.value !== String(size)) titleSizeValue.value = String(size);
    resetTitleSize.disabled = size === DEFAULT_TOUBOU_TITLE_SIZE;
    autoTitleColor.setAttribute('aria-pressed', String(!color));
    darkTitleColor.setAttribute('aria-pressed', String(color === DARK_TOUBOU_TITLE_COLOR));
    lightTitleColor.setAttribute('aria-pressed', String(color === DEFAULT_TOUBOU_TITLE_COLOR));
    fitTitle();
    applyTitleColor(color ?? automaticColor);
  }

  function applyTitleColor(color: string) {
    if (titleColor.value !== color) titleColor.value = color;
    if (titleCard.style.getPropertyValue('--room-title-color') !== color) titleCard.style.setProperty('--room-title-color', color);
  }

  function measureTitleInk() {
    if (titleColors.getExplicit(presentation.id) || performance.now() < nextSample) return;
    nextSample = performance.now() + 350;
    const media = scene.querySelector<HTMLCanvasElement>('canvas.inkflow-song-picture:not([hidden])')
      ?? scene.querySelector<HTMLVideoElement>('video.inkflow-song-video:not([hidden])');
    if (!media) {
      sampledMedia = undefined;
      automaticColor = DEFAULT_TOUBOU_TITLE_COLOR;
      applyTitleColor(automaticColor);
      return;
    }
    const video = media instanceof HTMLVideoElement ? media : undefined;
    const videoTime = video?.currentTime ?? -1;
    if (media === sampledMedia && (!video || videoTime === sampledVideoTime) && !previewUntil) return;
    if (media === failedMedia || (video && video.readyState < 2)) return;
    const sourceWidth = media instanceof HTMLCanvasElement ? media.width : media.videoWidth;
    const sourceHeight = media instanceof HTMLCanvasElement ? media.height : media.videoHeight;
    const m = media.getBoundingClientRect();
    const t = titleCard.getBoundingClientRect();
    const cover = scene.dataset.videoFit === 'cover';
    const scale = (cover ? Math.max : Math.min)(m.width / sourceWidth, m.height / sourceHeight);
    if (!(scale > 0) || !Number.isFinite(scale) || !(t.width && t.height)) return;
    const sourceLeft = m.left + (m.width - sourceWidth * scale) / 2;
    const sourceTop = m.top + (m.height - sourceHeight * scale) / 2;
    const sx = Math.max(0, (t.left - sourceLeft) / scale);
    const sy = Math.max(0, (t.top - sourceTop) / scale);
    const sw = Math.min(sourceWidth, (t.right - sourceLeft) / scale) - sx;
    const sh = Math.min(sourceHeight, (t.bottom - sourceTop) / scale) - sy;
    if (sw <= 0 || sh <= 0) return;
    if (!sampleContext) {
      const sample = document.createElement('canvas');
      sample.width = 18;
      sample.height = 10;
      sampleContext = sample.getContext('2d', { willReadFrequently: true });
    }
    if (!sampleContext) return;
    try {
      sampleContext.clearRect(0, 0, 18, 10);
      sampleContext.drawImage(media, sx, sy, sw, sh, 0, 0, 18, 10);
      const pixels = sampleContext.getImageData(0, 0, 18, 10).data;
      automaticColor = toubouAutoTitleColor(pixels, automaticColor);
      sampledMedia = media;
      sampledVideoTime = videoTime;
      applyTitleColor(automaticColor);
    } catch {
      // A non-readable source never blocks playback or causes repeated reads.
      failedMedia = media;
      sampleContext = null;
      automaticColor = DEFAULT_TOUBOU_TITLE_COLOR;
      applyTitleColor(automaticColor);
    }
  }

  // 字体加粗厚度滑块（0.0 ~ 2.4 px）：同步作用于《逃亡》标题、歌词及全局歌词设置
  const boldRow = document.createElement('div');
  boldRow.className = 'inkflow-visual-range-row';
  const boldLabel = document.createElement('span');
  boldLabel.textContent = copy('字体加粗', '文字の太さ', 'Weight');
  const boldBody = document.createElement('div');
  boldBody.className = 'inkflow-visual-range-inputs';
  const boldSlider = document.createElement('input');
  boldSlider.type = 'range';
  boldSlider.min = '0';
  boldSlider.max = '2.4';
  boldSlider.step = '0.1';
  boldSlider.style.flex = '1';
  boldSlider.setAttribute('aria-label', copy('字体加粗厚度', '文字の太さ', 'Font thickness'));
  const boldOut = document.createElement('span');
  boldOut.style.minWidth = '38px';
  boldOut.style.textAlign = 'right';
  const syncBoldDisplay = (px: number) => {
    boldSlider.value = String(px);
    boldOut.textContent = `${px.toFixed(1)}px`;
    canvas.style.setProperty('--room-toubou-bold-px', `${px}px`);
    // Thicken the filled glyph before distressing its edge, not with a visible outline.
    // Blend up to one pixel of expansion; small slider moves still change coverage.
    const weight = px / 2.4;
    const expanded = weight.toFixed(3);
    const original = (1 - weight).toFixed(3);
    for (const filter of titleWeightFilters) {
      if (filter.getAttribute('k2') === expanded) continue;
      filter.setAttribute('k2', expanded);
      filter.setAttribute('k3', original);
    }
  };
  syncBoldDisplay(readLyricBoldPx());
  boldSlider.oninput = () => {
    const next = setLyricBoldPx(Number(boldSlider.value));
    syncBoldDisplay(next);
    previewTitle();
  };
  const onBoldChanged = (e: Event) => {
    if (disposed) {
      window.removeEventListener('lyric-font-bold-changed', onBoldChanged);
      return;
    }
    const px = Number((e as CustomEvent<{ px?: number }>).detail?.px);
    if (Number.isFinite(px)) syncBoldDisplay(px);
  };
  window.addEventListener('lyric-font-bold-changed', onBoldChanged);
  boldBody.append(boldSlider, boldOut);
  boldRow.append(boldLabel, boldBody);
  settings.append(boldRow);
  const fontControl = select(copy('字体','書体','Typeface'),roomFonts).input;
  fontControl.dataset.roomAfterglowFont = '';

  const fontDownload=document.createElement('button');
  fontDownload.className='quiet';
  fontDownload.type='button';
  fontDownload.dataset.roomAfterglowFontDownload='';
  const fontStatus=document.createElement('span');
  fontStatus.className='room-font-status';
  settings.append(fontDownload,fontStatus);
  fontStatus.setAttribute('role','status');
  fontStatus.hidden=true;
  let disposed=false;
  let locallyChecked:ExtraFont|undefined;
  const updateFontButton=()=>{
    if(disposed)return;
    const id=roomFonts[font][0];
    const busy=downloadingFonts.has(id);
    fontDownload.hidden=!window.roomAfterglowFont||appliedRoomFonts.has(id);
    fontDownload.textContent=busy?copy('取消字体下载','フォントのダウンロードを取消','Cancel font download'):
      copy('下载此字体','この書体をダウンロード','Download this font')+' · '+extraSizes[id];
    fontDownload.setAttribute('aria-busy',String(busy));
  };
  const fontNotice=(message:string)=>{if(!disposed){fontStatus.textContent=message;fontStatus.hidden=!message;}};
  const applyCachedFont=()=>{
    const id=roomFonts[font][0], api=window.roomAfterglowFont;
    updateFontButton();
    if(!api||locallyChecked===id||appliedRoomFonts.has(id)||checkingFonts.has(id))return;
    locallyChecked=id;
    checkingFonts.add(id);
    void api.get(id).then(async data=>{if(data)await applyRoomFont(id,data);}).catch(()=>{}).finally(()=>{
      checkingFonts.delete(id);updateFontButton();
    });
  };
  fontDownload.onclick=()=>{
    const id=roomFonts[font][0],api=window.roomAfterglowFont;
    if(!api||appliedRoomFonts.has(id))return;
    if(downloadingFonts.has(id)){
      void api.cancel(id).catch(()=>{});
      return;
    }
    downloadingFonts.add(id);
    updateFontButton();
    fontNotice(copy('正在通过国内镜像下载字体…','書体をダウンロード中…','Downloading font…'));
    void api.install(id).then(async data=>{
      await applyRoomFont(id,data);
      fontNotice(roomFonts.find(entry=>entry[0]===id)![1]+copy(' 已就绪',' の準備完了',' is ready'));
    }).catch((error:unknown)=>{
      const cancelled=String(error).toLowerCase().includes('abort');
      fontNotice(cancelled?copy('下载已取消。','ダウンロードを取り消しました。','Download cancelled.'):
        copy('下载没完成，继续使用离线备用字体。','ダウンロードできなかったので、既存の書体を使用します。',
          'Download did not finish. Using the existing offline font.'));
    }).finally(()=>{downloadingFonts.delete(id);updateFontButton();});
  };

  function paintControls() {
    canvas.dataset.anchor = anchor;
    canvas.dataset.layoutPreference = layoutPreference;
    canvas.dataset.fontPreset = roomFonts[font][0];
    applyCachedFont();
    for (const [mode, btn] of layoutButtons) {
      btn.setAttribute('aria-pressed', String(layoutPreference === mode));
    }
    toubouHint.hidden = layoutPreference === 'horizontal';
    toubouHint.textContent=copy('短句沿细线展开，快节奏排比单字重叠冲印。',
      '短い歌詞は細い線に沿い、速い連句は重なりながら現れます。',
      'Lyrical lines follow a hairline; rapid phrases stamp in columns.');
    placement.label.hidden = layoutPreference !== 'auto';
    toubouStageControl.label.hidden = layoutPreference !== 'toubou';
    sizeRow.hidden = false;
    canvas.style.setProperty('--room-font-scale', String(toubouTitleScale(toubouFontBounds)));
    paintTitleStyle();
    fontControl.closest('label')!.hidden = false;
    placement.input.value = anchor;
    toubouStageControl.input.value = toubouPlacement;
    minNum.value = minSlider.value = String(toubouFontBounds.minPx);
    maxNum.value = maxSlider.value = String(toubouFontBounds.maxPx);
    fontControl.value = roomFonts[font][0];
  }
  function measureRailGroup() {
    if (treatment !== 'rail' || !vertical || group.hidden) return;
    // The top is a stage-space layout coordinate, unaffected by the animation.
    // Retain a small safe inset for the first-glyph impact at the upper edge.
    railGroupTop = Math.max(0, group.offsetTop - Math.max(3, frameHeight * .0175));
  }
  function measure() {
    let sourceWidth=0, sourceHeight=0;
    if (scene.classList.contains('has-song-video-background') && scene.dataset.videoFit !== 'cover') {
      const video=scene.querySelector<HTMLVideoElement>('video.inkflow-song-video:not([hidden])');
      const picture=scene.querySelector<HTMLCanvasElement>('canvas.inkflow-song-picture:not([hidden])');
      sourceWidth=video?.videoWidth??picture?.width??0;
      sourceHeight=video?.videoHeight??picture?.height??0;
    }
    const frame=roomMediaRect(scene.clientWidth,scene.clientHeight,sourceWidth,sourceHeight);
    if (!frame) return;
    const inset=[frame.y,frame.x,frame.y,frame.x].map(value=>value.toFixed(3)+'px').join(' ');
    if(canvas.style.getPropertyValue('--room-media-inset')!==inset)canvas.style.setProperty('--room-media-inset',inset);
    frameWidth=frame.width;
    frameHeight=frame.height;
    const usableHeight=Math.max(16,frame.height*.63);
    capacity=Math.max(5,Math.floor(usableHeight/(roomFontPx(frame.width)*(layoutPreference==='toubou'?1.34:1.22))));
    if (hasRendered && !vertical) fitHorizontalLyrics();
    measureRailGroup();
  }
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(measure):undefined;
  resize?.observe(scene);
  // A new decoded video/photo may change its aspect ratio without resizing
  // the 16:9 scene. The existing background adapter announces visibility here.
  const backgroundChange=typeof MutationObserver==='function'?new MutationObserver(() => {
    sampledMedia = undefined;
    failedMedia = undefined;
    nextSample = 0;
    measure();
  }):undefined;
  backgroundChange?.observe(scene,{attributes:true,attributeFilter:['class','data-video-fit']});

  function wipe() {
    orderedCascade = undefined;
    group.replaceChildren();
    group.removeAttribute('aria-label');
    delete group.dataset.toubouMotion;
    delete group.dataset.toubouStage;
    group.style.removeProperty('--room-toubou-font-px');
    treatment=undefined;
    group.hidden = true;
    cue = undefined;
    activeStanza = undefined;
    timing = [];
    columns = [];
    fittedCapacity = undefined;
    hasRendered = false;
  }
  function rebuildStanzas() {
    titleWin = toubouTitleWindow(lines);
    stanzas = layoutPreference !== 'horizontal' ? toubouGroupCues(lines, capacity) : [];
    stanzasCapacity = capacity;
  }
  const titleGraphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  function fitTitle() {
    if (titleCard.hidden || frameWidth <= 0 || frameHeight <= 0) return;
    const mode = (titleCard.dataset.mode ?? 'center') as ToubouTitleMode;
    const key = JSON.stringify([fullTitle, mode, frameWidth, frameHeight, font]);
    if (key !== titleFitKey) {
      titleFitKey = key;
      const geometry = titleMetrics = toubouTitleGeometry(mode, frameWidth, frameHeight);
      titleProbe.dataset.mode = mode;
      titleProbe.textContent = fullTitle;
      const fits = (px: number) => {
        titleProbe.style.fontSize = `${px}px`;
        return titleProbe.getBoundingClientRect().height <= geometry.boxHeight + .01;
      };
      const fullCap = toubouIntrinsicTitleFit(geometry.minPx, geometry.maxPx, fits);
      titleFitCap = fullCap ?? geometry.minPx;
      let shown = fullTitle;
      if (fullCap === null) {
        // Use the same independent probe to abbreviate only when preserving
        // the whole name would require dropping below the readable floor.
        const glyphs = [...titleGraphemes.segment(fullTitle)].map(({ segment }) => segment);
        let left = 1;
        let right = glyphs.length - 1;
        shown = '…';
        while (left <= right) {
          const count = (left + right) >>> 1;
          const text = glyphs.slice(0, count).join('').trimEnd() + '…';
          titleProbe.textContent = text;
          if (fits(geometry.minPx)) {
            shown = text;
            left = count + 1;
          } else right = count - 1;
        }
      }
      titleCard.textContent = shown;
      sampledMedia = undefined;
      nextSample = 0;
    }
    if (!titleMetrics) return;
    const { px, limited } = toubouRenderedTitleSize(titleMetrics.basePx, titleMetrics.minPx, titleFitCap,
      titleColors.getSize(presentation.id));
    const value = `${px}px`;
    if (titleCard.style.getPropertyValue('--room-title-render-px') !== value) {
      titleCard.style.setProperty('--room-title-render-px', value);
      sampledMedia = undefined;
      nextSample = 0;
    }
    if (titleFitNote.dataset.limited !== String(limited)) titleFitNote.dataset.limited = String(limited);
    if (limited) {
      const rounded = Math.round(px * 10) / 10;
      const note = copy(`受画幅限制 · ${rounded} px`, `画面に合わせて ${rounded} px`, `Fitted to frame · ${rounded} px`);
      if (titleFitNote.textContent !== note) titleFitNote.textContent = note;
    }
  }

  const onTitleFontReady = () => {
    titleFitKey = '';
    fitTitle();
  };
  document.fonts?.addEventListener('loadingdone', onTitleFontReady);
  function paintTitle(now: number) {
    lastPaintTime = now;
    const onlyTitle = !lines.length;
    const songTitle = onlyTitle ? presentation.titleOnly : presentation.vocalTitle;
    if (!songTitle) {
      titleCard.hidden = true;
      return;
    }
    if (previewUntil && (performance.now() >= previewUntil || titleSettings.closest<HTMLElement>('.inkflow-visual-popover')?.hidden
        || document.body.dataset.recording === 'true' || scene.hasAttribute('data-native-recording'))) previewUntil = 0;
    const op = onlyTitle ? 1 : toubouTitleOpacity(now, titleWin, reduced?.matches ?? false);
    const preview = op <= 0.002 && previewUntil > 0;
    if (!preview && op <= 0.002) {
      if (!titleCard.hidden) titleCard.hidden = true;
      return;
    }
    if (fullTitle !== songTitle) {
      fullTitle = songTitle;
      titleCard.title = songTitle;
      titleCard.setAttribute('aria-label', songTitle);
      titleFitKey = '';
    }
    const mode = onlyTitle ? 'title-only' : preview ? 'center' : titleWin.mode;
    if (titleCard.dataset.mode !== mode) {
      titleCard.dataset.mode = mode;
      titleCard.setAttribute('aria-hidden', String(!onlyTitle));
    }
    if (titleCard.hidden) titleCard.hidden = false;
    fitTitle();
    measureTitleInk();
    const opStr = String(preview ? 1 : op);
    if (titleCard.style.opacity !== opStr) titleCard.style.opacity = opStr;
  }
  function sourceFor(next: ToubouPresentation, lyrics?: Lyrics) {
    const songChanged = presentation.id !== next.id;
    presentation = next;
    if (songChanged) {
      previewUntil = 0;
      nextSample = 0;
      sampledMedia = undefined;
      failedMedia = undefined;
      automaticColor = DEFAULT_TOUBOU_TITLE_COLOR;
      layoutPreference = songSelections.get(next.id);
      measure();
      paintControls();
    }
    lines = toubouOriginalCues(lyrics, next.instrumental);
    rebuildStanzas();
    wipe();
  }

  function write(column: HTMLElement, glyphs: RoomGlyph[], cue: RoomCue, starts?: readonly number[], visualStart = cue.start): HTMLElement[] {
    if (starts) {
      const spans = glyphs.map((glyph, index) => {
        const span = document.createElement('span');
        span.className = treatment === 'rail' ? 'room-toubou-rail-glyph' : 'room-toubou-glyph';
        span.textContent = glyph.text;
        span.style.setProperty('--room-glyph-entry', '0');
        timing.push({ element: span, at: starts[index], reducedAt: glyph.at ?? visualStart, opacity: 0 });
        column.append(span);
        return span;
      });
      if (treatment === 'rail') spans.find(span => span.textContent?.trim())?.classList.add('room-toubou-lead');
      return spans;
    }
    // Horizontal keeps its original word-level presentation; no visual stagger.
    if (!cue.timed) {
      column.textContent = glyphs.map(g => g.text).join('');
      return [];
    }
    for (let index = 0; index < glyphs.length;) {
      const at = glyphs[index].at;
      if (at === undefined) { index++; continue; }
      let end = index + 1;
      while (end < glyphs.length && glyphs[end].at === at) end++;
      const span = document.createElement('span');
      span.textContent = glyphs.slice(index, end).map(g => g.text).join('');
      span.style.opacity = '0';
      timing.push({ element: span, at, opacity: 0 });
      column.append(span);
      index = end;
    }
    return [];
  }

  const forceHorizontal=()=>layoutPreference==='horizontal' || (layoutPreference==='toubou' && frameWidth<240);

  function fitHorizontalLyrics() {
    group.style.removeProperty('--room-horizontal-fit-cap');
    if (vertical || group.hidden || group.scrollHeight <= group.clientHeight + 1) return;
    let lo = 1;
    let hi = parseFloat(getComputedStyle(group).fontSize);
    for (let pass = 0; pass < 8; pass++) {
      const px = (lo + hi) / 2;
      group.style.setProperty('--room-horizontal-fit-cap', `${px}px`);
      if (group.scrollHeight > group.clientHeight + 1) hi = px;
      else lo = px;
    }
    group.style.setProperty('--room-horizontal-fit-cap', `${lo}px`);
  }

  function render(next: RoomCue, now: number, stanza?: ToubouStanza<RoomCue>) {
    group.hidden = false;
    group.replaceChildren();
    const displayText = stanza ? stanza.text : next.text;
    group.setAttribute('aria-label', displayText.replace(/[\r\n]+/g, ' '));
    fittedHorizontal = forceHorizontal();

    // 多句联排乐段（图 1 双列细线 / 图 2 多列冲印累积）：每句原歌词独立成一列并按真实起拍入场
    const multiStanza = Boolean(stanza && stanza.cues.length > 1 && !fittedHorizontal);
    const layout = multiStanza
      ? { kind: 'vertical' as const, columns: stanza!.cues.map(c => c.glyphs) }
      : roomLayout(next.glyphs, capacity, fittedHorizontal ? 'horizontal' : 'auto');

    group.dataset.layout = layout.kind;
    group.dataset.columns = String(layout.columns.length);
    treatment = layoutPreference === 'toubou' || (layoutPreference === 'auto' && layout.kind === 'vertical')
      ? (multiStanza && stanza?.forcedMotion
        ? stanza.forcedMotion
        : toubouClassifyMotion(stanza ? stanza.cues : [next], layout.columns.length, layout.kind))
      : undefined;
    if (treatment) group.dataset.toubouMotion = treatment;
    else delete group.dataset.toubouMotion;
    if (treatment && layoutPreference === 'toubou') {
      const listForStage = stanza ? stanzas : lines;
      const idx = Math.max(0, stanza ? stanzas.indexOf(stanza) : lines.indexOf(next));
      const stage = toubouPlacement === 'auto' ? toubouStageFor(listForStage, idx, treatment) : toubouPlacement;
      group.dataset.toubouStage = stage;
      const px = toubouFontPx(layout.columns.map(c => c.length), toubouFontBounds, idx, { width: frameWidth, height: frameHeight });
      group.style.setProperty('--room-toubou-font-px', `${px}px`);
    } else {
      delete group.dataset.toubouStage;
      group.style.removeProperty('--room-toubou-font-px');
    }

    timing = [];
    columns = [];
    vertical = layout.kind === 'vertical';
    const narrow = next.glyphs.length > 100 && layout.kind === 'horizontal';
    group.classList.toggle('is-compact', narrow);
    const spanStart = stanza ? stanza.start : next.start;
    const spanEnd = stanza ? stanza.end : next.end;

    const scheduleAt = (index: number) => {
      if (!treatment) return null;
      const schedule = toubouColumnSchedule(spanStart, spanEnd, index, layout.columns.length, treatment);
      // The normal film-style entrance has a minimum delay. For split, very
      // short LRC cues divide the actual interval rather than bunching starts.
      if (!multiStanza && !next.timed && layout.columns.length > 1 && spanEnd - spanStart < .8) {
        schedule.start = spanStart + (spanEnd - spanStart) * .78 * index / layout.columns.length;
      }
      return schedule;
    };
    for (const [index, row] of layout.columns.entries()) {
      const subCue = multiStanza ? stanza!.cues[index] : next;
      const column = document.createElement('div');
      column.className = 'room-afterglow-column';
      column.setAttribute('aria-hidden', 'true');
      const body = document.createElement('div');
      body.className = 'room-afterglow-column-body';
      const events = row.flatMap(g => (g.at !== undefined && g.text.trim() ? [g.at] : []));
      let clampedStart: number;
      let writeDuration = 0;
      if (multiStanza) {
        clampedStart = Math.max(spanStart, events[0] ?? subCue.start);
        writeDuration = Math.max(0.35, Math.min(2.2, (subCue.end - clampedStart) * 0.78));
      } else {
        const schedule = scheduleAt(index);
        const start = events[0] ?? (schedule ? schedule.start : Math.min(spanEnd - 0.035, spanStart + index * 0.12));
        clampedStart = Math.max(spanStart, start);
        writeDuration = schedule?.writeDuration ?? 0;
      }
      const timingStart = timing.length;
      const followingAt = !multiStanza ? layout.columns[index + 1]?.[0]?.at : undefined;
      const revealEnd = !multiStanza && !subCue.timed && treatment && index + 1 < layout.columns.length
        ? scheduleAt(index + 1)!.start : subCue.end;
      const glyphStarts = vertical && treatment
        ? toubouGlyphStarts(row, clampedStart, revealEnd, followingAt) : undefined;
      const glyphEls = write(body, row, subCue, glyphStarts, clampedStart);
      const timingEnd = timing.length;
      column.append(body);
      if (vertical) {
        const stanzaIdx = Math.max(0, stanza ? stanzas.indexOf(stanza) : lines.indexOf(next));
        const colSeed = stanzaIdx * 13 + index * 7 + row.length;
        const exitDir: 'up' | 'down' = treatment === 'rail' || colSeed % 2 === 0 ? 'down' : 'up';
        const colEnd = treatment === 'cascade'
          ? Math.max(subCue.end, toubouCascadeColumnEnd(clampedStart, spanEnd, layout.columns.length))
          : spanEnd;
        const colWriteDur = events.length > 1
          ? Math.max(0.55, events[events.length - 1] - clampedStart)
          : Math.max(0.55, writeDuration);
        columns.push({
          element: column,
          start: clampedStart,
          end: colEnd,
          writeDuration: colWriteDur,
          lastAt: events.at(-1) ?? clampedStart,
          glyphs: row.length,
          glyphEls,
          timingRange: [timingStart, timingEnd],
          railStarts: treatment === 'rail' ? glyphStarts : undefined,
          railLabel: treatment === 'rail' && (multiStanza || index === 0) ? subCue.text.replace(/[\r\n]+/g, ' ') : undefined,
          railDeadline: Math.min(colEnd, revealEnd - Math.min(.008, (revealEnd - clampedStart) * .04)),
          hasReveal: glyphEls.length > 0,
          exitDir,
          seed: colSeed,
          pose: '',
        });
      }
      group.append(column);
    }
    orderedCascade = treatment === 'cascade' && columns.length > 1 && (!multiStanza || spanEnd - spanStart >= 3)
      ? toubouOrderedCascadeExit(
          columns.map(column => timing[column.timingRange[1] - 1]?.at ?? column.start),
          spanEnd, stanza ? stanzas[stanzas.indexOf(stanza) + 1]?.start ?? Infinity : spanEnd,
        )
      : undefined;
    cue = next;
    activeStanza = stanza;
    if (treatment === 'rail') {
      railGroupLastAt = columns.reduce((latest, column) => Math.max(latest, column.railStarts?.at(-1) ?? latest), spanStart);
      measureRailGroup();
    }
    fittedCapacity = capacity;
    hasRendered = true;
    fitHorizontalLyrics();
    paintTime(now);
  }

  function paintTime(now: number) {
    if (!cue) return;
    const spanStart = activeStanza ? activeStanza.start : cue.start;
    const spanEnd = activeStanza ? activeStanza.end : cue.end;
    const motion = reduced?.matches ?? false;
    if (treatment === 'rail') {
      const activeText = columns.filter(column => now >= column.start && now < column.end)
        .map(column => column.railLabel).filter(Boolean).join(' ');
      if (group.getAttribute('aria-label') !== activeText) group.setAttribute('aria-label', activeText);
      const y = toubouRailGroupOffset(now, spanStart, railGroupLastAt, railGroupTop, frameHeight, motion);
      const value = `${y.toFixed(3)}px`;
      if (group.style.getPropertyValue('--room-rail-group-y') !== value) group.style.setProperty('--room-rail-group-y', value);
    }
    const drift = treatment
      ? toubouFilmDrift(now, spanStart, spanEnd, treatment, motion)
      : null;
    const enterSpan = treatment === 'cascade' ? Math.min(.18, (spanEnd - spanStart) / 3) : .28;
    const full = roomOpacity(now, spanStart, motion, enterSpan);
    const fade = motion || vertical ? 1 : Math.max(0, Math.min(1, (spanEnd - now) / 0.22));
    const whole = (full * fade * (drift?.flicker ?? 1)).toFixed(3);
    if (group.style.opacity !== whole) group.style.opacity = whole;
    if (drift) {
      const dx = `${drift.driftX.toFixed(2)}px`;
      const dy = `${drift.driftY.toFixed(2)}px`;
      if (group.style.getPropertyValue('--room-drift-x') !== dx) group.style.setProperty('--room-drift-x', dx);
      if (group.style.getPropertyValue('--room-drift-y') !== dy) group.style.setProperty('--room-drift-y', dy);
    }
    // 先更新逐字透明度，再把每列实测的文字显现进度传给细竖线，保证线绝不超前于字
    const glyphEntrance = vertical && (treatment === 'rail' || treatment === 'cascade');
    for (const piece of timing) {
      const opacity = glyphEntrance ? Number(now >= (motion ? piece.reducedAt ?? piece.at : piece.at)) : Math.round(roomOpacity(now, piece.at, motion, .30) * 100) / 100;
      if (opacity === piece.opacity) continue;
      piece.opacity = opacity;
      if (glyphEntrance) piece.element.style.setProperty('--room-glyph-entry', String(opacity));
      else piece.element.style.opacity = String(opacity);
    }
    for (const [index, column] of columns.entries()) {
      const orderedExit = motion ? undefined : orderedCascade?.[index];
      const colEnd = orderedExit?.end ?? (treatment ? column.end : spanEnd);
      const [, t1] = column.timingRange;
      const rail = column.railStarts && !motion
        ? toubouRailGlyphProgress(now, column.railStarts, column.railDeadline) : undefined;
      const type = treatment
        ? toubouColumnPose(now, column.start, colEnd, treatment, column.hasReveal, column.glyphs, motion, column.exitDir, column.writeDuration, undefined, rail)
        : null;
      const next = type ?? roomColumnMotion(now, column.start, spanEnd, column.lastAt, motion);
      const leadAt = column.railStarts?.[0] ?? column.start;
      const lead = treatment === 'rail' ? toubouRailLead(now - leadAt, motion) : 1;
      const ruleOrigin = type?.ruleOrigin ?? 'top';
      const glyphMask = treatment === 'cascade' && column.glyphEls.length
        ? toubouCascadeGlyphMask(now, colEnd, column.glyphEls.length, column.seed, motion,
            timing[t1 - 1]?.at ?? column.start, orderedExit?.start)
        : null;
      const railFade = treatment === 'rail'
        ? toubouRailGlyphFade(now, colEnd, column.glyphEls.length, column.seed, motion,
            rail?.completeAt ?? column.start)
        : undefined;
      const fadeValues = railFade?.map(value => value.toFixed(2));
      const maskSig = glyphMask ? glyphMask.map(v => (v ? '1' : '0')).join('') : fadeValues?.join(',') ?? '';
      const wipeCut = 1 - next.wipe;
      const wipeTop = type?.wipeDir === 'down' ? wipeCut : 0;
      const wipeBottom = type?.wipeDir === 'down' ? 0 : wipeCut;
      const values = [
        next.opacity,
        next.scale,
        next.wipe,
        next.rule,
        type?.tracking ?? 0.12,
        lead,
        type?.shiftX ?? 0,
        type?.shiftY ?? 0,
        wipeTop,
        wipeBottom,
      ].map(v => v.toFixed(3));
      const signature = `${values.join(',')},${ruleOrigin},${maskSig}`;
      if (column.pose === signature) continue;
      column.pose = signature;
      column.element.style.opacity = values[0];
      column.element.style.setProperty('--room-column-scale', values[1]);
      column.element.style.setProperty('--room-column-wipe', values[2]);
      column.element.style.setProperty('--room-rule', values[3]);
      if (treatment) {
        column.element.style.setProperty('--room-column-tracking', values[4] + 'em');
        column.element.style.setProperty('--room-rule-origin', ruleOrigin);
        column.element.style.setProperty('--room-col-x', values[6] + 'em');
        column.element.style.setProperty('--room-col-y', values[7] + 'em');
        if (treatment === 'rail') {
          column.element.style.setProperty('--room-rail-lead', values[5]);
          column.element.style.setProperty('--room-wipe-top', values[8]);
          column.element.style.setProperty('--room-wipe-bottom', values[9]);
          for (const [index, glyph] of column.glyphEls.entries()) {
            if (fadeValues) glyph.style.setProperty('--room-glyph-exit', fadeValues[index]);
            else glyph.style.removeProperty('--room-glyph-exit');
          }
        }
        if (treatment === 'cascade' && glyphMask) {
          column.element.style.setProperty('--room-glyph-scale', values[1]);
          for (let gi = 0; gi < column.glyphEls.length; gi++) {
            column.glyphEls[gi].style.visibility = glyphMask[gi] ? '' : 'hidden';
          }
        }
      }
    }
  }

  placement.input.onchange = () => {
    anchor = anchorForThisWindow = placement.input.value === 'left' ? 'left' : 'right';
    paintControls();
  };
  toubouStageControl.input.onchange = () => {
    const v = toubouStageControl.input.value;
    toubouPlacement = toubouPlacementForThisWindow = v === 'left' || v === 'center' || v === 'right' ? v : 'auto';
    if (cue && treatment && layoutPreference === 'toubou') {
      const listForStage = activeStanza ? stanzas : lines;
      const idx = Math.max(0, activeStanza ? stanzas.indexOf(activeStanza) : lines.indexOf(cue));
      group.dataset.toubouStage = toubouPlacement === 'auto' ? toubouStageFor(listForStage, idx, treatment) : toubouPlacement;
    }
    paintControls();
  };
  fontControl.onchange = () => {
    const selected=roomFonts.findIndex(([id])=>id===fontControl.value);
    if(selected<0)return;
    font=fontForThisWindow=selected;
    fontNotice('');
    paintControls();
  };
  measure();
  rebuildStanzas();
  wipe();
  paintControls();
  return {
    layer: canvas, settings,
    setLyrics: sourceFor,
    tick(now: number) {
      paintTitle(now);
      if (!lines.length) return;
      if (layoutPreference !== 'horizontal' && !forceHorizontal()) {
        if (stanzasCapacity !== capacity) rebuildStanzas();
        const nextStanza = toubouStanzaAt(stanzas, now);
        if (!nextStanza) {
          if (!reduced?.matches && activeStanza && now >= activeStanza.end &&
              now < (orderedCascade?.at(-1)?.end ?? -Infinity)) {
            group.removeAttribute('aria-label');
            paintTime(now);
          } else if (hasRendered) wipe();
          return;
        }
        if (activeStanza !== nextStanza || fittedHorizontal !== forceHorizontal() || (fittedCapacity !== undefined && capacity < fittedCapacity)) {
          measure();
          render(nextStanza.cues[0], now, nextStanza);
        } else {
          if (!group.hasAttribute('aria-label')) group.setAttribute('aria-label', nextStanza.text.replace(/[\r\n]+/g, ' '));
          paintTime(now);
        }
        return;
      }
      const next = roomCueAt(lines, now);
      if (!next) { if (hasRendered) wipe(); return; }
      // Keep each lyric group anchored through the phrase. Only a reduced
      // height or a horizontal/vertical safety boundary forces a reflow. A normal
      // expansion keeps the same composition until the next cue.
      if (cue !== next || activeStanza !== undefined || fittedHorizontal !== forceHorizontal() || (fittedCapacity !== undefined && capacity < fittedCapacity)) {
        measure();
        render(next, now);
      } else paintTime(now);
    },
    dispose() { disposed=true; document.fonts?.removeEventListener('loadingdone', onTitleFontReady); window.removeEventListener('lyric-font-bold-changed', onBoldChanged); resize?.disconnect(); backgroundChange?.disconnect(); canvas.remove(); },
  };
}
