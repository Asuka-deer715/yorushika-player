export type ToubouMotion = 'rail' | 'cascade' | 'horizontal';
export type ToubouStage = 'center' | 'left' | 'right';
export type ToubouSizeRange = 'fixed' | 'subtle' | 'editorial' | 'dramatic';

export interface ToubouFontBounds {
  minPx: number;
  maxPx: number;
}

export const TOUBOU_FONT_LIMIT = { min: 14, max: 68 } as const;
export const DEFAULT_TOUBOU_FONT_BOUNDS: ToubouFontBounds = { minPx: 22, maxPx: 40 };

/** 规范化用户自定义的最小/最大字号范围（14–68px，且保证 min <= max）。 */
export function normalizeToubouFontBounds(minPx: number, maxPx: number): ToubouFontBounds {
  const clamp = (v: number, fallback: number) =>
    Number.isFinite(v) ? Math.max(TOUBOU_FONT_LIMIT.min, Math.min(TOUBOU_FONT_LIMIT.max, Math.round(v))) : fallback;
  const lo = clamp(minPx, DEFAULT_TOUBOU_FONT_BOUNDS.minPx);
  const hi = clamp(maxPx, DEFAULT_TOUBOU_FONT_BOUNDS.maxPx);
  return lo <= hi ? { minPx: lo, maxPx: hi } : { minPx: hi, maxPx: lo };
}

/**
 * 按用户自定义的 [minPx, maxPx] 范围为当前乐段生成确定性随机像素字号，并按可视画幅尺寸自动防溢出：
 * - 当 minPx === maxPx 时，精确输出用户指定的固定字号（不超过可视区上限）；
 * - 当 minPx < maxPx 时，在用户区间内按乐段随机错落，且根据最长列字数与画幅高宽自动限顶，绝不顶出可视屏幕。
 */
export function toubouFontPx(
  columnLengths: readonly number[],
  bounds: ToubouFontBounds = DEFAULT_TOUBOU_FONT_BOUNDS,
  seed = 0,
  stage?: { width: number; height: number },
): number {
  const { minPx, maxPx } = normalizeToubouFontBounds(bounds.minPx, bounds.maxPx);
  const maxChars = columnLengths.reduce((m, n) => Math.max(m, n), 1);
  const cols = Math.max(1, columnLengths.length);

  let px: number;
  if (minPx === maxPx) {
    px = minPx;
  } else {
    const raw = Math.sin((seed + 1) * 127.1 + maxChars * 311.7 + cols * 74.7) * 43758.5453;
    const rnd = raw - Math.floor(raw);
    px = Math.round(minPx + (maxPx - minPx) * rnd);
  }

  if (stage && stage.width > 0 && stage.height > 0) {
    const maxByHeight = Math.floor((stage.height * 0.70) / (maxChars * 1.18));
    const maxByWidth = Math.floor((stage.width * 0.66) / (cols * 1.65));
    const fitCap = Math.max(TOUBOU_FONT_LIMIT.min, Math.min(maxByHeight, maxByWidth));
    px = Math.min(px, fitCap);
  }
  return Math.max(TOUBOU_FONT_LIMIT.min, px);
}

/** 兼容预设映射（[最小倍率, 最大倍率]） */
export const TOUBOU_SIZE_RANGES: Record<ToubouSizeRange, readonly [number, number]> = {
  fixed: [1.0, 1.0],
  subtle: [0.95, 1.18],
  editorial: [0.88, 1.48],
  dramatic: [0.80, 1.78],
};

export interface ToubouCueLike {
  start: number;
  end: number;
  text: string;
  glyphs: readonly { text: string; at?: number }[];
  timed: boolean;
}

export interface ToubouStanza<T extends ToubouCueLike = ToubouCueLike> {
  start: number;
  end: number;
  text: string;
  cues: T[];
  forcedMotion?: 'rail' | 'cascade';
}

/**
 * 依据歌词节奏密度与句式特征分流《逃亡》MV 的两套动效语法：
 * - 紧凑短句连发、意象排比（平均每句 <= 2.35s 或单字时长 <= 0.24s 或顿号短句 >= 2）走 `cascade`（无竖线、单字原地放大重叠冲印）；
 * - 叙事/独白/对话与舒缓长句（即便 3 列，如「ねえ、/ こんな生活は / ごめんだ」）走 `rail`（细竖线导轨 + 首字宽幅回弹 + 逐字书写）。
 */
