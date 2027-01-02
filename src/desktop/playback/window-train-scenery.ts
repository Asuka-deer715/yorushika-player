/**
 * 夜行电车「低开销 60fps 预制烟花 + 体积云 + 零回读 3D 海水 + 单画布吊环」合成引擎：
 * - 性能优化重点（针对录屏/高分屏场景消除全部 GPU 瓶颈）：
 *   1. 天空画布严格裁剪至实际车窗纵带（768×192，较原先 1080×675 减少 79% 像素填充量）；
 *   2. 3D WebGL 海面画布直接原生合成于海面视带，彻底移除每帧 `ctx2d.drawImage(webglCanvas)` GPU 回读停顿；
 *   3. 7 根独立摆动吊环由原先 7 个全屏 1440×900 合成层（36 MB 显存）合并为单张顶部轻量画布（1080×210，显存降 42 倍）；
 *   4. 车厢烟花映光仅在爆裂瞬间更新一次渐变字符串，其余帧仅改纯 GPU `opacity`，零全屏重绘。
 */

import type { AudioFrame, SharedAudioAnalysis } from './shared-audio-analysis.js';
import { createTrainWaterRenderer } from './window-train-water.js';

export interface TrainGripSlice {
  /** 在原始 1440×900 吊环图中的归一化水平切片 [left, right] 与顶部挂点 cx（%）。 */
  left: number;
  right: number;
  cx: number;
  phase: number;
  scale: number;
}

export interface TrainMotionTargets {
  carriage: HTMLElement;
  /** 顶部单张轻量吊环画布（替代原先 7 个全屏合成层，显存与合成开销直降 95%+）。 */
  gripsCanvas: HTMLCanvasElement;
  gripsSlices: readonly TrainGripSlice[];
  /** 直接挂载在 `.train-windows` 内的零回读 WebGL 3D 海面画布。 */
  waterCanvas: HTMLCanvasElement;
  lightSweep: HTMLElement;
  /** 覆盖于车厢上方的烟花漫反射氛围映光层。 */
  ambientGlow: HTMLElement;
}

export interface TrainSceneryController {
  stop: () => void;
  launchAt: (nx: number, ny: number) => void;
  setManualStop: (stopped: boolean) => void;
  isManualStop: () => boolean;
  setSceneryPaused: (paused: boolean) => void;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface SpriteVariety {
  src: string;
  glow: RGB;
  tail: RGB;
  baseDuration: number;
}

/** 5 套离线烘焙的 660~760 粒子高密度五彩烟花精灵图册配置。 */
const SPRITE_VARIETIES: readonly SpriteVariety[] = [
  { src: 'assets/hanabi-sprites/hanabi-kamuro.webp', glow: { r: 255, g: 204, b: 96 }, tail: { r: 255, g: 214, b: 140 }, baseDuration: 2.75 },
  { src: 'assets/hanabi-sprites/hanabi-sakura.webp', glow: { r: 255, g: 108, b: 146 }, tail: { r: 255, g: 186, b: 182 }, baseDuration: 2.55 },
  { src: 'assets/hanabi-sprites/hanabi-cyan.webp', glow: { r: 72, g: 212, b: 255 }, tail: { r: 196, g: 238, b: 255 }, baseDuration: 2.55 },
  { src: 'assets/hanabi-sprites/hanabi-rainbow.webp', glow: { r: 255, g: 162, b: 204 }, tail: { r: 255, g: 226, b: 184 }, baseDuration: 2.65 },
  { src: 'assets/hanabi-sprites/hanabi-emerald.webp', glow: { r: 92, g: 236, b: 164 }, tail: { r: 196, g: 248, b: 216 }, baseDuration: 2.55 },
];

// 图册尺寸压缩至 1024×768（单格 128×128，5 套总显存从 63 MB 直降至 15 MB，且在远景 98px 尺幅下仍超 1:1 清晰）
const ATLAS_CELL = 128;
const ATLAS_COLS = 8;
const ATLAS_FRAMES = 48;
const ATLAS_ORIGIN_X = 0.5;
const ATLAS_ORIGIN_Y = 0.42;

interface LoadedSprite {
  img: HTMLImageElement;
  ready: boolean;
}

let cachedSprites: LoadedSprite[] | null = null;
let cachedClouds: { far: LoadedSprite; near: LoadedSprite } | null = null;
let cachedGripsImg: LoadedSprite | null = null;

function loadCachedImg(src: string): LoadedSprite {
  const img = new Image();
  const entry: LoadedSprite = { img, ready: false };
  img.onload = () => {
    entry.ready = true;
  };
  img.src = src;
  return entry;
}

function getHanabiSprites(): LoadedSprite[] {
  if (!cachedSprites) cachedSprites = SPRITE_VARIETIES.map(v => loadCachedImg(v.src));
  return cachedSprites;
}

function getNightClouds(): { far: LoadedSprite; near: LoadedSprite } {
  if (!cachedClouds) {
    cachedClouds = {
      far: loadCachedImg('assets/hanabi-sprites/night-clouds-far.webp'),
      near: loadCachedImg('assets/hanabi-sprites/night-clouds-near.webp'),
    };
  }
  return cachedClouds;
}

function getGripsImage(): LoadedSprite {
  if (!cachedGripsImg) cachedGripsImg = loadCachedImg('assets/window-train-refined-grips.png');
  return cachedGripsImg;
}

interface Shell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  varietyIdx: number;
  size: number;
  trail: Array<{ x: number; y: number }>;
  age: number;
  maxAge: number;
  apexHold: number;
  seed: number;
}

