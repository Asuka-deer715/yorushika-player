import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanToubouTitle,
  createVisualLyricLayoutSelection,
  normalizeToubouFontBounds,
  toubouCascadeColumnEnd,
  toubouCascadeGlyphMask,
  toubouOrderedCascadeExit,
  toubouCascadeVisibleGlyphs,
  toubouClassifyMotion,
  toubouColumnPose,
  toubouColumnSchedule,
  toubouFilmDrift,
  toubouFontPx,
  toubouFontScale,
  toubouGlyphDelay,
  toubouGlyphStarts,
  toubouRailGlyphProgress,
  toubouRailGroupOffset,
  toubouTitleScale,
  createToubouTitleColorSelection,
  toubouAutoTitleColor,
  toubouTitleGeometry,
  toubouIntrinsicTitleFit,
  toubouRenderedTitleSize,
  normalizeToubouTitleSize,
  DEFAULT_TOUBOU_TITLE_SIZE,
  DEFAULT_TOUBOU_TITLE_COLOR,
  DARK_TOUBOU_TITLE_COLOR,
  toubouGroupCues,
  toubouMotionFor,
  toubouRailGlyphFade,
  toubouRailLead,
  toubouStageFor,
  toubouStanzaAt,
  toubouTitleOpacity,
  toubouTitleWindow,
} from '../dist/browser/desktop/playback/toubou-scene.js';

test('Toubou defaults for unsaved songs without rewriting the legacy positive-only choices', () => {
  const legacy = '["used-toubou"]';
  const backing = new Map([['inkflow-toubou-scenes-v1', legacy]]);
  const storage = { getItem: key => backing.get(key) ?? null, setItem: (key, v) => backing.set(key, v) };
  const options = createVisualLyricLayoutSelection(storage);
  assert.equal(options.get('used-toubou'), 'toubou');
  assert.equal(options.get('unsaved'), 'toubou');
  assert.equal(backing.size, 1);
  options.set('ours', 'horizontal');
  options.set('used-toubou', 'auto');
  const restored = createVisualLyricLayoutSelection(storage);
  assert.equal(restored.get('ours'), 'horizontal');
  assert.equal(restored.get('used-toubou'), 'auto');
  assert.equal(restored.get('unrelated'), 'toubou');
  restored.set('ours', 'toubou');
  assert.equal(createVisualLyricLayoutSelection(storage).get('ours'), 'toubou');
  assert.equal(backing.get('inkflow-toubou-scenes-v1'), legacy);
});

test('Visual lettering choices stay bounded and validated and fall back to a session when storage fails', () => {
  const backing = new Map();
  const storage = { getItem: key => backing.get(key) ?? null, setItem: (key, v) => backing.set(key, v) };
  const options = createVisualLyricLayoutSelection(storage);
  for (let i = 0; i < 145; i++) options.set('song-' + i, 'horizontal');
  options.set('bad\u0000id', 'horizontal');
  options.set('bad-layout', 'invalid');
  const restored = createVisualLyricLayoutSelection(storage);
  assert.equal(restored.get('song-16'), 'toubou');
  assert.equal(restored.get('song-17'), 'horizontal');
  assert.equal(restored.get('song-144'), 'horizontal');
  assert.equal(restored.get('bad\u0000id'), 'toubou');
  assert.equal(restored.get('bad-layout'), 'toubou');
  const corrupt = createVisualLyricLayoutSelection({ getItem: () => '{not-json', setItem: () => {} });
  assert.equal(corrupt.get('broken'), 'toubou');
  const unavailable = createVisualLyricLayoutSelection({
    getItem: () => { throw Error('blocked'); },
    setItem: () => { throw Error('blocked'); },
  });
  unavailable.set('session', 'horizontal');
  assert.equal(unavailable.get('session'), 'horizontal');
});

test('Missing cadence preserves the legacy column fallback; Rail lead keeps a subtler stamp', () => {
  assert.equal(toubouMotionFor('vertical', 1), 'rail');
  assert.equal(toubouMotionFor('vertical', 2), 'rail');
  assert.equal(toubouMotionFor('vertical', 3), 'cascade');
  assert.equal(toubouMotionFor('vertical', 4), 'cascade');
  assert.equal(toubouMotionFor('horizontal', 1), 'horizontal');
  assert.equal(toubouRailLead(0.03, false), 1.32);
  assert(toubouRailLead(0.21, false) < toubouRailLead(0.03, false));
  assert.equal(toubouRailLead(0.34, false), 1);
  for (const elapsed of [0.01, .10, .20, .30, .40]) {
    const cascade = toubouColumnPose(elapsed, 0, 3, 'cascade', true, 4, false);
    assert.ok(Math.abs((toubouRailLead(elapsed, false) - 1) / .32 - (cascade.scale - 1) / .72) < 1e-9);
  }
  assert.equal(toubouRailLead(0.04, true), 1);
});

