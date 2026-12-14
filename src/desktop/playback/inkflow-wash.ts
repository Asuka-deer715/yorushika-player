/**
 * 墨流「蓝二乘」四面八方水墨毛细渗透实时渲染层（WebGL Shader + 2D Canvas 自动兜底）：
 * - 通过 GLSL 域扭曲 FBM + 径向高频纤维拉丝噪点，实时模拟水彩/墨汁沿纸纤维毛细渗透的羽毛状绒边；
 * - 每次随乐句或间奏从画布四面八方（上/下/左/右/四角）轮换涌入，循序渐进侵染纸面；
 * - 下一团水墨开始侵染时，上一团自动进入缓慢减弱消融阶段，交叠处自然形成深邃叠色层次。
 */

interface InkWave {
  originX: number;
  originY: number;
  maxRadius: number;
  rgb: readonly [number, number, number];
  seed: number;
  bornAt: number;
  spreadMs: number;
  fadeStartAt: number | null;
  fadeMs: number;
}

const MAX_WAVES = 4;

/** 《藍二乗》层次水墨色板（归一化 0~1 RGB）：群青 / 亮钴蓝 / 靛紫 / 花浅葱 */
const AINIJOU_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [0.09, 0.24, 0.68], // 深群青
  [0.14, 0.36, 0.86], // 钴蓝
  [0.22, 0.16, 0.56], // 靛紫墨
  [0.12, 0.48, 0.74], // 花浅葱
];

/** 四面八方入场源头（归一化坐标 0~1） */
const DIRECTIONS: ReadonlyArray<{ x: () => number; y: () => number }> = [
  { x: () => 0.18 + Math.random() * 0.64, y: () => -0.05 }, // 上
  { x: () => 0.18 + Math.random() * 0.64, y: () => 1.05 },  // 下
  { x: () => -0.05, y: () => 0.18 + Math.random() * 0.64 }, // 左
  { x: () => 1.05, y: () => 0.18 + Math.random() * 0.64 },  // 右
  { x: () => -0.02 + Math.random() * 0.14, y: () => -0.02 + Math.random() * 0.12 }, // 左上
  { x: () => 0.88 + Math.random() * 0.14, y: () => -0.02 + Math.random() * 0.12 },  // 右上
  { x: () => -0.02 + Math.random() * 0.14, y: () => 0.90 + Math.random() * 0.12 },  // 左下
  { x: () => 0.88 + Math.random() * 0.14, y: () => 0.90 + Math.random() * 0.12 },   // 右下
];

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * 纸纤维毛细渗透片元着色器：
 * - 大尺度域扭曲 FBM 勾勒翻涌不规则墨浪；
 * - 高频角向拉丝噪点沿扩散方向冲出，还原水彩渗入纸纤维的羽毛状毛刺边；
 * - 叠加细密水彩纸纹与前锋颜料沉积浓边，支持 4 团墨浪实时交叠混色与先后褪淡。
 */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform float u_dark;
