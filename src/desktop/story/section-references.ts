import type { StoryChapterKey } from './story-volumes.js';

const writer = { label: 'SPICE', url: 'https://spice.eplus.jp/articles/65707' };
const hometown = { label: 'BARKS', url: 'https://barks.jp/?p=752650' };
const summerTwo = { label: 'Skream! · 2', url: 'https://skream.jp/interview/2017/06/yorushika.php?page=2' };
const summerThree = { label: 'Skream! · 3', url: 'https://skream.jp/interview/2017/06/yorushika.php?page=3' };
const rebirth = { label: 'Fanplus Music · 前世', url: 'https://music.fanplus.co.jp/liveReport/2021011653832584c.html' };
const ghost = { label: '雲と幽霊', url: 'https://yorushika.com/lyrics/detail/5/' };
const encore = { label: '負け犬にアンコールはいらない', url: 'https://yorushika.com/discography/detail/7/' };
const hitchcock = { label: 'ヒッチコック', url: 'https://yorushika.com/lyrics/detail/8/' };
const amy = { label: 'Fanplus Music', url: 'https://music.fanplus.co.jp/special/20190413321e430f7' };
const elma = { label: 'UNIVERSAL MUSIC · エルマ', url: 'https://sp.universal-music.co.jp/yorushika/elma/' };
const amyLetters = { label: 'エイミーの手紙', url: 'https://yorushika.com/feature/moonlight' };
const elmaDiary = { label: 'エルマの日記', url: 'https://yorushika.com/feature/elma' };
const train = { label: '花と水飴、最終電車', url: 'https://yorushika.com/discography/detail/10/' };
const letters = { label: 'Skream! · 2019', url: 'https://skream.jp/interview/2019/04/yorushika.php?page=2' };
const diary = { label: 'Livedoor', url: 'https://news.livedoor.com/article/detail/16994181/' };
const cinra = { label: 'CINRA', url: 'https://www.cinra.net/article/interview-201908-yorushika_nktkk' };
const ontomo = { label: 'ONTOMO', url: 'https://ontomo-mag.com/article/column/yorushika-plagiarism/' };
const theft = { label: 'UNIVERSAL MUSIC · 盗作', url: 'https://sp.universal-music.co.jp/yorushika/tousaku/' };
const creation = { label: 'UNIVERSAL MUSIC · 創作', url: 'https://sp.universal-music.co.jp/yorushika/sousaku/' };
const jwave = { label: 'J-WAVE', url: 'https://news.j-wave.co.jp/2023/04/content-1623.html' };
const lantern = { label: 'Skream! · 幻燈', url: 'https://skream.jp/feature/2023/04/yorushika.php' };
const ototoy = { label: 'OTOTOY · 2', url: 'https://ototoy.jp/feature/2026030402/2' };
const ariake = { label: 'DI:GA ONLINE · 月と猫のダンス', url: 'https://diskgarage.com/digaonline/liverepo/199825' };
const novel = { label: '二人称 · 書簡型小説', url: 'https://yorushika.com/discography/detail/69/' };
const envelopes = { label: 'OTOTOY · 1', url: 'https://ototoy.jp/feature/2026030402/1' };
const apple = { label: 'Apple Music · 二人称', url: 'https://music.apple.com/us/album/second-person/1876728371' };