test('Rail retains the line reveal and retracting hairline without wiping the letters at exit', () => {
  const downLine = t => toubouColumnPose(t, 10, 13, 'rail', false, 11, false, 'down');
  const upLine = t => toubouColumnPose(t, 10, 13, 'rail', false, 11, false, 'up');
  assert(downLine(10.09).wipe < downLine(10.36).wipe);
  // 细竖线允许略慢于首字出现
  assert.equal(downLine(10.09).rule, 0);
  assert(downLine(10.36).rule > 0);
  assert.equal(downLine(10.36).ruleOrigin, 'top');
  assert.equal(downLine(11).wipe, 1);
  assert.equal(downLine(12.84).wipe,1);
  assert(downLine(12.84).rule < downLine(12.68).rule);
  assert.equal(downLine(12.84).wipeDir, 'down');
  assert.equal(downLine(12.84).ruleOrigin, 'top');
  assert.equal(upLine(12.84).wipeDir, 'up');
  assert.equal(upLine(12.84).ruleOrigin, 'bottom');
  assert.equal(downLine(12.97).wipe, 1);
  assert(downLine(12.97).rule > 0);
  // 细竖线严格滞后于实测文字显现进度（例如已显现 60% 文字时，线长必小于 60%）
  const slowWrite = toubouColumnPose(10.7, 10, 14, 'rail', true, 11, false, 'down', 2.2, 0.6);
  assert(slowWrite.rule > 0 && slowWrite.rule < 0.55);
  assert.equal(slowWrite.shiftY, 0);
  assert(toubouRailGroupOffset(10.7, 10, 14, 80, 540, false) < 0);
  assert.deepEqual(downLine(10.36), downLine(10.36));
  assert.equal(toubouColumnPose(10.09, 10, 13, 'rail', true, 11, false).wipe, 1);
});

test('Rail exit shares the Cascade block order, fades in place, and is deterministic on back-seek', () => {
  const current = t => toubouRailGlyphFade(t, 13, 12, 14, false);
  assert.equal(current(12.57),undefined);
  assert.equal(toubouRailGlyphFade(12.72,13,12,14,true),undefined);
  const first = current(12.67), middle = current(12.78), last = current(12.99);
  const cascadeFirst = toubouCascadeGlyphMask(12.60,13,12,14,false);
  assert(cascadeFirst.every((visible, i) => visible || first[i] < 1));
  assert(first.some(v=>v>0 && v<1) && first.some(v=>v===1));
  assert(middle.every((value,i)=>value<=first[i]) && last.every((value,i)=>value<=middle[i]));
  assert(current(13).every(v=>v===0));
  assert.deepEqual(current(12.78),middle);
  assert.equal(current(12.10),undefined);
});

