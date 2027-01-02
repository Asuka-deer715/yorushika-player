import test from 'node:test';
import assert from 'node:assert/strict';

test('歌词分享卡片集成：双语歌词片段提取、日文振假名解析与 OKLCH 对比度配色正常可用', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { parseLyrics } = await import('../dist/browser/desktop/lyrics/card-generator/lyrics.js');
  const { rubySegments } = await import('../dist/browser/desktop/lyrics/card-generator/ruby.js');
  const { cardPalette } = await import('../dist/browser/desktop/lyrics/card-generator/color.js');

  // 1. 从播放器结构化双语歌词提取当前播放时刻附近的交替双语片段并自动聚焦当前句
  const sampleLyrics = {
    offset: 0,
    tracks: {
      original: [
        { time: 10, text: '高架橋を抜けたら' },
        { time: 16, text: '雲の隙間に青が覗いた' },
        { time: 22, text: '最近どうも暑いから' },
        { time: 28, text: 'ただ風が吹くのを待ってた' },
        { time: 34, text: '木陰に座る' },
        { time: 40, text: '何か頬に付いている' },
        { time: 46, text: '見上げれば頭上に咲いて散る' },
      ],
      translation: [
        { time: 10, text: '穿过高架桥之后' },
        { time: 16, text: '云隙间露出一抹湛蓝' },
        { time: 22, text: '最近总觉得有些闷热' },
        { time: 28, text: '只是静静等待着风吹来' },
        { time: 34, text: '坐在树荫下' },
        { time: 40, text: '有什么落在了脸颊上' },
        { time: 46, text: '抬头望去 头顶正盛放又飘散' },
      ],
      romaji: [],
    },
  };

  const excerpt = buildInitialCardLyrics(sampleLyrics, 29, false);
  assert.equal(excerpt.parseMode, 'bilingual');
  assert.equal(excerpt.focusIndex, 1);
  const parsedGroups = parseLyrics(excerpt.text, excerpt.parseMode);
  assert.equal(parsedGroups.length, 5);
  assert.equal(parsedGroups[1].o, 'ただ風が吹くのを待ってた');
  assert.equal(parsedGroups[1].t, '只是静静等待着风吹来');

  // 2. 日文振假名注音语法（漢字《かんじ》与 {八月|はちがつ}）正常分段且不误伤中文书名号
  const ruby = rubySegments('春泥棒《はるどろぼう》と{八月|はちがつ}の《晴天》', true);
  const annotated = ruby.filter(seg => seg.r !== undefined);
  assert.equal(annotated.length, 2);
  assert.deepEqual(
    annotated.map(seg => [seg.b, seg.r]),
    [
      ['春泥棒', 'はるどろぼう'],
      ['八月', 'はちがつ'],
    ]
  );

  // 3. 封面种子色生成四套卡片风格配色均有效输出 HEX
  for (const style of ['content', 'tonal', 'vibrant', 'mono']) {
    const pal = cardPalette({ seed: '#F1657E', accent: '#5DAEE6', style, mode: 'auto', meanL: 0.45 });
    assert.match(pal.bg, /^#[0-9A-F]{6}$/);
    assert.match(pal.on, /^#[0-9A-F]{6}$/);
    assert.match(pal.accent, /^#[0-9A-F]{6}$/);
  }
});

const timedCardFixture = (original, translation, offset = 0) => ({
  offset,
  tracks: { original, translation, romaji: [] },
});

const cardLine = (time, text, baseTime) => ({
  time, text, ...(baseTime === undefined ? {} : { baseTime }),
});

test('歌词卡片：片段和整首均对齐存在 80ms 偏差的译文，并保留当前句', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { groupsOf } = await import('../dist/browser/desktop/lyrics/card-generator/render/index.js');
  const original = Array.from({ length: 7 }, (_, i) => cardLine(10 + 6 * i, `Original ${i + 1}`));
  const translation = original.map((row, i) => cardLine(row.time + 0.08, `译文 ${i + 1}`));
  const fixture = timedCardFixture(original, translation, 1000);
  const expected = original.map((row, i) => ({ o: row.text, t: translation[i].text }));
  for (const fullSong of [false, true]) {
    const extracted = buildInitialCardLyrics(fixture, 29.5, fullSong);
    assert.equal(extracted.parseMode, 'bilingual');
    assert.equal(extracted.focusIndex, fullSong ? 3 : 1);
    assert.deepEqual(groupsOf({ lyrics: extracted.text, parseMode: extracted.parseMode }),
      fullSong ? expected : expected.slice(2, 7));
  }
});

test('歌词卡片：缺译文的首句、中间句、末句不会导致错行，未匹配译文不会混入', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { groupsOf } = await import('../dist/browser/desktop/lyrics/card-generator/render/index.js');
  const original = [10, 20, 30, 40, 50].map((time, i) => cardLine(time, `Original ${i + 1}`));
  const translation = [cardLine(20.08, '第二句'), cardLine(40.08, '第四句'), cardLine(99, '不应该出现')];
  const expected = [
    { o: 'Original 1', t: '' }, { o: 'Original 2', t: '第二句' },
    { o: 'Original 3', t: '' }, { o: 'Original 4', t: '第四句' },
    { o: 'Original 5', t: '' },
  ];
  for (const fullSong of [false, true]) {
    const extracted = buildInitialCardLyrics(timedCardFixture(original, translation), 31, fullSong);
    assert.equal(extracted.parseMode, 'blocks');
    assert.equal(extracted.focusIndex, 2);
    assert.deepEqual(groupsOf({ lyrics: extracted.text, parseMode: extracted.parseMode }), expected);
  }
});