uniform int u_count;
uniform vec4 u_wavePos[${MAX_WAVES}];   // xy: origin(0..1), z: currentRadius, w: seed
uniform vec4 u_waveColor[${MAX_WAVES}]; // rgb: ink color, a: alpha (with fade)

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  // 与 CSS 坐标一致（y 向下）
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 p = vec2(uv.x * aspect, uv.y);

  // 细腻水彩纸纤维底纹
  float paperGrain = fbm(p * 34.0) * 0.65 + noise(p * 110.0) * 0.35;

  vec3 accumColor = vec3(0.0);
  float accumAlpha = 0.0;

  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (i >= u_count) break;
    vec4 wp = u_wavePos[i];
    vec4 wc = u_waveColor[i];
    if (wc.a <= 0.002) continue;

    vec2 origin = vec2(wp.x * aspect, wp.y);
    vec2 delta = p - origin;
    float dist = length(delta);
    float angle = atan(delta.y, delta.x);
    float radius = wp.z;
    float seed = wp.w;

    // 1. 大尺度翻涌墨浪域扭曲
    vec2 warp = vec2(
      fbm(p * 2.8 + vec2(seed * 3.1, u_time * 0.04)),
      fbm(p * 2.8 + vec2(seed * 5.7 + 12.4, -u_time * 0.035))
    ) - 0.5;
    float macroNoise = fbm((p + warp * 0.24) * 3.6 + seed * 7.3);

    // 2. 径向毛细纤维拉丝（参考《盗作》水彩渗进纸纤维的羽毛状锐利绒边）
    float fineFibers = fbm(vec2(angle * 22.0 + seed * 11.0, dist * 5.5 - radius * 2.4));
    float microBristle = noise(vec2(angle * 64.0 + seed * 19.0, dist * 16.0 - radius * 4.0));
    float capillary = (fineFibers - 0.48) * 0.24 + (microBristle - 0.5) * 0.11;

    // 3. 合成渗透前沿距离场
    float displacedDist = dist - (macroNoise - 0.45) * 0.34 - capillary - (paperGrain - 0.5) * 0.055;

    // 主体渗透遮罩：前沿保有毛细绒边质感
    float feather = 0.045 + 0.035 * fineFibers;
    float body = 1.0 - smoothstep(radius - feather, radius + feather * 0.7, displacedDist);
    if (body <= 0.002) continue;

    // 外围极细湿润毛细羽化晕
    float wetHalo = (1.0 - smoothstep(radius - 0.02, radius + 0.11, displacedDist)) * 0.32;

    // 前锋颜料沉积浓边（水彩干湿交界的加深边线）
    float edgeBand = smoothstep(radius - 0.09, radius - 0.015, displacedDist) * body;

    // 内部水墨浓淡纹理
    float pigment = 0.62 + 0.38 * fbm(p * 6.5 + warp * 0.35 + seed * 4.1);
    float localMask = clamp((body * pigment + wetHalo * fineFibers) * (0.88 + 0.24 * paperGrain), 0.0, 1.0);
    float layerAlpha = localMask * wc.a;

    // 边缘颜料略深、中心水润通透
    vec3 layerCol = mix(wc.rgb * 1.12, wc.rgb * 0.62, edgeBand * 0.72);
    // 叠色混合：两团墨交汇处加深发浓，呈现参考图里的深紫/深蓝层次
    float overlap = accumAlpha * layerAlpha;
    vec3 mixed = mix(layerCol, layerCol * accumColor * 1.45, clamp(overlap * 1.8, 0.0, 0.75));

    accumColor = (accumColor * accumAlpha + mixed * layerAlpha * (1.0 - accumAlpha * 0.45))
      / max(0.0001, accumAlpha + layerAlpha * (1.0 - accumAlpha * 0.45));
    accumAlpha = clamp(accumAlpha + layerAlpha * (1.0 - accumAlpha * 0.45), 0.0, 0.85);
  }

  // 浅色宣纸与暗色夜纸分别微调通透度，确保前景歌词始终清晰可读
  float finalAlpha = accumAlpha * (u_dark > 0.5 ? 0.58 : 0.42);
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

