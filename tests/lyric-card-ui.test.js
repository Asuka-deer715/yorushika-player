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
