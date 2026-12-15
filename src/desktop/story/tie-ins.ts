import { recordTieIns } from './tie-ins-records.js';
import { producerTieIns } from './tie-ins-n.js';
import { singerTieIns } from './tie-ins-s.js';

// A release and its one-based track number identify the recording, even
// for cover songs and remixes. Keep these credits out of playback aliases.
export type TieIn = readonly [zh: string, ja: string, en: string, source: string];
export const tieIns: Record<string, TieIn> = {
  ...recordTieIns, ...producerTieIns, ...singerTieIns,
  'band-雲を抜け風下へ私だけ:1': [
    'TV 动画《薬屋のひとりごと》第 3 季片头曲（OP）',
    'TVアニメ『薬屋のひとりごと』第3期オープニングテーマ',
    'Opening theme for season 3 of The Apothecary Diaries',
    'https://yorushika.com/news/detail/11821',
  ],
  'band-あぶく:1': [
    'TV 动画《LIAR GAME》片头曲（OP）',
    'TVアニメ『LIAR GAME』オープニングテーマ',
    'Opening theme for the TV anime LIAR GAME',
    'https://yorushika.com/news/detail/11771',
  ],
  'band-茜:1': [
    '动画电影《僕の心のヤバイやつ》主题曲',
    '劇場版『僕の心のヤバイやつ』主題歌',
    'Theme song for the animated film The Dangers in My Heart',
    'https://yorushika.com/news/detail/11734',
  ],
  'band-斜陽:1': [
    'TV 动画《僕の心のヤバイやつ》第 1 季片头曲（OP）',
    'TVアニメ『僕の心のヤバイやつ』第1期オープニングテーマ',
    'Opening theme for season 1 of The Dangers in My Heart',
    'https://yorushika.com/news/detail/11520',
  ],
  'band-テレパス:1': [
    'TV 动画《大雪海のカイナ》片头曲（OP）',
    'TVアニメ『大雪海のカイナ』オープニングテーマ',
    'Opening theme for the TV anime Kaina of the Great Snow Sea',
    'https://yorushika.com/news/detail/11432',
  ],
};