test('歌词卡片：源时间匹配、歧义译文不猜测，多个译文保持在同一组', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { groupsOf } = await import('../dist/browser/desktop/lyrics/card-generator/render/index.js');
  const original = [cardLine(10.5, 'Original A', 10), cardLine(20, 'Original B'), cardLine(20.4, 'Original C')];
  const translation = [cardLine(10.08, '甲'), cardLine(10.08, '乙'), cardLine(20.2, '歧义')];
  const extracted = buildInitialCardLyrics(timedCardFixture(original, translation), 10.6, true);
  assert.equal(extracted.focusIndex, 0);
  assert.deepEqual(groupsOf({ lyrics: extracted.text, parseMode: extracted.parseMode }), [
    { o: 'Original A', t: '甲 乙' }, { o: 'Original B', t: '' }, { o: 'Original C', t: '' },
  ]);
});

test('歌词卡片：无匹配译文时仍为单语，纯文本双语保持原有行为', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { groupsOf } = await import('../dist/browser/desktop/lyrics/card-generator/render/index.js');
  const timed = timedCardFixture([cardLine(10, 'Original A'), cardLine(20, 'Original B')], [cardLine(100, '离群译文')]);
  const single = buildInitialCardLyrics(timed, undefined, true);
  assert.equal(single.parseMode, 'single');
  assert.deepEqual(groupsOf({ lyrics: single.text, parseMode: single.parseMode }), [
    { o: 'Original A', t: '' }, { o: 'Original B', t: '' },
  ]);
  const plain = timedCardFixture([cardLine(null, 'Original A'), cardLine(null, 'Original B')], [cardLine(null, '甲'), cardLine(null, '乙')]);
  const bilingual = buildInitialCardLyrics(plain, undefined, true);
  assert.equal(bilingual.parseMode, 'bilingual');
  assert.deepEqual(groupsOf({ lyrics: bilingual.text, parseMode: bilingual.parseMode }), [
    { o: 'Original A', t: '甲' }, { o: 'Original B', t: '乙' },
  ]);
});

test('歌词卡片：默认经典模板预览与导出采用相同配对，隐藏译文时保留全部原文', async () => {
  const { buildInitialCardLyrics } = await import('../dist/browser/desktop/lyrics/lyric-card-modal.js');
  const { renderCard } = await import('../dist/browser/desktop/lyrics/card-generator/render/index.js');
  const fixture = timedCardFixture([
    cardLine(10, 'Original A'), cardLine(20, 'Original B'), cardLine(30, 'Original C'),
  ], [cardLine(10.08, '甲'), cardLine(30.08, '丙')]);
  const extracted = buildInitialCardLyrics(fixture, 21, true);

  const draw = (showTrans, purpose, scale) => {
    const drawn = [];
    const ctx = {
      setTransform() {}, fillRect() {}, drawImage() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      measureText: text => ({ width: String(text).length * 10 }),
      fillText: text => drawn.push(text),
    };
    const canvas = { width: 540, height: 960, getContext: () => ctx };
    const result = renderCard(canvas, {
      template: 'classic', ratio: 'auto', lyrics: extracted.text, parseMode: extracted.parseMode,
      focus: [extracted.focusIndex], showTrans, watermark: false,
    }, { cover: { source: { width: 1, height: 1 } } }, { purpose, scale });
    assert.deepEqual(result.hits.map(hit => hit.index), [0, 1, 2]);
    return drawn;
  };
  for (const [purpose, scale] of [['preview', 1.5], ['export', 2], ['export', 4]]) {
    assert.deepEqual(draw(true, purpose, scale), ['Original A', '甲', 'Original B', 'Original C', '丙']);
    assert.deepEqual(draw(false, purpose, scale), ['Original A', 'Original B', 'Original C']);
  }
});
