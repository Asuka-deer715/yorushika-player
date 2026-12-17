import {applySpectrumSettings, spectrumEnabled, breathEnabled} from './spectrum-settings.js';
import {SpectrumLevels} from './spectrum-levels.js';
import type {Player} from './player.js';
import type {SharedAudioAnalysis} from './shared-audio-analysis.js';

export function mountPlayerSpectrum(player: Player, bar: HTMLElement, analysis: SharedAudioAnalysis) {
  applySpectrumSettings();
  const canvas = document.createElement('canvas');
  canvas.className = 'player-spectrum';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const style = getComputedStyle(canvas);
  const edge = 18, step = 7, barWidth = 5;
  let width = 0, height = 0, count = 0, start = 0;
  let levels: SpectrumLevels | undefined;
  let unsubscribe: (() => void) | undefined;

  const resize = () => {
    const box = bar.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = box.width + 2 * edge;
    height = box.height + 2 * edge;
    count = Math.max(3, Math.min(320, Math.floor(box.width * .92 / step)));
    start = (width - (count - 1) * step - barWidth) / 2;
    Object.assign(canvas.style, {
      left: (box.left - edge) + 'px', top: (box.top - edge) + 'px',
      width: width + 'px', height: height + 'px'
    });
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  new ResizeObserver(resize).observe(bar);
  window.addEventListener('resize', resize);
  resize();

  const draw = (db: Float32Array | null, sampleRate: number, now: number) => {
    ctx.clearRect(0, 0, width, height);
    if (!db) { levels?.reset(); return; }
    if (!levels || levels.values.length !== count || levels.sampleRate !== sampleRate || levels.binCount !== db.length) {
      levels = new SpectrumLevels(sampleRate, db.length, count);
    }
    const values = levels.update(db, now);
    ctx.fillStyle = style.color;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const amplitude = values[i] * edge;
      if (amplitude >= .5) ctx.roundRect(start + i * step, edge - amplitude, barWidth, amplitude, 2);
    }
    ctx.fill();
  };

  const sync = () => {
    const media = player.current ? player.media : null;
    bar.classList.toggle('breath-active', !!media && !media.paused && !document.hidden && !motion.matches && breathEnabled());
    if (!spectrumEnabled() || motion.matches) {
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = undefined;
        draw(null, 0, 0);
      }
      return;
    }
    unsubscribe ??= analysis.subscribeSpectrum(draw);
  };
  window.addEventListener('player-spectrum-settings', sync);
  player.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
}
