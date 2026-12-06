/**
 * 零回读实时 3D WebGL 写实夜海波浪着色器（对照实拍夜海月光碎银参考图 2 重构）：
 * - 保留零 GPU→2D 回读原生合成架构（preserveDrawingBuffer: false，录屏丝滑流畅）；
 * - 融合「深邃暗涌波谷 + 锐利微面浪脊高光」多层立体海浪模型：
 *   1. 近岸 3 层低频暗色起伏涌浪，在月光与烟花反光带中自然切出真实深黑波谷与波脊亮边；
 *   2. 7 层高频多向毛细碎浪法线 + 锐利高光指数（Phong/GGX 微面碎银），还原实拍夜海千点碎银闪烁质感；
 *   3. 烟花五彩光影同样沿微面波峰呈锐利碎光跃动，彻底告别平糊水雾感。
 */

export interface TrainWaterRenderer {
  /** 直接由 GPU 渲染三维夜海波浪至自身挂载的 WebGL 画布（零 2D 回读）。 */
  render: (
    sourceCanvas: HTMLCanvasElement,
    params: {
      skyHeightPx: number;
      elapsed: number;
      distance: number;
      moonNormX: number;
    }
  ) => void;
  /** 播 MV 时隐藏海面画布，恢复风景时重新显示。 */
  setPaused: (paused: boolean) => void;
  /** 释放 WebGL 上下文与显存资源。 */
  dispose: () => void;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// 实拍夜海月光碎银着色器：低频暗涌波谷 + 高频锐利毛细碎波微面法线 + 菲涅尔烟花碎光倒影
const FRAG_SRC = `
precision highp float;

uniform sampler2D uSky;
uniform float uTime;
uniform float uScroll;
uniform float uMoonX;
varying vec2 vUv;

// 返回 vec3(dh/dx, dh/dz, swellHeight)：前两项为精细波面法线梯度，第三项为大涌浪起伏高度（用来切出图2近岸暗色波谷）
vec3 oceanField(vec2 p, float t) {
  vec2 g = vec2(0.0);
  float swell = 0.0;

  // 1-2. 近岸低频大涌浪（塑造图2下方横贯画面的深色海浪波谷与涌峰）
  {
    vec2 d = vec2(0.06, 0.998);
    float ph = dot(p, d) * 1.15 - t * 1.05;
    swell += sin(ph) * 0.55;
    g += d * (cos(ph) * 0.065);
  }
  {
    vec2 d = vec2(-0.14, 0.990);
    float ph = dot(p, d) * 1.95 - t * 1.42 + 1.7;
    swell += sin(ph) * 0.35;
    g += d * (cos(ph) * 0.058);
  }
  // 3-4. 中频交叉风浪（打散长条，形成真实海面不规则鳞片波群）
  {
    vec2 d = vec2(0.32, 0.947);
    float ph = dot(p, d) * 4.4 - t * 2.15 + 0.9;
    swell += sin(ph) * 0.14;
    g += d * (cos(ph) * 0.062);
  }
  {
    vec2 d = vec2(-0.42, 0.908);
    float ph = dot(p, d) * 7.8 + t * 2.55 + 2.4;
    g += d * (cos(ph) * 0.056);
  }
  // 5-7. 高频锐利毛细碎波（制造图2密密麻麻、晶莹跳动的碎银小高光点！）
  {
    vec2 d = vec2(0.54, 0.842);
    float ph = dot(p, d) * 14.5 - t * 3.20 + 4.1;
    g += d * (cos(ph) * 0.052);
  }
  {
    vec2 d = vec2(-0.62, 0.785);
    float ph = dot(p, d) * 23.0 - t * 3.85 + 1.3;
    g += d * (cos(ph) * 0.044);
  }
  {
    vec2 d = vec2(0.24, 0.971);
    float ph = dot(p, d) * 34.0 + t * 4.30 + 3.2;
    g += d * (cos(ph) * 0.036);
  }
  {
    vec2 d = vec2(-0.36, 0.933);
    float ph = dot(p, d) * 48.0 - t * 4.95 + 5.1;
    g += d * (cos(ph) * 0.026);
  }
  return vec3(g, swell);
}

void main() {
  // depthV: 0 = 远方海天交界，1 = 近岸海面
  float depthV = clamp(1.0 - vUv.y, 0.0, 1.0);

  // 真实三维透视海平面投影：远海波纹极其细密、近岸海浪宽大有纵深起伏
  float perspZ = 1.0 / (depthV + 0.042);
  float worldX = (vUv.x - 0.5) * perspZ * 2.45 + uScroll;
  float worldZ = perspZ * 1.55;

  vec3 field = oceanField(vec2(worldX, worldZ), uTime);
  vec2 grad = field.xy;
  float swell = field.z;

  // 高锐度三维微面波浪法线（适度抑制极远端混叠，保持近中景晶莹锐利）
  float detailScale = mix(0.62, 1.35, smoothstep(0.0, 0.75, depthV));
  vec3 N = normalize(vec3(-grad.x * 2.15 * detailScale, 1.0, -grad.y * 3.10 * detailScale));

  // 从海面指向电车观察者视角向量
  vec3 V = normalize(vec3((0.5 - vUv.x) * 0.32, 0.14 + depthV * 0.38, 1.0));
  float ndv = max(dot(N, V), 0.0);
  float fresnel = 0.16 + 0.80 * pow(1.0 - ndv, 4.2);

  // 近岸暗涌波谷遮蔽因子（图2标志性视觉：浪谷深黑沉静、浪峰与迎光坡面明亮碎闪！）
  float troughMask = smoothstep(-0.78, 0.38, swell + (1.0 - depthV) * 0.45);
  float crestEdge = smoothstep(0.08, 0.42, -N.z) * (0.45 + 0.55 * troughMask);

  // 按三维波面法线大幅扰动天空倒影采样（呈现真实碎波倒影而非整块平整镜像）
  float baseSkyY = pow(depthV, 0.86) * 0.95;
  vec2 refUv = vec2(
    clamp(vUv.x + N.x * (0.055 + depthV * 0.085), 0.002, 0.998),
    clamp(baseSkyY + N.z * (0.19 + depthV * 0.24), 0.004, 0.996)
  );

  // 锐利采样天空与烟花，保留碎波跳动颗粒感
  vec3 skyCenter = texture2D(uSky, refUv).rgb;
  vec3 skySide = (
    texture2D(uSky, vec2(clamp(refUv.x + 0.0045, 0.002, 0.998), refUv.y)).rgb +
    texture2D(uSky, vec2(clamp(refUv.x - 0.0045, 0.002, 0.998), refUv.y)).rgb
  ) * 0.5;
  vec3 skyRef = skyCenter * 0.68 + skySide * 0.32;

  // 提取烟花与灯塔高亮色，受波峰与暗涌遮蔽调制，化作跃动的五彩碎波光斑
  vec3 brightSky = max(skyRef - vec3(0.09, 0.13, 0.24), vec3(0.0));
  vec3 fireworkSparkle = brightSky * (0.42 + 1.45 * crestEdge) * (0.35 + 0.65 * troughMask);

  // 图2 风格深邃夜海本体（深蓝黑波谷 + 迎光波脊冷银微光，层次冷峻真实）
  vec3 deepOcean = mix(vec3(0.042, 0.072, 0.165), vec3(0.008, 0.016, 0.046), smoothstep(0.0, 0.92, depthV));
  deepOcean *= 0.52 + 0.48 * troughMask;
  deepOcean += vec3(0.032, 0.052, 0.095) * crestEdge * (0.45 + 0.55 * (1.0 - depthV));

  // 图2 核心亮点：真实月光碎银微面镜面高光（极锐利微面星点 + 柔和月光波纹底晕，横向被暗涌自然切断）
  float dxMoon = abs(vUv.x - uMoonX);
  float moonCorridor = exp(-pow(dxMoon / (0.085 + depthV * 0.14), 2.0));
  vec3 moonDir = normalize(vec3((uMoonX - vUv.x) * 2.2, 0.22, -1.0));
  vec3 H = normalize(moonDir + V);
  float ndh = max(dot(N, H), 0.0);
  // 双层镜面高光：极锐碎银闪点（指数 130）+ 柔和月色水波反光（指数 24）
  float sharpGlint = pow(ndh, 130.0) * 2.15;
  float softSheen = pow(ndh, 24.0) * 0.42;
  float moonSparkle = (sharpGlint + softSheen) * moonCorridor * (0.28 + 0.92 * troughMask);
  // 极远海面月光自然更密更亮，近岸被暗涌分隔成晶莹浪花光斑
  moonSparkle *= mix(1.18, 0.85, depthV);
  vec3 moonColor = vec3(0.86, 0.92, 1.00) * moonSparkle;

  // 合成：深蓝黑夜海 + 克制的天空环境菲涅尔 + 烟花碎波亮斑 + 实拍感月光碎银
  vec3 color = mix(deepOcean, skyRef * 0.62, fresnel * 0.48 * (0.45 + 0.55 * troughMask))
    + fireworkSparkle * (0.72 + 0.35 * fresnel)
    + moonColor;

  // 极贴地平线的一线柔和夜海薄雾（收窄避免发灰，保住图2清晰的远海海平线）
  float horizMist = exp(-depthV * 36.0);
  color = mix(color, vec3(0.085, 0.128, 0.255) + fireworkSparkle * 0.25, horizMist * 0.42);

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

/** 将零回读 3D WebGL 写实夜海画布直接绑定到指定 DOM `<canvas class="train-water">`。 */
export function createTrainWaterRenderer(glCanvas: HTMLCanvasElement): TrainWaterRenderer | null {
  // 768×84 兼顾碎银高光锐度与极低显存（约 0.25 MB 显存，GPU < 0.14ms，零回读无录屏卡顿）
  glCanvas.width = 768;
  glCanvas.height = 84;
  const gl = glCanvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  // 离屏天空反射纹理（384×96 ≈ 147 KB）
  const skyBuf = document.createElement('canvas');
  skyBuf.width = 384;
  skyBuf.height = 96;
  const skyCtx = skyBuf.getContext('2d');
  if (!skyCtx) return null;

  const compile = (type: number, src: string): WebGLShader => {
    const s = gl.createShader(type);
    if (!s) throw new Error('WebGL 着色器创建失败');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'WebGL 着色器编译失败');
    }
    return s;
  };

  let program: WebGLProgram | null = null;
  let vbo: WebGLBuffer | null = null;
  let tex: WebGLTexture | null = null;

  try {
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    gl.useProgram(program);
    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, 'uSky'), 0);

    const uTime = gl.getUniformLocation(program, 'uTime');
    const uScroll = gl.getUniformLocation(program, 'uScroll');
    const uMoonX = gl.getUniformLocation(program, 'uMoonX');

    return {
      render: (sourceCanvas, params) => {
        if (glCanvas.hidden) return;
        const skyH = Math.max(1, params.skyHeightPx);
        skyCtx.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, skyH, 0, 0, skyBuf.width, skyBuf.height);

        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, skyBuf);

        gl.uniform1f(uTime, params.elapsed);
        gl.uniform1f(uScroll, params.distance * 1.45);
        gl.uniform1f(uMoonX, params.moonNormX);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      setPaused: (paused: boolean) => {
        glCanvas.hidden = paused;
      },
      dispose: () => {
        if (tex) gl.deleteTexture(tex);
        if (vbo) gl.deleteBuffer(vbo);
        if (program) gl.deleteProgram(program);
        glCanvas.width = 0;
        glCanvas.height = 0;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  } catch {
    return null;
  }
}
