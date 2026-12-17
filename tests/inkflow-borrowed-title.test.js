import test from 'node:test';
import assert from 'node:assert/strict';
import { borrowedTitleTimes, bindBorrowedTitle } from '../dist/browser/desktop/playback/inkflow-borrowed-title.js';

const line = (jp, actual, charTimes) => ({ jp, time: actual, actual, charTimes });
const estimate = (verse, index) => verse.actual + index * 0.5;

test('题字只用于《盗作》本曲，不误触同专辑、同名歌手或其他版本', () => {
  for (const title of ['思想犯', 'ヨルシカ - 昼鳶', '別人 - 盗作', '盗作 (Live)', '盗作集']) {
    assert.equal(borrowedTitleTimes(title, [], estimate), null);
  }
  for (const title of ['盗作', 'ヨルシカ - 盗作.flac', 'Yorushika - 盗作']) {
    assert.deepEqual(borrowedTitleTimes(title, [], estimate), [Infinity, Infinity]);
  }
});

test('不借歌曲头、署名和未唱到的字；只在原文首次唱到时落墨', () => {
  const verses = [
    line('盗作', 0), line('盗作 - ヨルシカ', 0.1), line('ヨルシカ - 盗作', 0.2),
    line('作曲：テスト', 1), line('作詞・作曲：テスト', 2), line('作词 : テスト', 3),
    line('空を盗む', 5, [5.5, 6, 8.25, 9]), line('盗む', 12, [12, 13]),
  ];
  const original = structuredClone(verses);
  assert.deepEqual(borrowedTitleTimes('盗作', verses, () => assert.fail()), [8.25, Infinity]);
  assert.deepEqual(verses, original);
});

test('按字位而非出现顺序归位；缺词轴时仅估算匹配字符，重叠歌词取最早时间', () => {
  const verses = [line('作る', 3), line('星を盗む', 4, [4, 5, 9, 10]), line('月を盗む', 6)];
  assert.deepEqual(borrowedTitleTimes('盗作', verses, estimate), [7, 3]);
});

function titleFixture(times) {
  const glyph = () => ({
    classList: {add(name) { assert.equal(name, 'inkflow-borrowed'); }},
    style: {setProperty(name, value) {
      assert.equal(name, '--inkflow-fill');
      this.fill = parseFloat(value);
    }},
  });
  const pillar = {ownerDocument:{createElement:glyph}, textContent:'盗作', replaceChildren(...nodes) { this.glyphs = nodes; }};
  const final = [glyph(), glyph()];
  const sync = bindBorrowedTitle(pillar, {querySelectorAll: () => final}, times);
  assert.equal(pillar.glyphs.map(x => x.textContent).join(''), '盗作');
  return (now, reduced = false) => {
    sync(now, reduced);
    const fill = nodes => nodes.map(x => x.style.fill);
    assert.deepEqual(fill(pillar.glyphs), fill(final));
    return fill(final);
  };
}

test('竖排和尾声按播放进度渐深，暂停与回拖保留中间色，未唱到的字一直空心', () => {
  const at = titleFixture([5, Infinity]);
  for (const [now, expected] of [
    [0, 0], [4.99, 0], [5, 0], [5.1, 7.41], [5.3, 50], [5.3, 50],
    [5.5, 92.59], [5.6, 100], [600, 100], [5.3, 50], [1, 0], [9, 100], [0, 0],
  ]) assert.deepEqual(at(now), [expected, 0]);
});

test('两个字独立落墨，减少动态效果时仍然只填已唱到的字', () => {
  const at = titleFixture([6, 5.7]);
  assert.deepEqual(at(5.99, true), [0, 100]);
  assert.deepEqual(at(6), [0, 50]);
  assert.deepEqual(at(6.1), [7.41, 74.07]);
  assert.deepEqual(at(6, true), [100, 100]);
  assert.deepEqual(at(2, true), [0, 0]);
});
