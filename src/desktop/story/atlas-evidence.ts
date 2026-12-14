import { sectionReferences } from './section-references.js';
import { tieIns } from './tie-ins.js';
import { singleLines } from './atlas-notes-singles.js';
import { collabNLines } from './atlas-notes-n.js';
import { collabSLines } from './atlas-notes-s.js';
import { bookNotes } from './notes-books.js';
import { earlyNotes } from './notes-records.js';

const amy = 'https://yorushika.com/discography/detail/6/';
const fan = 'https://music.fanplus.co.jp/special/20190413321e430f7';
const elma = 'https://sp.universal-music.co.jp/yorushika/elma/';
const stolen = 'https://sp.universal-music.co.jp/yorushika/tousaku/';
const creation = 'https://sp.universal-music.co.jp/yorushika/sousaku/';
const lyrics = (number: number) => 'https://yorushika.com/lyrics/detail/' + number + '/';

// The fourth field belongs to this recording. Chapter references are kept separate.
type TrackNote = readonly [zh: string, ja: string, en: string, source: string];
const notes: Record<string, readonly TrackNote[]> = {
  ...earlyNotes, ...bookNotes, ...singleLines, ...collabNLines, ...collabSLines,
  'collab-s-balk': collabNLines['collab-n-balk'],
  'nbuna-Silence feat. Sarah Furukawa': collabNLines['collab-n-Silence feat. Sarah Furukawa'],
  '6': [
    // 8/31
    ['艾米收起旅途中写下的东西，最后才动笔写八月三十一日的信。唱片从这里开始。',
      '旅の終わりに書きためたものを箱に収め、最後に書き始めたのが八月三十一日の手紙。アルバムはここから始まる。',
      'Amy packs away his work from the journey before starting the letter dated 31 August. The album opens there.', fan],
    // 藍二乗
    ['「藍」读作 ai。n-buna 把它写成虚数单位 i，平方以后，剩下负一。',
      '「藍」の音を虚数単位の i に重ねる。二乗すると、答えはマイナス一になる。',
      'The title gives the sound of 藍 to the imaginary unit i. Square it and the answer is minus one.', elma],
    // 八月、某、月明かり
    ['八月的月光下，骑着自行车飞驰。歌里唱到东伏见的高架桥、小平、富士见通和商店街。',
      '八月の月明かりの下、自転車を飛ばす。東伏見の高架橋、小平、富士見通りと商店街が登場する。',
      'A bicycle ride by moonlight in August. The song names the Higashifushimi overpass, Kodaira, Fujimi-dōri and a shopping street.', lyrics(13)],
    // 詩書きとコーヒー
    ['艾米在写诗。换到另一张唱片的第四首《雨とカプチーノ》，艾尔玛看着他。',
      '詩を書くエイミー。次のアルバムの同じ四曲目「雨とカプチーノ」では、エルマがその姿を見ている。',
      'Amy is writing poetry. On the fourth track of the next record, 雨とカプチーノ, Elma watches him.', elma],
    // 7/13
    ['同样是以日期为题的器乐曲，n-buna 给《7/13》选了都市 R&B 的律动。',
      '日付を題にしたインストのうち、「7/13」はアーバンR&Bの感触で作ったとn-bunaは話す。',
      'Of the instrumentals named after dates, n-buna singled out 7/13 for its urban R&B feel.', fan],
    // 踊ろうぜ
    ['是谁让艾米起舞？n-buna 谈到这首歌时，把艾米眼里的艺术称作神。',
      'エイミーを踊らせるのは誰か。n-bunaによれば、彼にとっての神様は芸術だ。',
      'What makes Amy dance? In n-buna’s account of this song, art is Amy’s god.', elma],
    // 六月は雨上がりの街を書く
    ['斯德哥尔摩老城下着大雨。n-buna 留在旅馆里写词，写成了整张唱片最后完成的一首歌。',
      'ガムラスタンは土砂降り。宿の部屋で詞を書き、このアルバムで最後に出来た曲になった。',
      'In a downpour in Gamla Stan, n-buna stayed in his hotel room to write. This was the last song he finished for the album.', fan],
    // 五月は花緑青の窓辺から
    ['空教室的窗帘被风吹起。标题里的花绿青，也出现在歌里写眼泪的地方。',
      '空の教室でカーテンが風に揺れる。題にある花緑青は、涙を描くところにも現れる。',
      'A curtain stirs in an empty classroom. The green pigment in the title returns in a passage about tears.', lyrics(17)],
    // 夜紛い
    ['艾米想用音乐在对方心里打开一个洞。下一张唱片的第九首，唱的是留下的那个洞。',
      'エイミーは音楽で相手に風穴を開けたいと歌う。次のアルバムの九曲目では、その穴が題名になる。',
      'Amy wants his music to leave a hole in someone’s heart. That hole gives the ninth track of the next album its name.', elma],
    // 5/6 · the order of the songs
    ['五月排在七月之后，是艾米想让艾尔玛听到这些曲子的顺序。若想跟着他走一遍，n-buna 建议从三月听起。',
      '五月が七月の後に来るのは、エイミーがエルマに聴いてほしい曲順だから。旅をたどるなら三月から聴くといいとn-bunaは言う。',
      'May follows July because this is the order Amy wanted Elma to hear the songs in. To retrace the journey, n-buna suggests beginning in March.',
      fan],
    // パレード
    ['艾米在信中用声音解释这场游行。到《声》里，同一段乐句又响了起来。',
      '手紙の中でエイミーが声のことだと説明した「パレード」。そのリフが「声」で再び鳴る。',
      'Amy’s letter explains the parade in terms of a voice. The riff returns in 声 on the next record.', elma],
    // エルマ
    ['八月三十一日，合上木箱前，艾米用最后剩下的墨水写了《エルマ》。',
      '八月三十一日、箱を閉じる直前に、最後に残ったインクで書いたのが「エルマ」だった。',
      'On 31 August, just before closing the box, Amy used the last of his ink to write エルマ.', fan],
    // 4/10
    ['《7/13》用了 R&B 的律动，到了《4/10》，n-buna 想到的是 lo-fi hip-hop。',
      '「7/13」はR&B。「4/10」でn-bunaが意識したのはローファイ・ヒップホップのノリだった。',
      'Where 7/13 drew on R&B, n-buna had a lo-fi hip-hop groove in mind for 4/10.', fan],
    // だから僕は音楽を辞めた
    ['说是已经不弹琴了，手指却还记着在桌上弹琴的习惯。',
      'ピアノを辞めても、机の上で弾いてしまう癖が残っている。',
      'Even after giving up the piano, the habit of playing it on a tabletop lingers.', lyrics(21)],
  ],
  '2': [
    // 車窓
    ['三月十四日，从哥本哈根开往隆德的列车上。直到列车员来查护照，艾尔玛才发现已经过了国境。',
      '三月十四日、コペンハーゲンからルンドへ。車掌にパスポートを求められ、国境を越えたことに気づく。',
      '14 March, on the train from Copenhagen to Lund. Only when the conductor asks for a passport does Elma realize she has crossed the border.', elma],
    // 憂一乗
    ['从《藍二乗》的 i 到《憂一乗》的 You。艾尔玛写的是沉入湖底后仰望的月光。',
      '「藍二乗」の i から「憂一乗」の You へ。エルマが書いたのは湖の底から見上げる月明かり。',
      'From the i of 藍二乗 to the You of 憂一乗. Elma writes about moonlight seen from the lakebed.', elma],
    // 夕凪、某、花惑い
    ['n-buna 在东京看烟花，高楼挡住了半边。风停下来的这个夏夜，成了歌名的由来。',
      '東京で見た花火はビルに隠れて半円に見えた。風のやんだ夏のその景色が、題のもとになった。',
      'In Tokyo, buildings hid half of each firework from view. That still summer evening gave n-buna the title.', elma],
    // 雨とカプチーノ
    ['咖啡馆的露台上，雨还在下。艾尔玛看到艾米在喝卡布奇诺。n-buna 说，这首歌写的是他们相遇的时候。',
      '雨のカフェテラスでカプチーノを飲むエイミーを、エルマが見ている。二人が出会った時の曲だとn-bunaは語る。',
      'On a rainy café terrace Elma watches Amy drink a cappuccino. In n-buna’s telling, the song goes back to their meeting.', elma],
    // 湖の街
    ['四月五日，艾尔玛住在韦特恩湖南端的延雪平。n-buna 把当地录到的声音也放进了这首曲子。',
      '四月五日、エルマはヴェッテルン湖南端のヨンショーピンに泊まる。曲には現地で録った環境音も入っている。',
      'On 5 April Elma stays in Jönköping, at the southern end of Lake Vättern. The track includes sounds recorded there.', elma],
    // 神様のダンス
    ['对艾尔玛来说，神是艾米。她把艾米写的音乐叫作神的舞蹈，让钢琴来领奏。',
      'エルマにとっての神様はエイミー。彼の音楽を神様のダンスと呼ぶこの曲は、ピアノが主役だ。',
      'To Elma, Amy is the god in the title and his music is the dance. The piano takes the lead.', elma],
    // 雨晴るる
    ['艾米想写一座雨后的城。在艾尔玛写的六月，雨已经停了。',
      'エイミーが描きたかった雨上がりの街。エルマの書いた六月には、もう雨が上がっている。',
      'Amy wanted to write about a city after rain. In the June that Elma writes about, the rain has cleared.', elma],
    // 歩く
    ['艾尔玛走过艾米到过的街道。《五月は花緑青の窓辺から》里的花绿青，这一回沿着脸颊淌下。',
      'エイミーの旅した街を歩くエルマ。「五月は花緑青の窓辺から」の花緑青が、今度は頬を伝う。',
      'Elma walks the streets Amy travelled. The green of 五月は花緑青の窓辺から now runs down a cheek.', elma],
    // 心に穴が空いた
    ['胸口的小洞、落日染过的街道，还有藏在黄昏里的「夜紛い」。',
      '胸の真ん中の小さな穴と、夕日に染まる街。夕暮れを描く言葉には「夜紛い」もある。',
      'A small hole in the chest, a street in sunset colours. The words for dusk include 夜紛い, the title of Amy’s ninth song.', lyrics(28)],
    // 森の教会
    ['木箱里有一张教堂的照片。n-buna 在哥特兰岛的那座林间教堂录下了环境声。',
      '木箱に写真が入っていた森の教会。ゴットランド島のその教会でn-bunaは環境音を録音した。',
      'A photograph of the church came in the wooden box. n-buna recorded the ambience at that church in the woods on Gotland.', elma],
    // 声
    ['《パレード》的乐句在这里原样再现。两首歌在各自的唱片里都排第十一。',
      '「パレード」のリフがそのまま戻ってくる。どちらもアルバムの十一曲目に置かれた。',
      'The riff from パレード returns unchanged. Both songs are track eleven on their respective records.', elma],
    // エイミー
    ['旅途中最后写下的是《エイミー》。日记写到这里，艾尔玛换了笔迹，停止模仿艾米。',
      '旅の最後に書いた曲が「エイミー」。日記のこの箇所だけ筆跡が変わる。エルマはもう彼を真似ていない。',
      'エイミー is the last song Elma writes on the journey. Her handwriting changes here as she stops imitating Amy.', elma],
    // 海底、月明かり
    ['水底望上去，像月光的那束光其实是日光。n-buna 也记得从岐阜一座泳池的池底看到的光。',
      '水の底から見た月明かりのような日光。n-buna自身にも、岐阜のプールの底から見上げた光の記憶がある。',
      'Sunlight looks like moonlight from underwater. n-buna recalled looking up from the bottom of a pool in Gifu.', elma],
    // ノーチラス
    ['歌名取自凡尔纳《海底两万里》里的潜艇。n-buna 用潜艇上浮来写从睡梦中醒来的过程。',
      '題名はヴェルヌの小説に登場する潜水艦から。眠りから覚める様子を、潜水艦の浮上に重ねた。',
      'The song takes its name from the submarine in Jules Verne’s Twenty Thousand Leagues Under the Seas. Its ascent is an image of waking up.', elma],
  ],
  '15': [
    // 音楽泥棒の自白
    ['男子讲述自己的一生。散在开场曲里的声音，最后汇成贝多芬的《月光》。',
      '自分の人生を語る男。冒頭の曲に散りばめた音は、最後にベートーヴェンの「月光」へと集まっていく。',
      'A man tells his life story. The sounds scattered through the opening track come together in Beethoven’s Moonlight Sonata.', stolen],
    // 昼鳶
    ['歌名里的「昼鳶」是入室行窃者的暗语。n-buna 写下这段旋律时，想到的是 suis 的低音。',
      '「昼鳶」は空き巣の隠語。n-bunaがこのメロディーに思い描いたのはsuisの低い声だった。',
      'The title is slang for a burglar. n-buna had the lower part of suis’s range in mind for the melody.', stolen],
    // 春ひさぎ
    ['n-buna 借用了摇摆爵士的写法。在一套熟悉的和弦进行里，靠即兴的旋律找出自己的声音。',
      '題材に合わせて選んだのはスウィングジャズ。定番のコード進行の中で即興の旋律に独自性を見出す手法だ。',
      'n-buna drew on swing jazz and the way a musician finds an individual melody by improvising over familiar changes.', stolen],
    // 爆弾魔
    ['写《爆弾魔》时，n-buna 已想过要做一张以犯罪为题的唱片。到了《盗作》，他重新录了这首歌。',
      '「爆弾魔」を書いた頃から犯罪を題にしたアルバムを構想していたn-bunaは、『盗作』にこの曲を再録した。',
      'The idea of an album about crime dates back to the writing of 爆弾魔. n-buna recorded the song again for 盗作.', stolen],
    // 青年期、空き巣
    ['这一段换了拼贴的手法。格里格的《晨景》也在其中，年轻的窃贼见什么都想拿。',
      'ここで音のコラージュが変わる。グリーグの「朝」も交え、手当たり次第に盗る若さを表した。',
      'The collage changes here. Grieg’s Morning Mood is among the sounds gathered in the young thief’s indiscriminate way.', stolen],
    // レプリカント
    ['空荡荡的影院里，「你」看着一部不断有人死去的科幻片。歌里却盼着有一天，人能活得足够久，久到不再死去。',
      '誰もいない映画館で、君は人が次々に死ぬSF映画を観ている。歌の中で願うのは、人が長生きして死ななくなること。',
      'In an empty cinema you watch a science fiction film in which people keep dying. The song imagines living so long that death itself disappears.', lyrics(35)],
    // 花人局
    ['n-buna 把「美人局」改了一个字。早晨醒来，身旁空无一人，屋里却处处有另一个人待过的痕迹。',
      '「美人局」から一字を替えた造語。朝起きると誰もいないのに、そこに誰かがいた跡だけが残る。',
      'n-buna changed one character in 美人局 to coin the title. Someone wakes alone in a room full of traces of another person.', stolen],
    // 朱夏期、音楽泥棒
    ['「朱夏」指壮年。窃贼不再像年轻时那样四处取材，这一回，曲中引入了《吉姆诺佩第》的旋律。',
      '「朱夏」は壮年期のこと。若い頃のように手当たり次第に盗らず、「ジムノペディ」の旋律を取り入れた。',
      '朱夏 denotes middle age. The thief has grown selective. This instrumental borrows a melody from Gymnopédie.', stolen],
    // 盗作
    ['最初是怎么接触音乐的？男子想起了父亲的唱片。',
      '音楽に触れたきっかけは何だったか。男は父のレコードを思い出す。',
      'How did he first come to music? The man remembers his father’s records.', lyrics(37)],
    // 思想犯
    ['题材来自奥威尔的《一九八四》。写词时，n-buna 还借用了尾崎放哉的俳句。',
      '題材はジョージ・オーウェルの『一九八四年』。歌詞には尾崎放哉の俳句を引いた箇所もある。',
      'George Orwell’s Nineteen Eighty-Four supplied the theme. The lyrics also draw on a haiku by Hōsai Ozaki.', stolen],
    // 逃亡
    ['这段乐句按采样的方式写成，录音时却用原声钢琴现场演奏。',
      'サンプリングの手法で組み立てたフレーズを、アコースティックピアノで生演奏している。',
      'The piano phrase was built as if it were a sample, then played live on an acoustic piano.', stolen],
    // 幼年期、思い出の中
    ['躺在草地上等黄昏。这是 n-buna 弹琴时想的画面，他从当时的演奏里截取了约一分半钟。',
      '原っぱに寝転んで夕暮れを待つ光景。夕方を思いながら弾いたピアノから、約一分半を切り取った。',
      'Lying in a field waiting for dusk was the scene n-buna imagined. He kept about a minute and a half of his piano playing.', stolen],
    // 夜行
    ['前一曲停在黄昏，《夜行》才入夜。n-buna 也借这个变化写孩子长成大人。',
      '前の曲の夕暮れから「夜行」で夜になる。子供が大人になっていくことも、この移り変わりに重ねた。',
      'Dusk on the preceding track turns to night here. n-buna also used that passage to describe growing up.', stolen],
    // 花に亡霊
    ['回忆从夏日的树荫下开始。两个人吃着冰，等风吹来。',
      '夏の木陰に座り、氷菓を食べて風を待つ。歌はその記憶から始まる。',
      'The first memory in the song is of sitting in the shade in summer, eating a frozen treat and waiting for the breeze.', lyrics(41)],
  ],
  '18': [
    // 強盗と花束
    ['男子抢来的花束，要送给临终的妻子。n-buna 说，写这首歌时，他把开头和结尾连在了一起。',
      '男が奪った花束は、死にゆく妻に贈るものだった。n-bunaは冒頭と最後をつなげて曲を作ったという。',
      'The man took the bouquet for his dying wife. n-buna wrote the ending to connect it back to the beginning.', creation],
    // 春泥棒
    ['偷走春天的是风。n-buna 说，春风把樱花从枝头吹散，所以有了这个歌名。2024 年《前世》的舞台上，落下的却是紫薇花瓣。',
      '春を盗むのは風。桜を散らしていく春風を、n-bunaは「春泥棒」と呼んだ。2024年の「前世」の舞台に散ったのは百日紅の花びら。',
      'The thief is the wind. n-buna gave the song its name for the spring breeze that carries off the cherry blossoms. On the 2024 Zense stage, the falling petals were crape myrtle.', creation],
    // 創作
    ['除了钢琴，还有拍手声、鼓声、风声和鸟鸣。n-buna 把这些声音调出音高，和钢琴一起演奏。',
      'ピアノに重なるのは、拍手や太鼓、風や鳥の声。n-bunaが音を加工して音程を与えた。',
      'Claps, drums, wind and birdsong join the piano. n-buna processed the sounds to give them distinct pitches.', creation],
    // 風を食む
    ['货架上有一颗标价十五日元的心。快打烊了，它还没卖掉，贴上了折扣标签。',
      '棚に並ぶ十五円の心。ひとつ売れ残って値引きのシールを貼られ、閉店を待つ。',
      'On the shelf is a heart priced at fifteen yen. Still unsold, it bears a discount sticker as closing time approaches.', lyrics(44)],
    // 嘘月
    ['一个人望月，手里的水瓢漏了底。n-buna 在访谈里谈起这两处意象共同的来处，俳人尾崎放哉。',
      'ひとりで見る月と、底の抜けた柄杓。二つの表現にまつわる尾崎放哉の句を、n-bunaはインタビューで語った。',
      'A moon watched alone and a dipper with no bottom. The interview traces both images to the haiku of Hōsai Ozaki.', creation],
  ],
};

