export interface SakuraParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  drag: number;
  turn: number;
}

export interface SakuraWind {
  horizontal: number;
  strength: number;
  gust: number;
  time: number;
}

/** 原地重置单朵樱花瓣状态（零临时对象分配，花瓣飘出视口后直接复用原对象，不额外占用内存）。 */
export function resetSakuraParticle(p: SakuraParticle, initial = false): SakuraParticle {
  p.x = 0.04 + Math.random() * 0.83;
  p.y = initial ? 1.15 - Math.random() * 2.3 : 1.18;
  p.vx = (Math.random() - 0.5) * 0.08;
  p.vy = -0.12 - Math.random() * 0.09;
  p.phase = Math.random() * Math.PI * 2;
  p.drag = 0.8 + Math.random() * 0.4;
  p.turn = (Math.random() - 0.5) * 0.7;
  return p;
}

/** 创建单朵樱花瓣初始对象（整生命周期仅在初始化固定池时调用，最多 5 朵）。 */
export function createSakuraParticle(initial = true): SakuraParticle {
  return resetSakuraParticle({ x: 0, y: 0, vx: 0, vy: 0, phase: 0, drag: 1, turn: 0 }, initial);
}

/** 推进樱花瓣物理位置；飘出视口边界后原地重置回池复用，零垃圾对象产生。 */
export function stepSakuraParticle(p: SakuraParticle, wind: SakuraWind, dt: number): void {
  if (dt <= 0) return;
  const breeze = wind.horizontal * (0.045 + wind.strength * 0.1 + wind.gust * 0.06);
  const eddy = Math.sin(wind.time * 0.7 + p.phase) * (0.008 + wind.gust * 0.011);
  const edge = p.x < 0.02 ? (0.02 - p.x) * 0.3 : p.x > 0.94 ? (0.94 - p.x) * 0.3 : 0;
  p.vx += (breeze + eddy + edge - p.vx) * Math.min(1, dt * (0.65 / p.drag));
  const lift = (wind.strength * 0.05 + wind.gust * 0.55) * p.drag;
  p.vy += (-0.3 + lift - p.vy * 0.42) * dt;
  p.vy = Math.max(-0.36, Math.min(0.05, p.vy));
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.turn += p.vx * dt * 0.65;
  if (p.y < -1.22 || p.y > 1.3 || p.x < -0.14 || p.x > 1.14) {
    resetSakuraParticle(p, false);
  }
}