export function toubouClassifyMotion(
  cues: readonly ToubouCueLike[],
  columnCount: number,
  kind: 'vertical' | 'horizontal' = 'vertical',
): ToubouMotion {
  if (kind === 'horizontal') return 'horizontal';
  if (!cues.length) return toubouMotionFor(kind, columnCount);

  const totalDuration = Math.max(0.4, cues[cues.length - 1].end - cues[0].start);
  const totalChars = cues.reduce((sum, c) => sum + c.glyphs.length, 0);
  const avgLineDur = totalDuration / Math.max(1, cues.length);
  const secPerChar = totalDuration / Math.max(1, totalChars);
  const combinedText = cues.map(c => c.text).join('');
  const enumPauses = (combinedText.match(/[、，,]/g) ?? []).length;

  // 多句快节奏连发、单字密度紧凑（<= 0.24s/字），或连续顿号/逗号意象排比走冲印叠字 cascade
  if (cues.length >= 3 && (avgLineDur <= 2.35 || secPerChar <= 0.24 || (enumPauses >= 2 && avgLineDur <= 2.9))) {
    return 'cascade';
  }
  if (cues.length === 2) {
    // Fast pairs can stamp without needing to invent a third column. Leave
    // mixed pairs with a held note on Rail, even if their mean is short.
    const hasHeldCue = cues.some(cue => cue.end - cue.start > 2.6);
    if (!hasHeldCue && (avgLineDur <= 2.05 || (avgLineDur <= 2.45 && secPerChar <= 0.22))) return 'cascade';
  }
  if (cues.length === 1 && (
    (totalChars >= 3 && (totalDuration <= 1.6 || (totalDuration <= 2.35 && secPerChar <= 0.24))) ||
    // A long flowing sentence can stamp across fitted columns even when the
    // whole sentence lasts longer than an individual rapid cue.
    (columnCount >= 2 && totalChars >= 14 && (secPerChar <= 0.34 || (enumPauses >= 2 && secPerChar <= 0.42))) ||
    (columnCount >= 3 && (secPerChar <= 0.24 || enumPauses >= 2))
  )) {
    return 'cascade';
  }
  return 'rail';
}

/** 兼容旧签名的栏数分流入口（缺省节奏信息时：1–2 列走 rail，3+ 列走 cascade）。 */
export function toubouMotionFor(kind: 'vertical' | 'horizontal', columns: number): ToubouMotion {
  return kind === 'horizontal' ? 'horizontal' : columns >= 3 ? 'cascade' : 'rail';
}

/**
 * 在用户选择的字号范围内为当前乐段生成确定性随机缩放倍率：
 * - 同一乐段每次回放/拖拽保持一致，相邻乐段之间自然拉开大小节奏；
 * - 对超长列（>= 13 字）自动施加高度安全上限，避免大字溢出屏幕底部。
 */
export function toubouFontScale(
  columnLengths: readonly number[],
  range: ToubouSizeRange = 'editorial',
  seed = 0,
): number {
  const [minScale, maxScale] = TOUBOU_SIZE_RANGES[range] ?? TOUBOU_SIZE_RANGES.editorial;
  const maxChars = columnLengths.reduce((m, n) => Math.max(m, n), 1);
  const cols = Math.max(1, columnLengths.length);

  // 确定性伪随机（0~1），结合乐段序号与字数避免相邻乐段撞号
  const raw = Math.sin((seed + 1) * 127.1 + maxChars * 311.7 + cols * 74.7) * 43758.5453;
  const rnd = raw - Math.floor(raw);
  let scale = minScale + (maxScale - minScale) * rnd;

  // 长句防溢出保护：13 字以上按列长柔和限顶
  const safeCap = maxChars >= 16 ? 0.92 : maxChars >= 13 ? 1.12 : maxScale;
  scale = Math.min(scale, safeCap);
  if (cols >= 4) scale *= 0.92;
  return Number(Math.max(0.72, scale).toFixed(3));
}

/**
 * 将连续的短句 LRC 自动联排为《逃亡》MV 的同屏多列乐段：
 * - 3–4 句紧凑短句（句间停顿 <= 0.65s 且平均每句 <= 2.6s）合为一屏 `cascade`（图 2 效果：右向左逐列冲印累积）；
 * - 2 句连贯短/中句（句间停顿 <= 0.65s）合为一屏，紧凑走 Cascade，有留白走 Rail；
 * - 其余长句或大停顿后独立成屏。
 */
export function toubouGroupCues<T extends ToubouCueLike>(cues: readonly T[], capacity: number): ToubouStanza<T>[] {
  const maxSingle = Math.max(5, Math.min(capacity, 13));
  const isShortLine = (c: T) =>
    c.glyphs.length > 0 && c.glyphs.length <= maxSingle && !/[\r\n]/u.test(c.text);

  const stanzas: ToubouStanza<T>[] = [];
  for (let i = 0; i < cues.length;) {
    const first = cues[i];
    if (!isShortLine(first)) {
      stanzas.push({ start: first.start, end: first.end, text: first.text, cues: [first] });
      i++;
      continue;
    }

    // 向后收集连续无大停顿的短句（最多 4 句、总时长 <= 10.5s）
    const run: T[] = [first];
    while (run.length < 4 && i + run.length < cues.length) {
      const prev = run[run.length - 1];
      const next = cues[i + run.length];
      if (!isShortLine(next)) break;
      if (next.start - prev.end > 0.65) break;
      if (next.end - first.start > 10.5) break;
      run.push(next);
    }

    if (run.length >= 3) {
      const motion = toubouClassifyMotion(run, run.length, 'vertical');
      if (motion === 'cascade') {
        stanzas.push({
          start: run[0].start,
          end: run[run.length - 1].end,
          text: run.map(c => c.text).join(' '),
          cues: run,
          forcedMotion: 'cascade',
        });
        i += run.length;
        continue;
      }
      // Each intact cue already fits a column; the same adjacency and shot
      // limits still apply. Do not tighten them with a second total-glyph
      // threshold, and leave a fourth slow cue for the following shot.
      const three = run.slice(0, 3);
      stanzas.push({
        start: three[0].start,
        end: three[2].end,
        text: three.map(c => c.text).join(' '),
        cues: three,
        forcedMotion: 'rail',
      });
      i += three.length;
      continue;
    }

    if (run.length === 2) {
      const motion = toubouClassifyMotion(run, 2, 'vertical');
      stanzas.push({
        start: run[0].start,
        end: run[1].end,
        text: run.map(c => c.text).join(' '),
        cues: run,
        forcedMotion: motion === 'cascade' ? 'cascade' : 'rail',
      });
      i += 2;
      continue;
    }

    stanzas.push({ start: first.start, end: first.end, text: first.text, cues: [first] });
    i++;
  }
  return stanzas;
}