export class InkflowWashLayer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uDark: WebGLUniformLocation | null = null;
  private uCount: WebGLUniformLocation | null = null;
  private uWavePos: WebGLUniformLocation | null = null;
  private uWaveColor: WebGLUniformLocation | null = null;

  private waves: InkWave[] = [];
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
    this.uWavePos = gl.getUniformLocation(program, 'u_wavePos');
    this.uWaveColor = gl.getUniformLocation(program, 'u_waveColor');
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.canvas.hidden = !on;
    if (!on) {
      this.waves = [];
      this.clear();
    }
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

  /** 触发一团新的四面八方水墨毛细侵染，同时让上一团进入缓慢减弱阶段。 */
  trigger(nowMs = performance.now()): void {
    if (!this.enabled) return;
    if (nowMs - this.lastSpawnAt < 1800 && this.waves.length > 0) return;
    this.lastSpawnAt = nowMs;

    // 下一团水墨开始侵染时，上一团自动进入缓慢褪淡阶段
    for (const prev of this.waves) {
      if (prev.fadeStartAt === null) prev.fadeStartAt = nowMs;
    }

    let dirIdx = Math.floor(Math.random() * DIRECTIONS.length);
    if (dirIdx === this.lastDir) dirIdx = (dirIdx + 3) % DIRECTIONS.length;
    this.lastDir = dirIdx;
    const dir = DIRECTIONS[dirIdx];

    const rgb = AINIJOU_PALETTE[this.paletteIndex % AINIJOU_PALETTE.length];
    this.paletteIndex++;

    this.waves.push({
      originX: dir.x(),
      originY: dir.y(),
      maxRadius: 0.72 + Math.random() * 0.34,
      rgb,
      seed: Math.random() * 100,
      bornAt: nowMs,
      spreadMs: this.reducedMotion ? 1000 : 4200 + Math.random() * 1000,
      fadeStartAt: null,
      fadeMs: 6200 + Math.random() * 1600,
    });

    if (this.waves.length > MAX_WAVES) {
      this.waves.splice(0, this.waves.length - MAX_WAVES);
    }
  }

  /** 每帧推进并渲染所有活跃水墨波。 */
  render(nowMs: number, isPlaying: boolean): void {
    if (!this.enabled) return;
    this.resize();
    if (!this.width || !this.height) return;

    if (isPlaying && (this.waves.length === 0 || nowMs - this.lastSpawnAt > 5400)) {
      this.trigger(nowMs);
    }

    const posData = new Float32Array(MAX_WAVES * 4);
    const colData = new Float32Array(MAX_WAVES * 4);
    const alive: InkWave[] = [];

    for (const w of this.waves) {
      const age = Math.max(0, nowMs - w.bornAt);
      const rawSpread = Math.min(1, age / w.spreadMs);
      // 循序渐进的纸面毛细渗透曲线
      const spread = 1 - Math.pow(1 - rawSpread, 2.6);

      let fade = 1;
      let extraSpread = 0;
      if (w.fadeStartAt !== null) {
        const f = Math.min(1, Math.max(0, nowMs - w.fadeStartAt) / w.fadeMs);
        if (f >= 1) continue;
        fade = Math.pow(1 - f, 1.45);
        extraSpread = f * 0.1;
      }

      const idx = alive.length;
      if (idx < MAX_WAVES) {
        posData[idx * 4] = w.originX;
        posData[idx * 4 + 1] = w.originY;
        posData[idx * 4 + 2] = w.maxRadius * (0.06 + 0.94 * spread + extraSpread);
        posData[idx * 4 + 3] = w.seed;

        colData[idx * 4] = w.rgb[0];
        colData[idx * 4 + 1] = w.rgb[1];
        colData[idx * 4 + 2] = w.rgb[2];
        colData[idx * 4 + 3] = (0.35 + 0.65 * spread) * fade;
      }
      alive.push(w);
    }
    this.waves = alive;

    if (this.gl && this.program) {
      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!alive.length) return;
      gl.useProgram(this.program);
      gl.uniform2f(this.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uTime, nowMs * 0.001);
      gl.uniform1f(this.uDark, isDarkSurface(this.host) ? 1 : 0);
      gl.uniform1i(this.uCount, Math.min(alive.length, MAX_WAVES));
      gl.uniform4fv(this.uWavePos, posData);
      gl.uniform4fv(this.uWaveColor, colData);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else if (this.fallbackCtx) {
      this.renderFallback(posData, colData, alive.length);
    }
  }

  private renderFallback(posData: Float32Array, colData: Float32Array, count: number): void {
    const ctx = this.fallbackCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < count; i++) {
      const cx = posData[i * 4] * this.width;
      const cy = posData[i * 4 + 1] * this.height;
      const r = posData[i * 4 + 2] * Math.max(this.width, this.height) * 0.65;
      const red = Math.round(colData[i * 4] * 255);
      const green = Math.round(colData[i * 4 + 1] * 255);
      const blue = Math.round(colData[i * 4 + 2] * 255);
      const alpha = colData[i * 4 + 3] * 0.25;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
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
    this.clear();
    this.canvas.remove();
  }
}
