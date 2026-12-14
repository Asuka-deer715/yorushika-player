import { formatText, interfaceLanguage, t } from '../localization/i18n.js';
import { atlasNote } from '../story/atlas-notes.js';
import { atlasText } from '../story/atlas-text.js';
import type { Release } from './catalog-data.js';

// Album-level context from the interviews, booklets and credits in the atlas.
// Keep the overview independent of the listener’s story progress.
const descriptions: Record<string, readonly [zh: string, ja: string, en: string]> = {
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

const names = { band: 'ヨルシカ', nbuna: 'n-buna', suis: 'suis', 'collab-n': 'n-buna 参与的合作作品', 'collab-s': 'suis 参与的合作作品' };

export function describeRelease(release: Release) {
  if (Object.hasOwn(descriptions, release.id)) {
    const [zh, ja, en] = descriptions[release.id];
    const language = interfaceLanguage();
    return language === 'ja' ? ja : language === 'en' ? en : atlasText(zh);
  }
  if (release.id === 'band-雲を抜け風下へ私だけ') {
    return t('ヨルシカ于 2026 年发行的数字单曲，也是电视动画《药屋少女的呢喃》第三季第一季度的片头曲。');
  }
  if (release.tracks.length === 1) {
    const note = atlasNote(release.id, 0);
    if (note) return note;
  }
  return formatText('{1}的作品。当前目录列出 {2} 首曲目，可在下方查看本地收藏与相关视频。', t(names[release.category]), release.tracks.length);
}