/** 按当前播放时间二分查找命中的《逃亡》联排乐段。 */
export function toubouStanzaAt<T extends ToubouCueLike>(
  stanzas: readonly ToubouStanza<T>[],
  time: number,
): ToubouStanza<T> | undefined {
  let lo = 0;
  let hi = stanzas.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (stanzas[mid].start <= time) lo = mid + 1;
    else hi = mid - 1;
  }
  return hi >= 0 && time < stanzas[hi].end ? stanzas[hi] : undefined;
}

/**
 * 为整首歌的每个乐句分配《逃亡》MV 式的镜头构图位（居中 / 左三分线 / 右三分线）：
 * - 同一段连续乐句保持锚位稳定，不逐句乱跳；
 * - 遇到明显气口停顿（>= 1.2s）或每 3 句自然切换构图位，营造 MV 切镜呼吸感；
 * - 多列 `cascade` 永不压在画面正中，自动落于左/右三分线留白处。
 */
export function toubouStageFor(
  cues: readonly { start: number; end: number }[],
  index: number,
  motion: ToubouMotion,
): ToubouStage {
  let shot = 0;
  let linesInShot = 0;
  for (let i = 1; i <= index && i < cues.length; i++) {
    const gap = cues[i].start - cues[i - 1].end;
    linesInShot++;
    if (gap >= 1.2 || linesInShot >= 3) {
      shot++;
      linesInShot = 0;
    }
  }
  const railOrder: readonly ToubouStage[] = ['center', 'left', 'right', 'left'];
  const cascadeOrder: readonly ToubouStage[] = ['left', 'right'];
  if (motion === 'cascade') return cascadeOrder[shot % cascadeOrder.length];
  return railOrder[shot % railOrder.length];
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const p = clamp01(x);
  return p * p * (3 - 2 * p);
};
/** 爆发式缓出（用于重拍冲印与首字回弹，瞬间收紧定格，杜绝发软拖沓） */
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeOutQuart = (x: number) => 1 - Math.pow(1 - clamp01(x), 4);

/** 逐字时间戳内同一词组多字的细微递进延迟，绝不早于真实词起拍。 */
export function toubouGlyphDelay(index: number, length: number, untilNextWord: number): number {
  if (length < 2 || !Number.isFinite(untilNextWord)) return 0;
  const span = Math.min(0.16, (length - 1) * 0.046, Math.max(0, untilNextWord) * 0.46);
  return (span * Math.max(0, Math.min(length - 1, index))) / (length - 1);
}

/** A visual stagger for line-only captions. Existing word anchors stay exact. */
export function toubouGlyphStarts(
  glyphs: readonly { text: string; at?: number }[],
  start: number,
  end: number,
  nextWordAt?: number,
): number[] {
  const starts: number[] = [];
  for (let i = 0; i < glyphs.length;) {
    const anchor = glyphs[i].at;
    let j = i + 1;
    while (j < glyphs.length && glyphs[j].at === anchor) j++;
    const at = Math.max(start, anchor ?? start);
    const stop = Math.min(end, glyphs[j]?.at ?? nextWordAt ?? end);
    const count = glyphs.slice(i, j).filter(glyph => glyph.text.trim()).length;
    const window = Math.max(0, stop - at);
    const duration = Math.min(window * .72, (count - 1) * .072, 1.55);
    let index = 0;
    for (let k = i; k < j; k++) {
      const visible = Boolean(glyphs[k].text.trim());
      const step = Math.max(0, visible ? index++ : index - 1);
      starts.push(at + (count > 1 ? duration * step / (count - 1) : 0));
    }
    i = j;
  }
  return starts;
}

type RailEntrance = { coverage: number; completeAt: number; finalAt: number };
const railFollowSeconds = .104;

/** Follow the letter slots from the exact same cue clock as the renderer. */
export function toubouRailGlyphProgress(now: number, starts: readonly number[], deadline: number): RailEntrance {
  if (!starts.length) return { coverage: 0, completeAt: deadline, finalAt: deadline };
  const finalAt = starts[starts.length - 1];
  const completeAt = Math.min(deadline, finalAt + railFollowSeconds);
  let slots = 0;
  for (const at of starts) {
    if (now < at) break;
    // Each revealed letter pays out one slot from its own cue; long gaps hold
    // at that slot, rather than letting an independent line motion run ahead.
    const duration = Math.max(0, Math.min(railFollowSeconds, deadline - at));
    const elapsed = now - at;
    if (now + 1e-9 >= at + duration) {
      slots++;
      continue;
    }
    const progress = clamp01(elapsed / duration);
    const continuous = smooth(progress);
    const sampled = smooth((Math.floor(elapsed * 30) / 30) / duration);
    // Blend the step away toward the end of each slot, including cues
    // whose complete interval is shorter than a single 30Hz sample.
    const texture = .10 * (1 - smooth((progress - .76) / .24));
    slots += continuous + (sampled - continuous) * texture;
  }
  return { coverage: slots / starts.length, completeAt, finalAt };
}

