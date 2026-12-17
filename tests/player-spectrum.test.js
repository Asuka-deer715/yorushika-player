import test from 'node:test';
import assert from 'node:assert/strict';
import { SpectrumLevels } from '../dist/browser/desktop/playback/spectrum-levels.js';
import { SharedAudioAnalysis } from '../dist/browser/desktop/playback/shared-audio-analysis.js';

function toneBins(rate, frequencies) {
  const db = new Float32Array(2048).fill(-Infinity);
  for (const hz of frequencies) db[Math.round(hz * 4096 / rate)] = -32;
  return db;
}

const peaks = values => [0, 1, 2].map(i => Math.max(...values.slice(i * values.length / 3, (i + 1) * values.length / 3)));

test('频谱按采样率分区，低中高音和混音均落在正确位置，忽略直流及底噪', () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const count of [60, 183, 318]) {
      const levels = new SpectrumLevels(rate, 2048, count);
      const tones = [80, 1000, 6000];
      tones.forEach((hz, band) => {
        levels.reset();
        const db = toneBins(rate, [hz]);
        db[0] = 0;
        const regional = peaks(levels.update(db, 0));
        assert.ok(regional[band] > .25, JSON.stringify({rate, count, hz}));
        assert.ok(regional.every((peak, i) => i === band || peak === 0));
      });
      levels.reset();
      assert.ok(peaks(levels.update(toneBins(rate, tones), 0)).every(n => n > .25));
      levels.reset();
      const noise = new Float32Array(2048).fill(-86);
      noise[0] = 0;
      noise[15] = NaN;
      assert.ok(levels.update(noise, 40).every(v => v === 0));
    }
  }
});

test('分区包络按真实时间而非帧数平滑，高频先收、静音归零且切歌不留残影', () => {
  const rate = 48000;
  const db = toneBins(rate, [80, 1000, 6000]);
  const silent = toneBins(rate, []);
  const a = new SpectrumLevels(rate, 2048, 150), b = new SpectrumLevels(rate, 2048, 150);
  assert.equal(a.update(db, 0), a.values);
  b.update(db, 0);
  for (let t = 20; t <= 200; t += 20) a.update(db, t);
  b.update(db, 200);
  const before = peaks(a.values);
  for (let t = 220; t <= 300; t += 20) a.update(silent, t);
  b.update(silent, 300);
  assert.ok(a.values.every((v, i) => Math.abs(v - b.values[i]) < 1e-5));
  const decay = peaks(a.values).map((v, i) => v / before[i]);
  assert.ok(decay[0] > decay[1] && decay[1] > decay[2]);
  assert.ok(a.update(silent, 1500).every(v => v === 0));
  a.update(db, 1600);
  a.reset();
  assert.ok(a.values.every(v => v === 0));
});

test('共用采集源，保留原主题频段；无采集、静音轨、切歌和暂停清屏', () => {
  const player = new EventTarget();
  const media = player.audio = player.media = Object.assign(new EventTarget(), {
    paused: false, volume: .37, readyState: 4
  });
  player.video = new EventTarget();
  player.current = {id: 'a'};
  const motion = new EventTarget();
  const active = new Set();
  let captures = 0, contexts = 0, tick, track;
  const globals = {
    document: new EventTarget(),
    matchMedia: () => motion,
    requestAnimationFrame: cb => { tick = cb; return 1; },
    cancelAnimationFrame: () => { tick = null; },
    AudioContext: class {
      constructor() { contexts++; }
      state = 'running';
      sampleRate = 48000;
      resume() { return Promise.resolve(); }
      createAnalyser() {
        return {
          get frequencyBinCount() { return this.fftSize / 2; },
          getByteFrequencyData(data) { data.fill(51); },
          getFloatFrequencyData(data) { data.set(toneBins(48000, [80])); }
        };
      }
      createMediaStreamSource() {
        return {
          connect(node) { active.add(node.fftSize); },
          disconnect(node) { if (node) active.delete(node.fftSize); else active.clear(); }
        };
      }
    }
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, globals);
  try {
    const analysis = new SharedAudioAnalysis(player);
    let detail, theme;
    const stop = analysis.subscribeSpectrum(db => { detail = db; });
    assert.equal(detail, null); // No captureStream support on this source.
    media.captureStream = () => {
      captures++;
      const audio = track = {muted: false, stop() { this.readyState = 'ended'; }};
      return {getAudioTracks: () => [audio], getTracks: () => [audio]};
    };
    player.dispatchEvent(new Event('play-session'));
    media.readyState = 1;
    player.dispatchEvent(new Event('change'));
    assert.equal(captures, 0);
    media.readyState = 4;
    media.dispatchEvent(new Event('playing'));
    assert.equal(captures, 1);
    const stopTheme = analysis.subscribe(frame => { theme = frame; });
    tick(100);
    assert.equal(captures, 1);
    assert.equal(contexts, 1);
    assert.equal(detail.length, 2048);
    assert.deepEqual([...active], [256, 4096]);
    assert.equal(theme.bins.length, 128);
    assert.equal(theme.low, .2);
    assert.equal(theme.energy, .2);
    track.muted = true;
    tick(150);
    assert.equal(detail, null);
    track.muted = false;
    tick(200);
    assert.ok(detail);
    player.dispatchEvent(new Event('play-session'));
    assert.equal(detail, null);
    assert.equal(track.readyState, 'ended');
    player.dispatchEvent(new Event('change'));
    tick(250);
    assert.equal(captures, 2);
    assert.equal(contexts, 1);
    media.paused = true;
    player.dispatchEvent(new Event('change'));
    assert.equal(detail, null);
    assert.equal(tick, null);
    assert.equal(media.volume, .37);
    media.paused = false;
    player.dispatchEvent(new Event('change'));
    stop();
    assert.deepEqual([...active], [256]);
    stopTheme();
    assert.equal(active.size, 0);
  } finally {
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
});
