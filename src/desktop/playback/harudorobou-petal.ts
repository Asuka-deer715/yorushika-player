/**
 * 《春泥棒》专属隐藏彩蛋（复用既有 3D 樱花花瓣建模 assets/sakura/petal-meshes.json）：
 * - 严格仅在当前播放曲目为《春泥棒》时激活；
 * - 对齐正视电车车厢（carriage-refined.blend）的真实三维机位与布光物理：
 *   1. 由 4660 三角面实时计算平滑三维顶点法线，使用与车厢一致的「窗外左上斜射冷月光 + 车内深靛环境光」物理着色，
 *      去掉浮夸外发光与生硬描边，彻底消除“贴纸浮在图层上”的割裂感；
 *   2. 严格按车厢相机俯角（眼高 1.48m、坐垫高 0.62m、距镜头 5.84m → 坐垫视角仅约 8.4°）压平落座倾角（rx ≈ 80°），
 *      使 3D 弯曲花瓣真正平躺进紫色绒布坐垫的透视平面内，并按窗棂月光方向向右下投射柔和接触阴影；
 *   3. 落座后逐帧同步车厢微震 transform，使花瓣与座椅绒布像素级牢牢贴合不漂移。
 */

import { displayMediaName } from '../../shared/media-name.js';

interface PetalMeshData {
  positions: number[];
  indices: number[];
  outline: number[];
}

interface PreparedPetalMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array;
  outline: Uint16Array;
}

/** 缓存已加载并计算好平滑法线的 3D 樱花花瓣网格，避免重复解析与计算。 */
let cachedMeshPromise: Promise<PreparedPetalMesh | null> | null = null;