export function entry(id: string, index: number) {
  if (Number.isInteger(index) && Object.hasOwn(notes, id)) return notes[id][index];
}

// Keyed by the printed track number, starting at 1. Only needed where the motif
// comes from a different page than the note (e.g. the lyrics vs. an interview).
const durations = 'https://ototoy.jp/_/default/p/3874966';
const summerStars = 'https://www.konohoshi-movie.jp/';
const spiceAndWolfVR = 'https://store.steampowered.com/app/1065970?l=japanese';
const artwork: Record<string, Record<number, string>> = {
  '6': {
    2: lyrics(12), 6: lyrics(15), 7: lyrics(16), 8: lyrics(17), 9: lyrics(18),
    10: amy, 12: lyrics(20),
  },
  '2': { 11: lyrics(29), 12: lyrics(30) },
  '15': {
    2: lyrics(32), 3: lyrics(33), 4: lyrics(34), 7: lyrics(36),
    10: lyrics(38), 11: lyrics(39), 13: lyrics(40),
  },
  '9': {
    3: 'https://rockinon.com/news/detail/142203', 4: 'https://yorushika.com/discography/detail/9/',
    8: 'https://utaten.com/lyric/tu19061005/',
  },
  '10': {
    2: 'https://yorushika.com/discography/detail/10/', 5: 'https://s.awa.fm/track/2a7b7fa5f8e96662f704',
    9: 'https://yorushika.com/discography/detail/10/', 11: 'https://utaten.com/lyric/rq20071514/',
    12: 'https://yorushika.com/discography/detail/10/', 15: 'https://s.awa.fm/track/5a83ad925e8fa1c8f114',
  },
  '11': { 7: 'https://yorushika.com/discography/detail/11/' },
  // Opening visuals of the namesake concert, not a performance credit.
  '7': {
    1: 'https://music.fanplus.co.jp/liveReport/2021011653832584c.html',
    5: 'https://yorushika.com/discography/detail/7/', 9: 'https://yorushika.com/discography/detail/7/',
  },
  '30': {
    2: lyrics(47), 3: lyrics(48), 4: lyrics(49), 6: lyrics(51), 9: lyrics(54), 11: lyrics(56), 14: lyrics(59),
    17: durations, 18: durations, 20: durations, 22: durations, 25: durations,
  },
  // 晴る combines the flower from the single jacket with the anime tie-in.
  '70': { 8: 'https://yorushika.com/discography/detail/37/', 15: lyrics(70), 18: lyrics(8), 19: lyrics(63), 20: lyrics(81) },
  'collab-band-uresansan': { 1: 'https://www.uta-net.com/song/144771/' },
  'collab-band-darma': { 1: 'https://www.uta-net.com/song/156604/' },
  'collab-n-hikari-are': { 1: 'https://7-taizai.net/introduction/' },
  'collab-n-shinzo': { 1: 'https://sao-p.net/intro-character/character/' },
  'collab-n-haru-no-yume': { 1: 'https://www.youtube.com/watch?v=qdTknzp6oPg' },
  'collab-n-hello': { 1: 'https://realsound.jp/2025/05/post-2034282.html' },
  'collab-n-star-night-snow': { 1: 'https://snowmiku.com/2017/special_gallery.html' },
  'collab-n-natsu-no-kyokai': { 1: 'https://spicy-tails.net/project-lux/' },
  'collab-n-gunjou': { 1: 'https://www.youtube.com/watch?v=POCs38Rputs' },
  // The three locations come from the film, not a cue sheet for these songs.
  'collab-s-tomoshiboshi': { 1: summerStars, 2: summerStars, 3: summerStars },
  'collab-s-romance': { 1: 'https://www.youtube.com/watch?v=wPG94NfY6GI' },
  'collab-s-last-heart': { 1: 'https://utaten.com/lyric/hw22021015/' },
  'collab-s-melt': { 1: 'https://www.youtube.com/watch?v=UtxNReo-K-I' },
  'collab-s-heikousen': { 1: 'https://www.lotte.co.jp/info/pdf/20210129074219.pdf#page=2' },
  'collab-s-toki': { 1: 'https://s.awa.fm/track/1f333276d41490911390' },
  'collab-s-suiseibiyori': { 1: 'https://once-upon-a.katamaridamacy.jp/' },
  'band-雲を抜け風下へ私だけ': { 1: 'https://kusuriyanohitorigoto.jp/season3/character/' },
  'band-あぶく': { 1: 'https://www.liargame-anime.com/story/ep1' },
  'band-茜': { 1: 'https://bokuyaba-anime-movie.com/?target=character' },
  'band-斜陽': { 1: 'https://www.bokuyaba-anime.com/story/introduction/' },
  'band-テレパス': { 1: 'https://ooyukiumi.net/introduction/index_tvanime.php' },
  'suis-若者のすべて': { 1: 'https://www.uta-net.com/song/356187/' },
  'suis-Travelers': { 1: 'https://www.gamecity.ne.jp/atelier/ryza3/intro.html' },
  'suis-少年時代 (あの夏のルカ ver.)': { 1: 'https://www.pixar.com/luca' },
  'nbuna-Silence feat. Sarah Furukawa': { 1: spiceAndWolfVR },
  'collab-n-Silence feat. Sarah Furukawa': { 1: spiceAndWolfVR },
  'collab-s-風のアンセム': { 1: 'https://tongari-anime.com/character/detail/?chara=01' },
  'collab-s-ソウルズ': { 1: 'https://www.youtube.com/watch?v=XNnyJ7sYVfE' },
  'collab-s-vous': { 1: 'https://www.uta-net.com/song/354497/' },
};

