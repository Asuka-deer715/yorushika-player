import test from 'node:test';
import assert from 'node:assert/strict';
import { InkflowWashLayer } from '../dist/browser/desktop/playback/inkflow-wash.js';

// 仅替代宿主画布；直接读取 WebGL 和 2D 兜底共用的逐层强度缓冲。
globalThis.document = {hidden: false, body: {dataset: {}}, createElement() {
  return {setAttribute(){}, addEventListener(){}, removeEventListener(){}, replaceWith(){}, getContext(){return null;}};
}};
globalThis.window = {addEventListener(){}};
globalThis.getComputedStyle = () => ({backgroundColor: 'rgb(240,240,240)'});
const fixture = () => {
  const layer = new InkflowWashLayer({getBoundingClientRect: () => ({width: 1200, height: 640})});
  layer.setTrack('a', '盗作');
  layer.setBpm(120);
  return layer;
};

function strengths(layer, wave) {
  const i = layer.waves.indexOf(wave);
  return i < 0 ? [0, 0] : [layer.colBuf[i * 4 + 3], layer.ringBuf[i]];
}

test('换句不催干或挤掉之前的墨；密集歌词、空白段和尾声的淡出曲线相同', () => {
  const dense = fixture(), quiet = fixture();
  dense.trigger(1000, .8);
  quiet.trigger(1000, .8);
  dense.render(1000, true);
  quiet.render(1000, true);
  const [under, main] = dense.waves;
  const reference = quiet.waves.slice();
  let previous;
  for (let now = 1000; now < 24000; now += 50) {
    if ((now - 1000) % 1800 === 0) dense.trigger(now, .2);
    if (now === 8200) dense.setFinale(true);
    dense.render(now, true);
    quiet.render(now, false);
    // 随机流向和颜色不影响同速歌曲各层的浓度。
    for (const [i, wave] of [under, main].entries()) {
      assert.deepEqual(strengths(dense, wave), strengths(quiet, reference[i]), 'ms=' + now);
    }
    const current = strengths(dense, main);
    if (now > main.bornAt + main.spreadMs && previous) {
      assert(current[0] <= previous[0] && current[1] <= previous[1]);
      assert(previous[0] - current[0] < .02 && previous[1] - current[1] < .01);
    }
    previous = current;
    if (now === 6400) assert(strengths(dense, under)[0] > 0);
  }
  assert.equal(quiet.waves.length, 0);
  assert(!dense.waves.includes(under) && !dense.waves.includes(main));
});

test('密集短句不超过五层，旧波干透才腾位，空位自动接新墨而不补排队的旧歌词', () => {
  const layer = fixture();
  let peak = 0, resumed = false;
  for (let now = 1000; now <= 50000; now += 50) {
    const before = layer.waves.slice();
    if (now < 18000 && now % 250 === 0) layer.trigger(now, .4);
    layer.render(now, true, .7);
    peak = Math.max(peak, layer.waves.length);
    assert(layer.waves.length <= 5);
    assert(layer.waves.filter(w => now < w.bornAt + w.spreadMs).length <= 2);
    for (const wave of before) {
      if (now < wave.bornAt + wave.spreadMs + wave.holdMs + wave.ringFadeMs) assert(layer.waves.includes(wave));
    }
    if (now > 21000 && layer.waves.some(w => w.bornAt === now)) resumed = true;
  }
  assert.equal(peak, 5);
  assert(resumed);
});

test('意象字小晕不被下一字截断；切曲或手动关闭仍然清屏', () => {
  const layer = fixture();
  layer.trigger(1000);
  layer.render(1000, true);
  layer.pulseFocal(.2, .3, 1000);
  const first = layer.focal;
  layer.pulseFocal(.8, .7, 1600);
  assert.equal(layer.focal, first);
  layer.pulseFocal(.8, .7, 1000 + first.durationMs);
  assert.notEqual(layer.focal, first);
  layer.setTrack('b', '春泥棒');
  assert.equal(layer.focal, null);
  assert.equal(layer.waves.length, 0);
  layer.trigger(2700);
  layer.render(2700, true);
  assert.equal(layer.waves.length, 2);
  layer.setEnabled(false);
  assert.equal(layer.waves.length, 0);
});

// 至少一团主墨须进入画布且有可感浓度。透明尾迹、画外新墨、意象字均不计数。
function hasBody(layer) {
  const aspect = layer.width / layer.height;
  return layer.waves.some((_, i) => {
    const x = layer.geoBuf[i * 4], y = layer.geoBuf[i * 4 + 1];
    const edge = (Math.abs(x) * aspect + Math.abs(y)) * .5;
    return layer.colBuf[i * 4 + 3] >= .13 && layer.geoBuf[i * 4 + 2] >= -.90 * edge;
  });
}