/** The original Cascade stamp curve, applied only to the first Rail glyph. */
function toubouStampScale(elapsed: number, peakGain = .72): number {
  return 1 + peakGain * (1 - smooth((elapsed - .12) / .22));
}

const toubouHeldSeconds = (elapsed: number): number => Math.floor(Math.max(0, elapsed) * 8) / 8;
const toubouPrintDrift = (elapsed: number, maxEm: number): number => Math.min(maxEm, toubouHeldSeconds(elapsed) * .42);

/** All parallel Rail columns travel on the same media-plane clock. */
export function toubouRailGroupOffset(
  now: number,
  start: number,
  finalAt: number,
  travelPx: number,
  pictureHeight: number,
  reduced: boolean,
): number {
  if (reduced || now <= start || travelPx <= 0) return 0;
  const holdFrom = Math.max(start, finalAt);
  const movingSeconds = now < holdFrom ? now - start : holdFrom - start + toubouHeldSeconds(now - holdFrom);
  const distance = Math.min(travelPx, movingSeconds * Math.max(.6, pictureHeight * .003));
  return distance === 0 ? 0 : -distance;
}

/** Run the exit on held exposure frames rather than dropping render frames. */
function toubouRailExitTime(now: number, start: number, end: number): number {
  if (now <= start || now >= end) return now;
  const span = end - start;
  const quantum = Math.min(1 / 12, span / 4);
  return start + Math.floor((now - start + 1e-9) / quantum) * quantum;
}

export function toubouRailLead(elapsed: number, reduced: boolean): number {
  return reduced || elapsed < 0 ? 1 : toubouStampScale(elapsed, .32);
}

/**
 * 为行级 LRC（无逐字时间戳）计算每列的起拍时间与书写时长：
 * - `rail`：单列或双列沿句长平滑接力逐字书写；
 * - `cascade`：多列从右向左按乐句节拍依次拍入，避免同时糊成一团。
 */
export function toubouColumnSchedule(
  cueStart: number,
  cueEnd: number,
  columnIndex: number,
  columnCount: number,
  motion: ToubouMotion,
): { start: number; writeDuration: number } {
  const count = Math.max(1, columnCount);
  const total = Math.max(0.6, cueEnd - cueStart);
  const usable = Math.max(0.45, total - 0.30);

  if (motion === 'cascade') {
    const step = Math.max(0.28, Math.min(0.92, (usable * 0.68) / count));
    const start = Math.min(cueEnd - 0.12, cueStart + columnIndex * step);
    return { start: Math.max(cueStart, start), writeDuration: 0 };
  }

  if (count === 1) {
    return { start: cueStart, writeDuration: Math.max(0.35, Math.min(2.6, usable * 0.72)) };
  }

  // 双列导轨：第一列先写，约 42% 进度时第二列自然接棒
  const colSpan = Math.max(0.32, Math.min(1.85, usable * 0.48));
  const offset = Math.min(usable * 0.46, colSpan * 0.88);
  const start = Math.min(cueEnd - 0.22, cueStart + columnIndex * offset);
  return { start: Math.max(cueStart, start), writeDuration: colSpan };
}

export interface ToubouColumnPose {
  opacity: number;
  scale: number;
  wipe: number;
  /** rail 退场裁切方向：'down' 表示字向下消失/线向上收走；'up' 表示字向上消失/线向下收走 */
  wipeDir: 'up' | 'down';
  rule: number;
  ruleOrigin: 'top' | 'bottom';
  tracking: number;
  /** 入场落位或退场前的横向/纵向平移（em） */
  shiftX: number;
  shiftY: number;
}

/** 计算 `cascade` 单列的独立退场时间：先走到最右端（约 4.4s 漂移上限）的列提前开始退场，不等整段结束。 */
export function toubouCascadeColumnEnd(colStart: number, stanzaEnd: number, columnCount: number): number {
  if (columnCount <= 2) return stanzaEnd;
  // 每列加载 0.34s + 匀速右移约 3.8s 到达右边界后即可开始退场（最多不超过整段 end）
  return Math.min(stanzaEnd, colStart + 4.15);
}

/**
 * 纯按歌曲时间求值的列级姿态（支持暂停、拖拽进度条精确复现）：
 * - `rail`：竖线跟在首字之后；文字退场交由与 cascade 同序的字块淡出，线仍独立收回；
 * - `cascade`：先原地单字放大重叠收缩，完成后 8fps 抽帧平行向右匀速平移，先到右边界的列提前按随机块抽走退场。
 */
