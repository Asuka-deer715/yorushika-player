/**
 * 墨流宣纸水墨实时渲染层（WebGL Shader + 2D Canvas 兜底）：
 * 1. 音乐能量驱动：随音频响度动态调节浓度、扩散速度与覆盖范围（静音留白、主歌轻柔、副歌饱满）；
 * 2. 留白与避让：单波覆盖不超过 1/2，同时最多 2 团主墨，自动避开当前书写歌词列（计白当黑）；
 * 3. 水痕积累（Coffee-Ring）：墨体褪色后，前沿颜料沉积干痕在纸面多停留数倍时间，整首歌积淀出画稿历史；
 * 4. 专辑/曲目色板：自动匹配《盗作》《春泥棒》《藍二乗/夏晴》《月夜/幻燈》专属配色；
 * 5. 意象字微晕：高频意象字落笔时在字旁轻晕一小团水墨，字与纸墨统一语言；
 * 6. 尾声晾干：进入曲终大标题时，主墨褪淡，仅留极淡宣纸水痕作画稿收尾。
 */

import { analyzeCover, FALLBACK_SEED, hexToRgb, makeScheme } from '../lyrics/card-generator/color.js';

type RGB = readonly [number, number, number];

interface InkWave {
  angle: number;
  maxReach: number;
  rgb: RGB;
  intensity: number;
  seed: number;
  bornAt: number;
  spreadMs: number;
  fadeStartAt: number | null;
  bodyFadeMs: number;
  ringFadeMs: number;
}

interface FocalRipple {
  x: number;
  y: number;
  bornAt: number;
  durationMs: number;
  rgb: RGB;
}

/** 最多保留 4 层记录（最多 2 团活跃主墨 + 2 道往期干水痕历史） */
const MAX_SLOTS = 4;
const MAX_ACTIVE_BODY = 2;

const DEFAULT_PALETTE: ReadonlyArray<RGB> = [
  [0.10, 0.26, 0.66],
  [0.16, 0.38, 0.80],
  [0.24, 0.19, 0.54],
  [0.14, 0.48, 0.72],
];

