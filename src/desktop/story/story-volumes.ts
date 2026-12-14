import { interfaceLanguage } from '../localization/i18n.js';
import { atlasText } from './atlas-text.js';
import { books } from './volume-books.js';
import { letters } from './volume-letters.js';
import { records } from './volume-records.js';

// The 18 original accounts are still the keys for interviews, custom notes and v1 saves.
export type StorySourceKey =
  | 'curtain' | 'last-train' | 'moonwalk' | 'summer' | 'encore'
  | 'portrait' | 'animals' | 'second-person'
  | 'prologue'
  | 'meeting'
  | 'amy-departure'
  | 'amy-journey'
  | 'elma-journey'
  | 'echo'
  | 'plagiarism'
  | 'plagiarism-boy'
  | 'creation'
  | 'creation-moon';

type Copy = readonly [zh: string, ja: string, en: string];

export interface Volume {
  readonly id: string;
  readonly sections: readonly {
    readonly key: string;
    readonly source: StorySourceKey;
    readonly tracks: readonly number[];
    readonly cover: number;
    readonly title: Copy;
    readonly text: Copy;
    readonly more: Copy;
  }[];
}

export function storyText([zh, ja, en]: Copy) {
  const locale = interfaceLanguage();
  return locale === 'ja' ? ja : locale === 'en' ? en : atlasText(zh);
}

const first = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const solo = [
  { id: '11', sections: [{
    key: 'curtain', source: 'curtain', tracks: first(14), cover: 9,
    title: ['谢幕之前', '幕が下りる前に', 'Before the curtain falls'],
    more: [
      '唱片到了第九首就唱起谢幕曲，后面却还有五首。往后数四首，剧场又在《劇場愛歌》的歌名里出现。再往后，《透明エレジー》和《ウミユリ海底譚》还会被带到下一张唱片里。',
      '表題曲で幕が下りそうになるのは九曲目。そこからまだ五曲続く。四つ先には、また劇場の名を持つ「劇場愛歌」がある。「透明エレジー」と「ウミユリ海底譚」は次のアルバムにも収められた。',
      'The title track calls for the curtain at track nine. Five songs remain. Four places on, the theatre returns in the title 劇場愛歌. Two other songs, 透明エレジー and ウミユリ海底譚, appear again on the next record.',
    ],
    text: ['《一人きりロックショー》开场，第十四首是《さよならワンダーノイズ》。官网曲目表还列出一首附赠曲，没有写曲名。',
      '「一人きりロックショー」で幕が上がり、14曲目は「さよならワンダーノイズ」。公式の曲目表には、曲名のないボーナストラックがもう一つある。',
      '一人きりロックショー opens the record. After track fourteen, さよならワンダーノイズ, the official list leaves a bonus track unnamed.'],
  }] },
  { id: '10', sections: [{
    key: 'last-train', source: 'last-train', tracks: first(15), cover: 2,
    title: ['末班车上的夏天', '最終電車の夏', 'Summer on the last train'],
    more: [
      'n-buna 在 BARKS 说，动笔时想起的是故乡的夏天。故乡没有海，唱片的舞台却在海边。沿着曲目往下看，第六首用写信时的《拝啓》起笔，隔了五首，第十二首《敬具》才落款。',
      'BARKSでn-bunaが語った出発点は、海のない故郷の夏。思い描いた舞台は海辺の街だった。曲名をたどると、六曲目の「拝啓」から五曲を挟んで、十二曲目でようやく「敬具」と結ばれる。',
      'Speaking to BARKS, n-buna recalled summers in his landlocked hometown. He set the record by the sea. A letter is tucked into the titles. Track six opens with the salutation 拝啓. After five intervening songs, track twelve signs off with 敬具.',
    ],
    text: ['第一首歌已经在说夏天快结束了。第二首是《無人駅》，到第十五首，才听见与专辑同名的《花と水飴、最終電車》。',
      '一曲目から、もうじき夏が終わるという。二曲目は「無人駅」。十五曲目になってようやく、表題曲「花と水飴、最終電車」が聞こえる。',
      'The first song tells us summer is nearly over. 無人駅 comes second. It takes until track fifteen to hear the title song, 花と水飴、最終電車.'],
  }] },
  { id: '9', sections: [{
    key: 'moonwalk', source: 'moonwalk', tracks: first(15), cover: 5,
    title: ['在月亮上行走', '月を歩いている', 'Walking on the moon'],
    // n-buna identifies the same writer in tracks 7, 8 and 11 in SPICE.
    more: [
      '《白ゆき》里，河边长椅上睡着一个黑发的人。n-buna 在 SPICE 访谈里说，这就是《泣いた振りをした》中的童话作家。《落陽》和《白ゆきの独白》原本是同一首曲子。黄昏里站着一个人，到了后半段，听到的是这位作家断断续续的独白。',
      '「白ゆき」で川辺のベンチに眠る黒髪の人は、「泣いた振りをした」の童話作家でもあると、n-bunaはSPICEで明かした。「落陽」と「白ゆきの独白」はもともと一曲。夕暮れに人が立ち、後半になるとその作家がぽつりぽつりと語る。',
      'The dark-haired figure asleep on a riverside bench in 白ゆき is the fairy-tale writer from 泣いた振りをした, n-buna told SPICE. 落陽 and 白ゆきの独白 began as one piece. Someone stands in the dusk. In the second half, the writer speaks, a few words at a time.',
    ],
    text: ['这一张的题目是童话。《モノローグ》和《エピローグ》之间，有《三月と狼少年》《白ゆき》和《かぐや》。',
      'この一枚の題材は童話。「モノローグ」と「エピローグ」の間には、「三月と狼少年」「白ゆき」「かぐや」が並ぶ。',
      'Fairy tales run through this record. 三月と狼少年, 白ゆき and かぐや all fall between モノローグ and エピローグ.'],
  }] },
] as const satisfies readonly Volume[];

// Only 幻燈 has official chapter headings. All smaller divisions are reading guides.
// A shared story joins records, never a shared song or a matching title.
export const series = [
  [solo[0]], [solo[1]], [solo[2]], [records[0]], [records[1]],
  letters, [records[2], records[3]], [books[0]], [books[1]],
] as const;
export type StoryChapterKey = typeof series[number][number]['sections'][number]['key'];
type Section = Volume['sections'][number] & { key: StoryChapterKey; id: string; number: number; total: number };
export const sections: Section[] = [];
const byTrack = new Map<string, StoryChapterKey>();
for (const group of series) {
  for (const volume of group) {
    for (const [index, part] of volume.sections.entries()) {
      sections.push({ ...part, id: volume.id, number: index + 1, total: volume.sections.length });
      for (const track of part.tracks) byTrack.set(volume.id + '/' + track, part.key);
    }
  }
}

export function chapterForTrack(id: string, track: number) {
  return byTrack.get(id + '/' + track);
}