test('Cascade finishes in-place glyph overlap first (shiftX=0), then glides rightward after settling', () => {
  const old = toubouColumnPose(21.02, 20, 25, 'cascade', true, 8, false);
  const hold = toubouColumnPose(21.08, 21, 25, 'cascade', true, 8, false);
  const mid = toubouColumnPose(21.22, 21, 25, 'cascade', true, 8, false);
  const postEarly = toubouColumnPose(22.0, 21, 25, 'cascade', true, 8, false);
  const postLate = toubouColumnPose(24.0, 21, 25, 'cascade', true, 8, false);
  assert.equal(old.scale, 1);
  assert.equal(old.tracking, 0.12);
  assert.equal(old.rule, 0);
  // 入场加载期间保持原位不平移
  assert(hold.opacity > 0.9 && hold.scale > 1.70 && hold.shiftX === 0 && hold.rule === 0);
  assert(mid.scale < hold.scale && mid.scale > 1 && mid.shiftX === 0);
  assert.equal(hold.wipe, 1);
  // 加载完成后所有列按相同恒定匀速平行向右平移，后入场的列绝不追尾越位
  assert.equal(postEarly.scale, 1);
  assert(postEarly.shiftX > 0);
  assert(postLate.shiftX > postEarly.shiftX);
  assert.equal(postLate.shiftY, 0);
  // 8fps 胶片抽帧步进：同一帧步内位移保持一致，跨步后按相同匀速推进不越位
  const stepA = toubouColumnPose(22.02, 21, 25, 'cascade', true, 8, false).shiftX;
  const stepB = toubouColumnPose(22.05, 21, 25, 'cascade', true, 8, false).shiftX;
  assert.equal(stepA, stepB);
  const col0At23 = toubouColumnPose(23.0, 20, 25, 'cascade', true, 8, false).shiftX;
  const col1At23 = toubouColumnPose(23.0, 21.5, 25, 'cascade', true, 8, false).shiftX;
  const col0At24 = toubouColumnPose(24.0, 20, 25, 'cascade', true, 8, false).shiftX;
  const col1At24 = toubouColumnPose(24.0, 21.5, 25, 'cascade', true, 8, false).shiftX;
  assert(Math.abs((col0At24 - col0At23) - (col1At24 - col1At23)) < 1e-6);
  assert(col0At24 > col1At24);

  // 退场按字自下而上逐字抽走消失（不切半字）
  assert.equal(toubouCascadeVisibleGlyphs(24.0, 25, 6, false), 6);
  const midExit = toubouCascadeVisibleGlyphs(24.8, 25, 6, false);
  assert(midExit > 0 && midExit < 6);
  assert.equal(toubouCascadeVisibleGlyphs(25.0, 25, 6, false), 0);
  assert.deepEqual(
    toubouColumnPose(21.08, 21, 25, 'cascade', true, 8, true),
    { opacity: 1, scale: 1, wipe: 1, wipeDir: 'down', rule: 0, ruleOrigin: 'top', tracking: 0.12, shiftX: 0, shiftY: 0 },
  );

  // 先走到最右边的列提前开始退场，不等整段歌词结束；退场按随机块抽走
  assert(toubouCascadeColumnEnd(20, 28, 4) < 28);
  const mask = toubouCascadeGlyphMask(24.78, 25, 8, 5, false);
  assert(mask.some(Boolean) && mask.some(v => !v));
});

test('Cadence-aware classification keeps slow 3-column dialogue on rail and routes rapid imagery lists to cascade', () => {
  const mk = (start, end, text) => ({ start, end, text, glyphs: [...text].map(t => ({ text: t })), timed: false });
  const slowDialogue = [
    mk(10, 12.6, 'ねえ、'),
    mk(12.7, 15.6, 'こんな生活は'),
    mk(15.7, 18.6, 'ごめんだ'),
  ];
  assert.equal(toubouClassifyMotion(slowDialogue, 3, 'vertical'), 'rail');

  const rapidImagery = [
    mk(20, 21.2, '温い夜、'),
    mk(21.3, 22.6, '誘蛾灯の日暮、'),
    mk(22.7, 23.8, '鼻歌、'),
    mk(23.9, 25.4, '軒先の風鈴、'),
  ];
  assert.equal(toubouClassifyMotion(rapidImagery, 4, 'vertical'), 'cascade');
});

test('Rail stays completely still while cascade keeps subtle luminance breath without stuttery slow drift', () => {
  const railDrift = toubouFilmDrift(12.5, 10, 14, 'rail', false);
  assert.deepEqual(railDrift, { driftX: 0, driftY: 0, flicker: 1 });

  const c1 = toubouFilmDrift(11.0, 10, 16, 'cascade', false);
  assert.deepEqual(c1, toubouFilmDrift(11.0, 10, 16, 'cascade', false));
  assert.equal(c1.driftX, 0);
  assert.equal(c1.driftY, 0);
  assert(c1.flicker >= 0.985 && c1.flicker <= 1);
  assert.deepEqual(toubouFilmDrift(11.5, 10, 14, 'cascade', true), { driftX: 0, driftY: 0, flicker: 1 });
});