// These are visual references to specific performances. They do not establish
// events in the album stories. Track numbers below are one-based, within a release.
const moon = { show: '月光 再演 · 2022', url: 'https://skream.jp/feature/2022/06/yorushika.php' };
const dance = { show: '月と猫のダンス · 2024', url: 'https://diskgarage.com/digaonline/liverepo/199825' };
const zense = { show: '前世 · 2024', url: 'https://diskgarage.com/digaonline/liverepo/212065' };
const stage: Record<string, Record<number, typeof moon>> = {
  '2': { 2: moon, 4: dance, 7: moon, 8: moon },
  '6': { 11: zense },
  '8': { 6: zense },
  '15': { 14: zense },
  '18': { 2: zense, 5: zense },
  '30': { 4: dance, 9: dance },
  '70': { 9: zense, 12: zense },
  'band-斜陽': { 1: dance },
};

export function trackReferences(id: string, index: number) {
  const note = entry(id, index);
  if (!note) return;
  const source = note[3];
  const image = artwork[id]?.[index + 1];
  return {
    source, image: image === source ? undefined : image, live: stage[id]?.[index + 1],
    tieIn: tieIns[id + ':' + (index + 1)],
  };
}

// The main process reads this data-only module. Never accept renderer-provided
// destinations merely because they belong to a known host.
const destinations = new Set([
  ...Object.values(sectionReferences).flat().map(ref => ref.url),
  ...Object.values(tieIns).map(row => row[3]),
  ...Object.values(notes).flat().map(row => row[3]),
  ...Object.values(artwork).flatMap(row => Object.values(row)),
  ...Object.values(stage).flatMap(row => Object.values(row).map(ref => ref.url)),
]);

export function isTrackReference(url: unknown): boolean {
  return typeof url === 'string' && url.startsWith('https://') && destinations.has(url);
}
