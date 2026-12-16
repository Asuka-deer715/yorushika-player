/** 《盗作》试作。只从原文借字，不让署名、歌曲头或预览中的首句提前落墨。 */
interface Verse {
  jp: string;
  time: number;
  actual: number;
  charTimes?: number[];
}

const credits = /^(?:作[词詞曲]|[词詞]曲|[词詞]|曲|[编編]曲|歌手|歌名|制作|製作|标题|歌曲|演唱|title|composer|lyricist|artist|music|lyrics|ti|al|ar)(?:者)?(?:\s|[:：/／、・]|$)/iu;
const heading = /^(?:盗作\s*[-—/／]|(?:ヨルシカ|夜鹿|Yorushika)\s*[-—/／]\s*盗作)/iu;

export function borrowedTitleTimes<T extends Verse>(
  name: string, verses: readonly T[], estimate: (verse: T, index: number) => number,
): number[] | null {
  if (!/^(?:(?:ヨルシカ|夜鹿|Yorushika) - )?盗作(?:\.[a-z0-9]+)?$/iu.test(name.trim())) return null;
  const times = [Infinity, Infinity];
  for (const verse of verses) {
    if (credits.test(verse.jp) || heading.test(verse.jp)) continue;
    if (verse.jp === '盗作' && verse.time === 0 && !verse.charTimes) continue;
    const chars = [...verse.jp];
    for (const [slot, glyph] of ['盗', '作'].entries()) {
      const index = chars.indexOf(glyph);
      if (index < 0) continue;
      const start = verse.charTimes?.[index] ?? estimate(verse, index);
      if (Number.isFinite(start)) times[slot] = Math.min(times[slot], Math.max(verse.actual, start));
    }
  }
  return times;
}

/** 两处题字共用一个时间轴。进度回拖时直接还原，不依赖已播过的事件。 */
export function bindBorrowedTitle(pillar: Element, finale: Element, times: number[]) {
  const finalGlyphs = finale.querySelectorAll<HTMLElement>('.inkflow-finale-glyph');
  const glyphs = [...(pillar.textContent ?? '')].map((ch, index) => {
    const glyph = pillar.ownerDocument.createElement('span');
    glyph.textContent = ch;
    glyph.className = 'inkflow-borrowed';
    finalGlyphs[index]?.classList.add('inkflow-borrowed');
    return glyph;
  });
  pillar.replaceChildren(...glyphs);

  const fadeSeconds = 0.6;
  const previous: number[] = [];
  return (now: number, reduced: boolean) => {
    glyphs.forEach((glyph, index) => {
      const start = times[index];
      const t = !Number.isFinite(start) || now < start ? 0
        : reduced ? 1 : Math.min(1, (now - start) / fadeSeconds);
      if (previous[index] === t) return;
      previous[index] = t;
      // 只渐深字心；描边不动。按播放时间缓入缓出，暂停时不再继续落墨。
      const fill = (100 * t * t * (3 - 2 * t)).toFixed(2) + '%';
      glyph.style.setProperty('--inkflow-fill', fill);
      finalGlyphs[index]?.style.setProperty('--inkflow-fill', fill);
    });
  };
}