export function toubouColumnPose(
  now: number,
  start: number,
  end: number,
  kind: ToubouMotion,
  hasGlyphReveal: boolean,
  graphemes: number,
  reduced: boolean,
  exitDir: 'up' | 'down' = 'down',
  writeDuration = 0.56,
  /** 实测的本列文字显现进度（0~1），传入时细竖线严格滞后于文字真实进度，绝不超前 */
  revealedFraction?: number,
  railEntrance?: RailEntrance,
): ToubouColumnPose {
  const active = now >= start && now < end;
  if (!active || reduced) {
    return {
      opacity: Number(active),
      scale: 1,
      wipe: 1,
      wipeDir: exitDir,
      rule: kind === 'cascade' ? 0 : Number(active),
      ruleOrigin: 'top',
      tracking: 0.12,
      shiftX: 0,
      shiftY: 0,
    };
  }

  const elapsed = now - start;
  const remaining = end - now;

  if (kind === 'cascade') {
    // 第一阶段（0 ~ 0.34s）：先在原地完成单字放大重叠 -> 平滑收缩回 1.0x 的入场加载动画（shiftX = 0）
    // 第二阶段（0.34s ~ 列独立退场）：按 8fps 胶片抽帧步进平行向右匀速平移（0.42em/s），彼此永不追尾
    const settleEnd = 0.34;
    const postDriftEm = toubouPrintDrift(elapsed - settleEnd, 2.4);
    return {
      opacity: easeOutCubic(elapsed / 0.07),
      scale: toubouStampScale(elapsed),
      wipe: 1,
      wipeDir: 'up',
      rule: 0,
      ruleOrigin: 'top',
      tracking: 0.12,
      shiftX: postDriftEm,
      shiftY: 0,
    };
  }

  // Rail keeps its entrance and the hairline's measured reveal/retraction.
  // The letters fade by block at the end rather than wiping the entire column.
  const firstCoverage = Math.min(1, 1.42 / Math.max(1, graphemes));
  const entranceWipe = hasGlyphReveal ? 1 : firstCoverage + (1 - firstCoverage) * easeOutQuart(elapsed / 0.44);
  const usualExitSpan = Math.min(0.26, (end - start) * .24);
  const railExitSpan = railEntrance
    ? Math.min(usualExitSpan, Math.max(0, end - railEntrance.completeAt))
    : usualExitSpan;
  const exitingRule = remaining < railExitSpan;
  let ruleEnter = railEntrance?.coverage;
  if (ruleEnter === undefined) {
    const ruleSpan = Math.max(0.65, writeDuration + 0.35);
    const leadIn = Math.min(0.22, (end - start) * .12);
    const railTravel = Math.min(ruleSpan, (end - start) * .62);
    const timeRule = clamp01((elapsed - leadIn) / railTravel);
    const lag = Math.min(0.22, 1.2 / Math.max(3, graphemes));
    const glyphRule = typeof revealedFraction === 'number' && revealedFraction < 0.99
      ? Math.max(0, revealedFraction - lag) : timeRule;
    ruleEnter = Math.min(timeRule, glyphRule);
  }
  const ruleExit = exitingRule && railExitSpan > 0
    ? smooth((end - toubouRailExitTime(now, end - railExitSpan, end)) / railExitSpan)
    : 1;
  const exitRuleOrigin: 'top' | 'bottom' = exitDir === 'down' ? 'top' : 'bottom';

  return {
    opacity: easeOutQuart(elapsed / 0.08),
    scale: 1,
    wipe: entranceWipe,
    wipeDir: exitDir,
    rule: exitingRule ? Math.min(ruleEnter, ruleExit) : ruleEnter,
    ruleOrigin: exitingRule ? exitRuleOrigin : 'top',
    tracking: 0.12,
    shiftX: 0,
    shiftY: 0,
  };
}

/**
 * `cascade` 退场「随机块抽走」可见性计算：
 * 将一列字按 1–2 字拆成若干小块并做确定性伪随机排序，在列退场前 0.42s 内一块一块干脆抽走，
 * 既避免单一自下而上的单调感，又保证暂停与拖拽进度条可精确复现。
 */
const glyphExitSpan = 0.42;
function rankedGlyphBlocks(glyphCount: number, seed: number): number[][] {
  // 将字索引按 1–2 字切分为连续小块
  const blocks: number[][] = [];
  for (let i = 0; i < glyphCount;) {
    const h = Math.sin((seed + 1) * 91.7 + i * 37.3) * 43758.5453;
    const size = i + 1 < glyphCount && h - Math.floor(h) > 0.35 ? 2 : 1;
    const block: number[] = [];
    for (let k = 0; k < size && i < glyphCount; k++) block.push(i++);
    blocks.push(block);
  }
  // 按确定性伪随机键给每个块分配消失顺序（越小越先被抽走）
  return blocks
    .map((block, idx) => {
      const r = Math.sin((seed + 3) * 157.3 + idx * 73.1) * 24634.6345;
      return { block, key: r - Math.floor(r) };
    })
    .sort((a, b) => a.key - b.key)
    .map(({ block }) => block);
}