// Keep the evidence for a particular reading separate from the original chapter interviews.
export const sectionReferences: Record<StoryChapterKey, { label: string; url: string }[]> = {
  curtain: [{ label: 'カーテンコールが止む前に', url: 'https://yorushika.com/discography/detail/11/' }, train],
  'last-train': [hometown, train],
  moonwalk: [writer, { label: '月を歩いている', url: 'https://yorushika.com/discography/detail/9/' }],

  'summer-grass': [summerTwo, summerThree, { label: 'カトレア', url: 'https://yorushika.com/lyrics/detail/1/' }],
  'summer-promise': [
    summerTwo,
    { label: '言って。', url: 'https://yorushika.com/lyrics/detail/2/' },
    { label: 'あの夏に咲け', url: 'https://yorushika.com/lyrics/detail/3/' },
  ],
  summer: [summerTwo, summerThree, { label: '言って。', url: 'https://yorushika.com/lyrics/detail/2/' }, { label: '靴の花火', url: 'https://yorushika.com/lyrics/detail/4/' }, ghost, rebirth],
  'encore-rebirth': [
    encore, theft,
    { label: '爆弾魔', url: 'https://yorushika.com/lyrics/detail/7/' },
    { label: 'Skream! · 前世', url: 'https://skream.jp/feature/2021/05/yorushika.php' },
    rebirth,
  ],
  encore: [hitchcock, ototoy, { label: '準透明少年', url: 'https://yorushika.com/lyrics/detail/9/' }],
  'encore-bus-stop': [
    ghost,
    { label: 'ただ君に晴れ', url: 'https://yorushika.com/lyrics/detail/10/' },
    { label: '冬眠', url: 'https://yorushika.com/lyrics/detail/11/' },
    { label: '負け犬にアンコールはいらない · 歌詞', url: 'https://yorushika.com/lyrics/detail/6/' },
    encore,
  ],

  prologue: [amyLetters, amy, letters, { label: 'だから僕は音楽を辞めた', url: 'https://yorushika.com/discography/detail/6/' }],
  meeting: [amyLetters, elmaDiary, elma, amy],
  'amy-dance': [amyLetters, elma],
  'amy-departure': [amyLetters, elma, amy],
  'amy-journey': [amyLetters, amy],
  'amy-piano': [
    amyLetters,
    { label: 'だから僕は音楽を辞めた', url: 'https://yorushika.com/lyrics/detail/21/' },
    amy, diary,
  ],
  'elma-journey': [elmaDiary, elma],
  'elma-lake': [elmaDiary, elma],
  'elma-church': [elmaDiary, elma, diary],
  echo: [elmaDiary, elma, { label: 'エルマ', url: 'https://yorushika.com/discography/detail/2/' }],
  'elma-nautilus': [elmaDiary, amyLetters, elma, diary, cinra],

  'plagiarism-confession': [theft, ontomo],
  'plagiarism-room': [theft, ontomo, { label: '花人局', url: 'https://yorushika.com/lyrics/detail/36/' }],
  plagiarism: [theft, ontomo, { label: '盗作', url: 'https://yorushika.com/lyrics/detail/37/' }],
  'plagiarism-festival': [
    theft, { label: 'Real Sound', url: 'https://realsound.jp/book/2020/10/post-632969.html' },
    { label: 'ヨルシカ · 盗作', url: 'https://yorushika.com/news/detail/11126' }, { label: '逃亡', url: 'https://yorushika.com/lyrics/detail/39/' }],
  'plagiarism-boy': [theft, ontomo, { label: 'natu · 2020', url: 'https://floblog.info/archives/23' }],
  creation: [creation, { label: '春泥棒', url: 'https://yorushika.com/lyrics/detail/43/' },
    { label: '風を食む', url: 'https://yorushika.com/lyrics/detail/44/' },
    { label: 'NEWS23', url: 'https://yorushika.com/news/detail/11194' }],
  'creation-sounds': [creation, theft],
  'creation-moon': [creation, theft, { label: '嘘月', url: 'https://yorushika.com/lyrics/detail/45/' }, { label: '思想犯', url: 'https://yorushika.com/lyrics/detail/38/' }],

  portrait: [jwave],
  'portrait-wind': [
    jwave,
    { label: '風の又三郎', url: 'https://www.aozora.gr.jp/cards/000081/files/462_15405.html' },
    { label: '又三郎', url: 'https://yorushika.com/lyrics/detail/54/' },
  ],
  'portrait-prince': [
    { label: 'UNIVERSAL MUSIC · 左右盲', url: 'https://sp.universal-music.co.jp/yorushika/left-right_confusion/' },
    { label: 'The Happy Prince', url: 'https://www.gutenberg.org/files/902/902-h/902-h.htm' },
    { label: '左右盲', url: 'https://yorushika.com/lyrics/detail/59/' },
  ],
  animals: [jwave, lantern, ariake],
  'animals-studio': [ariake],
  'animals-lily': [
    { label: '夢十夜', url: 'https://www.aozora.gr.jp/cards/000148/files/799_14972.html' },
    { label: '第一夜', url: 'https://yorushika.com/lyrics/detail/61/' },
    lantern, ariake,
  ],

  'second-person-letter': [
    novel, apple, envelopes,
    { label: 'J-WAVE · suis', url: 'https://news.j-wave.co.jp/2026/03/content-5137.html' },
  ],
  'second-person-quotation': [
    { label: '小市民シリーズ · 火星人', url: 'https://shoshimin-anime.com/news/index00950000.html' },
    ototoy,
  ],
  'second-person': [
    novel, envelopes,
    { label: '啄木鳥', url: 'https://yorushika.com/lyrics/detail/80/' },
    hitchcock,
    ototoy,
  ],
  'second-person-pen': [ototoy, { label: '千鳥', url: 'https://yorushika.com/lyrics/detail/81/' }],
  'second-person-sea': [
    novel, ototoy,
    { label: '櫂', url: 'https://yorushika.com/lyrics/detail/82/' },
    apple,
  ],
};
