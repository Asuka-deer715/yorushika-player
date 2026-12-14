/**
 * 墨流「蓝二乘」四面八方宣纸水墨晕染实时画布层：
 * - 随乐句推进或间奏呼吸从画布四面八方（上/下/左/右/四角）轮换渗入；
 * - 用多频极坐标有机轮廓 + 多层半透明水晕 + 湿润水痕边模拟宣纸毛细逐步渗透过程；
 * - 当下一团水墨开始侵染时，上一团水墨自动进入缓慢褪淡阶段，层层交替呼吸。
 */

interface Harmonic {
  freq: number;
  amp: number;
  phase: number;
  drift: number;
}

interface SubLobe {
  angleOffset: number;
  distFactor: number;
  scale: number;
  delay: number;
  harmonics: Harmonic[];
}

interface InkBloom {
  originX: number;
  originY: number;
  maxRadius: number;
  rgb: readonly [number, number, number];
  peakAlpha: number;
  bornAt: number;
  spreadMs: number;
  fadeStartAt: number | null;
  fadeMs: number;
  harmonics: Harmonic[];
  lobes: SubLobe[];
}

/** 《藍二乗》靛蓝 / 群青 / 花浅葱水墨色板 */
const AINIJOU_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [36, 76, 132],   // 群青
  [27, 58, 104],   // 靛蓝
  [54, 106, 148],  // 花浅葱
  [68, 98, 138],   // 淡青墨
];

/** 四面八方入场源头（归一化坐标） */
const DIRECTIONS: ReadonlyArray<{ x: () => number; y: () => number }> = [
  { x: () => 0.2 + Math.random() * 0.6, y: () => -0.04 },          // 上
  { x: () => 0.2 + Math.random() * 0.6, y: () => 1.04 },           // 下
  { x: () => -0.04, y: () => 0.2 + Math.random() * 0.6 },          // 左
  { x: () => 1.04, y: () => 0.2 + Math.random() * 0.6 },           // 右
  { x: () => 0.02 + Math.random() * 0.14, y: () => 0.02 + Math.random() * 0.12 },  // 左上
  { x: () => 0.84 + Math.random() * 0.14, y: () => 0.02 + Math.random() * 0.12 },  // 右上
  { x: () => 0.02 + Math.random() * 0.14, y: () => 0.86 + Math.random() * 0.12 },  // 左下
  { x: () => 0.84 + Math.random() * 0.14, y: () => 0.86 + Math.random() * 0.12 },  // 右下
];

function createHarmonics(): Harmonic[] {
  return [
    { freq: 3, amp: 0.09 + Math.random() * 0.06, phase: Math.random() * Math.PI * 2, drift: 0.28 },
    { freq: 5, amp: 0.06 + Math.random() * 0.05, phase: Math.random() * Math.PI * 2, drift: -0.35 },
    { freq: 7, amp: 0.04 + Math.random() * 0.04, phase: Math.random() * Math.PI * 2, drift: 0.42 },
    { freq: 11, amp: 0.02 + Math.random() * 0.025, phase: Math.random() * Math.PI * 2, drift: -0.22 },
  ];
}

function isDarkSurface(el: HTMLElement): boolean {
  const bg = getComputedStyle(el).backgroundColor;
  const match = bg.match(/\d+(\.\d+)?/g);
  if (!match || match.length < 3) return false;
  const [r, g, b] = match.map(Number);
  return (r * 0.299 + g * 0.587 + b * 0.114) < 120;
}