export function toubouOrderedCascadeExit(lastReveals: readonly number[], cueEnd: number, nextStart: number) {
  const lateReveal = lastReveals.at(-1) ?? cueEnd;
  const finalEnd = Math.min(nextStart, cueEnd + .65, Math.max(cueEnd, lateReveal + .84));
  return lastReveals.map((reveal, index) => {
    const remaining = lastReveals.length - index - 1;
    const staggeredEnd = Math.min(finalEnd - remaining * .17,
      Math.max(cueEnd - remaining * .24, reveal + .84));
    const end = Math.min(finalEnd, Math.max(reveal + .12, staggeredEnd));
    const start = Math.min(end, Math.max(reveal + .32, end - .52));
    return { start, end };
  });
}



export function toubouCascadeGlyphMask(
  now: number,
  colEnd: number,
  glyphCount: number,
  seed: number,
  reduced: boolean,
  /** Time at which the final glyph of this sentence is actually revealed. */
  lastReveal = -Infinity,
  orderedStart = -Infinity,
): boolean[] {
  if (glyphCount <= 0) return [];
  if (now >= colEnd) return new Array<boolean>(glyphCount).fill(false);
  const exitStart = Math.max(colEnd - glyphExitSpan, lastReveal + .22, orderedStart);
  if (reduced || now <= exitStart) return new Array<boolean>(glyphCount).fill(true);

  const ranked = rankedGlyphBlocks(glyphCount, seed);
  const vanishRatio = clamp01((now - exitStart) / (colEnd - exitStart));
  // Keep one final block until the cue closes rather than blanking a short
  // sentence before its exit frames have finished.
  const vanishedBlocks = Math.min(ranked.length - 1, Math.floor(vanishRatio * ranked.length) + 1);
  const visible = new Array<boolean>(glyphCount).fill(true);
  for (let b = 0; b < vanishedBlocks; b++) {
    for (const idx of ranked[b]) visible[idx] = false;
  }
  return visible;
}

/** The same seeded character blocks as Cascade, now with held fade frames. */
export function toubouRailGlyphFade(now: number, end: number, count: number, seed: number, reduced: boolean, notBefore = -Infinity): number[] | undefined {
  const start = Math.max(end - glyphExitSpan, notBefore);
  if (reduced || count <= 0 || now <= start) return;
  if (now >= end) return new Array<number>(count).fill(0);
  const blocks = rankedGlyphBlocks(count, seed);
  const result = new Array<number>(count).fill(1);
  const span = end - start;
  const elapsed = toubouRailExitTime(now, start, end) - start;
  const fadeSpan = blocks.length > 1 ? span / 3 : span;
  const spacing = (span - fadeSpan) / Math.max(1, blocks.length - 1);
  for (const [rank, block] of blocks.entries()) {
    const opacity = Math.max(0, 1 - smooth((elapsed - rank * spacing) / fadeSpan));
    for (const glyph of block) result[glyph] = opacity;
  }
  return result;
}

/** 兼容旧单测：返回当前仍可见的字数。 */
export function toubouCascadeVisibleGlyphs(
  now: number,
  end: number,
  glyphCount: number,
  reduced: boolean,
): number {
  return toubouCascadeGlyphMask(now, end, glyphCount, 0, reduced).filter(Boolean).length;
}

/**
 * 胶片亮度微呼吸（确定性按歌曲时间求值）：
 * - 取消基于 audio.currentTime 的持续慢漂（避免音频时钟阶梯顿挫与噪点滤镜游泳）；
 * - `rail`（带细竖线）完全静止；`cascade` 保留极轻 3fps 亮度微呼吸（0.985–1.0），位移交给单列入场短促 GPU 滑入。
 */
export function toubouFilmDrift(
  now: number,
  start: number,
  end: number,
  kind: ToubouMotion,
  reduced: boolean,
): { driftX: number; driftY: number; flicker: number } {
  if (reduced || kind !== 'cascade' || now < start || now >= end) {
    return { driftX: 0, driftY: 0, flicker: 1 };
  }
  const step = Math.floor(now * 3);
  const hf = Math.sin(step * 39.346 + 9.213) * 15731.743;
  const flicker = 0.985 + (hf - Math.floor(hf)) * 0.015;
  return { driftX: 0, driftY: 0, flicker };
}

export interface ToubouTitleWindow {
  mode: 'center' | 'subtle-footer';
  start: number;
  end: number;
}

/** 清洗曲名：去掉歌手前缀（如「ヨルシカ - 」）与文件后缀，只保留干净的片头题名。 */
export function cleanToubouTitle(raw: string): string {
  return raw
    .trim()
    .replace(/\.[a-z0-9]{2,5}$/iu, '')
    .replace(/^(?:ヨルシカ|夜鹿|yorushika|suis|n-buna)\s*[-—–－/／]\s*/iu, '')
    .trim();
}

/** 判断是否为 LRC 开头的演职员/元信息行（如「作词 : n-buna」「作曲 : n-buna」「ヨルシカ - 逃亡」），避免误判为开头即唱或与片头大标题打架。 */
export function isToubouCreditLine(text: string): boolean {
  const s = text.trim();
  if (!s) return true;
  if (
    /^(?:作[词詞曲]|[词詞]曲|[词詞]|曲|[编編]曲|演唱|主唱|歌手|歌名|制作|製作|混音|母[带帶]|[录錄]音|[监監]制|[发發]行|出品|和[声聲]|吉他|[贝貝]斯|鼓|[键鍵][盘盤]|[钢鋼]琴|弦[乐樂]|[标標][题題]|歌曲|title|artist|composer|lyricist|arranger|music|lyrics|vocal|producer|mixing|mastering)(?:者|人)?(?:\s*[:：/／\-—–]|\s+\S)/iu.test(s)
  ) {
    return true;
  }
  if (/^(?:ヨルシカ|夜鹿|yorushika)\s*[-—–－/／]\s*.+$/iu.test(s)) return true;
  return false;
}