/** 根据 3D 顶点与三角面索引计算平滑顶点法线，用于真实月光漫反射与立体明暗。 */
function computeSmoothNormals(positions: number[], indices: number[]): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i1] - positions[i0];
    const ay = positions[i1 + 1] - positions[i0 + 1];
    const az = positions[i1 + 2] - positions[i0 + 2];
    const bx = positions[i2] - positions[i0];
    const by = positions[i2 + 1] - positions[i0 + 1];
    const bz = positions[i2 + 2] - positions[i0 + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    for (const idx of [i0, i1, i2]) {
      normals[idx] += nx;
      normals[idx + 1] += ny;
      normals[idx + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return normals;
}

function loadExistingPetalMesh(): Promise<PreparedPetalMesh | null> {
  if (!cachedMeshPromise) {
    cachedMeshPromise = fetch('assets/sakura/petal-meshes.json')
      .then(res => (res.ok ? (res.json() as Promise<PetalMeshData[]>) : null))
      .then(list => {
        if (!Array.isArray(list) || !list.length) return null;
        const m = list[0];
        return {
          positions: new Float32Array(m.positions),
          normals: computeSmoothNormals(m.positions, m.indices),
          indices: new Uint16Array(m.indices),
          outline: new Uint16Array(m.outline),
        };
      })
      .catch(() => null);
  }
  return cachedMeshPromise;
}

/** 判断当前曲目是否为《春泥棒》（严格限定仅此一曲触发彩蛋）。 */
export function isHarudorobouTrack(name: string): boolean {
  const cleaned = displayMediaName(name).replace(/[\s\u3000]+/g, ' ').trim();
  return /春泥棒|harudorobou|haru\s*dorobou|spring\s*thief/i.test(cleaned);
}

/**
 * 在车厢舞台内挂载《春泥棒》结尾 3D 樱花瓣彩蛋：
 * - stage: `.train-stage`（16:10 坐标与正视车厢对齐）
 * - media: 当前播放的音频/视频元素获取函数
 * - trackName: 当前歌曲名称（非《春泥棒》时立即返回空清理函数，零开销）
 */
export function mountHarudorobouPetal(
  stage: HTMLElement,
  media: () => HTMLMediaElement,
  trackName: string
): () => void {
  if (!isHarudorobouTrack(trackName)) return () => {};

  const layer = document.createElement('div');
  layer.className = 'harudorobou-petal-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;

  // 落座时沿月光方向（向右下偏移）投射在紫色绒布坐垫上的扁平接触阴影
  const shadow = document.createElement('div');
  shadow.className = 'harudorobou-petal-shadow';

  // WebGL 画布：直接渲染既有 3D 樱花花瓣模型（assets/sakura/petal-meshes.json）
  const canvas = document.createElement('canvas');
  canvas.className = 'harudorobou-petal-canvas';

  layer.append(shadow, canvas);
  stage.append(layer);

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true });
  if (!gl) {
    layer.remove();
    return () => {};
  }

  const carriageEl = stage.querySelector<HTMLElement>('.train-carriage');

  // 轨迹时间窗：距歌曲结尾 9.2s 从中央窗月光口轻快飘入，经约 5.8s 优雅滑翔翻飞，在结束前 3.4s 稳稳落定于坐垫月光斑上
  const ENTER_REMAINING = 9.2;
  const LAND_REMAINING = 3.4;
  const FLIGHT_DURATION = ENTER_REMAINING - LAND_REMAINING;

  // 起点（中央车窗偏右上方月光口）→ 终点（中央紫色坐垫平面的最亮月光斑内 53.8%, 74.1%）
  const START_X = 61.5;
  const START_Y = 33.0;
  const LAND_X = 53.8;
  const LAND_Y = 74.1;
  // 真实电车镜头俯看坐垫的掠射角约 8.4°：取 -1.80 rad（-π + 1.34）既让花瓣近低远高贴合坐垫透视，又使内凹面（暖珊瑚粉）朝上承光
  const SEAT_PLANE_RX = -1.80;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stopped = false;
  let rafId = 0;
  let program: WebGLProgram | null = null;
  const buffers: WebGLBuffer[] = [];

  const compileShader = (kind: number, source: string): WebGLShader => {
    const s = gl.createShader(kind);
    if (!s) throw new Error('WebGL 着色器不可用');
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'WebGL 着色器编译失败');
    }
    return s;
  };

  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(rafId);
    for (const buf of buffers) gl.deleteBuffer(buf);
    if (program) gl.deleteProgram(program);
    layer.remove();
  };

  void loadExistingPetalMesh()
    .then(mesh => {
      if (stopped || !mesh) {
        cleanup();
        return;
      }

      // 真实三维旋转 + 法线变换 + 微弱透视缩放（匹配车厢 35mm 镜头空间感）
      const vert = compileShader(
        gl.VERTEX_SHADER,
        `attribute vec3 p;
         attribute vec3 n;
         uniform vec2 center;
         uniform float size;
         uniform float rx;
         uniform float ry;
         uniform float rz;
         uniform float aspect;
         varying float vPetalGrad;
         varying vec3 vNormal;
         vec3 rotXYZ(vec3 v) {
           float ca = cos(rx), sa = sin(rx);
           v = vec3(v.x, ca * v.y - sa * v.z, sa * v.y + ca * v.z);
           ca = cos(ry); sa = sin(ry);
           v = vec3(ca * v.x + sa * v.z, v.y, -sa * v.x + ca * v.z);
           ca = cos(rz); sa = sin(rz);
           v = vec3(ca * v.x - sa * v.y, sa * v.x + ca * v.y, v.z);
           return v;
         }
         void main() {
           vec3 q = rotXYZ(p);
           vNormal = normalize(rotXYZ(n));
           vPetalGrad = clamp(p.y * 0.52 + 0.5, 0.0, 1.0);
           // 引入温和透视深度（靠近镜头略微放大，远离略微收敛），让平躺花瓣呈现真实近大远小
           float persp = 1.0 / (1.0 - q.z * 0.14);
           gl_Position = vec4(center.x + q.x * size * persp / aspect, center.y + q.y * size * persp, q.z * 0.25, 1.0);
         }`
      );

      // 还原《春泥棒》MV 原版花瓣双面色系：
      // - 内侧面（凹面，!gl_FrontFacing）：暖珊瑚樱粉（采样自 MV 图2：#F1657E → #F67183 → #FA8C9A），杜绝冷紫偏色；
      // - 外侧面（凸面，gl_FrontFacing）：暖奶油粉白（采样自 MV 图3：#F8DCD8 → #FCF0E4 → #FFF3E8），翻飞时呈现真实双面明暗对比；
      // - 叠加极细柔和的动漫手绘轮廓线（uOutline），同时保持通透柔光与坐垫贴合立体感。
      const frag = compileShader(
        gl.FRAGMENT_SHADER,
        `precision mediump float;
         uniform float alpha;
         uniform float seatBlend;
         uniform float outline;
         varying float vPetalGrad;
         varying vec3 vNormal;
         void main() {
           if (outline > 0.5) {
             // 与 MV 赛璐璐画风一致的极细柔棕红轮廓线（低透明度，不生硬）
             vec3 ink = vec3(0.42, 0.24, 0.26);
             float oa = 0.44 * alpha;
             gl_FragColor = vec4(ink * oa, oa);
             return;
           }
           // 注意：在 WebGL 屏幕坐标下，本网格凹面（+Z 内侧）对应 !gl_FrontFacing，凸面（-Z 外侧）对应 gl_FrontFacing
           bool isInnerFace = !gl_FrontFacing;
           vec3 N = normalize(vNormal);
           if (!gl_FrontFacing) N = -N;
           // 柔和斜上方主光（保持中性暖白，不再叠加蓝紫偏色以免把暖樱粉染紫）
           vec3 L = normalize(vec3(-0.32, 0.78, 0.54));
           float ndl = max(dot(N, L), 0.0);
           float backTrans = max(dot(-N, L), 0.0) * 0.22;

           // 图2 内侧面：暖珊瑚樱粉（基部略深 #F1657E → 中部主体 #F67183 → 瓣尖柔亮 #FA8C9A）
           vec3 innerBase = mix(vec3(0.945, 0.396, 0.494), vec3(0.965, 0.443, 0.514), smoothstep(0.0, 0.55, vPetalGrad));
           vec3 innerColor = mix(innerBase, vec3(0.980, 0.549, 0.604), smoothstep(0.55, 1.0, vPetalGrad));

           // 图3 外侧面：柔和暖樱粉白（基部 #F5B4BC → 主体 #FACBD0 → 瓣尖 #FDE0E2，加重粉润感避免过淡发白）
           vec3 outerBase = mix(vec3(0.961, 0.706, 0.737), vec3(0.980, 0.796, 0.816), smoothstep(0.0, 0.45, vPetalGrad));
           vec3 outerColor = mix(outerBase, vec3(0.992, 0.878, 0.886), smoothstep(0.45, 1.0, vPetalGrad));

           vec3 albedo = isInnerFace ? innerColor : outerColor;
           // 用低对比度柔和明暗保留 3D 曲面起伏，同时忠实锁定原版色相与明度
           float shadeFactor = isInnerFace
             ? (0.82 + 0.20 * ndl + 0.08 * backTrans)
             : (0.86 + 0.14 * ndl + 0.05 * backTrans);
           vec3 lit = min(vec3(1.0), albedo * shadeFactor + albedo * (isInnerFace ? 0.08 : 0.04));
           // 落座时保留细微底部接触压暗，兼顾柔光感与坐垫真实贴合
           lit *= mix(1.0, 0.92 + 0.08 * vPetalGrad, seatBlend);
           float a = 0.98 * alpha;
           gl_FragColor = vec4(lit * a, a);
         }`
      );

      program = gl.createProgram();
      if (!program) {
        cleanup();
        return;
      }
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        cleanup();
        return;
      }
      gl.useProgram(program);

      const posLoc = gl.getAttribLocation(program, 'p');
      const normLoc = gl.getAttribLocation(program, 'n');
      gl.enableVertexAttribArray(posLoc);
      gl.enableVertexAttribArray(normLoc);

      const vBuf = gl.createBuffer();
      const nBuf = gl.createBuffer();
      const iBuf = gl.createBuffer();
      const oBuf = gl.createBuffer();
      if (!vBuf || !nBuf || !iBuf || !oBuf) {
        cleanup();
        return;
      }
      buffers.push(vBuf, nBuf, iBuf, oBuf);

      gl.bindBuffer(gl.ARRAY_BUFFER, vBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, oBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.outline, gl.STATIC_DRAW);

      const u = {
        center: gl.getUniformLocation(program, 'center'),
        size: gl.getUniformLocation(program, 'size'),
        rx: gl.getUniformLocation(program, 'rx'),
        ry: gl.getUniformLocation(program, 'ry'),
        rz: gl.getUniformLocation(program, 'rz'),
        aspect: gl.getUniformLocation(program, 'aspect'),
        alpha: gl.getUniformLocation(program, 'alpha'),
        seatBlend: gl.getUniformLocation(program, 'seatBlend'),
        outline: gl.getUniformLocation(program, 'outline'),
      };

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const triCount = mesh.indices.length;
      const edgeCount = mesh.outline.length;

      const update = () => {
        if (stopped) return;
        if (!layer.isConnected) {
          cleanup();
          return;
        }

        const active = media();
        const duration = active?.duration;
        const current = active?.currentTime ?? 0;

        const valid = Number.isFinite(duration) && duration >= 25;
        const remaining = valid ? Math.max(0, duration - current) : Number.POSITIVE_INFINITY;

        if (!valid || remaining > ENTER_REMAINING) {
          if (!layer.hidden) {
            layer.hidden = true;
            layer.style.transform = '';
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          }
          rafId = requestAnimationFrame(update);
          return;
        }

        if (layer.hidden) layer.hidden = false;

        // 同步画布分辨率至舞台尺寸
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(stage.clientWidth * dpr));
        const h = Math.max(1, Math.round(stage.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        const p = reduced
          ? 1
          : Math.max(0, Math.min(1, (ENTER_REMAINING - remaining) / FLIGHT_DURATION));

        let x = LAND_X;
        let y = LAND_Y;
        let rx = SEAT_PLANE_RX;
        let ry = 0.06;
        let rz = -0.28;
        let size = 0.036;
        let alpha = 0.98;
        let seatBlend = 1;

        if (p < 1) {
          const fallEase = 1 - Math.pow(1 - p, 1.45);
          const swayAmp = (1 - p) * (0.35 + 0.65 * Math.sin(p * Math.PI));
          const swayX = Math.sin(p * Math.PI * 2.4) * 7.2 * swayAmp;
          const liftY = -Math.abs(Math.sin(p * Math.PI * 2.4)) * 1.8 * (1 - p);

          x = START_X + (LAND_X - START_X) * p + swayX;
          y = START_Y + (LAND_Y - START_Y) * fallEase + liftY;
          alpha = p < 0.08 ? p / 0.08 : 1;

          // 空中自然翻飞（交替展示图2暖珊瑚内侧与图3暖奶油粉白外侧），临近坐垫（p > 0.72）平滑压平至坐垫平面
          const settle = p > 0.72 ? (p - 0.72) / 0.28 : 0;
          const smoothSettle = settle * settle * (3 - 2 * settle);
          seatBlend = smoothSettle;

          rx = (-0.55 + Math.cos(p * Math.PI * 3.0) * 1.15) * (1 - smoothSettle) + SEAT_PLANE_RX * smoothSettle;
          ry = Math.sin(p * Math.PI * 2.4) * 0.95 * (1 - smoothSettle) + 0.06 * smoothSettle;
          rz = (-0.25 + Math.sin(p * Math.PI * 2.4 + 0.5) * 0.72) * (1 - smoothSettle) + -0.28 * smoothSettle;
          size = 0.029 + 0.008 * p;

          // 临近坐垫后逐步同步车厢微震，保证落定瞬间与座椅严丝合缝
          layer.style.transform = smoothSettle > 0.65 && carriageEl ? carriageEl.style.transform : '';

          // 接触阴影随花瓣接近坐垫而聚拢变实（沿窗外月光方向略偏右下 +0.28%, +0.24%）
          const near = Math.max(0, (p - 0.62) / 0.38);
          shadow.style.left = `${(x * 0.25 + (LAND_X + 0.28) * 0.75).toFixed(3)}%`;
          shadow.style.top = `${(LAND_Y + 0.26).toFixed(3)}%`;
          shadow.style.opacity = (near * near * 0.72).toFixed(3);
          shadow.style.transform = `translate(-50%, -50%) scale(${(1.45 - near * 0.45).toFixed(3)}, ${(1.2 - near * 0.35).toFixed(3)})`;
        } else {
          // 落定阶段：完全锁定跟随车厢微震，真正成为紫色坐垫表面的一部分！
          layer.style.transform = carriageEl ? carriageEl.style.transform : '';
          const restTime = Math.max(0, LAND_REMAINING - remaining);
          const microSettle = Math.exp(-restTime * 3.4) * Math.sin(restTime * 7.2) * 0.035;
          rz = -0.28 + microSettle;
          size = 0.036;
          seatBlend = 1;

          shadow.style.left = `${LAND_X + 0.28}%`;
          shadow.style.top = `${LAND_Y + 0.26}%`;
          shadow.style.opacity = '0.76';
          shadow.style.transform = 'translate(-50%, -50%) scale(1, 0.82)';
        }

        const ndcX = (x / 100) * 2 - 1;
        const ndcY = 1 - (y / 100) * 2;

        gl.uniform1f(u.aspect, w / h);
        gl.uniform2f(u.center, ndcX, ndcY);
        gl.uniform1f(u.size, size);
        gl.uniform1f(u.rx, rx);
        gl.uniform1f(u.ry, ry);
        gl.uniform1f(u.rz, rz);
        gl.uniform1f(u.alpha, alpha);
        gl.uniform1f(u.seatBlend, seatBlend);

        gl.bindBuffer(gl.ARRAY_BUFFER, vBuf);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, nBuf);
        gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);

        gl.uniform1f(u.outline, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iBuf);
        gl.drawElements(gl.TRIANGLES, triCount, gl.UNSIGNED_SHORT, 0);

        // 叠画细微的动漫风花瓣轮廓边（贴合图2/图3 的原版赛璐璐质感）
        if (edgeCount > 0) {
          gl.uniform1f(u.outline, 1);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, oBuf);
          gl.drawElements(gl.LINE_LOOP, edgeCount, gl.UNSIGNED_SHORT, 0);
        }

        rafId = requestAnimationFrame(update);
      };

      rafId = requestAnimationFrame(update);
    })
    .catch(() => cleanup());

  return cleanup;
}