/** 绘制一团宣纸毛细边缘有机轮廓 */
function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  harmonics: Harmonic[],
  progress: number,
): void {
  const steps = 56;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    let factor = 1;
    for (const h of harmonics) {
      factor += h.amp * Math.sin(theta * h.freq + h.phase + progress * h.drift);
    }
    const r = Math.max(2, radius * factor);
    const x = cx + Math.cos(theta) * r;
    const y = cy + Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export class InkflowWashLayer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private blooms: InkBloom[] = [];
  private lastDir = -1;
  private lastSpawnAt = 0;
  private paletteIndex = 0;
  private width = 0;
  private height = 0;
  private enabled = true;
  private reducedMotion = false;

  constructor(private host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'inkflow-wash-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resize();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.canvas.hidden = !on;
    if (!on) {
      this.blooms = [];
      this.clear();
    }
  }

  resize(): void {
    const rect = this.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** 触发一团新的四面八方水墨侵染，同时让上一团进入缓慢减弱消融阶段。 */
  trigger(nowMs = performance.now()): void {
    if (!this.enabled) return;
    // 防抖：短于 1.6 秒的连续触发合并，保持水墨节奏舒缓从容
    if (nowMs - this.lastSpawnAt < 1600 && this.blooms.length > 0) return;
    this.lastSpawnAt = nowMs;

    // 新侵染开始时，所有旧侵染立即转入缓慢减弱阶段
    for (const prev of this.blooms) {
      if (prev.fadeStartAt === null) {
        prev.fadeStartAt = nowMs;
      }
    }

    // 选择与上次不同的方向
    let dirIdx = Math.floor(Math.random() * DIRECTIONS.length);
    if (dirIdx === this.lastDir) dirIdx = (dirIdx + 3) % DIRECTIONS.length;
    this.lastDir = dirIdx;
    const dir = DIRECTIONS[dirIdx];

    const diag = Math.hypot(this.width || 1280, this.height || 720);
    const rgb = AINIJOU_PALETTE[this.paletteIndex % AINIJOU_PALETTE.length];
    this.paletteIndex++;

    const lobes: SubLobe[] = Array.from({ length: 3 }, (_, idx) => ({
      angleOffset: (idx * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.9,
      distFactor: 0.24 + Math.random() * 0.22,
      scale: 0.56 + Math.random() * 0.26,
      delay: 0.08 + idx * 0.09,
      harmonics: createHarmonics(),
    }));

    this.blooms.push({
      originX: dir.x(),
      originY: dir.y(),
      maxRadius: diag * (0.28 + Math.random() * 0.14),
      rgb,
      peakAlpha: 0.19 + Math.random() * 0.06,
      bornAt: nowMs,
      spreadMs: this.reducedMotion ? 900 : 3800 + Math.random() * 900,
      fadeStartAt: null,
      fadeMs: 5600 + Math.random() * 1400,
      harmonics: createHarmonics(),
      lobes,
    });

    // 限制同时叠加层数，避免画面发闷
    if (this.blooms.length > 5) {
      this.blooms.splice(0, this.blooms.length - 5);
    }
  }

  /** 每帧更新并渲染所有活跃水墨团（在播放间奏也会自动呼吸渗染）。 */
  render(nowMs: number, isPlaying: boolean): void {
    if (!this.enabled || !this.ctx) return;
    this.resize();
    if (!this.width || !this.height) return;

    // 播放中若超过 5.2 秒无新乐句触发（如前奏/间奏），自动生出一团柔和侵染
    if (isPlaying && (this.blooms.length === 0 || nowMs - this.lastSpawnAt > 5200)) {
      this.trigger(nowMs);
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!this.blooms.length) return;

    const dark = isDarkSurface(this.host);
    ctx.save();
    ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';

    const alive: InkBloom[] = [];
    for (const bloom of this.blooms) {
      const age = Math.max(0, nowMs - bloom.bornAt);
      const rawSpread = Math.min(1, age / bloom.spreadMs);
      // 宣纸吸水曲线：初期迅速渗入，后期缓慢舒展
      const spread = 1 - Math.pow(1 - rawSpread, 3);

      let fadeFactor = 1;
      let extraDrift = 0;
      if (bloom.fadeStartAt !== null) {
        const fadeAge = Math.max(0, nowMs - bloom.fadeStartAt);
        const f = Math.min(1, fadeAge / bloom.fadeMs);
        if (f >= 1) continue;
        fadeFactor = Math.pow(1 - f, 1.5);
        extraDrift = f * 0.08;
      }

      const alpha = bloom.peakAlpha * (0.25 + 0.75 * spread) * fadeFactor * (dark ? 0.85 : 1);
      if (alpha <= 0.002) continue;

      const cx = bloom.originX * this.width;
      const cy = bloom.originY * this.height;
      const baseR = bloom.maxRadius * (0.14 + 0.86 * spread + extraDrift);
      const [r, g, b] = bloom.rgb;

      // 1. 外层极淡湿润水晕（先于墨色渗开的水线）
      this.paintBlob(ctx, cx, cy, baseR * 1.12, bloom.harmonics, spread, r, g, b, alpha * 0.38, false);
      // 2. 主水墨侵染层 + 宣纸边缘微浓水痕
      this.paintBlob(ctx, cx, cy, baseR, bloom.harmonics, spread, r, g, b, alpha * 0.72, true);

      // 3. 副渗液触须（随时间错位渗出，打破单圆感）
      for (const lobe of bloom.lobes) {
        const localT = Math.max(0, Math.min(1, (rawSpread - lobe.delay) / (1 - lobe.delay)));
        if (localT <= 0.02) continue;
        const lobeSpread = 1 - Math.pow(1 - localT, 2.6);
        const dist = baseR * lobe.distFactor * lobeSpread;
        const lx = cx + Math.cos(lobe.angleOffset) * dist;
        const ly = cy + Math.sin(lobe.angleOffset) * dist;
        const lr = baseR * lobe.scale * (0.2 + 0.8 * lobeSpread);
        this.paintBlob(ctx, lx, ly, lr, lobe.harmonics, lobeSpread, r, g, b, alpha * 0.46, false);
      }

      alive.push(bloom);
    }

    ctx.restore();
    this.blooms = alive;
  }

  private paintBlob(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    harmonics: Harmonic[],
    progress: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    withWetEdge: boolean,
  ): void {
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.04, cx, cy, radius * 1.06);
    grad.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.95).toFixed(4)})`);
    grad.addColorStop(0.56, `rgba(${r},${g},${b},${(alpha * 0.58).toFixed(4)})`);
    grad.addColorStop(0.84, `rgba(${r},${g},${b},${(alpha * (withWetEdge ? 0.34 : 0.2)).toFixed(4)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

    traceOrganicBlob(ctx, cx, cy, radius, harmonics, progress);
    ctx.fillStyle = grad;
    ctx.fill();

    // 宣纸颜料聚集边缘（淡墨水痕）
    if (withWetEdge) {
      ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.24).toFixed(4)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  clear(): void {
    this.ctx?.clearRect(0, 0, this.width, this.height);
  }

  destroy(): void {
    this.blooms = [];
    this.clear();
    this.canvas.remove();
  }
}
