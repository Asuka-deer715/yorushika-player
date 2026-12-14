/**
 * 墨流「蓝二乘」四面八方平铺式宣纸水墨渗透层（WebGL Shader + 2D Canvas 自动兜底）：
 * - 每一波水墨沿全向随机角度（360° 任意方向）像水潮平铺漫过纸面，而非单调圆形放射；
 * - 边缘采用「大部柔和晕开 + 局部细腻毛细绒边」的空间门控混合，告别满屏尖刺；
 * - 下一波平铺水墨开始漫延时，上一波自动进入缓慢减弱消融阶段，交叠处自然叠色。
 */

interface InkWave {
  /** 推进方向角（弧度，全向随机） */
  angle: number;
  /** 最大推进跨度（归一化画布坐标） */
  maxReach: number;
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
  [0.10, 0.26, 0.66], // 深群青
  [0.16, 0.38, 0.82], // 钴蓝
  [0.24, 0.19, 0.54], // 靛紫墨
  [0.14, 0.48, 0.72], // 花浅葱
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
 * 任意方向平铺式水墨渗透片元着色器：
 * - 以有向平面推进 coordinate = dot(p - center, dir) 为基础，叠加双层域扭曲 FBM 形成自然高低起伏的水墨浪头；
 * - 用低频空间门控区分「柔和晕染段（~70%）」与「局部细腻毛细纤维段（~30%）」，柔硬相间；
 * - 多波不同方向平铺交叠时自然加深混色，前波随新波入场缓慢褪淡。
 */
const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform float u_dark;
uniform int u_count;
uniform vec4 u_waveGeo[${MAX_WAVES}];   // x: cos(angle), y: sin(angle), z: frontPos, w: seed
uniform vec4 u_waveColor[${MAX_WAVES}]; // rgb: ink color, a: alpha (with fade)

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
  // 以画布中心为原点的等比坐标
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float halfSpan = length(vec2(aspect * 0.5, 0.5));

  // 细微水彩纸底纹
  float paper = fbm(p * 28.0) * 0.65 + noise(p * 95.0) * 0.35;

  vec3 accumColor = vec3(0.0);
  float accumAlpha = 0.0;

  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (i >= u_count) break;
    vec4 wg = u_waveGeo[i];
    vec4 wc = u_waveColor[i];
    if (wc.a <= 0.002) continue;

    vec2 dir = wg.xy;                 // 水流平铺推进方向（单位向量）
    vec2 perp = vec2(-dir.y, dir.x);  // 垂直于推进方向的浪宽轴
    float front = wg.z;               // 当前推进前沿位置（从 -halfSpan 向 +halfSpan 延伸）
    float seed = wg.w;

    // 沿推进方向与横向的局部坐标
    float along = dot(p, dir);
    float across = dot(p, perp);

    // 1. 大尺度柔和山水浪头（随机高低起伏，完全非圆形）
    vec2 q = vec2(across * 1.65 + seed * 3.1, along * 1.25 - u_time * 0.025 + seed * 1.9);
    vec2 warp = vec2(fbm(q), fbm(q + vec2(5.2, 1.3))) - 0.5;
    float billow = (fbm(q + warp * 0.95) - 0.48) * 0.62;
    // 二次舒缓波浪，让不同区段推进速度有明显前后错落
    float driftWave = sin(across * 2.4 + seed * 6.28) * 0.14 + cos(across * 4.3 - seed * 3.7) * 0.07;

    // 2. 空间门控：约 70% 边缘保持柔和云雾晕开，仅约 30% 局部浪尖带细密短毛细丝
    float bristleZone = smoothstep(0.54, 0.80, fbm(vec2(across * 2.8 + seed * 4.7, along * 1.8 + seed * 2.1)));
    float fineStreak = fbm(vec2(across * 26.0 + seed * 11.3, along * 4.2 - front * 1.5)) - 0.5;
    float microFiber = noise(vec2(across * 58.0 + seed * 17.0, along * 10.0)) - 0.5;
    float capillary = bristleZone * (fineStreak * 0.13 + microFiber * 0.055);

    // 3. 合成当前像素相对推进前沿的偏移量（< 0 表示已被水墨浸润）
    float edgeOffset = (along - front) - billow - driftWave - capillary - (paper - 0.5) * 0.04;

    // 柔和段羽化宽（温润水彩过渡），毛细段边缘稍锐利（纸纤维拉丝感）
    float softness = mix(0.16, 0.042, bristleZone);
    float body = 1.0 - smoothstep(-softness * 0.4, softness, edgeOffset);
    if (body <= 0.002) continue;

    // 极淡的前导湿润水晕
    float wetHalo = (1.0 - smoothstep(-0.02, softness * 1.85, edgeOffset)) * 0.24;

    // 轻微水彩边缘沉积色带（仅在局部略微加深，不僵硬）
    float pigmentRim = smoothstep(-0.12, -0.01, edgeOffset) * body * (0.35 + 0.45 * bristleZone);

    // 内部水墨流动浓淡（平铺水层有自然的浅深留白变化）
    float washTone = 0.56 + 0.44 * fbm(vec2(across * 3.4, along * 2.6) + warp * 0.6 + seed * 2.7);
    // 尾部略微渐淡，避免整面死板填满
    float tailFade = smoothstep(-halfSpan * 1.55, -halfSpan * 0.35, along);

    float localMask = clamp((body * washTone + wetHalo) * (0.86 + 0.24 * paper) * (0.45 + 0.55 * tailFade), 0.0, 1.0);
    float layerAlpha = localMask * wc.a;