test('Untimed LRC columns stagger musically in both 2-column rail and multi-column cascade', () => {
  const r0 = toubouColumnSchedule(10, 14, 0, 2, 'rail');
  const r1 = toubouColumnSchedule(10, 14, 1, 2, 'rail');
  assert.equal(r0.start, 10);
  assert(r1.start > 11 && r1.start < 13);
  assert(r0.writeDuration > 1 && r1.writeDuration > 1);

  const c0 = toubouColumnSchedule(20, 24, 0, 4, 'cascade');
  const c1 = toubouColumnSchedule(20, 24, 1, 4, 'cascade');
  const c3 = toubouColumnSchedule(20, 24, 3, 4, 'cascade');
  assert.equal(c0.start, 20);
  assert(c1.start - c0.start >= 0.4);
  assert(c3.start > c1.start && c3.start < 24);
});

test('Stage composition alternates across shots while keeping cascade off-center', () => {
  const cues = [
    { start: 0, end: 3 },
    { start: 3.1, end: 6 },
    { start: 8.5, end: 11 }, // >= 1.2s gap -> next shot
    { start: 11.2, end: 14 },
    { start: 16.5, end: 19 }, // >= 1.2s gap -> next shot
  ];
  assert.equal(toubouStageFor(cues, 0, 'rail'), 'center');
  assert.equal(toubouStageFor(cues, 1, 'rail'), 'center');
  assert.equal(toubouStageFor(cues, 2, 'rail'), 'left');
  assert.equal(toubouStageFor(cues, 4, 'rail'), 'right');
  assert.notEqual(toubouStageFor(cues, 0, 'cascade'), 'center');
});

test('Custom min/max pixel font bounds support both fixed size and deterministic random ranges', () => {
  assert.deepEqual(normalizeToubouFontBounds(48, 24), { minPx: 24, maxPx: 48 });
  assert.deepEqual(normalizeToubouFontBounds(4, 999), { minPx: 14, maxPx: 68 });
  assert.equal(toubouFontPx([7], { minPx: 32, maxPx: 32 }, 0), 32);
  assert.equal(toubouFontPx([7], { minPx: 32, maxPx: 32 }, 4), 32);
  const picks = [...Array(8)].map((_, i) => toubouFontPx([7], { minPx: 20, maxPx: 46 }, i));
  assert(picks.every(px => px >= 20 && px <= 46));
  assert(new Set(picks).size > 3);
  assert.equal(toubouFontPx([7], { minPx: 20, maxPx: 46 }, 3), picks[3]);
  // Stage-aware fit cap prevents oversized maxPx from overflowing a compact viewport
  const capped = toubouFontPx([12], { minPx: 60, maxPx: 68 }, 0, { width: 960, height: 540 });
  assert(capped <= Math.floor((540 * 0.70) / (12 * 1.18)));
});

test('Randomized font scale stays within the user-selected range and caps very long lines safely', () => {
  assert.equal(toubouFontScale([6], 'fixed', 0), 1);
  assert.equal(toubouFontScale([6], 'fixed', 5), 1);
  const editorial = [...Array(8)].map((_, i) => toubouFontScale([7], 'editorial', i));
  assert(editorial.every(s => s >= 0.88 && s <= 1.48));
  assert(new Set(editorial).size > 3);
  assert.equal(toubouFontScale([7], 'editorial', 2), editorial[2]);
  const dramatic = [...Array(8)].map((_, i) => toubouFontScale([6], 'dramatic', i));
  assert(dramatic.some(s => s > 1.45));
  assert(toubouFontScale([18], 'dramatic', 1) <= 0.92);
});

test('Multi-line LRC cues group into 2-column rail pairs and 3-4 column cascade stanzas', () => {
  const mk = (start, end, text) => ({ start, end, text, glyphs: [...text].map(t => ({ text: t })), timed: false });
  const cues = [
    mk(10, 12.2, '夜が近付くまで'),
    mk(12.3, 14.8, '今日は歩いてみようよ'),
    mk(18.0, 19.2, '温い夜、'),
    mk(19.3, 20.6, '誘蛾灯の日暮、'),
    mk(20.7, 21.8, '鼻歌、'),
    mk(21.9, 23.4, '軒先の風鈴、'),
  ];
  const stanzas = toubouGroupCues(cues, 14);
  assert.equal(stanzas.length, 2);
  assert.equal(stanzas[0].forcedMotion, 'rail');
  assert.equal(stanzas[0].cues.length, 2);
  assert.equal(stanzas[1].forcedMotion, 'cascade');
  assert.equal(stanzas[1].cues.length, 4);
  assert.equal(toubouStanzaAt(stanzas, 13.0), stanzas[0]);
  assert.equal(toubouStanzaAt(stanzas, 21.0), stanzas[1]);
  assert.equal(toubouStanzaAt(stanzas, 16.0), undefined);
});

