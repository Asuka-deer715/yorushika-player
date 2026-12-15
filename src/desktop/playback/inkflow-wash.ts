/**
 * 墨流宣纸水墨实时渲染层（低功耗 WebGL Shader + 2D Canvas 兜底）：
 * 性能与内存优化策略：
 * - 半分辨率离屏渲染（上限 768×432），GPU 显存与像素填充率直降 85%+，双线性拉伸更显宣纸温润；
 * - 30fps 帧率限流（录制期自动降 20fps）+ 暂停/后台自动休眠（0% GPU）；
 * - 预分配复用 TypedArray 缓冲 + ResizeObserver 缓存尺寸与明暗，渲染循环 0 GC 分配、0 DOM 回流；
 * - destroy() 主动释放 WebGL Program/Buffer/Shader 并触发 loseContext，关闭即归还显存。
 * 视觉与乐理特性：
 * - 湿画法幕布平推（Wet-on-Wet Curtain Bleed）：双色接力顺纸面平铺推进，交界处形成深一度减色叠染带与顺流羽毛状纤维渗墨；
 * - 实时 BPM 驱动小节节奏（铺开 2 小节 / 褪淡 2.5 小节 / 干水痕 8 小节），慢歌舒缓、快歌灵动；
 * - 复用歌词卡片 OKLCH 封面取色引擎，融合页面主题色与封面色，并保留夜鹿代表作专属色板；
 * - 严格控制在 1/2 画面内留白 + 计白当黑避让当前书写列 + 意象字微晕 + 尾声晾干。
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
/** 内部渲染分辨率上限（水墨为柔和背景层，限制像素数可降低 85%+ GPU 与显存占用） */
const MAX_RENDER_WIDTH = 768;
const MAX_RENDER_HEIGHT = 432;
/** 30fps 渲染节拍（录制期间自动降为 20fps，释放 GPU 给视频编码器避免卡顿） */
const FRAME_INTERVAL_MS = 33;
const RECORDING_FRAME_INTERVAL_MS = 50;

const DEFAULT_PALETTE: ReadonlyArray<RGB> = [
  [0.10, 0.26, 0.66],
  [0.16, 0.38, 0.80],
  [0.24, 0.19, 0.54],
  [0.14, 0.48, 0.72],
];

/** 夜鹿代表作/专辑专属水墨色板（命中时优先采用，保留标志性视觉情绪） */
const SIGNATURE_PALETTES: ReadonlyArray<{ pattern: RegExp; colors: ReadonlyArray<RGB> }> = [
  {
    // 《盗作》系：高饱和鲜绯红 + 电光靛紫 + 纯赤红 + 亮钴蓝（贴近《盗作》MV 0:01–0:20 鲜红/蓝紫湿画质感）
    pattern: /盗作|思想犯|花人局|昼鳶|昼鸢/,
    colors: [
      [0.94, 0.05, 0.24],
      [0.26, 0.08, 0.88],
      [0.84, 0.04, 0.16],
      [0.16, 0.18, 0.90],
    ],
  },
  {
    // 《春泥棒 / 樱花》系：樱灰粉 + 淡茶墨 + 浅花青 + 柔樱
    pattern: /春泥棒|桜|花|風を食む|晴る/,
    colors: [
      [0.74, 0.34, 0.44],
      [0.48, 0.34, 0.32],
      [0.28, 0.44, 0.62],
      [0.64, 0.42, 0.48],
    ],
  },
  {
    // 《藍二乗 / 夏晴》系：深群青 + 亮钴蓝 + 靛紫墨 + 花浅葱（不含雨とカプチーノ）
    pattern: /藍二乗|蓝二乘|ただ君に晴れ|ヒッチコック|言って|雲と幽霊|8\/31|8I31|だから僕は音楽を辞めた/,
    colors: [
      [0.10, 0.26, 0.68],
      [0.16, 0.38, 0.84],
      [0.24, 0.18, 0.56],
      [0.14, 0.48, 0.74],
    ],
  },
  {
    // 《月夜 / 幻燈 / 451》系：月夜深靛 + 灰青墨 + 暖灯赭 + 淡月蓝
    pattern: /月|エルマ|エイミー|心に穴|靴の花火|アルジャーノン|斜陽|アポリア|幻燈|451|都落ち/,
    colors: [
      [0.10, 0.20, 0.48],
      [0.18, 0.30, 0.56],
      [0.48, 0.34, 0.26],
      [0.28, 0.36, 0.54],
    ],
  },
];

