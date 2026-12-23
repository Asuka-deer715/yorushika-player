import { formatText, interfaceLanguage, t } from '../localization/i18n.js';
import { atlasNote } from '../story/atlas-notes.js';
import { atlasText } from '../story/atlas-text.js';
import type { Release } from './catalog-data.js';

// Album-level context from the interviews, booklets and credits in the atlas.
// Keep the overview independent of the listener’s story progress.
const storyDescriptions: Record<string, readonly [zh: string, ja: string, en: string]> = {
  '70': [
    '少年把诗寄给老师，老师回信批改，乐队又把这些诗读成了歌。',
    '少年が詩を送り、先生が添削して返す手紙のやりとりを読んだあと、同じ詩にバンドが別の読み方を差し出す。',
    'A boy sends poems to his teacher and receives corrections by post. The band offers another reading of those poems in music.',
  ],
  '30': [
    '第一章，加藤隆听着夜鹿的歌作画，到了《踊る動物》，换成 n-buna 看着画写曲。',
    '第一章ではヨルシカの曲に加藤隆が絵を描き、第二章「踊る動物」では加藤の絵にn-bunaが曲をつけた。',
    'For chapter one, Ryu Kato painted to Yorushika’s songs. In 踊る動物, n-buna composed to Kato’s paintings.',
  ],
  '18': [
    '《創作》延续了《盗作》的故事，五首春日小曲里，《春泥棒》写的是那对夫妻一起看樱花的情景。',
    '『盗作』から続く春をめぐる五曲のうち、「春泥棒」にはあの夫婦が一緒に桜を見る場面が描かれる。',
    'n-buna planned this springtime EP while writing 盗作, returning in “春泥棒” to the couple watching the cherry blossoms together.',
  ],
  '15': [
    '初回版把音乐窃贼的自白写进小说，还附了一盒磁带，录着他遇见的少年弹的《月光奏鸣曲》。',
    '音楽を盗む男の独白を収めた小説と、男が出会った少年の弾く「月光ソナタ」のカセットが初回盤に添えられた。',
    'The first edition pairs a novel about a music thief with a cassette of the boy he meets playing Beethoven’s Moonlight Sonata.',
  ],
  '2': [
    '前一张专辑里，艾尔玛收到了艾米的信，这一次她循着他的足迹走过瑞典，把旅途写成日记。',
    '前作でエイミーの手紙を受け取ったエルマが、今度は彼の足跡を追ってスウェーデンを旅し、日記を綴る。',
    'After receiving Amy’s letters on the previous album, Elma follows his path through Sweden and keeps a diary of her own.',
  ],
  '6': [
    '艾米把瑞典旅途中写的歌和信寄给艾尔玛，唱片里的歌按他希望她听到的顺序排列。',
    'スウェーデンを旅しながら書いた歌と手紙をエルマに送ったエイミーが、彼女に聴いてほしい順に曲を並べた一枚。',
    'Amy sends Elma the songs and letters he wrote on his journey through Sweden. The album presents the songs in the order he wants her to hear them.',
  ],
  '7': [
    '同名曲里，有人盼着在夏天的公交站等你，到了尾声，这个愿望成了最后一首器乐曲的名字。',
    '表題曲で歌った夏のバス停での願いが、最後のインスト「夏、バス停、君を待つ」の題に重なる。',
    'A wish in the title song, to wait for someone at a bus stop in summer, returns in the name of the closing instrumental.',
  ],
  '8': [
    '《言って。》和《雲と幽霊》遥遥相对，一首从生者的视角唱起，一首从逝者的视角唱起。',
    '「言って。」は生きている人の側から、「雲と幽霊」は亡くなった人の側から歌われる。',
    '“言って。” and “雲と幽霊” tell of loss from two perspectives, one voice still alive and the other a ghost.',
  ],
  '9': [
    '从《白ゆき》到《ラプンツェル》，n-buna 把童话写进歌里，又为初回版亲笔写了一篇童话。',
    '「白ゆき」や「ラプンツェル」に童話を織り込んだn-bunaは、初回盤のために自ら童話も書き下ろした。',
    'Fairy tales run through “白ゆき” and “ラプンツェル”, and n-buna wrote a tale of his own for the first pressing.',
  ],
  '10': [
    'n-buna 的故乡没有海，写这张唱片时，他把故乡的夏天搬到了一座海边小城。',
    '海のない故郷の夏を思い浮かべながら、n-bunaがアルバムの舞台に選んだのは海辺の街だった。',
    'n-buna pictured summer in his landlocked hometown, then chose a seaside town as the setting for this album.',
  ],
  '11': [
    '这张同人专辑以《一人きりロックショー》开场，唱过同名曲的谢幕后，《劇場愛歌》又把人带回剧场。',
    '「一人きりロックショー」で幕を開け、表題曲でカーテンコールを迎えたあとも「劇場愛歌」で劇場に戻ってくる、n-bunaの同人盤。',
    'This independent record opens with a one-person rock show and returns to the theatre in “劇場愛歌”, well after the title track’s curtain call.',
  ],
  'collab-n-hello': [
    '《ハローハロー》里，suis 为てれび戦士唱和声，双主打的另一首《また明日》由 n-buna 为这次发行新写。',
    'てれび戦士の「ハローハロー」にsuisがコーラスで参加し、もう一方のA面にはn-bunaが「また明日」を書き下ろした。',
    'suis sings backing vocals for てれび戦士 on “ハローハロー”, and n-buna wrote “また明日” for the other side of this double A-side.',
  ],
  'collab-s-tomoshiboshi': [
    'haruka nakamura 和 suis 为电影《この夏の星を見る》合作了三首歌，主题曲《灯星》、插曲《スターライト》和形象曲《この夏の光》。',
    '映画『この夏の星を見る』でharuka nakamuraとsuisが組んだ三曲は、主題歌「灯星」、挿入歌「スターライト」、イメージソング「この夏の光」。',
    'For the film この夏の星を見る, haruka nakamura and suis made the theme “灯星”, the insert song “スターライト” and the promotional song “この夏の光”.',
  ],
};