/**
 * 方案 A 片头大标题时间窗（自动跳过开头的作词/作曲/编曲等元信息行）：
 * - 前奏充裕（首句真实人声 >= 3.2s）：在 0.25s 至首句前 0.4s（最长 4.2s）居中放大静置展示；
 * - 开头即唱（首句真实人声 < 3.2s）：不与首句抢位，自动寻第一段长间奏（>= 3.8s 无词空白）居中补展片名；
 * - 若全曲无长间奏：在前 2.4s 于底部极轻水印提示曲名。
 */
export function toubouTitleWindow(cues: readonly { start: number; end: number; text?: string }[]): ToubouTitleWindow {
  const vocalCues = cues.filter((c, i) => !(i < 6 && c.start < 12 && typeof c.text === 'string' && isToubouCreditLine(c.text)));
  if (!vocalCues.length) return { mode: 'center', start: 0.25, end: 4.2 };
  const firstStart = vocalCues[0].start;
  if (firstStart >= 3.2) {
    return { mode: 'center', start: 0.25, end: Math.min(4.2, firstStart - 0.4) };
  }
  for (let i = 1; i < vocalCues.length; i++) {
    const gapStart = vocalCues[i - 1].end;
    const gapEnd = vocalCues[i].start;
    if (gapEnd - gapStart >= 3.8) {
      return { mode: 'center', start: gapStart + 0.35, end: Math.min(gapEnd - 0.4, gapStart + 4.1) };
    }
  }
  return { mode: 'subtle-footer', start: 0.2, end: 2.6 };
}

/** 片头大标题硬切显隐（无淡入淡出、无缩放，直接干脆切入切出，支持暂停与拖拽复现）。 */
export function toubouTitleOpacity(now: number, win: ToubouTitleWindow, _reduced: boolean): number {
  if (now < win.start || now >= win.end) return 0;
  return win.mode === 'subtle-footer' ? 0.72 : 1;
}

export const DEFAULT_TOUBOU_TITLE_COLOR = '#faf7f0';
export const DARK_TOUBOU_TITLE_COLOR = '#263033';
export const DEFAULT_TOUBOU_TITLE_SIZE = 68;
export const TOUBOU_TITLE_SIZE_LIMIT = { min: 24, max: 132 } as const;

export function normalizeToubouTitleSize(value: number): number {
  return Number.isFinite(value)
    ? Math.max(TOUBOU_TITLE_SIZE_LIMIT.min, Math.min(TOUBOU_TITLE_SIZE_LIMIT.max, Math.round(value)))
    : DEFAULT_TOUBOU_TITLE_SIZE;
}

export type ToubouTitleMode = 'center' | 'title-only' | 'subtle-footer';

export function toubouTitleGeometry(mode: ToubouTitleMode, width: number, height: number) {
  const footer = mode === 'subtle-footer';
  const basePx = footer ? Math.max(16, Math.min(27, width * .0215)) : Math.max(34, Math.min(76, width * .064));
  const maxPx = Math.max(.5, footer ? Math.min(48, width * .10, height * .11) : Math.min(144, width * .21, height * .25));
  return { basePx, maxPx, minPx: Math.min(18, maxPx), boxHeight: height * (footer ? .34 : .72) };
}

/** Search fixed tenths of a pixel, independent of the current slider setting. */
export function toubouIntrinsicTitleFit(minPx: number, maxPx: number, fits: (px: number) => boolean): number | null {
  if (!fits(minPx)) return null;
  if (fits(maxPx)) return maxPx;
  let left = Math.ceil(minPx * 10);
  let right = Math.floor(maxPx * 10);
  let cap = minPx;
  while (left <= right) {
    const candidate = (left + right) >>> 1;
    if (fits(candidate / 10)) {
      cap = candidate / 10;
      left = candidate + 1;
    } else right = candidate - 1;
  }
  return cap;
}

export function toubouRenderedTitleSize(basePx: number, minPx: number, maxPx: number, preference: number) {
  const requested = Math.max(minPx, basePx * normalizeToubouTitleSize(preference) / DEFAULT_TOUBOU_TITLE_SIZE);
  return { px: Math.min(maxPx, requested), limited: requested > maxPx + .01 };
}

const toLinear = (channel: number) => {
  const s = channel / 255;
  return s <= .04045 ? s / 12.92 : Math.pow((s + .055) / 1.055, 2.4);
};