test('Title card shows centered during intro, defers to first interlude when singing starts immediately, or uses subtle footer', () => {
  assert.equal(cleanToubouTitle('ヨルシカ - 逃亡.flac'), '逃亡');
  assert.equal(cleanToubouTitle('Yorushika - 藍二乗'), '藍二乗');

  // Leading LRC credit lines (作词/作曲/编曲) must NOT fool intro detection
  const creditIntroWin = toubouTitleWindow([
    { start: 0, end: 1.5, text: '作词 : n-buna' },
    { start: 1.5, end: 3.0, text: '作曲 : n-buna' },
    { start: 15.0, end: 18.0, text: '夏の匂いがしてた' },
  ]);
  assert.equal(creditIntroWin.mode, 'center');
  assert(creditIntroWin.end <= 4.2);

  // Ample intro -> centered title before first lyric
  const introWin = toubouTitleWindow([{ start: 15, end: 18 }]);
  assert.equal(introWin.mode, 'center');
  assert(introWin.end <= 4.2);
  assert.equal(toubouTitleOpacity(0.1, introWin, false), 0);
  assert.equal(toubouTitleOpacity(0.26, introWin, false), 1);
  assert.equal(toubouTitleOpacity(2.0, introWin, false), 1);
  assert.equal(toubouTitleOpacity(4.5, introWin, false), 0);

  // Immediate vocal + interlude -> defers centered title to first >= 3.8s interlude
  const interludeWin = toubouTitleWindow([
    { start: 0.5, end: 4.0 },
    { start: 10.0, end: 13.0 },
  ]);
  assert.equal(interludeWin.mode, 'center');
  assert(interludeWin.start > 4.0 && interludeWin.end < 10.0);

  // Immediate vocal + no interlude -> subtle bottom watermark
  const footerWin = toubouTitleWindow([
    { start: 0.4, end: 3.5 },
    { start: 4.0, end: 7.5 },
  ]);
  assert.equal(footerWin.mode, 'subtle-footer');
  assert(toubouTitleOpacity(1.4, footerWin, false) > 0.5 && toubouTitleOpacity(1.4, footerWin, false) <= 0.72);
});

test('Elapsed visual character delay never precedes the genuine word', () => {
  const accents = [...Array(7)].map((_x, i) => toubouGlyphDelay(i, 7, 1.2));
  assert.equal(accents[0], 0);
  assert(accents.every((v, i) => i === 0 || v > accents[i - 1]));
  assert(accents.at(-1) <= 0.16);
  assert(toubouGlyphDelay(6, 7, 0.05) < 0.025);
});

test('Toubou reveals atomic graphemes in order, even with a short cue', () => {
  const glyphs = ['春', ' ', '🌾', 'の', '風'].map(text => ({ text }));
  const starts = toubouGlyphStarts(glyphs, 10, 10.2);
  assert.equal(starts[0], 10);
  assert.equal(starts[1], 10);
  assert(starts[2] > starts[1] && starts[3] > starts[2] && starts[4] > starts[3]);
  assert(starts[4] < 10.17);
});

test('a shared word anchor gets a visual stagger that never overruns the next real word', () => {
  const glyphs = [{text:'春',at:3}, {text:'風',at:3}, {text:'が',at:3.03}, {text:'吹',at:3.5}, {text:'く',at:3.5}];
  const starts = toubouGlyphStarts(glyphs, 3, 4);
  assert.equal(starts[0], 3);
  assert(starts[1] > 3 && starts[1] < 3.03);
  assert.equal(starts[2], 3.03);
  assert.equal(starts[3], 3.5);
  assert(starts[4] > 3.5 && starts[4] < 4);
});

test('Rail follows shared glyph cues without running ahead between authentic words', () => {
  const starts = [1, 1.06, 1.12, 2.3, 2.36];
  const trace = Array.from({length:1360}, (_, i) => toubouRailGlyphProgress(1 + i / 1000, starts, 2.8).coverage);
  assert(trace.every((value, i) => i === 0 || value >= trace[i-1]));
  assert(trace.some((value, i) => i > 0 && (value-trace[i-1]) > 0 && (value-trace[i-1]) < .004));
  assert.equal(trace[1000], .6); // holds at the third glyph through a long gap
  const read = time => toubouRailGlyphProgress(time, starts, 2.8);
  const paused = read(2.33);
  assert.equal(paused.coverage, read(2.33).coverage);
  assert(read(2.36).coverage < .8); // the previous ink slot is still settling
  assert(read(2.452).coverage > .95);
  assert.equal(read(2.465).coverage, 1);
  assert.equal(read(2.33).coverage, paused.coverage); // backward seek
});