/** 各专辑与单曲的原创中文导览文案（基于公开官方资料与作品概念撰写，不复制第三方版权全文）。 */
const descriptions: Record<string, string> = {
  // === 乐队正式专辑与 EP ===
  '70': 'ヨルシカ暌违约三年的概念全长专辑，收录 22 首曲目。企划源起于一部由 32 封书信构成的书信体文学作品：少年在寄给「老师」的信中请教诗作，并将日常写下的诗篇化作音乐，由固定乐手班底以实录方式共同完成。',
  '30': '以「听得到的画集」为构想的音乐画集作品，包含《夏の肖像》与《踊る動物》两大篇章共 25 曲。多首曲目取材自文学名著与画作意象（《又三郎》《老人と海》《左右盲》《アルジャーノン》等），并收录《第一夜》至《第十夜》十段夜晚器乐组曲。',
  '18': '以「春」为主题的五首 EP，延续《盗作》之后的余韵与春日意象，收录《強盗と花束》《春泥棒》《風を食む》《嘘月》以及同名器乐曲《創作》。',
  '15': '以一位靠盗用音乐谋生的中年男子为主人公的概念全长专辑，通过《音楽泥棒の自白》《春ひさぎ》《思想犯》《逃亡》《夜行》《花に亡霊》等 14 曲刻画其内心的虚无、冲动与回忆；初回限定版附有同名小说。',
  '2': '承接前作《だから僕は音楽を辞めた》的第二张全长专辑。以收到 Amy 遗留信件的少女 Elma 为视角，循着他的足迹踏上瑞典哥德堡等地的旅程；收录《雨とカプチーノ》《心に穴が空いた》《ノーチラス》等 14 曲，初回限定版附有 Elma 的手写日记。',
  '6': 'ヨルシカ首张概念全长专辑，讲述青年 Amy 决定放弃音乐后前往瑞典、写给少女 Elma 的信与诗。曲目以日期与书信串联（《8/31》《藍二乗》《八月、某、月明かり》《エルマ》《だから僕は音楽を辞めた》等），奠定了乐队以文学叙事构建专辑的标志风格。',
  '7': '第二张迷你专辑，收录《負け犬にアンコールはいらない》《爆弾魔》《ヒッチコック》《準透明少年》《ただ君に晴れ》《冬眠》等 9 曲，在疾走感吉他摇滚与夏日透明感之间勾勒出青春期的失落、反抗与执念。',
  '8': 'ヨルシカ出道首张迷你专辑，由 n-buna 与 suis 正式结成后发表，收录《カトレア》《言って。》《あの夏に咲け》《靴の花火》《雲と幽霊》等 7 曲，以盛夏、离别与回忆为底色，确立了清透嗓音与文学化词作的组合气质。',

  // === n-buna 个人专辑 ===
  '9': 'n-buna 第二张个人 Vocaloid 专辑，以童话与物语为题材（《三月と狼少年》《白ゆき》《ラプンツェル》《セロ弾き群青》《かぐや》等），将经典童话意象改写为带有微凉夏夜与月色余韵的叙事乐章。',
  '10': 'n-buna 首张主流发行个人专辑，收录《ウミユリ海底譚》《透明エレジー》《メリュー》《夜明けと蛍》等代表作，围绕夏末、站台与夜色描绘出细腻而略带哀愁的少年心象。',
  '11': 'n-buna 早期个人首张同人专辑，收录《透明エレジー》《アイラ》《ウミユリ海底譚》《劇場愛歌》等 14 首早期 Vocaloid 作品，记录了创作初期鲜明的吉他摇滚与夏日物语脉络。',

  // === 乐队与成员独立单曲 ===
  'band-雲を抜け風下へ私だけ': 'ヨルシカ于 2026 年发行的数字单曲，也是电视动画《药屋少女的呢喃》第三季第一季度的片头曲。',
  'band-あぶく': 'ヨルシカ于 2026 年 4 月发行的数字单曲，以轻盈透明的旋律与流动意象勾勒出短暂却鲜明的片刻情绪。',
  'band-茜': 'ヨルシカ于 2026 年 2 月发行的数字单曲，在黄昏暮色般的暖色调编曲中展开细腻叙事。',
  'band-斜陽': 'ヨルシカ于 2023 年 5 月发行的数字单曲，电视动画《我心里危险的东西》第一季片头曲，曲名呼应太宰治同名小说。',
  'band-テレパス': 'ヨルシカ于 2023 年 1 月发行的数字单曲，电视动画《大雪海的卡纳》片头曲，以通透的电音节奏与清澈人声描绘遥远的心灵共鸣。',
  'suis-猫日': 'suis 于 2026 年 7 月以个人名义发行的数字单曲，以松弛温柔的声线勾勒日常午后的宁静片段。',
  'suis-紙ひこうき': 'suis 于 2025 年 2 月发行的个人数字单曲，用轻盈澄澈的唱腔托起纸飞机般的思念与告别。',
  'suis-若者のすべて': 'suis 于 2024 年 6 月翻唱发行的数字单曲，原曲为フジファブリック的夏日经典名作，作为 Netflix 电影《余命一年的我，与余命半年的你相遇》主题曲。',
  'suis-星めぐる詩': 'suis 于 2024 年 2 月发行的个人数字单曲，以夜空与星辰意象编织出静谧而辽阔的听觉氛围。',
  'suis-Travelers': 'suis 于 2023 年 3 月发行的个人数字单曲，为游戏《莱莎的炼金工房 3》献唱的片尾主题曲，伴随旅程尾声的温润告别。',
  'suis-サンサーラ': 'suis 于 2022 年 12 月翻唱发行的数字单曲，为富士电视台纪实节目《ザ・ノンフィクション》献唱的经典主题曲。',
  'suis-少年時代 (あの夏のルカ ver.)': 'suis 为迪士尼·皮克斯动画电影《夏日友晴天》（Luca）日本版片尾献唱的经典名曲翻唱版本。',
  'nbuna-Silence feat. Sarah Furukawa': 'n-buna 邀请 Sarah Furukawa 献唱的个人数字单曲，以克制的器乐铺陈与英文人声营造出静谧空灵的氛围。',
  'collab-n-Silence feat. Sarah Furukawa': 'n-buna 邀请 Sarah Furukawa 献唱的合作单曲，以克制的器乐铺陈与英文人声营造出静谧空灵的氛围。',
  'collab-band-uresansan': 'ヨルシカ为摇滚乐队 クリープハイプ（CreepHyp）致敬专辑《もしも生まれ変わったならそっとこんな声になって》录制的翻唱曲目。',
  'collab-band-shadow': '井上陽水出道五十周年致敬专辑的开场曲，由 n-buna 编曲、ヨルシカ演奏并演唱。',
  'collab-band-unravel': 'ヨルシカ为 TK from 凛として時雨 十五周年致敬专辑《Tribute to Khaos》录制的翻唱，同日发行单曲。',
  'collab-band-darma': 'ヨルシカ为 RADWIMPS 致敬专辑《Dear Jubilee -RADWIMPS TRIBUTE-》录制的翻唱曲目。',
};