/** Pick a stable default ink for the actual local picture under the title. */
export function toubouAutoTitleColor(pixels: ArrayLike<number>, previous?: string): string {
  const lumas: number[] = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 220) continue;
    lumas.push(.2126 * toLinear(pixels[i]) + .7152 * toLinear(pixels[i + 1]) + .0722 * toLinear(pixels[i + 2]));
  }
  if (!lumas.length) return DEFAULT_TOUBOU_TITLE_COLOR;
  lumas.sort((a, b) => a - b);
  const median = lumas[Math.floor(lumas.length / 2)];
  // Hysteresis keeps nearly identical frames from flipping the title ink.
  const threshold = previous === DARK_TOUBOU_TITLE_COLOR ? .23 : .30;
  return median >= threshold ? DARK_TOUBOU_TITLE_COLOR : DEFAULT_TOUBOU_TITLE_COLOR;
}


export function toubouTitleScale(bounds: ToubouFontBounds): number {
  const { minPx, maxPx } = normalizeToubouFontBounds(bounds.minPx, bounds.maxPx);
  return (minPx + maxPx) / (DEFAULT_TOUBOU_FONT_BOUNDS.minPx + DEFAULT_TOUBOU_FONT_BOUNDS.maxPx);
}

export function createToubouTitleColorSelection(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
  const key = 'toubou-title-colors-v1';
  const colors = new Map<string, string>();
  const sizeKey = 'toubou-title-sizes-v1';
  const sizes = new Map<string, number>();
  try {
    const saved = storage?.getItem(sizeKey);
    const values: unknown = saved && saved.length <= maxSelectionDataLength ? JSON.parse(saved) : null;
    if (Array.isArray(values)) for (const entry of values.slice(-maxSelectedSongs)) {
      if (Array.isArray(entry) && validSong(entry[0]) && typeof entry[1] === 'number' && Number.isFinite(entry[1])) {
        sizes.set(entry[0], normalizeToubouTitleSize(entry[1]));
      }
    }
  } catch { /* Keep a session-only choice. */ }
  const validate = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  try {
    const saved = storage?.getItem(key);
    const values: unknown = saved && saved.length <= maxSelectionDataLength ? JSON.parse(saved) : null;
    if (Array.isArray(values)) for (const entry of values.slice(-maxSelectedSongs)) {
      if (Array.isArray(entry) && validSong(entry[0]) && validate(entry[1])) colors.set(entry[0], entry[1].toLowerCase());
    }
  } catch { /* Keep a session-only choice. */ }
  return {
    get: (id: string) => colors.get(id) ?? DEFAULT_TOUBOU_TITLE_COLOR,
    getExplicit: (id: string) => colors.get(id),
    getSize: (id: string) => sizes.get(id) ?? DEFAULT_TOUBOU_TITLE_SIZE,
    setSize(id: string, value: number) {
      if (!validSong(id)) return;
      sizes.delete(id);
      const size = normalizeToubouTitleSize(value);
      if (size !== DEFAULT_TOUBOU_TITLE_SIZE) sizes.set(id, size);
      if (sizes.size > maxSelectedSongs) sizes.delete(sizes.keys().next().value!);
      try { storage?.setItem(sizeKey, JSON.stringify([...sizes])); } catch { /* Keep a session-only choice. */ }
    },
    reset(id: string) {
      if (!validSong(id) || !colors.delete(id)) return;
      try { storage?.setItem(key, JSON.stringify([...colors])); } catch { /* Keep a session-only choice. */ }
    },
    set(id: string, color: string) {
      if (!validSong(id) || !validate(color)) return;
      colors.delete(id);
      colors.set(id, color.toLowerCase());
      if (colors.size > maxSelectedSongs) colors.delete(colors.keys().next().value!);
      try { storage?.setItem(key, JSON.stringify([...colors])); } catch { /* Keep a session-only choice. */ }
    },
  };
}

export type VisualLyricLayout = 'toubou' | 'auto' | 'horizontal';
const selectionKey = 'inkflow-visual-lyric-layouts-v1';
const maxSelectedSongs = 128;
const maxSelectionDataLength = 131_072;
const validSong = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 256 && !/[\u0000-\u001f\u007f]/u.test(value);

const validVisualLayout = (value: unknown): value is VisualLyricLayout =>
  value === 'toubou' || value === 'auto' || value === 'horizontal';

export function createVisualLyricLayoutSelection(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
  const selection = new Map<string, VisualLyricLayout>();
  try {
    const saved = storage?.getItem(selectionKey);
    if (saved && saved.length <= maxSelectionDataLength) {
      const values: unknown = JSON.parse(saved);
      if (Array.isArray(values)) {
        for (const entry of values.slice(-maxSelectedSongs)) {
          if (Array.isArray(entry) && entry.length === 2 && validSong(entry[0]) && validVisualLayout(entry[1])) {
            selection.set(entry[0], entry[1]);
          }
        }
      }
    }
  } catch {
    /* Keep a session-only choice. */
  }
  return {
    // The old store only listed songs explicitly set to Toubou. Those retain
    // the same style via this default; its absence was never a saved opt-out.
    get: (id: string): VisualLyricLayout => selection.get(id) ?? 'toubou',
    set(id: string, layout: VisualLyricLayout) {
      if (!validSong(id) || !validVisualLayout(layout)) return;
      selection.delete(id);
      selection.set(id, layout);
      if (selection.size > maxSelectedSongs) selection.delete(selection.keys().next().value!);
      try {
        storage?.setItem(selectionKey, JSON.stringify([...selection]));
      } catch {
        /* Keep a session-only choice. */
      }
    },
  };
}