test('两团错开起步；无歌词、持续弱音、变速和密集歌词都始终有一团主墨在画内', () => {
  for (const bpm of [60, 120, 200, 'variable']) {
    for (const reduced of [true, false]) {
      const layer = fixture();
      layer.reducedMotion = reduced;
      layer.recording = true;
      layer.width = 768;
      layer.height = 216;
      for (let now = 0; now <= 120000; now += 50) {
        layer.setBpm(bpm === 'variable' ? (now % 12000 < 5500 ? 60 : 200) : bpm);
        layer.setAudio(bpm === 'variable' && now % 8000 < 3000 ? .8 : .022, .02, true);
        if (now > 60000 && now % 200 === 0) layer.trigger(now);
        layer.render(now, true);
        if (!now) {
          assert.equal(layer.waves.length, 2);
          assert(layer.waves[0].bornAt < layer.waves[1].bornAt);
        }
        assert(layer.waves.length <= 5);
        assert(hasBody(layer), 'bpm=' + bpm + ', reduced=' + reduced + ', ms=' + now);
      }
    }
  }
});

test('暂停和尾声不加墨，暂停拖动时不抢位；恢复、回拖和从后台返回同帧补墨', () => {
  const layer = fixture();
  layer.render(0, true);
  layer.trigger(5000);
  layer.render(5000, false);
  layer.trigger(8000);
  layer.render(8000, false);
  assert.equal(layer.waves.length, 2);
  layer.render(12000, false);
  layer.render(12050, true);
  assert(hasBody(layer));
  layer.setFinale(true);
  layer.render(52000, true);
  assert.equal(layer.waves.length, 0);
  layer.setFinale(false);
  layer.render(52050, true);
  assert.equal(layer.waves.length, 2);
  document.hidden = true;
  try { layer.render(128000, true); } finally { document.hidden = false; }
  layer.render(128050, true);
  assert.equal(layer.waves.length, 2);
  assert(hasBody(layer));
  layer.setEnabled(false);
  layer.setEnabled(true);
  layer.render(130000, false);
  assert.equal(layer.waves.length, 0);
});

test('五层缓冲完整传至 Canvas 兜底；水痕不截断、主墨不溢出', () => {
  const layer = fixture();
  let fills = 0;
  layer.fallbackCtx = {
    clearRect() { fills = 0; },
    createLinearGradient() { return { addColorStop() {} }; },
    fillRect() { fills++; },
  };
  for (let now = 0; now <= 30000; now += 50) {
    layer.render(now, true);
    if (fills === 5) break;
  }
  assert.equal(fills, 5);
  assert.equal(layer.geoBuf.length, 20);
  assert.equal(layer.colBuf.length, 20);
  assert.equal(layer.ringBuf.length, 5);
  assert(layer.colBuf[19] > 0);
});

test('常速模式主要保持三至四团入画主墨，不把水痕、画外前沿或同向重叠充当额外墨团', t => {
  let seed;
  t.mock.method(Math, 'random', () => (seed = seed * 16807 % 2147483647) / 2147483647);
  for (const bpm of [60, 88, 120, 160, 200]) {
    for (const lyricMs of [0, 9000, 250]) {
      seed = 1998;
      const layer = fixture();
      layer.setBpm(bpm);
      let samples = 0, typical = 0, fourth = 0, five = 0, separated = 0;
      for (let now = 0; now < 180000; now += 50) {
        if (lyricMs && now % lyricMs === 0) layer.trigger(now, .7);
        layer.render(now, true, lyricMs === 250 ? .7 : undefined);
        if (now < 15000) continue; // 双墨开场和第一轮接力不参与常态分布。
        const dirs = [];
        let count = 0;
        for (const [i, wave] of layer.waves.entries()) {
          const x = layer.geoBuf[4 * i], y = layer.geoBuf[4 * i + 1];
          const edge = (Math.abs(x) * layer.width / layer.height + Math.abs(y)) * .5;
          if (layer.colBuf[4 * i + 3] < .20 || layer.geoBuf[4 * i + 2] < -.80 * edge) continue;
          count++;
          if (dirs.every(angle => Math.cos(angle - wave.angle) < .94)) dirs.push(wave.angle);
        }
        samples++;
        if (count === 3 || count === 4) typical++;
        if (count === 4) fourth++;
        if (count === 5) five++;
        if (dirs.length >= 3) separated++;
      }
      const info = 'BPM=' + bpm + ', lyricMs=' + lyricMs;
      assert(typical / samples > .85, info);
      assert(fourth / samples > .08, info);
      assert(five / samples < .05, info);
      assert(separated / samples > .80, info);
    }
  }
});