/** 核对过的 Apple Music 官方专辑/单曲页面链接（用于可选跳转查看官方编辑专访，不内置第三方版权全文）。 */
const appleMusicUrls: Record<string, string> = {
  '70': 'https://music.apple.com/album/1876728371',
  '18': 'https://music.apple.com/album/1546186120',
  '15': 'https://music.apple.com/album/1519740112',
  '2': 'https://music.apple.com/album/1474061924',
  '6': 'https://music.apple.com/album/1648876058',
  '7': 'https://music.apple.com/album/1648875799',
  '8': 'https://music.apple.com/album/1648881903',
  '9': 'https://music.apple.com/album/1672216594',
  '10': 'https://music.apple.com/album/1648868883',
  'band-雲を抜け風下へ私だけ': 'https://music.apple.com/album/6817316270',
  'band-あぶく': 'https://music.apple.com/album/1889425900',
  'band-茜': 'https://music.apple.com/album/1869557597',
  'band-斜陽': 'https://music.apple.com/album/1684164647',
  'collab-band-shadow': 'https://music.apple.com/album/1488299767?i=1488299770',
  'collab-band-unravel': 'https://music.apple.com/album/6850084964?i=6850084967',
  'collab-band-uresansan': 'https://music.apple.com/album/1763788599',
  'nbuna-Silence feat. Sarah Furukawa': 'https://music.apple.com/album/1674453272',
  'collab-n-Silence feat. Sarah Furukawa': 'https://music.apple.com/album/1674453272',
};