test('Rail completes within the real cue, before exit, even on a short final word', () => {
  const starts = [1, 1.02, 1.024];
  const read = time => toubouRailGlyphProgress(time, starts, 1.037);
  assert.equal(read(1.036).completeAt, 1.037);
  assert.equal(read(1.037).coverage, 1);
  assert(read(1.030).coverage < 1);
  const pose = time => toubouColumnPose(time, 1, 1.05, 'rail', true, 3, false, 'down', .56, undefined, read(time));
  assert.equal(pose(1.037).rule, 1);
  assert(pose(1.045).rule < 1);
  assert.equal(pose(1.05).rule, 0);
});

test('Lyric bounds and per-song title size/color are independent', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(toubouTitleScale({minPx:22,maxPx:40}), 1);
  assert(toubouTitleScale({minPx:40,maxPx:52}) > 1);
  assert(toubouTitleScale({minPx:18,maxPx:22}) < 1);
  const colors = createToubouTitleColorSelection(storage);
  colors.set('song-a', '#A1B2C3');
  colors.setSize('song-a', 101);
  colors.setSize('song-b', 180);
  colors.set('song-b', 'red');
  const restored = createToubouTitleColorSelection(storage);
  assert.equal(restored.get('song-a'), '#a1b2c3');
  assert.equal(restored.get('song-b'), DEFAULT_TOUBOU_TITLE_COLOR);
  assert.equal(restored.getSize('song-a'), 101);
  assert.equal(restored.getSize('song-b'), 132);
  assert.equal(restored.getSize('song-c'), DEFAULT_TOUBOU_TITLE_SIZE);
  assert.equal(normalizeToubouTitleSize(-10), 24);
  assert.equal(normalizeToubouTitleSize(NaN), DEFAULT_TOUBOU_TITLE_SIZE);
  restored.set('song-a', DEFAULT_TOUBOU_TITLE_COLOR);
  assert.equal(createToubouTitleColorSelection(storage).getExplicit('song-a'), DEFAULT_TOUBOU_TITLE_COLOR);
  restored.reset('song-a');
  assert.equal(createToubouTitleColorSelection(storage).getExplicit('song-a'), undefined);
  assert.equal(createToubouTitleColorSelection(storage).getSize('song-a'), 101);
});

test('title auto ink flips on bright clouds, not dark scenes, and ignores transparent samples', () => {
  assert.equal(toubouAutoTitleColor([241, 245, 250, 255]), DARK_TOUBOU_TITLE_COLOR);
  assert.equal(toubouAutoTitleColor([33, 36, 42, 255]), DEFAULT_TOUBOU_TITLE_COLOR);
  assert.equal(toubouAutoTitleColor([255, 255, 255, 0]), DEFAULT_TOUBOU_TITLE_COLOR);
  // Brightness inside the hysteresis band does not flip a previous ink.
  assert.equal(toubouAutoTitleColor([140, 140, 140, 255], DARK_TOUBOU_TITLE_COLOR), DARK_TOUBOU_TITLE_COLOR);
  assert.equal(toubouAutoTitleColor([140, 140, 140, 255], DEFAULT_TOUBOU_TITLE_COLOR), DEFAULT_TOUBOU_TITLE_COLOR);
});

test('intrinsic Toubou fit never shrinks a title as the requested size rises', () => {
  for (const [mode, width, height, wrapLimit] of [
    ['center', 515, 255, 34.35],
    ['title-only', 590, 340, 34.137],
    ['subtle-footer', 720, 410, 26.92],
  ]) {
    const g = toubouTitleGeometry(mode, width, height);
    const cap = toubouIntrinsicTitleFit(g.minPx, g.maxPx, px => px <= wrapLimit);
    assert(cap !== null && cap <= wrapLimit);
    const display = Array.from({length:109}, (_, i) => toubouRenderedTitleSize(g.basePx, g.minPx, cap, 24+i));
    assert(display.every((p, i) => !i || p.px >= display[i-1].px));
    assert(display.at(-1).limited);
    assert.equal(display.at(-1).px, display.at(-2).px);
  }
});

