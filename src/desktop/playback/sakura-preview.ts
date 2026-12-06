import { createSakuraParticle, stepSakuraParticle } from './sakura-wind.js';
import type { SharedAudioAnalysis } from './shared-audio-analysis.js';
import type { Player } from '../playback/player.js';

type Mesh = { positions: number[]; indices: number[]; outline: number[] };

/** 根据 3D 顶点与三角面索引计算平滑顶点法线，为飘落樱瓣提供柔和立体受光层次。 */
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

/** 挂载「春泥棒 / 春ひさぎ」主题播放页 3D 飘落樱瓣背景（与《春泥棒》MV 双面原版配色保持完全统一）。 */
export function mountSakuraPreview(host: HTMLElement, player: Player, analysis?: SharedAudioAnalysis): () => void {
  if (document.documentElement.dataset.theme !== 'haru-hisagi' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => {};
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'sakura-player-preview';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true });
  if (!gl) {
    canvas.remove();
    return () => {};
  }

  let stopped = false;
  let frame = 0;
  let elapsed = 0;
  let last = 0;
  let windTarget = 0;
  let windStrength = 0;
  let gust = 0;

  const unsubscribe = analysis?.subscribe(sample => {
    const next = sample.available ? Math.min(1, Math.max(0, (sample.energy * 0.55 + sample.low * 0.45 - 0.08) * 1.65)) : 0;
    gust = Math.max(gust, Math.min(1, Math.max(0, next - windTarget) * 5));
    windTarget = next;
  });

  const buffers: WebGLBuffer[] = [];
  let program: WebGLProgram | null = null;

  const shader = (kind: number, source: string) => {
    const s = gl.createShader(kind);
    if (!s) throw Error('shader unavailable');
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) || 'shader error');
    return s;
  };

  const start = async () => {
    try {
      const response = await fetch('assets/sakura/petal-meshes.json');
      if (!response.ok) throw Error('petal model unavailable');
      const models = (await response.json()) as Mesh[];
      if (stopped) return;

      // 顶点着色器：同步旋转顶点与平滑法线，保留花瓣基部到瓣尖的渐变坐标
      const vert = shader(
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
           float a = cos(rx), b = sin(rx);
           v = vec3(v.x, a * v.y - b * v.z, b * v.y + a * v.z);
           a = cos(ry); b = sin(ry);
           v = vec3(a * v.x + b * v.z, v.y, -b * v.x + a * v.z);
           a = cos(rz); b = sin(rz);
           v = vec3(a * v.x - b * v.y, b * v.x + a * v.y, v.z);
           return v;
         }
         void main() {
           vec3 q = rotXYZ(p);
           vNormal = normalize(rotXYZ(n));
           vPetalGrad = clamp(p.y * 0.52 + 0.5, 0.0, 1.0);
           gl_Position = vec4(center.x + q.x * size / aspect, center.y + q.y * size, q.z * 0.2, 1.0);
         }`
      );

      // 片段着色器：统一采用《春泥棒》MV 原版双面樱花配色（内侧暖珊瑚粉、外侧暖樱粉白 + 极细暖棕红赛璐璐边线）
      // 引入 uAlpha 支持远近景深空气透视（远处小瓣更轻盈通透，近处大瓣鲜明立体）
      const frag = shader(
        gl.FRAGMENT_SHADER,
        `precision mediump float;
         uniform float outline;
         uniform float alpha;
         varying float vPetalGrad;
         varying vec3 vNormal;
         void main() {
           if (outline > 0.5) {
             vec3 ink = vec3(0.42, 0.24, 0.26);
             float oa = 0.42 * alpha;
             gl_FragColor = vec4(ink * oa, oa);
             return;
           }
           // 本网格凹面（内侧）对应 !gl_FrontFacing，凸面（外侧）对应 gl_FrontFacing
           bool isInnerFace = !gl_FrontFacing;
           vec3 N = normalize(vNormal);
           if (!gl_FrontFacing) N = -N;
           vec3 L = normalize(vec3(-0.32, 0.78, 0.54));
           float ndl = max(dot(N, L), 0.0);
           float backTrans = max(dot(-N, L), 0.0) * 0.22;

           // 内侧面：暖珊瑚樱粉（#F1657E → #F67183 → #FA8C9A）
           vec3 innerBase = mix(vec3(0.945, 0.396, 0.494), vec3(0.965, 0.443, 0.514), smoothstep(0.0, 0.55, vPetalGrad));
           vec3 innerColor = mix(innerBase, vec3(0.980, 0.549, 0.604), smoothstep(0.55, 1.0, vPetalGrad));

           // 外侧面：柔和暖樱粉白（基部 #F5B4BC → 主体 #FACBD0 → 瓣尖 #FDE0E2，既比内侧清浅又清晰可见不发白）
           vec3 outerBase = mix(vec3(0.961, 0.706, 0.737), vec3(0.980, 0.796, 0.816), smoothstep(0.0, 0.45, vPetalGrad));
           vec3 outerColor = mix(outerBase, vec3(0.992, 0.878, 0.886), smoothstep(0.45, 1.0, vPetalGrad));

           vec3 albedo = isInnerFace ? innerColor : outerColor;
           float shadeFactor = isInnerFace
             ? (0.82 + 0.20 * ndl + 0.08 * backTrans)
             : (0.86 + 0.14 * ndl + 0.05 * backTrans);
           vec3 lit = min(vec3(1.0), albedo * shadeFactor + albedo * (isInnerFace ? 0.08 : 0.04));
           gl_FragColor = vec4(lit * alpha, alpha);
         }`
      );

      program = gl.createProgram();
      if (!program) throw Error('program unavailable');
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || 'link error');
      gl.useProgram(program);

      const pLoc = gl.getAttribLocation(program, 'p');
      const nLoc = gl.getAttribLocation(program, 'n');
      gl.enableVertexAttribArray(pLoc);
      gl.enableVertexAttribArray(nLoc);

      const data = models.map(mesh => {
        const vertex = gl.createBuffer();
        const normal = gl.createBuffer();
        const index = gl.createBuffer();
        const outlineBuf = gl.createBuffer();
        if (!vertex || !normal || !index || !outlineBuf) throw Error('buffer unavailable');
        buffers.push(vertex, normal, index, outlineBuf);
        gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.positions), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, normal);
        gl.bufferData(gl.ARRAY_BUFFER, computeSmoothNormals(mesh.positions, mesh.indices), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, outlineBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.outline), gl.STATIC_DRAW);
        return {
          vertex,
          normal,
          index,
          outline: outlineBuf,
          count: mesh.indices.length,
          edges: mesh.outline.length,
        };
      });

      const uniform = (name: string) => gl.getUniformLocation(program!, name);
      const u = {
        center: uniform('center'),
        size: uniform('size'),
        rx: uniform('rx'),
        ry: uniform('ry'),
        rz: uniform('rz'),
        aspect: uniform('aspect'),
        outline: uniform('outline'),
        alpha: uniform('alpha'),
      };

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // 严格固定上限 5 朵樱花瓣（零动态扩容，花瓣飘出视口后原地复用对象池、不新增内存），
      // 调柔近景最大尺幅（0.096），保持 2.7× 远近纵深比例而不显突兀过大
      const DEPTH_LAYERS: ReadonlyArray<{ size: number; alpha: number; spinScale: number }> = [
        // 远景小瓣（2 朵）
        { size: 0.036, alpha: 0.58, spinScale: 0.78 },
        { size: 0.048, alpha: 0.70, spinScale: 0.88 },
        // 中景主瓣（2 朵）
        { size: 0.064, alpha: 0.84, spinScale: 1.00 },
        { size: 0.078, alpha: 0.89, spinScale: 1.06 },
        // 近景轻大瓣（1 朵：柔和拉出前后景纵深，不遮挡画面）
        { size: 0.096, alpha: 0.93, spinScale: 1.16 },
      ];
      const petals = DEPTH_LAYERS.map(layer => ({
        particle: createSakuraParticle(),
        ...layer,
      }));
      // 复用风场状态对象，避免每帧创建临时对象触发 GC
      const windState = { horizontal: 0, strength: 0, gust: 0, time: 0 };

      const draw = (now: number) => {
        if (stopped) return;
        if (!canvas.isConnected) {
          stop();
          return;
        }
        if (document.hidden) {
          last = now;
          frame = requestAnimationFrame(draw);
          return;
        }
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.round(host.clientWidth * dpr));
        const h = Math.max(1, Math.round(host.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        const delta = last && !player.media.paused && !document.hidden ? Math.min((now - last) / 1000, 0.05) : 0;
        elapsed += delta;
        last = now;
        windStrength += (windTarget - windStrength) * (1 - Math.exp(-delta * 1.4));
        gust *= Math.exp(-delta * 1.8);
        windState.horizontal = Math.sin(elapsed * 0.21) + 0.25 * Math.sin(elapsed * 0.09 + 1.2);
        windState.strength = windStrength;
        windState.gust = gust;
        windState.time = elapsed;
        gl.uniform1f(u.aspect, w / h);

        for (let i = 0; i < petals.length; i++) {
          const item = petals[i];
          const mesh = data[i % data.length];
          const petal = item.particle;
          stepSakuraParticle(petal, windState, delta);
          // 已离开可视区的花瓣直接跳过绘制，不浪费任何 GPU 绘制调用
          if (petal.y < -1.16 || petal.y > 1.16 || petal.x < -1.16 || petal.x > 1.16) continue;

          gl.uniform2f(u.center, petal.x, petal.y);
          gl.uniform1f(u.size, item.size);
          gl.uniform1f(u.alpha, item.alpha);
          gl.uniform1f(u.rx, elapsed * 0.65 * item.spinScale + petal.phase);
          gl.uniform1f(u.ry, elapsed * 0.48 * item.spinScale + petal.phase * 0.7);
          gl.uniform1f(u.rz, elapsed * 0.18 * item.spinScale + petal.phase + petal.turn);

          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertex);
          gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normal);
          gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);

          gl.uniform1f(u.outline, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
          gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);

          gl.uniform1f(u.outline, 1);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.outline);
          gl.drawElements(gl.LINE_LOOP, mesh.edges, gl.UNSIGNED_SHORT, 0);
        }

        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    } catch (error) {
      console.warn('樱花预览不可用', error);
      stop();
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    unsubscribe?.();
    cancelAnimationFrame(frame);
    buffers.forEach(buffer => gl.deleteBuffer(buffer));
    buffers.length = 0;
    if (program) {
      gl.deleteProgram(program);
      program = null;
    }
    // 离开播放页或切出主题时彻底归零画布尺寸并释放 WebGL 上下文显存
    canvas.width = 0;
    canvas.height = 0;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  };

  void start();
  return stop;
}