const names = {
  band: 'ヨルシカ',
  nbuna: 'n-buna',
  suis: 'suis',
  'collab-n': 'n-buna 参与的合作作品',
  'collab-s': 'suis 参与的合作作品',
};

/** 专辑详情保留发行导览，故事时间线优先使用短篇摘记。 */
export function describeRelease(release: Release, context: 'story' | 'catalog' = 'story'): string {
  const language = interfaceLanguage();
  const guide = Object.hasOwn(descriptions, release.id) ? descriptions[release.id] : '';
  if (context === 'catalog' && guide && language !== 'ja' && language !== 'en') return t(guide);
  if (Object.hasOwn(storyDescriptions, release.id)) {
    const [zh, ja, en] = storyDescriptions[release.id];
    return language === 'ja' ? ja : language === 'en' ? en : atlasText(zh);
  }
  if (release.tracks.length === 1) {
    const note = atlasNote(release.id, 0);
    if (note) return note;
  }
  if (guide) return t(guide);
  if (release.category === 'collab-n' || release.category === 'collab-s') {
    const member = release.category === 'collab-n' ? 'n-buna' : 'suis';
    const role = release.credit?.includes('·') ? release.credit.split('·').slice(1).join('·').trim() : '';
    const artist = release.artist || '';
    const albumPart = release.album ? formatText('，收录于专辑《{1}》', release.album) : '';
    if (artist && role) {
      return formatText('{1} 与 {2} 合作发行的作品，由 {3} 参与{4}{5}。', release.date, artist, member, role, albumPart);
    }
    if (artist) {
      return formatText('{1} 与 {2} 合作发行的作品（{3} 参与）{4}。', release.date, artist, member, albumPart);
    }
  }
  return formatText('{1}于 {2} 发行的作品，共收录 {3} 首曲目。', t(names[release.category]), release.date, release.tracks.length);
}

/** 返回已核对的 Apple Music 官方页面外链（无记录时返回空串）。 */
export function releaseAppleMusicUrl(release: Release): string {
  return appleMusicUrls[release.id] ?? '';
}

/** 合并远程 catalog-updates.json 中的新作品导览与 Apple Music 链接（不覆盖本地已有词条）。 */
export function applyRemoteDescriptions(
  remoteDescs: Record<string, string>,
  remoteUrls: Record<string, string>,
): void {
  for (const [id, text] of Object.entries(remoteDescs)) {
    if (!descriptions[id] && !storyDescriptions[id] && text) descriptions[id] = text;
  }
  for (const [id, url] of Object.entries(remoteUrls)) {
    if (!appleMusicUrls[id] && url) appleMusicUrls[id] = url;
  }
}