test('intrinsic title fit reports unreadable overflow without ever pushing text under the floor', () => {
  const g = toubouTitleGeometry('title-only', 250, 135);
  assert.equal(toubouIntrinsicTitleFit(g.minPx, g.maxPx, px => px < 10), null);
  assert.equal(toubouRenderedTitleSize(g.basePx, g.minPx, g.minPx, 132).px, 18);
  const large = toubouTitleGeometry('title-only', 1000, 540);
  const cap = toubouIntrinsicTitleFit(large.minPx, large.maxPx, () => true);
  assert.equal(cap, large.maxPx);
  assert(toubouRenderedTitleSize(large.basePx, large.minPx, cap, 132).px
       > toubouRenderedTitleSize(large.basePx, large.minPx, cap, 68).px);
});

test('Rail shares smooth entrance, held post-lyric ascent, and stops only at the picture edge', () => {
  const move = (now, reduced = false) => toubouRailGroupOffset(now, .1, .5, 60, 540, reduced);
  assert(move(.42) > move(.49), 'entrance moves continuously while letters enter');
  assert.equal(move(.5), move(.61), 'first post-lyric frame holds');
  assert(move(.64) < move(.61));
  assert.equal(move(.64), move(.72), 'next frame holds until the 8Hz clock advances');
  assert(move(2.1) < move(1.8) && move(1.8) < move(1.0));
  assert(Math.abs(move(.49) - (.1 - .49) * 1.62) < 1e-10);
  assert(move(5) < move(2.1) && move(5) > -60);
  assert.equal(move(39), -60);
  assert.equal(move(45), -60);
  assert.equal(move(.64, true), 0);
});

test('Rail line retraction and fades progress in held frames without interrupting entry', () => {
  const starts = [.1, .2, .5];
  const pose = now => toubouColumnPose(now, .1, 1.6, 'rail', true, 3, false,
    'down', .56, undefined, toubouRailGlyphProgress(now, starts, 1.55));
  assert.equal(pose(.604).rule, 1);
  assert.equal(pose(1.39).rule, pose(1.40).rule);
  assert(pose(1.45).rule < pose(1.39).rule);
  assert.equal(pose(1.45).rule, pose(1.46).rule);
  assert(pose(1.53).rule < pose(1.46).rule);
  assert.equal(pose(1.6).rule, 0);
  const fade = now => toubouRailGlyphFade(now, 1.6, 8, 17, false, .604);
  assert.deepEqual(fade(1.30), fade(1.32));
  assert.notDeepEqual(fade(1.42), fade(1.32));
  assert.deepEqual(fade(1.44), fade(1.45));
  assert.deepEqual(fade(1.6), Array(8).fill(0));
});

test('Rail accepts three adjacent uncut lyric cues beyond the old total-length limits, never four', () => {
  const mk = (start, end, text) => ({start, end, text, glyphs:[...text].map(text=>({text})), timed:false});
  const cues = [
    mk(10, 12.5, '夕暮れに波が光る'),
    mk(12.5, 15, '夏草を風が渡る'),
    mk(15, 17.8, '雨上がりの帰り道'),
    mk(17.8, 20.3, '足もとに花が咲く'),
  ];
  const stanzas=toubouGroupCues(cues, 11);
  assert.deepEqual(stanzas.map(s=>s.cues.length), [3,1]);
  assert.equal(stanzas[0].forcedMotion, 'rail');
  assert(stanzas[0].cues.reduce((n,c)=>n+c.glyphs.length, 0)>18);
  assert(stanzas[0].end-stanzas[0].start>7.5);
  assert.deepEqual(stanzas.flatMap(s=>s.cues), cues);
  assert.equal(toubouStanzaAt(stanzas, 15), stanzas[0]);
  assert.equal(toubouStanzaAt(stanzas,17.8),stanzas[1]);
});