function hexToNormRgb(hex: string): RGB {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

/** 根据封面分析结果（复用歌词卡片的 OKLCH 取色引擎）派生 4 阶和谐宣纸水墨色板。 */
function buildInkPaletteFromAnalysis(analysis: ReturnType<typeof analyzeCover>): ReadonlyArray<RGB> | null {
  const swatches = analysis?.swatches;
  if (!swatches?.length) return null;
  const primary = swatches[analysis.defaultIndex] ?? swatches[0];
  if (!primary?.hex || primary.hex.toLowerCase() === FALLBACK_SEED.toLowerCase()) return null;

  const mainScheme = makeScheme(primary.hex, 'content');
  const secondaryHex =
    (analysis.accent && analysis.accent !== primary.hex ? analysis.accent : null) ??
    swatches.find(s => s.hex !== primary.hex)?.hex ??
    null;
  const subScheme = secondaryHex ? makeScheme(secondaryHex, 'content') : null;

  return [
    hexToNormRgb(mainScheme.p(38)),
    hexToNormRgb(mainScheme.p(50)),
    hexToNormRgb(subScheme ? subScheme.p(44) : mainScheme.t(44)),
    hexToNormRgb(mainScheme.s(46)),
  ];
}

/** 无可用封面时，从当前界面主题强调色 --accent 派生柔和兜底水墨色板。 */
function buildFallbackAccentPalette(host: HTMLElement): ReadonlyArray<RGB> {
  const raw = getComputedStyle(host).getPropertyValue('--accent').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) {
    const scheme = makeScheme(raw, 'content');
    return [
      hexToNormRgb(scheme.p(38)),
      hexToNormRgb(scheme.p(50)),
      hexToNormRgb(scheme.t(44)),
      hexToNormRgb(scheme.s(46)),
    ];
  }
  return DEFAULT_PALETTE;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * 宣纸水墨渗透 + 干水痕沉积（Coffee-Ring）+ 意象字微晕片元着色器：
 * - 每层独立携带主体透明度（bodyAlpha）与前沿干水痕透明度（ringAlpha），
 *   墨体褪去后干水痕仍淡淡留在纸上，积累整首歌的渲染历史；
 * - 70% 柔和云雾水彩边缘 + 30% 局部细腻宣纸毛细丝，单波不过半幅。
 */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform float u_dark;
uniform int u_count;
uniform vec4 u_waveGeo[${MAX_SLOTS}];   // x: cos(a), y: sin(a), z: frontPos, w: seed
uniform vec4 u_waveColor[${MAX_SLOTS}]; // rgb: color, a: bodyAlpha
uniform float u_waveRing[${MAX_SLOTS}]; // 干水痕残留强度（coffee-ring）
uniform vec4 u_focal;                   // xy: 归一化字位, z: 扩散半径, w: alpha
uniform vec3 u_focalColor;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(13.7, 29.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float halfSpan = length(vec2(aspect * 0.5, 0.5));

  float paper = fbm(p * 28.0) * 0.65 + noise(p * 95.0) * 0.35;

  vec3 accumColor = vec3(0.0);
  float accumAlpha = 0.0;

  for (int i = 0; i < ${MAX_SLOTS}; i++) {
    if (i >= u_count) break;
    vec4 wg = u_waveGeo[i];
    vec4 wc = u_waveColor[i];
    float ringFade = u_waveRing[i];
    if (wc.a <= 0.002 && ringFade <= 0.002) continue;

    vec2 dir = wg.xy;
    vec2 perp = vec2(-dir.y, dir.x);
    float front = wg.z;
    float seed = wg.w;

    float along = dot(p, dir);
    float across = dot(p, perp);

    // 1. 大尺度柔和山水浪头
    vec2 q = vec2(across * 1.65 + seed * 3.1, along * 1.25 - u_time * 0.02 + seed * 1.9);
    vec2 warp = vec2(fbm(q), fbm(q + vec2(5.2, 1.3))) - 0.5;
    float billow = (fbm(q + warp * 0.92) - 0.48) * 0.56;
    float driftWave = sin(across * 2.4 + seed * 6.28) * 0.13 + cos(across * 4.3 - seed * 3.7) * 0.06;

    // 2. 空间门控：约 70% 柔和云雾边缘，仅约 30% 局部浪尖带细短宣纸毛细绒边
    float bristleZone = smoothstep(0.55, 0.80, fbm(vec2(across * 2.8 + seed * 4.7, along * 1.8 + seed * 2.1)));
    float fineStreak = fbm(vec2(across * 24.0 + seed * 11.3, along * 4.0 - front * 1.3)) - 0.5;
    float microFiber = noise(vec2(across * 54.0 + seed * 17.0, along * 9.5)) - 0.5;
    float capillary = bristleZone * (fineStreak * 0.11 + microFiber * 0.048);

    float edgeOffset = (along - front) - billow - driftWave - capillary - (paper - 0.5) * 0.038;

    float softness = mix(0.15, 0.04, bristleZone);
    float body = 1.0 - smoothstep(-softness * 0.4, softness, edgeOffset);

    // 宣纸干水痕（coffee-ring）：只集中在前沿窄带，墨体褪去后仍淡淡留在纸面
    float ringBand = exp(-pow((edgeOffset + 0.025) / mix(0.055, 0.028, bristleZone), 2.0));
    float ringMask = ringBand * (0.55 + 0.45 * paper) * ringFade * 0.34;

    if (body <= 0.002 && ringMask <= 0.002) continue;

    float wetHalo = (1.0 - smoothstep(-0.02, softness * 1.8, edgeOffset)) * 0.22;
    float washTone = 0.58 + 0.42 * fbm(vec2(across * 3.3, along * 2.5) + warp * 0.55 + seed * 2.7);
    float tailFade = smoothstep(-halfSpan * 1.55, -halfSpan * 0.35, along);

    float bodyMask = clamp((body * washTone + wetHalo) * (0.86 + 0.24 * paper) * (0.45 + 0.55 * tailFade), 0.0, 1.0) * wc.a;
    float layerAlpha = clamp(bodyMask + ringMask, 0.0, 0.9);
    if (layerAlpha <= 0.002) continue;

    // 干水痕颜色比墨体略深沉，还原水彩颜料在边缘聚集沉淀的质感
    float rimWeight = clamp(ringMask / max(0.001, layerAlpha), 0.0, 1.0);
    vec3 layerCol = mix(wc.rgb * 1.08, wc.rgb * 0.62, rimWeight * 0.78);

    float overlap = accumAlpha * layerAlpha;
    vec3 mixed = mix(layerCol, layerCol * accumColor * 1.36, clamp(overlap * 1.65, 0.0, 0.7));

    float blend = layerAlpha * (1.0 - accumAlpha * 0.42);
    accumColor = (accumColor * accumAlpha + mixed * blend) / max(0.0001, accumAlpha + blend);
    accumAlpha = clamp(accumAlpha + blend, 0.0, 0.80);
  }

  // 意象字落笔轻晕：在字附近轻轻荡开一小团极柔和的水墨微澜
  if (u_focal.w > 0.002) {
    vec2 fp = vec2((u_focal.x - 0.5) * aspect, u_focal.y - 0.5);
    float fd = length(p - fp);
    float fNoise = (fbm(p * 9.0 + fp * 5.0) - 0.5) * 0.045;
    float fMask = (1.0 - smoothstep(u_focal.z * 0.15, u_focal.z, fd + fNoise)) * u_focal.w * (0.75 + 0.25 * paper);
    float fBlend = clamp(fMask, 0.0, 0.45) * (1.0 - accumAlpha * 0.35);
    accumColor = (accumColor * accumAlpha + u_focalColor * fBlend) / max(0.0001, accumAlpha + fBlend);
    accumAlpha = clamp(accumAlpha + fBlend, 0.0, 0.82);
  }

  float finalAlpha = accumAlpha * (u_dark > 0.5 ? 0.54 : 0.38);
  gl_FragColor = vec4(accumColor * finalAlpha, finalAlpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function isDarkSurface(el: HTMLElement): boolean {
  const bg = getComputedStyle(el).backgroundColor;
  const match = bg.match(/\d+(\.\d+)?/g);
  if (!match || match.length < 3) return false;
  const [r, g, b] = match.map(Number);
  return r * 0.299 + g * 0.587 + b * 0.114 < 120;
}

/**
 * 避开当前书写歌词列选择平铺入场角度（计白当黑）：
 * - avoidX > 0.52（字在右半侧）→ 优先从左侧 / 左上 / 左下渗入（推进方向偏右）；
 * - avoidX < 0.48（字在左半侧）→ 优先从右侧 / 右上 / 右下渗入（推进方向偏左）；
 * - 且与上一波保持至少 65° 夹角，富有自然随机变化。
 */
function pickSmartAngle(prevAngle: number | null, avoidX?: number): number {
  for (let tries = 0; tries < 8; tries++) {
    let angle: number;
    if (typeof avoidX === 'number' && Number.isFinite(avoidX)) {
      if (avoidX > 0.52) {
        // 推进方向指向右侧 [-70°, +70°]，即从画布左侧/左上/左下渗入
        angle = ((Math.random() * 140 - 70) * Math.PI) / 180;
      } else if (avoidX < 0.48) {
        // 推进方向指向左侧 [110°, 250°]，即从画布右侧/右上/右下渗入
        angle = ((110 + Math.random() * 140) * Math.PI) / 180;
      } else {
        angle = Math.random() * Math.PI * 2;
      }
    } else {
      angle = Math.random() * Math.PI * 2;
    }
    angle = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (prevAngle === null) return angle;
    const diff = Math.abs(Math.atan2(Math.sin(angle - prevAngle), Math.cos(angle - prevAngle)));
    if (diff >= (65 * Math.PI) / 180) return angle;
  }
  return ((prevAngle ?? 0) + (115 * Math.PI) / 180) % (Math.PI * 2);
}

export class InkflowWashLayer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uDark: WebGLUniformLocation | null = null;
  private uCount: WebGLUniformLocation | null = null;
  private uWaveGeo: WebGLUniformLocation | null = null;
  private uWaveColor: WebGLUniformLocation | null = null;
  private uWaveRing: WebGLUniformLocation | null = null;
  private uFocal: WebGLUniformLocation | null = null;
  private uFocalColor: WebGLUniformLocation | null = null;

  private waves: InkWave[] = [];
  private focal: FocalRipple | null = null;
  private palette: ReadonlyArray<RGB> = DEFAULT_PALETTE;
  private trackId = '';
  private coverSrc = '';
  private coverSeq = 0;
  private lastAngle: number | null = null;
  private lastSpawnAt = 0;
  private paletteIndex = 0;
  private width = 0;
  private height = 0;
  private enabled = true;
  private finaleMode = false;
  private reducedMotion = false;

  // 实时音频能量平滑状态（自动适配歌曲整体响度）
  private audioAvailable = false;
  private smoothEnergy = 0;
  private smoothLow = 0;
  private baselineEnergy = 0.18;

  constructor(private host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'inkflow-wash-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.initWebGL();
    if (!this.gl) {
      this.fallbackCtx = this.canvas.getContext('2d');
    }
    this.resize();
  }

  private initWebGL(): void {
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.useProgram(program);
    this.gl = gl;
    this.program = program;
    this.uRes = gl.getUniformLocation(program, 'u_res');
    this.uTime = gl.getUniformLocation(program, 'u_time');
    this.uDark = gl.getUniformLocation(program, 'u_dark');
    this.uCount = gl.getUniformLocation(program, 'u_count');
    this.uWaveGeo = gl.getUniformLocation(program, 'u_waveGeo');
    this.uWaveColor = gl.getUniformLocation(program, 'u_waveColor');
    this.uWaveRing = gl.getUniformLocation(program, 'u_waveRing');
    this.uFocal = gl.getUniformLocation(program, 'u_focal');
    this.uFocalColor = gl.getUniformLocation(program, 'u_focalColor');
  }

  /** 切歌时铺展新纸，色板默认先对齐主题强调色，待封面就绪后自动切为封面动态色板。 */
  setTrack(trackId: string): void {
    if (trackId === this.trackId) return;
    this.trackId = trackId;
    this.coverSrc = '';
    this.coverSeq++;
    this.palette = buildFallbackAccentPalette(this.host);
    this.paletteIndex = 0;
    this.waves = [];
    this.focal = null;
    this.finaleMode = false;
    this.baselineEnergy = 0.18;
    this.clear();
  }

  /**
   * 复用歌词卡片的封面取色引擎（analyzeCover + OKLCH makeScheme）动态提取当前歌曲封面色调：
   * - 任意专辑、单曲、在线曲目均自动贴合封面色彩，无需手工硬编码专辑配色；
   * - 若外链封面未带 CORS 头，自动用匿名跨域 Image 尝试一次，失败则安全回退主题强调色。
   */
  setCoverImage(imgEl: HTMLImageElement | null): void {
    const src = imgEl?.currentSrc || imgEl?.src || '';
    if (!src || src === this.coverSrc) return;
    // 跳过内置默认占位图标（SVG 标志）
    if (src.startsWith('data:image/svg+xml')) {
      this.coverSrc = src;
      this.palette = buildFallbackAccentPalette(this.host);
      return;
    }
    this.coverSrc = src;
    const seq = ++this.coverSeq;

    const applyFromSource = (source: HTMLImageElement): boolean => {
      if (seq !== this.coverSeq) return true;
      const derived = buildInkPaletteFromAnalysis(analyzeCover(source));
      if (!derived) return false;
      this.palette = derived;
      this.paletteIndex = 0;
      return true;
    };

    const run = () => {
      if (seq !== this.coverSeq || !imgEl) return;
      if (applyFromSource(imgEl)) return;
      // 跨域外链图片未带 crossOrigin 时，用匿名 Image 尝试提取像素
      if (/^https?:\/\//i.test(src)) {
        const probe = new Image();
        probe.crossOrigin = 'anonymous';
        probe.onload = () => {
          if (!applyFromSource(probe) && seq === this.coverSeq) {
            this.palette = buildFallbackAccentPalette(this.host);
          }
        };
        probe.onerror = () => {
          if (seq === this.coverSeq) this.palette = buildFallbackAccentPalette(this.host);
        };
        probe.src = src;
      }
    };

    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      run();
    } else if (imgEl) {
      imgEl.addEventListener('load', run, { once: true });
    }
  }

  /** 接收来自 SharedAudioAnalysis 的实时音频能量 */
  setAudio(energy: number, low: number, available: boolean): void {
    this.audioAvailable = available;
    if (!available) return;
    this.smoothEnergy += (energy - this.smoothEnergy) * 0.22;
    this.smoothLow += (low - this.smoothLow) * 0.25;
    if (energy > 0.03) {
      this.baselineEnergy += (energy - this.baselineEnergy) * 0.015;
    }
  }

  /** 尾声大标题结算：停止出新墨，加速主墨褪色，仅留极淡干水痕像晾干画稿 */
  setFinale(active: boolean, nowMs = performance.now()): void {
    if (this.finaleMode === active) return;
    this.finaleMode = active;
    if (active) {
      for (const w of this.waves) {
        if (w.fadeStartAt === null) w.fadeStartAt = nowMs;
        w.bodyFadeMs = Math.min(w.bodyFadeMs, 2600);
      }
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.canvas.hidden = !on;
    if (!on) {
      this.waves = [];
      this.focal = null;
      this.clear();
    }
  }

  /** 意象字落笔时在字旁轻晕一小团柔和微墨 */
  pulseFocal(normX: number, normY: number, nowMs = performance.now()): void {
    if (!this.enabled || this.finaleMode) return;
    const rgb = this.palette[this.paletteIndex % this.palette.length];
    this.focal = {
      x: Math.max(0.05, Math.min(0.95, normX)),
      y: Math.max(0.05, Math.min(0.95, normY)),
      bornAt: nowMs,
      durationMs: this.reducedMotion ? 800 : 2100,
      rgb,
    };
  }

  resize(): void {
    const rect = this.host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    if (this.gl) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    } else if (this.fallbackCtx) {
      this.fallbackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  /**
   * 触发一波新的平铺水墨（受音乐能量与留白避让约束）：
   * - 静音或尾声不触发；
   * - 同一时刻最多保留 2 团主墨，更早的只保留干水痕历史；
   * - 副歌能量高时墨更浓、推进更接近 1/2 线且节奏更灵动，主歌轻柔留白。
   */
  trigger(nowMs = performance.now(), avoidX?: number): void {
    if (!this.enabled || this.finaleMode) return;
    // 静音或极低响度间奏时留白，不再机械出墨
    if (this.audioAvailable && this.smoothEnergy < 0.035) return;
    if (nowMs - this.lastSpawnAt < 2200 && this.waves.length > 0) return;
    this.lastSpawnAt = nowMs;

    // 计算相对响度（0 = 安静主歌，1 = 饱满副歌）
    const rel = this.audioAvailable
      ? Math.max(0, Math.min(1, (this.smoothEnergy - this.baselineEnergy * 0.55) / Math.max(0.08, this.baselineEnergy * 0.85)))
      : 0.45;
    const isChorus = rel > 0.65;

    // 限制活跃主墨最多 2 团：已有活跃主墨全部进入褪淡（墨体淡去，干水痕留下）
    let activeCount = 0;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const prev = this.waves[i];
      if (prev.fadeStartAt === null) {
        activeCount++;
        // 副歌允许短暂两团呼应，否则新墨进来即让旧墨开始缓缓褪淡
        if (!isChorus || activeCount >= MAX_ACTIVE_BODY) {
          prev.fadeStartAt = nowMs;
        }
      }
    }

    const angle = pickSmartAngle(this.lastAngle, avoidX);
    this.lastAngle = angle;
    const rgb = this.palette[this.paletteIndex % this.palette.length];
    this.paletteIndex++;

    // 主歌停在距中线 26%~42%（更留白），副歌可推进至距中线 10%~24%（仍严格不超过 1/2）
    const maxReach = isChorus ? 0.10 + Math.random() * 0.14 : 0.24 + Math.random() * 0.18;
    const spreadMs = this.reducedMotion ? 1100 : (isChorus ? 3400 : 4800) + Math.random() * 900;
    const intensity = 0.68 + rel * 0.36;

    this.waves.push({
      angle,
      maxReach,
      rgb,
      intensity,
      seed: Math.random() * 100,
      bornAt: nowMs,
      spreadMs,
      fadeStartAt: null,
      bodyFadeMs: 5200 + Math.random() * 1400,
      // 干水痕残留时间是主墨的 3.5 倍，让整首歌在纸上沉淀出淡雅历史
      ringFadeMs: 18500 + Math.random() * 3500,
    });

    if (this.waves.length > MAX_SLOTS) {
      this.waves.splice(0, this.waves.length - MAX_SLOTS);
    }
  }

  /** 每帧推进并渲染所有水墨主体、干水痕历史与意象字微晕。 */
  render(nowMs: number, isPlaying: boolean, avoidX?: number): void {
    if (!this.enabled) return;
    this.resize();
    if (!this.width || !this.height) return;

    // 播放且有声音时，若较长时间未换句（如前奏/高潮器乐段），随音乐能量自然生出一波
    const hasSound = !this.audioAvailable || this.smoothEnergy >= 0.055;
    const interval = this.audioAvailable && this.smoothLow > this.baselineEnergy * 1.15 ? 4200 : 6200;
    if (isPlaying && !this.finaleMode && hasSound && (this.waves.length === 0 || nowMs - this.lastSpawnAt > interval)) {
      this.trigger(nowMs, avoidX);
    }

    const aspect = this.width / Math.max(1, this.height);
    const halfSpan = Math.hypot(aspect * 0.5, 0.5);

    const geoData = new Float32Array(MAX_SLOTS * 4);
    const colData = new Float32Array(MAX_SLOTS * 4);
    const ringData = new Float32Array(MAX_SLOTS);
    const alive: InkWave[] = [];

    for (const w of this.waves) {
      const age = Math.max(0, nowMs - w.bornAt);
      const rawSpread = Math.min(1, age / w.spreadMs);
      const spread = 1 - Math.pow(1 - rawSpread, 2.4);

      let bodyFade = 1;
      let ringFade = Math.min(1, spread * 1.2);
      let extraDrift = 0;

      if (w.fadeStartAt !== null) {
        const fadeAge = Math.max(0, nowMs - w.fadeStartAt);
        const bf = Math.min(1, fadeAge / w.bodyFadeMs);
        const rf = Math.min(1, fadeAge / w.ringFadeMs);
        if (bf >= 1 && rf >= 1) continue;
        bodyFade = Math.pow(1 - bf, 1.5);
        ringFade = Math.pow(1 - rf, 1.25);
        extraDrift = bf * 0.06;
      }

      const startPos = -halfSpan * 1.05;
      const endPos = -halfSpan * w.maxReach;
      const frontPos = startPos + (endPos - startPos) * spread + extraDrift * halfSpan;

      const idx = alive.length;
      if (idx < MAX_SLOTS) {
        geoData[idx * 4] = Math.cos(w.angle);
        geoData[idx * 4 + 1] = Math.sin(w.angle);
        geoData[idx * 4 + 2] = frontPos;
        geoData[idx * 4 + 3] = w.seed;

        colData[idx * 4] = w.rgb[0];
        colData[idx * 4 + 1] = w.rgb[1];
        colData[idx * 4 + 2] = w.rgb[2];
        colData[idx * 4 + 3] = (0.28 + 0.72 * spread) * bodyFade * w.intensity;
        ringData[idx] = ringFade * w.intensity;
      }
      alive.push(w);
    }
    this.waves = alive;

    // 意象字微晕状态计算
    let fx = 0.5;
    let fy = 0.5;
    let fr = 0;
    let fa = 0;
    let fCol: RGB = this.palette[0];
    if (this.focal) {
      const t = (nowMs - this.focal.bornAt) / this.focal.durationMs;
      if (t >= 1) {
        this.focal = null;
      } else {
        const ease = 1 - Math.pow(1 - t, 2.5);
        fx = this.focal.x;
        fy = this.focal.y;
        fr = 0.04 + 0.16 * ease;
        fa = Math.sin(t * Math.PI) * 0.55;
        fCol = this.focal.rgb;
      }
    }

    if (this.gl && this.program) {
      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!alive.length && fa <= 0.002) return;
      gl.useProgram(this.program);
      gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uTime, nowMs * 0.001);
      gl.uniform1f(this.uDark, isDarkSurface(this.host) ? 1 : 0);
      gl.uniform1i(this.uCount, Math.min(alive.length, MAX_SLOTS));
      gl.uniform4fv(this.uWaveGeo, geoData);
      gl.uniform4fv(this.uWaveColor, colData);
      gl.uniform1fv(this.uWaveRing, ringData);
      gl.uniform4f(this.uFocal, fx, fy, fr, fa);
      gl.uniform3f(this.uFocalColor, fCol[0], fCol[1], fCol[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else if (this.fallbackCtx) {
      this.renderFallback(geoData, colData, alive.length);
    }
  }

  private renderFallback(geoData: Float32Array, colData: Float32Array, count: number): void {
    const ctx = this.fallbackCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < count; i++) {
      const dx = geoData[i * 4];
      const dy = geoData[i * 4 + 1];
      const red = Math.round(colData[i * 4] * 255);
      const green = Math.round(colData[i * 4 + 1] * 255);
      const blue = Math.round(colData[i * 4 + 2] * 255);
      const alpha = colData[i * 4 + 3] * 0.2;
      const x0 = this.width * (0.5 - dx * 0.6);
      const y0 = this.height * (0.5 - dy * 0.6);
      const x1 = this.width * (0.5 + dx * 0.2);
      const y1 = this.height * (0.5 + dy * 0.2);
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, `rgba(${red},${green},${blue},${alpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${red},${green},${blue},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  clear(): void {
    if (this.gl) {
      this.gl.clearColor(0, 0, 0, 0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    } else {
      this.fallbackCtx?.clearRect(0, 0, this.width, this.height);
    }
  }

  destroy(): void {
    this.waves = [];
    this.focal = null;
    this.clear();
    this.canvas.remove();
  }
}