    vec3 layerCol = mix(wc.rgb * 1.1, wc.rgb * 0.68, pigmentRim * 0.65);

    // 多波平铺交叠处自然加深混色
    float overlap = accumAlpha * layerAlpha;
    vec3 mixed = mix(layerCol, layerCol * accumColor * 1.38, clamp(overlap * 1.7, 0.0, 0.72));

    float blend = layerAlpha * (1.0 - accumAlpha * 0.42);
    accumColor = (accumColor * accumAlpha + mixed * blend) / max(0.0001, accumAlpha + blend);
    accumAlpha = clamp(accumAlpha + blend, 0.0, 0.82);
  }

  float finalAlpha = accumAlpha * (u_dark > 0.5 ? 0.56 : 0.40);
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

/** 生成一个与上次方向夹角至少 75° 的全向随机角度，实现真正的四面八方平铺漫延。 */
function pickNextAngle(prevAngle: number | null): number {
  if (prevAngle === null) return Math.random() * Math.PI * 2;
  // 在 [75°, 285°] 区间内随机旋转，保证每次换一个明显不同的方向平铺
  const delta = ((75 + Math.random() * 210) * Math.PI) / 180;
  return (prevAngle + delta) % (Math.PI * 2);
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

  private waves: InkWave[] = [];
  private lastAngle: number | null = null;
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
    this.uWaveGeo = gl.getUniformLocation(program, 'u_waveGeo');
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

  /** 触发一波新的随机方向平铺水墨，同时让上一波进入缓慢减弱消融阶段。 */
  trigger(nowMs = performance.now()): void {
    if (!this.enabled) return;
    if (nowMs - this.lastSpawnAt < 2000 && this.waves.length > 0) return;
    this.lastSpawnAt = nowMs;

    for (const prev of this.waves) {
      if (prev.fadeStartAt === null) prev.fadeStartAt = nowMs;
    }

    const angle = pickNextAngle(this.lastAngle);
    this.lastAngle = angle;

    const rgb = AINIJOU_PALETTE[this.paletteIndex % AINIJOU_PALETTE.length];
    this.paletteIndex++;

    this.waves.push({
      angle,
      // 最终前沿停在画布中线之前（距中线 12%~40% 半幅），保证单波覆盖不超过画面一半，留足纸面空白
      maxReach: 0.12 + Math.random() * 0.28,
      rgb,
      seed: Math.random() * 100,
      bornAt: nowMs,
      spreadMs: this.reducedMotion ? 1100 : 4600 + Math.random() * 1200,
      fadeStartAt: null,
      fadeMs: 6400 + Math.random() * 1800,
    });

    if (this.waves.length > MAX_WAVES) {
      this.waves.splice(0, this.waves.length - MAX_WAVES);
    }
  }

  /** 每帧推进并渲染所有活跃平铺水墨波。 */
  render(nowMs: number, isPlaying: boolean): void {
    if (!this.enabled) return;
    this.resize();
    if (!this.width || !this.height) return;

    if (isPlaying && (this.waves.length === 0 || nowMs - this.lastSpawnAt > 5600)) {
      this.trigger(nowMs);
    }

    const aspect = this.width / Math.max(1, this.height);
    const halfSpan = Math.hypot(aspect * 0.5, 0.5);

    const geoData = new Float32Array(MAX_WAVES * 4);
    const colData = new Float32Array(MAX_WAVES * 4);
    const alive: InkWave[] = [];

    for (const w of this.waves) {
      const age = Math.max(0, nowMs - w.bornAt);
      const rawSpread = Math.min(1, age / w.spreadMs);
      // 柔和的宣纸平铺漫延曲线
      const spread = 1 - Math.pow(1 - rawSpread, 2.4);

      let fade = 1;
      let extraDrift = 0;
      if (w.fadeStartAt !== null) {
        const f = Math.min(1, Math.max(0, nowMs - w.fadeStartAt) / w.fadeMs);
        if (f >= 1) continue;
        fade = Math.pow(1 - f, 1.45);
        extraDrift = f * 0.14;
      }

      // 从画布边缘外起步，最远只推进到中线之前；褪淡期仅极轻微余势前移
      const startPos = -halfSpan * 1.05;
      const endPos = -halfSpan * w.maxReach;
      const frontPos = startPos + (endPos - startPos) * spread + extraDrift * halfSpan * 0.06;

      const idx = alive.length;
      if (idx < MAX_WAVES) {
        geoData[idx * 4] = Math.cos(w.angle);
        geoData[idx * 4 + 1] = Math.sin(w.angle);
        geoData[idx * 4 + 2] = frontPos;
        geoData[idx * 4 + 3] = w.seed;

        colData[idx * 4] = w.rgb[0];
        colData[idx * 4 + 1] = w.rgb[1];
        colData[idx * 4 + 2] = w.rgb[2];
        colData[idx * 4 + 3] = (0.3 + 0.7 * spread) * fade;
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
      gl.uniform4fv(this.uWaveGeo, geoData);
      gl.uniform4fv(this.uWaveColor, colData);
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
      const alpha = colData[i * 4 + 3] * 0.22;
      const x0 = this.width * (0.5 - dx * 0.6);
      const y0 = this.height * (0.5 - dy * 0.6);
      const x1 = this.width * (0.5 + dx * 0.6);
      const y1 = this.height * (0.5 + dy * 0.6);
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
    this.clear();
    this.canvas.remove();
  }
}
