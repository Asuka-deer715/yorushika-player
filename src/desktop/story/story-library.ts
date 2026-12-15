import type { StorySourceKey } from './story-volumes.js';

// Editorial summaries, never reconstructed dialogue. Keep each account with
// the primary interview or the edition on which the observation is based.
export const accounts: Record<StorySourceKey, string> = {
  'curtain': '这是 n-buna 的同人专辑。《透明エレジー》和《ウミユリ海底譚》也出现在下一张专辑的曲目表中。',
  'last-train': 'n-buna 在 BARKS 谈到，既然要做一张唱片，就想把夏天装进去。开头那首歌的名字，却已经在说夏天快结束了。',
  'moonwalk': '这张唱片以童话为题。初回版另有 n-buna 写的童话和加收曲，图录按通常版的十五首编排。',
  'summer': 'suis 在 Skream! 说，最后一曲让她觉得，死亡也许并不意味着一切到此为止。录音时，她提醒自己，歌里不能只剩下绝望。',
  'encore': '初回版附有《生まれ変わり》小册子。n-buna 后来在 OTOTOY 回忆，写《ヒッチコック》时，就已隐约想过一个给老师寄诗的少年。',
  'portrait': 'n-buna 在 J-WAVE 谈到《都落ち》。他从学生时代读过的《万叶集》一首和歌里读出离别的意味，把对方的脑海比作都城。',
  'animals': '《幻燈》的两章各有名字。第一章「夏の肖像」以歌曲为主，第二章「踊る動物」以器乐曲为主。',
  'second-person': '书简小说有三十二个信封，数字专辑有二十二首曲子。第十八首是重新录制的《ヒッチコック》。在 OTOTOY，n-buna 把少年的来信追溯到写这首歌的时候。',
  'prologue': 'n-buna 说，故事开始于艾尔玛拿起信件的那一刻。初回版把木箱交到听众手中，让拆开唱片的人也站在她的位置上。',
  'meeting': 'n-buna 在 Fanplus 说，这张唱片里所有的「君」都指艾尔玛。在《エルマ》的逐曲访谈里，他又把两张唱片的第四首放在一起讲。一首写艾米作诗，一首写艾尔玛看着他。',
  'amy-departure': '《六月は雨上がりの街を書く》是最后写成的一首。n-buna 回忆，斯德哥尔摩老城下起大雨，他留在旅馆的房间里写词。',
  'amy-journey': '唱片有自己的顺序。n-buna 说，那是艾米希望艾尔玛读到这些作品的次序。宣传片则按日期排列。',
  'elma-journey': '在 CINRA 的访谈里，n-buna 和 suis 分清了两个人的声音。在故事中，艾尔玛用艾米留下的作品做成了上一张唱片。唱的是艾米的心情，歌声属于艾尔玛。',
  'echo': 'n-buna 解释，笔迹变了，是因为艾尔玛已经停止模仿艾米。唱片最后的《ノーチラス》则是艾米留下的最后一首歌，由艾尔玛唱出。',
  'plagiarism': 'n-buna 先写了故事大纲，再开始作曲。小说和音乐几乎同时成形，翻开书时读到的独白和唱片里的自白就这样并排生长。',
  'plagiarism-boy': '同一首《月光》也出现在开场曲。n-buna 谈到《音楽泥棒の自白》时说，他想把不同声音拼在一起，让它们最后汇入《月光》。',
  'creation': '写《盗作》时，n-buna 已经想好要用《創作》收束这个命题。《春泥棒》和《強盗と花束》都写于那一时期。',
  'creation-moon': '《盗作》问到音乐的原创性。谈到这首同名器乐曲时，n-buna 给出了一种回答。光是选择怎样把声音组织起来，也可以是创作。',
};

export const sources: Record<StorySourceKey, {label: string; url: string}[]> = {
  'curtain': [
    { label: '2014 · Discography', url: 'https://yorushika.com/discography/detail/11/' },
    { label: '2015 · Discography', url: 'https://yorushika.com/discography/detail/10/' },
  ],
  'last-train': [
    { label: 'BARKS', url: 'https://barks.jp/?p=752650' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/10/' },
  ],
  'moonwalk': [
    { label: 'SPICE', url: 'https://spice.eplus.jp/articles/65707' },
    { label: 'ROCKIN’ON', url: 'https://rockinon.com/news/detail/142203' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/9/' },
  ],
  'summer': [
    { label: 'Skream!', url: 'https://skream.jp/interview/2017/06/yorushika.php?page=3' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/8/' },
  ],
  'encore': [
    { label: 'OTOTOY', url: 'https://ototoy.jp/feature/2026030402/2' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/7/' },
  ],
  'prologue': [
    { label: 'Fanplus Music', url: 'https://music.fanplus.co.jp/special/20190413321e430f7' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
  ],
  'elma-journey': [
    { label: 'CINRA', url: 'https://www.cinra.net/article/interview-201908-yorushika_nktkk' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
  ],
  'echo': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/2/' },
  ],
  'plagiarism': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/tousaku/' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/15/' },
  ],
  'creation': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/sousaku/' },
    { label: 'TOKYO FM', url: 'https://www.tfm.co.jp/lock/speciallocks/39011' },
  ],
  'portrait': [
    { label: 'J-WAVE', url: 'https://news.j-wave.co.jp/2023/04/content-1623.html' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/gentou/' },
  ],
  'second-person': [
    { label: 'OTOTOY', url: 'https://ototoy.jp/feature/2026030402/2' },
    { label: '書簡型小説', url: 'https://yorushika.com/discography/detail/69/' },
    { label: 'Digital Album', url: 'https://yorushika.com/discography/detail/70/' },
  ],
  'meeting': [
    { label: 'Fanplus Music', url: 'https://music.fanplus.co.jp/special/20190413321e430f7' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
  ],
  'amy-departure': [
    { label: 'Fanplus Music', url: 'https://music.fanplus.co.jp/special/20190413321e430f7' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
  ],
  'amy-journey': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/elma/' },
    { label: 'Fanplus Music', url: 'https://music.fanplus.co.jp/special/20190413321e430f7' },
  ],
  'plagiarism-boy': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/tousaku/' },
    { label: 'Discography', url: 'https://yorushika.com/discography/detail/15/' },
  ],
  'creation-moon': [
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/sousaku/' },
    { label: 'TOKYO FM', url: 'https://www.tfm.co.jp/lock/speciallocks/39011' },
  ],
  'animals': [
    { label: 'J-WAVE', url: 'https://news.j-wave.co.jp/2023/04/content-1623.html' },
    { label: 'UNIVERSAL MUSIC', url: 'https://sp.universal-music.co.jp/yorushika/gentou/' },
  ],
};