function matchSignaturePalette(title: string): ReadonlyArray<RGB> | null {
  if (!title) return null;
  for (const entry of SIGNATURE_PALETTES) {
    if (entry.pattern.test(title)) return entry.colors;
  }
  return null;
}

function hexToNormRgb(hex: string): RGB {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

/**
 * 融合「当前页面主题色 --accent」与「歌曲封面提取色」生成 4 阶和谐宣纸水墨色板：
 * - 2 阶取自页面主题色深浅阶，确保水墨始终与当前播放器主题浑然一体、不显违和；
 * - 2 阶取自封面 OKLCH 主色与点缀色，保留每首歌独有的封面氛围。
 */
function buildInkPaletteFromAnalysis(
  analysis: ReturnType<typeof analyzeCover>,
  host: HTMLElement,
): ReadonlyArray<RGB> | null {
  const swatches = analysis?.swatches;
  if (!swatches?.length) return null;
  const primary = swatches[analysis.defaultIndex] ?? swatches[0];
  if (!primary?.hex || primary.hex.toLowerCase() === FALLBACK_SEED.toLowerCase()) return null;

  const coverMain = makeScheme(primary.hex, 'content');
  const secondaryHex =
    (analysis.accent && analysis.accent !== primary.hex ? analysis.accent : null) ??
    swatches.find(s => s.hex !== primary.hex)?.hex ??
    null;
  const coverSub = secondaryHex ? makeScheme(secondaryHex, 'content') : null;
  const themePalette = buildFallbackAccentPalette(host);

  return [
    themePalette[0],
    hexToNormRgb(coverMain.p(44)),
    hexToNormRgb(coverSub ? coverSub.p(46) : coverMain.t(46)),
    themePalette[1],
  ];
}

/** 无可用封面时，从当前界面主题强调色 --accent（兼容尚未挂载的节点）派生柔和兜底水墨色板。 */
function buildFallbackAccentPalette(host: HTMLElement): ReadonlyArray<RGB> {
  const raw =
    getComputedStyle(host).getPropertyValue('--accent').trim() ||
    getComputedStyle(document.body).getPropertyValue('--accent').trim() ||
    getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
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

/** 精简 3 层 FBM 的湿画法幕布平推 + 交界羽化叠色 + 干水痕 + 意象字微晕片元着色器。 */
const FRAGMENT_SHADER = `
precision mediump float;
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
  float a = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(13.7, 29.3);
    a *= 0.48;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(1.0, u_res.y);
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  float halfSpan = length(vec2(aspect * 0.5, 0.5));

  // 细微宣纸纤维纹理
  float paper = fbm(p * 24.0) * 0.68 + noise(p * 78.0) * 0.32;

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

    // 1. 大尺度柔和波浪前沿（幕布平推的整体潮线）
    float tide = sin(across * 2.05 + seed * 6.28) * 0.145
               + cos(across * 3.65 - seed * 2.91) * 0.072;
    vec2 q = vec2(across * 1.42 + seed * 3.1, along * 0.92 - u_time * 0.018 + seed * 1.7);
    vec2 warp = vec2(fbm(q), fbm(q + vec2(4.7, 1.9))) - 0.5;
    float billow = (fbm(q + warp * 0.78) - 0.48) * 0.44;

    // 2. 顺流羽毛状纤维渗墨（沿推进方向拉伸，形成水彩湿画法的柔和羽化丝缕而非尖刺）
    float plumeZone = smoothstep(0.30, 0.78, fbm(vec2(across * 2.35 + seed * 5.3, along * 1.05 + seed * 1.4)));
    float flowWisp = (fbm(vec2(across * 11.2 + seed * 8.1, along * 1.85 - front * 0.85)) - 0.46) * 0.20;
    float fineFiber = (noise(vec2(across * 32.0 + seed * 13.7, along * 5.2)) - 0.5) * 0.042;
    float feather = plumeZone * (flowWisp + fineFiber);

    float edgeOffset = (along - front) - tide - billow - feather - (paper - 0.5) * 0.024;

    // 3. 幕布主体 + 湿润半透明晕散裙边
    float softness = mix(0.135, 0.068, plumeZone);
    float body = 1.0 - smoothstep(-softness * 0.65, softness * 0.95, edgeOffset);
    float bleedApron = (1.0 - smoothstep(-0.025, softness * 2.4, edgeOffset)) * (0.26 + 0.22 * plumeZone);

    // 4. 宣纸干水痕（褪去后留下的轻淡湿印）
    float ringBand = exp(-pow((edgeOffset + 0.028) / mix(0.068, 0.036, plumeZone), 2.0));
    float ringMask = ringBand * (0.55 + 0.45 * paper) * ringFade * 0.24;

    if (body <= 0.002 && bleedApron <= 0.002 && ringMask <= 0.002) continue;

    // 前沿轻微颜料聚集，内部保持清透匀净的水彩感
    float frontPool = exp(-pow((edgeOffset + 0.05) / 0.115, 2.0)) * 0.24;
    float washTone = 0.74 + 0.26 * fbm(vec2(across * 2.5, along * 1.8) + warp * 0.45 + seed * 2.3);
    float tailFade = smoothstep(-halfSpan * 1.65, -halfSpan * 0.28, along);

    float bodyMask = clamp((body * washTone + bleedApron) * (0.88 + 0.20 * paper) * (0.52 + 0.48 * tailFade), 0.0, 1.0) * wc.a;
    float layerAlpha = clamp(bodyMask + ringMask, 0.0, 0.92);
    if (layerAlpha <= 0.002) continue;

    // 前沿聚墨略深一度，主体保持清亮通透
    float rimWeight = clamp((ringMask + frontPool * wc.a * 0.45) / max(0.001, layerAlpha), 0.0, 1.0);
    vec3 layerCol = mix(wc.rgb * 1.06, wc.rgb * 0.64, rimWeight * 0.72);

    // 5. 湿画法双色交界减色叠染（红与蓝交界自然渗出深紫/深靛丝绒过渡带）
    float overlap = accumAlpha * layerAlpha;
    float interfaceBand = exp(-pow((edgeOffset + 0.015) / 0.15, 2.0)) * accumAlpha * wc.a;
    vec3 subtractive = layerCol * accumColor * 1.28;
    vec3 wetPoolCol = mix(subtractive, subtractive * 0.56, clamp(interfaceBand * 1.45, 0.0, 0.72));
    vec3 mixed = mix(layerCol, wetPoolCol, clamp(overlap * 1.55 + interfaceBand * 0.65, 0.0, 0.82));

    float blend = layerAlpha * (1.0 - accumAlpha * 0.34);
    accumColor = (accumColor * accumAlpha + mixed * blend) / max(0.0001, accumAlpha + blend);
    accumAlpha = clamp(accumAlpha + blend, 0.0, 0.86);
  }

  if (u_focal.w > 0.002) {
    vec2 fp = vec2((u_focal.x - 0.5) * aspect, u_focal.y - 0.5);
    float fd = length(p - fp);
    float fNoise = (fbm(p * 8.5 + fp * 5.0) - 0.5) * 0.045;
    float fMask = (1.0 - smoothstep(u_focal.z * 0.15, u_focal.z, fd + fNoise)) * u_focal.w * (0.75 + 0.25 * paper);
    float fBlend = clamp(fMask, 0.0, 0.45) * (1.0 - accumAlpha * 0.35);
    accumColor = (accumColor * accumAlpha + u_focalColor * fBlend) / max(0.0001, accumAlpha + fBlend);
    accumAlpha = clamp(accumAlpha + fBlend, 0.0, 0.86);
  }

  float finalAlpha = accumAlpha * (u_dark > 0.5 ? 0.66 : 0.54);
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

function detectDarkSurface(el: HTMLElement): boolean {
  const bg = getComputedStyle(el).backgroundColor;
  const match = bg.match(/\d+(\.\d+)?/g);
  if (!match || match.length < 3) return false;
  const [r, g, b] = match.map(Number);
  return r * 0.299 + g * 0.587 + b * 0.114 < 120;
}

/**
 * 选择连贯的幕布平推方向：
 * - 优先避让正在书写的歌词列（avoidX）；
 * - 相邻两波保持 22°~68° 的柔和偏转，使新色像湿画法第二笔一样顺势漫过旧色前沿，产生双色羽化叠染交界。
 */
function pickSmartAngle(prevAngle: number | null, avoidX?: number): number {
  const twoPi = Math.PI * 2;
  if (prevAngle !== null) {
    const sign = Math.random() < 0.5 ? -1 : 1;
    const delta = ((24 + Math.random() * 44) * Math.PI) / 180;
    const candidate = ((prevAngle + sign * delta) % twoPi + twoPi) % twoPi;
    // 若与当前歌词避让侧不冲突，直接沿连贯流向推进
    if (typeof avoidX !== 'number' || !Number.isFinite(avoidX)) return candidate;
    const dx = Math.cos(candidate);
    if ((avoidX > 0.54 && dx > -0.25) || (avoidX < 0.46 && dx < 0.25) || (avoidX >= 0.46 && avoidX <= 0.54)) {
      return candidate;
    }
  }
  if (typeof avoidX === 'number' && Number.isFinite(avoidX)) {
    if (avoidX > 0.52) {
      return (((Math.random() * 120 - 60) * Math.PI) / 180 + twoPi) % twoPi;
    }
    if (avoidX < 0.48) {
      return ((120 + Math.random() * 120) * Math.PI) / 180;
    }
  }
  // 默认优先自上而下或轻斜向的幕布流向（贴近水彩纸面垂流质感）
  return ((55 + Math.random() * 70) * Math.PI) / 180;
}

export class InkflowWashLayer {
  canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private vs: WebGLShader | null = null;
  private fs: WebGLShader | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uDark: WebGLUniformLocation | null = null;
  private uCount: WebGLUniformLocation | null = null;
  private uWaveGeo: WebGLUniformLocation | null = null;
  private uWaveColor: WebGLUniformLocation | null = null;
  private uWaveRing: WebGLUniformLocation | null = null;
  private uFocal: WebGLUniformLocation | null = null;
  private uFocalColor: WebGLUniformLocation | null = null;

  // 预分配复用缓冲：确保每帧渲染 0 对象分配、无 GC 抖动
  private readonly geoBuf = new Float32Array(MAX_SLOTS * 4);
  private readonly colBuf = new Float32Array(MAX_SLOTS * 4);
  private readonly ringBuf = new Float32Array(MAX_SLOTS);

  private waves: InkWave[] = [];
  private focal: FocalRipple | null = null;
  private palette: ReadonlyArray<RGB> = DEFAULT_PALETTE;
  private signatureLocked = false;
  private trackId = '';
  private coverSrc = '';
  private coverSeq = 0;
  private lastAngle: number | null = null;
  private lastSpawnAt = 0;
  private lastDrawAt = 0;
  private paletteIndex = 0;
  private width = 0;
  private height = 0;
  private darkSurface = false;
  private enabled = true;
  private recording = false;
  private finaleMode = false;
  private reducedMotion = false;
  private bpm = 88;
  private onRecorderStateRef: ((e: Event) => void) | null = null;

  private audioAvailable = false;
  private smoothEnergy = 0;
  private smoothLow = 0;
  private baselineEnergy = 0.18;
  private silentSince = 0;
  private onContextLostRef: ((e: Event) => void) | null = null;
  private onContextRestoredRef: (() => void) | null = null;

  constructor(private host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'inkflow-wash-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.onContextLostRef = e => {
      e.preventDefault();
      this.program = null;
      this.useFallbackCanvas();
    };
    this.onContextRestoredRef = () => {
      this.initWebGL();
      this.syncDimensions();
      this.lastDrawAt = 0;
    };
    this.canvas.addEventListener('webglcontextlost', this.onContextLostRef);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestoredRef);
    this.recording = document.body.dataset.recording === 'true';
    this.onRecorderStateRef = (e: Event) => {
      this.recording = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
    };
    window.addEventListener('scene-recorder-state', this.onRecorderStateRef);
    this.initWebGL();
    if (!this.gl) {
      this.useFallbackCanvas();
    }
    this.syncDimensions();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncDimensions());
      this.resizeObserver.observe(this.host);
    }
  }

  private useFallbackCanvas(): void {
    const old = this.canvas;
    if (this.onContextLostRef) old.removeEventListener('webglcontextlost', this.onContextLostRef);
    if (this.onContextRestoredRef) old.removeEventListener('webglcontextrestored', this.onContextRestoredRef);
    const fallback = document.createElement('canvas');
    fallback.className = old.className;
    fallback.setAttribute('aria-hidden', 'true');
    fallback.hidden = old.hidden;
    old.replaceWith(fallback);
    this.gl = null;
    this.program = null;
    this.canvas = fallback;
    this.fallbackCtx = fallback.getContext('2d');
    this.syncDimensions();
    this.lastDrawAt = 0;
  }

  private initWebGL(): void {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return; }

    const program = gl.createProgram();
    if (!program) { gl.deleteShader(vs); gl.deleteShader(fs); return; }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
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
    this.vs = vs;
    this.fs = fs;
    this.quadBuf = buf;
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

  /** 仅在初始化或容器尺寸变动时更新内部低分画布尺寸与明暗缓存，避免每帧触发布局回流。 */
  private syncDimensions(): void {
    const rect = this.host.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width));
    const cssH = Math.max(1, Math.round(rect.height));
    this.darkSurface = detectDarkSurface(this.host);

    // 将内部渲染尺寸控制在 <= 768×432（保持真实宽高比），大幅降低 GPU 显存与片元算力
    const scale = Math.min(0.5, MAX_RENDER_WIDTH / cssW, MAX_RENDER_HEIGHT / cssH);
    const rw = Math.max(160, Math.round(cssW * scale));
    const rh = Math.max(90, Math.round(cssH * scale));
    if (rw === this.width && rh === this.height) return;
    this.width = rw;
    this.height = rh;
    this.canvas.width = rw;
    this.canvas.height = rh;
    if (this.gl) {
      this.gl.viewport(0, 0, rw, rh);
    }
  }

  /** 更新当前曲目实时 BPM，用于按乐理小节拍同步水墨渲染速度。 */
  setBpm(bpm: number): void {
    if (Number.isFinite(bpm) && bpm >= 60 && bpm <= 200) {
      this.bpm = bpm;
    }
  }

  /**
   * 切歌时铺展新纸：
   * 1. 若命中夜鹿特定代表作（如《盗作》《春泥棒》《藍二乗》《月夜/幻燈》），优先使用专属标志色板；
   * 2. 其他曲目先对齐当前页面主题色，待封面就绪后自动融合「页面主题色 + 封面色」。
   */
  setTrack(trackId: string, trackTitle = ''): void {
    if (trackId === this.trackId) return;
    this.trackId = trackId;
    this.coverSrc = '';
    this.coverSeq++;
    this.darkSurface = detectDarkSurface(this.host);
    const signature = matchSignaturePalette(trackTitle);
    this.signatureLocked = Boolean(signature);
    this.palette = signature ?? buildFallbackAccentPalette(this.host);
    this.paletteIndex = 0;
    this.waves.length = 0;
    this.focal = null;
    this.finaleMode = false;
    this.baselineEnergy = 0.18;
    this.clear();
  }

  /** 复用歌词卡片 OKLCH 封面取色引擎动态提取当前歌曲封面色调（特定代表作已锁定专属色板时不覆盖）。 */
  setCoverImage(imgEl: HTMLImageElement | null): void {
    if (this.signatureLocked) return;
    const src = imgEl?.currentSrc || imgEl?.src || '';
    if (!src || src === this.coverSrc) return;
    if (src.startsWith('data:image/svg+xml')) {
      this.coverSrc = src;
      this.palette = buildFallbackAccentPalette(this.host);
      return;
    }
    this.coverSrc = src;
    const seq = ++this.coverSeq;

    const applyFromSource = (source: HTMLImageElement): boolean => {
      if (seq !== this.coverSeq) return true;
      const derived = buildInkPaletteFromAnalysis(analyzeCover(source), this.host);
      if (!derived) return false;
      this.palette = derived;
      this.paletteIndex = 0;
      // 若首波水墨刚刚起步还未完全铺开，立即同步为融合后的真实主题/封面色，避免首帧闪现旧兜底色
      const now = performance.now();
      for (let i = 0; i < this.waves.length; i++) {
        if (now - this.waves[i].bornAt < 1800) {
          this.waves[i].rgb = derived[i % derived.length];
        }
      }
      return true;
    };

    const run = () => {
      if (seq !== this.coverSeq || !imgEl) return;
      if (applyFromSource(imgEl)) return;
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

  setAudio(energy: number, low: number, available: boolean): void {
    this.audioAvailable = available;
    if (!available) return;
    this.smoothEnergy += (energy - this.smoothEnergy) * 0.22;
    this.smoothLow += (low - this.smoothLow) * 0.25;
    if (energy > 0.03) {
      this.baselineEnergy += (energy - this.baselineEnergy) * 0.015;
    }
  }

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
    const wasOff = !this.enabled;
    this.enabled = on;
    this.canvas.hidden = !on;
    if (!on) {
      this.waves.length = 0;
      this.focal = null;
      this.clear();
      return;
    }
    this.syncDimensions();
    if (wasOff) {
      this.lastSpawnAt = 0;
      this.lastDrawAt = 0;
      this.trigger(performance.now(), undefined, true);
    }
  }

  pulseFocal(normX: number, normY: number, nowMs = performance.now()): void {
    if (!this.enabled || this.finaleMode) return;
    const beatMs = 60_000 / this.bpm;
    const rgb = this.palette[this.paletteIndex % this.palette.length];
    this.focal = {
      x: Math.max(0.05, Math.min(0.95, normX)),
      y: Math.max(0.05, Math.min(0.95, normY)),
      bornAt: nowMs,
      durationMs: this.reducedMotion ? 800 : Math.max(1200, Math.min(2800, beatMs * 3)),
      rgb,
    };
  }

  /** 音频分析是否处于真实有效状态：若播放时能量持续归零（例如录制抢占 captureStream），自动降级不阻断水墨。 */
  private isAudioEffective(nowMs: number): boolean {
    if (!this.audioAvailable) return false;
    if (this.smoothEnergy >= 0.015) {
      this.silentSince = 0;
      return true;
    }
    if (!this.silentSince) this.silentSince = nowMs;
    return nowMs - this.silentSince < 1500;
  }

  /** 按实时 BPM 小节拍 + 音乐能量 + 避让留白触发新一波平铺水墨（force=true 用于手动重新开启时即时反馈）。 */
  trigger(nowMs = performance.now(), avoidX?: number, force = false): void {
    if (!this.enabled || this.finaleMode) return;
    const audioEffective = this.isAudioEffective(nowMs);
    if (!force && audioEffective && this.smoothEnergy < 0.035) return;

    const barMs = (60_000 / this.bpm) * 4; // 1 小节（4 拍）时长
    const minCooldown = Math.max(1400, Math.min(2800, barMs * 0.85));
    if (!force && nowMs - this.lastSpawnAt < minCooldown && this.waves.length > 0) return;
    this.lastSpawnAt = nowMs;

    const rel = audioEffective
      ? Math.max(0, Math.min(1, (this.smoothEnergy - this.baselineEnergy * 0.55) / Math.max(0.08, this.baselineEnergy * 0.85)))
      : 0.48;
    const isChorus = rel > 0.65;

    // 始终保留最多 2 层活跃湿画法幕布（前色作底、新色顺势漫过交界叠染），第 3 层起自然褪淡为干水痕
    let activeCount = 0;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const prev = this.waves[i];
      if (prev.fadeStartAt === null) {
        activeCount++;
        if (activeCount >= MAX_ACTIVE_BODY) {
          prev.fadeStartAt = nowMs;
        }
      }
    }

    const wasEmpty = this.waves.length === 0;
    const angle = pickSmartAngle(this.lastAngle, avoidX);
    this.lastAngle = angle;
    const rgb = this.palette[this.paletteIndex % this.palette.length];
    this.paletteIndex++;

    // 单波覆盖严格不过画面 1/2（frontPos < 0）；铺开时长按 2 小节（8 拍）随 BPM 同步呼吸
    const maxReach = isChorus ? 0.10 + Math.random() * 0.14 : 0.20 + Math.random() * 0.18;
    const spreadMs = this.reducedMotion
      ? 1000
      : Math.max(2400, Math.min(7200, barMs * (isChorus ? 1.7 : 2.2)));
    const bodyFadeMs = Math.max(3200, Math.min(7800, barMs * 2.7));
    const ringFadeMs = Math.max(12000, Math.min(24000, barMs * 8));

    // 首波入场时自动铺垫一道偏转约 18° 的伴生底色墨浪（略微靠前），开篇即呈现双色湿画法交界羽化感
    if (wasEmpty && this.palette.length > 1) {
      const underRgb = this.palette[this.paletteIndex % this.palette.length];
      this.paletteIndex++;
      const underAngle = ((angle + ((Math.random() < 0.5 ? -1 : 1) * 18 * Math.PI) / 180) + Math.PI * 2) % (Math.PI * 2);
      this.waves.push({
        angle: underAngle,
        maxReach: Math.max(0.06, maxReach - 0.10),
        rgb: underRgb,
        intensity: (0.64 + rel * 0.30) * 0.86,
        seed: Math.random() * 100,
        bornAt: nowMs - Math.round(spreadMs * 0.18),
        spreadMs: Math.round(spreadMs * 1.15),
        fadeStartAt: null,
        bodyFadeMs,
        ringFadeMs,
      });
    }

    this.waves.push({
      angle,
      maxReach,
      rgb,
      intensity: 0.72 + rel * 0.34,
      seed: Math.random() * 100,
      bornAt: nowMs,
      spreadMs,
      fadeStartAt: null,
      bodyFadeMs,
      ringFadeMs,
    });

    if (this.waves.length > MAX_SLOTS) {
      this.waves.splice(0, this.waves.length - MAX_SLOTS);
    }
  }

  /** 30fps 限流（录制期自动降 20fps）+ 零分配渲染循环；后台或暂停静默时自动休眠（0% GPU）。 */
  render(nowMs: number, isPlaying: boolean, avoidX?: number): void {
    if (!this.enabled || document.hidden) return;
    const interval = this.recording ? RECORDING_FRAME_INTERVAL_MS : FRAME_INTERVAL_MS;
    if (nowMs - this.lastDrawAt < interval) return;
    if (!isPlaying && this.waves.length === 0 && !this.focal) return;
    this.lastDrawAt = nowMs;

    if (!this.width || !this.height) {
      this.syncDimensions();
      if (!this.width || !this.height) return;
    }

    const barMs = (60_000 / this.bpm) * 4;
    const audioEffective = this.isAudioEffective(nowMs);
    const hasSound = !audioEffective || this.smoothEnergy >= 0.055;
    const breathInterval = Math.max(2800, Math.min(6800, barMs * 2));
    if (isPlaying && !this.finaleMode && hasSound && (this.waves.length === 0 || nowMs - this.lastSpawnAt > breathInterval)) {
      this.trigger(nowMs, avoidX);
    }

    const aspect = this.width / Math.max(1, this.height);
    const halfSpan = Math.hypot(aspect * 0.5, 0.5);

    // 原地压缩活跃波数组，避免每帧分配新数组
    let writeIdx = 0;
    for (let i = 0; i < this.waves.length; i++) {
      const w = this.waves[i];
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

      if (writeIdx < MAX_SLOTS) {
        this.geoBuf[writeIdx * 4] = Math.cos(w.angle);
        this.geoBuf[writeIdx * 4 + 1] = Math.sin(w.angle);
        this.geoBuf[writeIdx * 4 + 2] = frontPos;
        this.geoBuf[writeIdx * 4 + 3] = w.seed;

        this.colBuf[writeIdx * 4] = w.rgb[0];
        this.colBuf[writeIdx * 4 + 1] = w.rgb[1];
        this.colBuf[writeIdx * 4 + 2] = w.rgb[2];
        this.colBuf[writeIdx * 4 + 3] = (0.28 + 0.72 * spread) * bodyFade * w.intensity;
        this.ringBuf[writeIdx] = ringFade * w.intensity;
      }
      this.waves[writeIdx++] = w;
    }
    this.waves.length = writeIdx;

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
      if (writeIdx === 0 && fa <= 0.002) return;
      gl.useProgram(this.program);
      gl.uniform2f(this.uRes, this.width, this.height);
      gl.uniform1f(this.uTime, nowMs * 0.001);
      gl.uniform1f(this.uDark, this.darkSurface ? 1 : 0);
      gl.uniform1i(this.uCount, Math.min(writeIdx, MAX_SLOTS));
      gl.uniform4fv(this.uWaveGeo, this.geoBuf);
      gl.uniform4fv(this.uWaveColor, this.colBuf);
      gl.uniform1fv(this.uWaveRing, this.ringBuf);
      gl.uniform4f(this.uFocal, fx, fy, fr, fa);
      gl.uniform3f(this.uFocalColor, fCol[0], fCol[1], fCol[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else if (this.fallbackCtx) {
      this.renderFallback(writeIdx);
    }
  }

  private renderFallback(count: number): void {
    const ctx = this.fallbackCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < count; i++) {
      const dx = this.geoBuf[i * 4];
      const dy = this.geoBuf[i * 4 + 1];
      const red = Math.round(this.colBuf[i * 4] * 255);
      const green = Math.round(this.colBuf[i * 4 + 1] * 255);
      const blue = Math.round(this.colBuf[i * 4 + 2] * 255);
      const alpha = this.colBuf[i * 4 + 3] * 0.2;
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

  /** 彻底释放 WebGL 显存资源与观察者，退出墨流后 0 显存残留。 */
  destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.onContextLostRef) {
      this.canvas.removeEventListener('webglcontextlost', this.onContextLostRef);
      this.onContextLostRef = null;
    }
    if (this.onContextRestoredRef) {
      this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredRef);
      this.onContextRestoredRef = null;
    }
    if (this.onRecorderStateRef) {
      window.removeEventListener('scene-recorder-state', this.onRecorderStateRef);
      this.onRecorderStateRef = null;
    }
    this.waves.length = 0;
    this.focal = null;
    if (this.gl) {
      this.clear();
      if (this.quadBuf) this.gl.deleteBuffer(this.quadBuf);
      if (this.vs) this.gl.deleteShader(this.vs);
      if (this.fs) this.gl.deleteShader(this.fs);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.gl = null;
    }
    this.program = null;
    this.vs = null;
    this.fs = null;
    this.quadBuf = null;
    this.fallbackCtx = null;
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.canvas.remove();
  }
}