test('Rail still respects a hard lyric pause; the fast Cascade run is unchanged', () => {
  const mk = (start, end, text) => ({start, end, text, glyphs:[...text].map(text=>({text})), timed:false});
  const slowBeforePause = [
    mk(10, 12.5, '夕暮れに波が光る'),
    mk(12.5, 14.7, '夏草を風が渡る'),
    mk(15.6, 17.8, '雨上がりの帰り道'),
  ];
  const grouped=toubouGroupCues(slowBeforePause, 11);
  assert.deepEqual(grouped.map(s=>s.cues.length), [2,1]);
  assert.equal(toubouStanzaAt(grouped, 15), undefined);
  const fast = ['春の風','夏の雨','秋の音','冬の影'].map((text,i)=>mk(20+i,21+i,text));
  const cascade=toubouGroupCues(fast, 11);
  assert.equal(cascade.length,1);
  assert.equal(cascade[0].forcedMotion,'cascade');
  assert.deepEqual(cascade[0].cues,fast);
});

test('Short one- and two-column cues can stamp; held phrases, pause boundaries and horizontal remain intact', () => {
  const mk = (start, end, text) => ({start, end, text, glyphs:[...text].map(text=>({text})), timed:false});
  const one = mk(0, 1.3, '温い夜');
  const two = mk(1.4, 2.8, '窓の灯り');
  const held = mk(4, 7.4, '風が止む');
  const reply = mk(7.5, 8.5, '影が揺れる');
  const stanzas = toubouGroupCues([one, two, held, reply], 12);
  assert.deepEqual(stanzas.map(s=>s.forcedMotion), ['cascade', 'rail']);
  assert.equal(toubouStanzaAt(stanzas, 3.25), undefined);
  assert.deepEqual(stanzas.flatMap(s=>s.cues), [one, two, held, reply]);
  assert.equal(toubouClassifyMotion([one], 1), 'cascade');
  assert.equal(toubouClassifyMotion([held], 1), 'rail');
  assert.equal(toubouClassifyMotion([mk(0, 1.4, 'ねえ')], 1), 'rail');
  assert.equal(toubouClassifyMotion([one, two], 2, 'horizontal'), 'horizontal');
});
test('Cascade supports flowing long lyrics while slow long phrases keep the rail', () => {
  const text = '夜明けの窓辺から見えた夏の光をずっと覚えている';
  const glyphs = [...text].map(text=>({text}));
  const phrase = { start: 10, end: 16.3, text, glyphs };
  assert.equal(toubouClassifyMotion([phrase], 2), 'cascade');
  assert.equal(toubouClassifyMotion([{...phrase,end:20.5}], 2), 'rail');
  assert.equal(toubouClassifyMotion([phrase], 1, 'horizontal'), 'horizontal');
});

test('Cascade holds every revealed block after the last glyph, then exits without blanking early', () => {
  const mask = (t,end,last,count=8) => toubouCascadeGlyphMask(t,end,count,4,false,last);
  assert(mask(1.33,1.45,1.17).every(Boolean));
  assert(mask(1.38,1.45,1.17).every(Boolean));
  assert(mask(1.42,1.45,1.17).some(v=>!v));
  assert(mask(1.449,1.45,1.17).some(Boolean));
  assert(mask(1.45,1.45,1.17).every(v=>!v));
  assert(mask(3.985,4,3.92).every(Boolean)); // real word cue near cut: no skipped final glyph
  assert.deepEqual(mask(.29,.3,.02,1),[true]); // only one block survives to the cut
});

test('Cascade long phrases keep stepped glyph cuts in reveal-column order without bleeding into the next cue', () => {
  const exits=toubouOrderedCascadeExit([11,13,17.9],18,20);
  assert(exits[0].start < exits[1].start && exits[1].start < exits[2].start);
  assert(exits[0].end < exits[1].end && exits[1].end < exits[2].end);
  const mask = (now,i) => toubouCascadeGlyphMask(now,exits[i].end,8,4,false,[11,13,17.9][i],exits[i].start);
  const early=mask(17.2,0);
  assert(early.some(Boolean) && early.some(v=>!v));
  assert(mask(17.2,1).every(Boolean));
  assert(mask(18.17,2).every(Boolean));
  const late=mask(18.45,2);
  assert(late.some(Boolean) && late.some(v=>!v));
  assert(mask(18.65,2).every(v=>!v));
  const tight=toubouOrderedCascadeExit([17.65,17.8,17.98],18,18);
  assert(tight.every((e,i)=>e.end<=18 && e.end>[17.65,17.8,17.98][i]));
  assert(toubouCascadeGlyphMask(18,tight[2].end,8,4,false,17.98,tight[2].start).every(v=>!v));
});