interface BakedBurst {
  x: number;
  y: number;
  varietyIdx: number;
  age: number;
  duration: number;
  drawSize: number;
  rotation: number;
  flipX: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rgba(c: RGB, alpha: number): string {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${clamp(alpha, 0, 1).toFixed(3)})`;
}

/** 挂载低开销 60fps「预制花火 + 体积云 + 零回读 3D 海面 + 单画布吊环」引擎。 */
export function mountTrainScenery(
  canvas: HTMLCanvasElement,
  media: () => HTMLMediaElement,
  targets: TrainMotionTargets,
  onMotionState?: (moving: boolean, manualStop: boolean) => void,
  analysis?: SharedAudioAnalysis,
  onStopProgress?: (stopBlend: number) => void,
  hasStopPhotos?: () => boolean
): TrainSceneryController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      stop: () => {},
      launchAt: () => {},
      setManualStop: () => {},
      isManualStop: () => false,
      setSceneryPaused: () => {},
    };
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sprites = getHanabiSprites();
  const clouds = getNightClouds();
  const gripsImg = getGripsImage();

  // 天空画布严格裁剪至车窗实际可视纵带（对应全舞台 y = 21.9%..59.6%），分辨率 768×192，像素填充减少 79%！
  const W = 768;
  const H = 192;
  canvas.width = W;
  canvas.height = H;

  // 在 768×192 裁剪坐标系内，地平线位于 y = 131（对应全舞台 47.7%），下方 61px 由零回读 WebGL 海面原生绘制
  const HORIZON_Y = 131;

  // 顶部单张轻量吊环画布（对应全舞台 y = 0%..33%，1080×205，替代原先 7 张全屏 1440×900 合成层！）
  const GW = 1080;
  const GH = 205;
  targets.gripsCanvas.width = GW;
  targets.gripsCanvas.height = GH;
  const gctx = targets.gripsCanvas.getContext('2d');

  // 零回读 3D WebGL 海面渲染器（直接绘制到独立海面画布，无 2D 回读停顿）
  const waterRenderer = createTrainWaterRenderer(targets.waterCanvas);

  // 三扇正视车窗在 768px 宽度下的清晰水平区间
  const WINDOW_ZONES: ReadonlyArray<[number, number]> = [
    [108, 254],
    [308, 460],
    [518, 662],
  ];

  // 离屏预绘制纯净弦月贴图（destination-out 抠出月牙）
  const moonSprite = document.createElement('canvas');
  moonSprite.width = 36;
  moonSprite.height = 36;
  const mctx = moonSprite.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#f5f8ff';
    mctx.beginPath();
    mctx.arc(18, 18, 8.6, 0, Math.PI * 2);
    mctx.fill();
    mctx.globalCompositeOperation = 'destination-out';
    mctx.beginPath();
    mctx.arc(21.5, 16.0, 7.6, 0, Math.PI * 2);
    mctx.fill();
  }

  // 预创建静态天空渐变，避免每帧重复分配渐变对象
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 4);
  skyGrad.addColorStop(0, '#050a1b');
  skyGrad.addColorStop(0.42, '#0c1838');
  skyGrad.addColorStop(0.78, '#172852');
  skyGrad.addColorStop(1, '#263664');

  const glassGrad = ctx.createLinearGradient(0, 0, W * 0.42, H);
  glassGrad.addColorStop(0, 'rgba(196, 218, 255, 0.05)');
  glassGrad.addColorStop(0.45, 'rgba(196, 218, 255, 0.01)');
  glassGrad.addColorStop(1, 'rgba(6, 10, 24, 0.07)');

  // 细腻夏夜星尘
  const stars: Star[] = Array.from({ length: 72 }, (_, i) => {
    const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    const s2 = Math.sin(i * 269.5 + 17.3) * 29731.1234;
    const s3 = Math.sin(i * 419.2 + 9.1) * 19283.7412;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    return {
      x: r1 * W,
      y: 5 + r2 * (HORIZON_Y - 22),
      r: 0.45 + r3 * 0.9,
      phase: r1 * Math.PI * 2,
      speed: 0.65 + r2 * 1.75,
      tint: r3 > 0.72 ? '#cce4ff' : r3 > 0.44 ? '#f5e8ff' : '#ffffff',
    };
  });

  const shells: Shell[] = [];
  const bursts: BakedBurst[] = [];

  let audioEnergy = 0;
  let audioLow = 0;
  let audioAvailable = false;
  let rollingEnergy = 0.14;
  let beatCooldown = 0;
  const unsubAudio = analysis?.subscribe((frame: AudioFrame) => {
    audioAvailable = frame.available;
    audioEnergy = frame.energy;
    audioLow = frame.low;
  });

  // 车厢映光状态：仅在爆裂更新颜色/位置时写入一次 background，其余帧仅更新纯 GPU opacity
  let glowR = 255;
  let glowG = 212;
  let glowB = 160;
  let glowLevel = 0;
  let glowCenterX = 50;
  let glowBgDirty = false;

  const gripStates = targets.gripsSlices.map(() => ({ angle: 0, vel: 0 }));

  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let distance = 0;
  let manualStop = false;
  let sceneryPaused = false;
  let speed = reduced ? 0 : 0.42;
  let prevSpeed = speed;
  let smoothAccel = 0;
  let settleTimer = -1;
  let stopBlend = reduced ? 1 : 0;
  let lastReportedMoving: boolean | null = null;
  let lastReportedManual: boolean | null = null;
  let sweepPhase = 0;
  let launchTimer = 0.35;
  let lastZoneIdx = -1;
  let lastVarietyIdx = -1;

  /** 发射一枚升空弹（自动严格限同屏最多 2 朵，手动点击允许 4 朵）。 */
  const spawnShell = (opts?: { x?: number; targetY?: number; varietyIdx?: number; size?: number; manual?: boolean }) => {
    const activeTotal = shells.length + bursts.length;
    if (opts?.manual ? activeTotal >= 4 : activeTotal >= 2) return;
    let zoneIdx = Math.floor(Math.random() * WINDOW_ZONES.length);
    if (zoneIdx === lastZoneIdx) zoneIdx = (zoneIdx + 1) % WINDOW_ZONES.length;
    lastZoneIdx = zoneIdx;
    const [zx0, zx1] = WINDOW_ZONES[zoneIdx];

    let vIdx = opts?.varietyIdx ?? Math.floor(Math.random() * SPRITE_VARIETIES.length);
    if (opts?.varietyIdx === undefined && vIdx === lastVarietyIdx) {
      vIdx = (vIdx + 1 + Math.floor(Math.random() * (SPRITE_VARIETIES.length - 1))) % SPRITE_VARIETIES.length;
    }
    lastVarietyIdx = vIdx;

    const x = opts?.x ?? zx0 + Math.random() * (zx1 - zx0);
    const targetY = opts?.targetY ?? (38 + Math.random() * 40);
    const size = opts?.size ?? (0.86 + Math.random() * 0.28);

    const riseH = Math.max(36, HORIZON_Y - targetY);
    const g = 108;
    const vy = -Math.sqrt(2 * g * riseH) * 1.03;
    const vx = (Math.random() - 0.5) * 6;

    shells.push({
      x,
      y: HORIZON_Y - 1,
      vx,
      vy,
      targetY,
      varietyIdx: vIdx,
      size,
      trail: [{ x, y: HORIZON_Y - 1 }],
      age: 0,
      maxAge: Math.abs(vy) / g + 0.14,
      apexHold: 0,
      seed: Math.random() * 100,
    });
  };

  /** 副歌高潮时偶尔发射一对左右错落的双发烟花。 */
  const spawnDoubleVolley = () => {
    if (shells.length + bursts.length > 0) return;
    const startIdx = Math.floor(Math.random() * SPRITE_VARIETIES.length);
    spawnShell({ x: 145 + Math.random() * 165, targetY: 40 + Math.random() * 20, varietyIdx: startIdx, size: 0.92 + Math.random() * 0.14 });
    spawnShell({ x: 445 + Math.random() * 185, targetY: 46 + Math.random() * 18, varietyIdx: (startIdx + 2) % SPRITE_VARIETIES.length, size: 0.88 + Math.random() * 0.14 });
  };

  /** 触发一朵预制高密度烟花并标记映光渐变刷新（避免每帧重绘 CSS 渐变）。 */
  const triggerBakedBurst = (sh: Shell) => {
    const v = SPRITE_VARIETIES[sh.varietyIdx];
    bursts.push({
      x: sh.x,
      y: sh.y,
      varietyIdx: sh.varietyIdx,
      age: 0,
      duration: v.baseDuration * (0.92 + Math.random() * 0.16),
      // 对应 768 宽度下的远景雅致尺幅（约 86~116px）
      drawSize: 98 * sh.size,
      rotation: (Math.random() - 0.5) * 0.52,
      flipX: Math.random() < 0.5 ? 1 : -1,
    });

    const boost = Math.min(0.92, 0.42 + sh.size * 0.28);
    if (boost >= glowLevel * 0.62) {
      glowR = lerp(glowR, v.glow.r, 0.74);
      glowG = lerp(glowG, v.glow.g, 0.74);
      glowB = lerp(glowB, v.glow.b, 0.74);
      glowCenterX = (sh.x / W) * 100;
      glowBgDirty = true;
    }
    glowLevel = Math.min(1, glowLevel + boost * 0.78);
  };

  const drawSpriteFrame = (
    img: HTMLImageElement,
    frameIdx: number,
    x: number,
    y: number,
    drawSize: number,
    rotation: number,
    flipX: number,
    alpha: number
  ) => {
    if (alpha <= 0.01) return;
    const col = frameIdx % ATLAS_COLS;
    const row = Math.floor(frameIdx / ATLAS_COLS);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    if (flipX < 0) ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      col * ATLAS_CELL,
      row * ATLAS_CELL,
      ATLAS_CELL,
      ATLAS_CELL,
      -drawSize * ATLAS_ORIGIN_X,
      -drawSize * ATLAS_ORIGIN_Y,
      drawSize,
      drawSize
    );
    ctx.restore();
  };

  /** 在单张顶部轻量画布（1080×205）上绘制全部 7 根独立摆动吊环，彻底省去 7 个全屏合成层！ */
  const drawGripsCanvas = () => {
    if (!gctx || !gripsImg.ready) return;
    const imgW = gripsImg.img.naturalWidth || 1440;
    const imgH = gripsImg.img.naturalHeight || 900;
    // 原图顶部 33%（0..297px）完整囊括全部 7 根吊环（实测底边位于 29.67%）
    const srcH = Math.round(imgH * 0.33);
    const pivotY = GH * (11.89 / 33.0);

    gctx.clearRect(0, 0, GW, GH);
    for (let i = 0; i < targets.gripsSlices.length; i++) {
      const slice = targets.gripsSlices[i];
      const st = gripStates[i];
      const sx = (slice.left / 100) * imgW;
      const sw = ((100 - slice.left - slice.right) / 100) * imgW;
      const dx = (slice.left / 100) * GW;
      const dw = ((100 - slice.left - slice.right) / 100) * GW;
      const pivotX = (slice.cx / 100) * GW;

      gctx.save();
      gctx.translate(pivotX, pivotY);
      gctx.rotate((st.angle * Math.PI) / 180);
      gctx.drawImage(gripsImg.img, sx, 0, sw, srcH, dx - pivotX, -pivotY, dw, GH);
      gctx.restore();
    }
  };

  const renderFrame = (ts: number) => {
    const dt = lastTs ? Math.min(0.045, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;
    if (document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
      return;
    }
    elapsed += dt;

    const activeMedia = media();
    const playing = Boolean(activeMedia && !activeMedia.paused && !activeMedia.ended);
    // 窗外正在播放 MV（sceneryPaused）时只跳过烟花/天空/3D 海面的逐帧重绘，把 GPU 留给视频解码；
    // 车厢微震、吊环摆动与车内掠光仍按 60fps 运行，保持与风景模式一致的「行驶中」质感。
    // 窗外播放 MV 时隐藏了「停靠观景」按钮：只要音乐在播，车厢就持续保持行驶状态。
    const shouldMove = !reduced && playing && (sceneryPaused || !manualStop);
    const targetSpeed = shouldMove ? 1 : 0;

    prevSpeed = speed;
    const rate = targetSpeed < speed ? 1.55 : 1.35;
    speed += (targetSpeed - speed) * Math.min(1, dt * rate);
    if (Math.abs(speed - targetSpeed) < 0.004) speed = targetSpeed;

    const instAccel = (speed - prevSpeed) / Math.max(0.004, dt);
    smoothAccel += (instAccel - smoothAccel) * Math.min(1, dt * 7.5);

    if (prevSpeed >= 0.025 && speed < 0.025 && targetSpeed === 0) {
      settleTimer = 0;
    } else if (targetSpeed > 0.5) {
      settleTimer = -1;
    }
    if (settleTimer >= 0) {
      settleTimer += dt;
      if (settleTimer > 1.8) settleTimer = -1;
    }

    const targetStopBlend = speed < 0.14 && targetSpeed === 0 ? 1 : 0;
    stopBlend += (targetStopBlend - stopBlend) * Math.min(1, dt * (targetStopBlend > stopBlend ? 1.45 : 2.6));
    if (Math.abs(stopBlend - targetStopBlend) < 0.003) stopBlend = targetStopBlend;
    onStopProgress?.(stopBlend);

    const movingNow = speed > 0.06;
    if (movingNow !== lastReportedMoving || manualStop !== lastReportedManual) {
      lastReportedMoving = movingNow;
      lastReportedManual = manualStop;
      onMotionState?.(movingNow, manualStop);
    }
    distance += dt * speed;

    // 仅在窗外未播 MV（sceneryPaused === false）时渲染轻量天空与零回读 3D 海面
    if (!sceneryPaused) {
      const photoCovering = Boolean(hasStopPhotos?.()) && stopBlend > 0.65;
      if (audioAvailable && playing) {
        rollingEnergy += (audioEnergy - rollingEnergy) * Math.min(1, dt * 1.4);
      }
      beatCooldown = Math.max(0, beatCooldown - dt);

      if (!reduced && !photoCovering) {
        launchTimer -= dt;
        const activeTotal = shells.length + bursts.length;
        const isPeak =
          audioAvailable &&
          playing &&
          !manualStop &&
          beatCooldown <= 0 &&
          activeTotal < 2 &&
          audioEnergy > 0.28 &&
          (audioEnergy > rollingEnergy * 1.35 || audioLow > 0.48);

        if (isPeak) {
          if (activeTotal === 0 && audioEnergy > 0.42 && Math.random() < 0.22) {
            spawnDoubleVolley();
            beatCooldown = 6.5;
            launchTimer = Math.max(launchTimer, 4.8);
          } else {
            spawnShell({ size: 0.96 + Math.random() * 0.16 });
            beatCooldown = 4.2;
            launchTimer = Math.max(launchTimer, 3.4);
          }
        } else if (launchTimer <= 0) {
          if (shouldMove) {
            if (activeTotal === 0 && Math.random() < 0.1) {
              spawnDoubleVolley();
              launchTimer = 5.0 + Math.random() * 2.4;
            } else {
              spawnShell();
              launchTimer = 3.2 + Math.random() * 2.6;
            }
          } else {
            if (activeTotal === 0) spawnShell({ size: 0.92 });
            launchTimer = 6.5 + Math.random() * 3.5;
          }
        }
      }

      // 1. 先清空下半部海面区域为透明（露出底层零回读 3D WebGL 海面，同时让前景电线杆与防波堤能画在海面之前！）
      ctx.clearRect(0, HORIZON_Y, W, H - HORIZON_Y);
      // 填充地平线以上蓝调夏夜天幕（768×132）
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, HORIZON_Y + 2);

      // 2. 弦月与微闪星辰
      const moonX = W * 0.83 - ((distance * 0.3) % 14);
      const moonY = 31;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 3, moonX, moonY, 54);
      moonHalo.addColorStop(0, 'rgba(232, 240, 255, 0.30)');
      moonHalo.addColorStop(0.42, 'rgba(156, 188, 255, 0.10)');
      moonHalo.addColorStop(1, 'rgba(156, 188, 255, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(moonSprite, moonX - 18, moonY - 18);

      for (const st of stars) {
        const sx = ((st.x - distance * 1.6) % W + W) % W;
        const alpha = 0.2 + 0.62 * (0.5 + 0.5 * Math.sin(elapsed * st.speed + st.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = st.tint;
        ctx.beginPath();
        ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3. 双层无缝月光体积云（仅 2 次 drawImage）
      const drawCloudBand = (layer: LoadedSprite, scrollSpeed: number, windDrift: number, yTop: number, bandH: number, alpha: number) => {
        if (!layer.ready) return;
        const tileW = Math.round((layer.img.naturalWidth || 1440) * (W / 1080));
        const offset = (((distance * scrollSpeed + elapsed * windDrift) % tileW) + tileW) % tileW;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(layer.img, -offset, yTop, tileW, bandH);
        if (tileW - offset < W) ctx.drawImage(layer.img, tileW - offset, yTop, tileW, bandH);
        ctx.restore();
      };
      drawCloudBand(clouds.far, 5.4, 2.3, -6, HORIZON_Y + 8, 0.92);
      drawCloudBand(clouds.near, 10.6, 3.8, 16, HORIZON_Y - 12, 0.85);

      // 4. 富有层次的写实海岸剪影（远景层叠山脊 + 近景海岬峭壁/松林锯齿/海港防波堤 + 小巧灯塔与柔和丁达尔旋转光束）
      const capeSpan = 1280;
      const farOff = (distance * 10) % capeSpan;
      const nearOff = (distance * 17) % capeSpan;

      // 4a. 远层薄雾山脊（锯齿脊线叠加，打破单调圆弧，拉出海岸远近山峦层次）
      ctx.fillStyle = '#0e1936';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y + 2);
      for (let x = 0; x <= W; x += 6) {
        const wx = x + farOff;
        const ridge1 = Math.pow(1 - Math.abs(Math.sin(wx * 0.0046 + 0.4)), 1.6) * 11.5;
        const ridge2 = Math.pow(1 - Math.abs(Math.sin(wx * 0.0135 + 2.1)), 1.8) * 5.0;
        const crag = Math.sin(wx * 0.041) * 1.3 + Math.cos(wx * 0.089) * 0.7;
        const bayMask = Math.max(0, Math.sin(wx * 0.0028 + 0.6) * 0.72 + 0.36);
        const h = Math.max(0, (ridge1 + ridge2 + crag - 3.2) * bayMask);
        ctx.lineTo(x, HORIZON_Y - h);
      }
      ctx.lineTo(W, HORIZON_Y + 2);
      ctx.closePath();
      ctx.fill();

      // 计算近景海岬/礁岩/树冠高度函数（供剪影绘制与灯塔/岸灯精准落位复用）
      const nearCoastHeight = (wx: number): number => {
        // 阶梯状岬角 + 崎岖崖壁 + 细碎海岸松林冠层锯齿
        const headland = Math.max(0, Math.sin(wx * 0.0049 + 1.1) * 0.68 + Math.cos(wx * 0.00245) * 0.45);
        const cliff = Math.pow(1 - Math.abs(Math.sin(wx * 0.011 + 0.7)), 1.5) * 8.2;
        const bluff = Math.sin(wx * 0.029 + 1.9) * 2.1;
        const trees = (Math.sin(wx * 0.19) * 0.65 + Math.cos(wx * 0.37) * 0.55 + Math.sin(wx * 0.63) * 0.35);
        const raw = (cliff + bluff + 2.2) * headland + trees * Math.min(1, headland * 1.4);
        return Math.max(0, raw - 1.4);
      };

      // 4b. 近景深色海岬、松林剪影与海湾港口防波堤
      ctx.fillStyle = '#060c1d';
      ctx.beginPath();
      ctx.moveTo(0, HORIZON_Y + 3);
      for (let x = 0; x <= W; x += 4) {
        const h = nearCoastHeight(x + nearOff);
        ctx.lineTo(x, HORIZON_Y - h);
      }
      ctx.lineTo(W, HORIZON_Y + 3);
      ctx.closePath();
      ctx.fill();

      // 4c. 沿真实海岸轮廓点缀的小渔村微灯 + 精致海岬灯塔（小光晕 + 克制的近程丁达尔旋转光束）
      for (let pass = 0; pass < 2; pass++) {
        const shift = pass * capeSpan - nearOff;
        // 海岸村落微弱灯火（错落贴在有陆地的岸线上）
        for (let i = 0; i < 20; i++) {
          const worldX = 48 + i * 62 + Math.sin(i * 4.7) * 16;
          const lx = worldX + shift;
          if (lx < -10 || lx > W + 10) continue;
          const coastH = nearCoastHeight(worldX);
          if (coastH < 1.2) continue;
          const tw = 0.5 + 0.5 * Math.sin(elapsed * 1.9 + i * 2.3);
          ctx.fillStyle = i % 4 === 0 ? `rgba(176, 214, 255, ${(0.38 * tw).toFixed(3)})` : `rgba(255, 214, 152, ${(0.48 * tw).toFixed(3)})`;
          ctx.fillRect(lx, HORIZON_Y - Math.min(coastH * 0.45, 3.2), 1.5, 1.2);
        }

        // 远岸海岬微弱灯塔光斑（不单独画塔身剪影，仅从暗色海岸轮廓自然透出紧凑小灯芯与克制的短距丁达尔微光束）
        const lhWorldX = 432;
        const lhX = lhWorldX + shift;
        if (lhX > -70 && lhX < W + 70) {
          const baseH = Math.max(3.0, nearCoastHeight(lhWorldX));
          const lampY = HORIZON_Y - baseH - 1.5;

          const rotPhase = elapsed * 0.85;
          const sweepCos = Math.cos(rotPhase);
          const frontGlow = 0.22 + 0.78 * Math.pow(Math.max(0, Math.sin(rotPhase)), 2.2);

          // 小范围、克制的丁达尔大气散射光锥（低透明轻柔扫过海雾，不突兀）
          const sideVis = Math.abs(sweepCos);
          if (sideVis > 0.14) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const dir of [-1, 1]) {
              const reach = (24 + 24 * sideVis) * (dir > 0 ? 1 : 0.85);
              const tilt = dir * sweepCos > 0 ? -0.10 : -0.04;
              const endX = lhX + dir * reach;
              const endY = lampY + reach * tilt;
              const spread = 3.8 + 4.8 * sideVis;
              const beamAlpha = 0.04 + 0.075 * sideVis * (dir * sweepCos > 0 ? 1 : 0.65);

              const bg = ctx.createLinearGradient(lhX, lampY, endX, endY);
              bg.addColorStop(0, `rgba(255, 244, 210, ${(beamAlpha * 1.2).toFixed(3)})`);
              bg.addColorStop(0.38, `rgba(235, 232, 206, ${(beamAlpha * 0.55).toFixed(3)})`);
              bg.addColorStop(1, 'rgba(210, 222, 240, 0)');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.moveTo(lhX, lampY - 0.7);
              ctx.lineTo(endX, endY - spread);
              ctx.lineTo(endX, endY + spread * 0.72);
              ctx.lineTo(lhX, lampY + 0.7);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // 紧凑克制的小光晕（半径 4~7px，自然融在海岸线上）
          const haloR = 3.8 + 3.2 * frontGlow;
          const lg = ctx.createRadialGradient(lhX, lampY, 0.3, lhX, lampY, haloR);
          lg.addColorStop(0, `rgba(255, 252, 234, ${(0.70 + 0.30 * frontGlow).toFixed(3)})`);
          lg.addColorStop(0.38, `rgba(255, 234, 186, ${(0.30 * frontGlow).toFixed(3)})`);
          lg.addColorStop(1, 'rgba(255, 224, 168, 0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lhX, lampY, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 253, 242, ${(0.62 + 0.38 * frontGlow).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(lhX, lampY, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. 更新升空弹与预制烟花
      for (let i = shells.length - 1; i >= 0; i--) {
        const sh = shells[i];
        sh.age += dt;
        if (sh.apexHold > 0) {
          sh.apexHold -= dt;
          sh.x -= speed * 12 * dt;
          if (sh.apexHold <= 0) {
            triggerBakedBurst(sh);
            shells.splice(i, 1);
          }
          continue;
        }
        sh.vy += 108 * dt;
        sh.x += (sh.vx - speed * 13) * dt;
        sh.y += sh.vy * dt;
        sh.trail.push({ x: sh.x, y: sh.y });
        if (sh.trail.length > 18) sh.trail.shift();

        if (sh.vy >= -6 || sh.y <= sh.targetY || sh.age >= sh.maxAge) {
          sh.apexHold = 0.07;
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.age += dt;
        b.x -= speed * 14 * dt;
        if (b.age >= b.duration) bursts.splice(i, 1);
      }

      // 6. 绘制微闪升空弹与预制烟花（裁剪于地平线之上）
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, HORIZON_Y + 1);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (const sh of shells) {
        const v = SPRITE_VARIETIES[sh.varietyIdx];
        const holdDim = sh.apexHold > 0 ? clamp(sh.apexHold / 0.07, 0, 1) * 0.45 : 1;
        // 放缓升空弹头闪烁频率（~1.5~2.3 Hz 柔和明灭呼吸，不再急促频闪）
        const flicker =
          (0.32 +
            0.40 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 9.5 + sh.seed), 1.6) +
            0.28 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 15.2 + sh.seed * 1.9), 2.0)) *
          holdDim;

        if (sh.trail.length > 1) {
          const tLen = sh.trail.length;
          for (let k = 1; k < tLen; k++) {
            const t = k / tLen;
            ctx.strokeStyle = rgba(v.tail, Math.pow(t, 1.7) * (0.48 + 0.22 * flicker) * holdDim);
            ctx.lineWidth = 0.45 + t * 0.85;
            ctx.beginPath();
            ctx.moveTo(sh.trail[k - 1].x, sh.trail[k - 1].y);
            ctx.lineTo(sh.trail[k].x, sh.trail[k].y);
            ctx.stroke();
          }
        }

        const haloR = 2.6 + flicker * 3.0;
        const hg = ctx.createRadialGradient(sh.x, sh.y, 0.2, sh.x, sh.y, haloR);
        hg.addColorStop(0, `rgba(255,248,224,${(0.42 + flicker * 0.52).toFixed(3)})`);
        hg.addColorStop(0.45, rgba(v.tail, 0.16 + flicker * 0.26));
        hg.addColorStop(1, rgba(v.tail, 0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255,252,236,${(0.35 + flicker * 0.62).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 0.75 + flicker * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const b of bursts) {
        const sp = sprites[b.varietyIdx];
        if (!sp.ready) continue;
        const fFloat = (b.age / b.duration) * (ATLAS_FRAMES - 1);
        const f0 = Math.min(ATLAS_FRAMES - 1, Math.floor(fFloat));
        const f1 = Math.min(ATLAS_FRAMES - 1, f0 + 1);
        const frac = fFloat - f0;
        if (frac < 0.02 || f0 === f1) {
          drawSpriteFrame(sp.img, f0, b.x, b.y, b.drawSize, b.rotation, b.flipX, 1);
        } else {
          drawSpriteFrame(sp.img, f0, b.x, b.y, b.drawSize, b.rotation, b.flipX, 1 - frac);
          drawSpriteFrame(sp.img, f1, b.x, b.y, b.drawSize, b.rotation, b.flipX, frac);
        }
      }
      ctx.restore();

      // 7. 零回读 GPU 原生渲染 3D 海面波浪（直接绘制在独立 WebGL 画布上，彻底消除回读卡顿！）
      if (waterRenderer) {
        waterRenderer.render(canvas, {
          skyHeightPx: HORIZON_Y,
          elapsed,
          distance,
          moonNormX: moonX / W,
        });
      } else {
        ctx.fillStyle = '#0c1632';
        ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);
      }

      // 8. 前景海滨铁路速度层次（画在透明海面区之上，确保电线杆与低矮防波堤真实立在海面之前！）
      ctx.fillStyle = '#050916';
      ctx.fillRect(0, H - 14, W, 16);
      const RAIL_GAP = 62;
      const railOff = (distance * 300) % RAIL_GAP;
      ctx.fillStyle = 'rgba(10, 16, 32, 0.88)';
      for (let x = -RAIL_GAP; x <= W + RAIL_GAP; x += RAIL_GAP) {
        ctx.fillRect(x - railOff, H - 20, 2.2, 7);
      }
      ctx.fillRect(0, H - 19, W, 1.2);

      const POLE_SPACING = 520;
      const poleOffset = (distance * 460) % POLE_SPACING;
      for (const wire of [
        { yTop: 24, sag: 16, alpha: 0.42, width: 1.0 },
        { yTop: 42, sag: 9, alpha: 0.26, width: 0.75 },
      ]) {
        ctx.strokeStyle = `rgba(9, 13, 28, ${wire.alpha})`;
        ctx.lineWidth = wire.width;
        ctx.beginPath();
        for (let x = -POLE_SPACING; x <= W + POLE_SPACING; x += POLE_SPACING) {
          const x1 = x - poleOffset;
          const x2 = x1 + POLE_SPACING;
          ctx.moveTo(x1, wire.yTop);
          ctx.quadraticCurveTo((x1 + x2) * 0.5, wire.yTop + wire.sag, x2, wire.yTop);
        }
        ctx.stroke();
      }
      for (let x = -POLE_SPACING; x <= W + POLE_SPACING; x += POLE_SPACING) {
        const px = x - poleOffset;
        if (px < -26 || px > W + 26) continue;
        const half = 3.2 + speed * 3.6;
        const pGrad = ctx.createLinearGradient(px - half, 0, px + half, 0);
        pGrad.addColorStop(0, 'rgba(6, 10, 22, 0)');
        pGrad.addColorStop(0.28, 'rgba(6, 10, 22, 0.86)');
        pGrad.addColorStop(0.72, 'rgba(6, 10, 22, 0.86)');
        pGrad.addColorStop(1, 'rgba(6, 10, 22, 0)');
        ctx.fillStyle = pGrad;
        // 贯通全窗高 0..H，真实立于海面与夜空之前！
        ctx.fillRect(px - half, 0, half * 2, H);
        ctx.fillStyle = 'rgba(8, 12, 26, 0.84)';
        ctx.fillRect(px - 16, 22, 32, 3);
        ctx.fillRect(px - 11, 40, 22, 2);
      }

      // 9. 轻微玻璃斜向反光（覆盖全窗 0..H）
      ctx.fillStyle = glassGrad;
      ctx.fillRect(0, 0, W, H);
    }

    // ========== 10. 车厢微震 / 刹车止动 + 单画布 7 吊环摆动 + 零重绘车厢映光 ==========
    if (!reduced) {
      const railPhase = (distance * 2.2) % 2.7;
      const bump1 = Math.exp(-Math.pow((railPhase - 0.18) / 0.07, 2));
      const bump2 = Math.exp(-Math.pow((railPhase - 0.42) / 0.07, 2)) * 0.72;
      const railBump = (bump1 + bump2) * 2.0 * speed;

      const settleDip = settleTimer >= 0 ? Math.exp(-settleTimer * 3.8) * Math.sin(settleTimer * 5.6) * 1.5 : 0;
      const settleSwayX = settleTimer >= 0 ? Math.exp(-settleTimer * 3.2) * Math.sin(settleTimer * 4.4) * 1.1 : 0;

      const bodyY = (Math.sin(elapsed * 2.05) * 1.0 + railBump) * speed + settleDip;
      const bodyX = Math.sin(elapsed * 1.0) * 1.0 * speed + settleSwayX;
      const bodyRot = Math.sin(elapsed * 0.88) * 0.11 * speed + clamp(-smoothAccel * 0.14, -0.18, 0.18);

      const rideTransform = `translate3d(${bodyX.toFixed(2)}px, ${bodyY.toFixed(2)}px, 0) rotate(${bodyRot.toFixed(3)}deg) scale(1.016)`;
      targets.carriage.style.transform = rideTransform;
      targets.gripsCanvas.style.transform = rideTransform;

      const impulse = (bump1 - bump2) * 2.4 * speed;
      const inertiaTilt = clamp(-smoothAccel * 10.5, -9.5, 9.5);
      const settleGripKick = settleTimer >= 0 ? Math.exp(-settleTimer * 2.6) * Math.cos(settleTimer * 4.8) * 2.8 : 0;

      for (let i = 0; i < targets.gripsSlices.length; i++) {
        const item = targets.gripsSlices[i];
        const st = gripStates[i];
        const swayTarget =
          (Math.sin(elapsed * 1.85 + item.phase) * 4.8 * item.scale +
            Math.sin(elapsed * 0.92 + item.phase * 0.6) * 1.5 +
            impulse) *
          speed;
        const targetAngle = swayTarget + (inertiaTilt + settleGripKick) * item.scale;
        const accel = (targetAngle - st.angle) * 20 - st.vel * 3.2;
        st.vel += accel * dt;
        st.angle += st.vel * dt;
      }
      drawGripsCanvas();

      sweepPhase = (sweepPhase + dt * speed * 0.34) % 1;
      const sweepX = 120 - sweepPhase * 240;
      const sweepOpacity = speed * (0.14 + 0.10 * Math.sin(sweepPhase * Math.PI));
      targets.lightSweep.style.opacity = sweepOpacity.toFixed(3);
      targets.lightSweep.style.transform = `translate3d(${sweepX.toFixed(2)}%, 0, 0) skewX(-16deg)`;
    } else {
      drawGripsCanvas();
    }

    // 仅在烟花爆裂切换色温时更新一次 background 渐变，其余帧仅改 opacity（纯 GPU 合成零重绘）
    if (sceneryPaused) {
      glowLevel = 0;
      targets.ambientGlow.style.opacity = '0';
    } else {
      if (glowBgDirty) {
        glowBgDirty = false;
        const r = Math.round(glowR);
        const g = Math.round(glowG);
        const b = Math.round(glowB);
        targets.ambientGlow.style.background = `radial-gradient(ellipse 64% 58% at ${glowCenterX.toFixed(1)}% 48%, rgba(${r},${g},${b},0.26) 0%, rgba(${r},${g},${b},0.10) 48%, rgba(${r},${g},${b},0) 100%)`;
      }
      glowLevel = Math.max(0, glowLevel - dt * 1.25);
      targets.ambientGlow.style.opacity = glowLevel > 0.01 ? Math.min(0.84, glowLevel * 0.80).toFixed(3) : '0';
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  rafId = requestAnimationFrame(renderFrame);

  return {
    stop: () => {
      cancelAnimationFrame(rafId);
      unsubAudio?.();
      waterRenderer?.dispose();
      // 退出窗边聆听时释放预制烟花与体积云图片引用，避免关闭后长期常驻内存/显存
      cachedSprites = null;
      cachedClouds = null;
      cachedGripsImg = null;
      shells.length = 0;
      bursts.length = 0;
      targets.carriage.style.transform = '';
      targets.gripsCanvas.style.transform = '';
      targets.gripsCanvas.width = 0;
      targets.gripsCanvas.height = 0;
      canvas.width = 0;
      canvas.height = 0;
      targets.lightSweep.style.opacity = '0';
      targets.lightSweep.style.transform = '';
      targets.ambientGlow.style.opacity = '0';
    },
    launchAt: (nx: number, ny: number) => {
      // 将全舞台归一化坐标 (nx, ny) 映射到 768×192 车窗天空画布坐标
      const x = clamp(nx * W, 100, W - 100);
      const localNy = (ny - 0.219) / 0.377;
      const targetY = clamp(localNy * H, 28, HORIZON_Y - 36);
      spawnShell({ x, targetY, size: 0.96 + Math.random() * 0.18, manual: true });
    },
    setManualStop: (stopped: boolean) => {
      manualStop = stopped;
    },
    isManualStop: () => manualStop,
    setSceneryPaused: (paused: boolean) => {
      if (sceneryPaused === paused) return;
      sceneryPaused = paused;
      canvas.hidden = paused;
      waterRenderer?.setPaused(paused);
      if (paused) {
        shells.length = 0;
        bursts.length = 0;
        glowLevel = 0;
        targets.ambientGlow.style.opacity = '0';
        ctx.clearRect(0, 0, W, H);
      } else {
        launchTimer = 0.25;
      }
    },
  };
}
