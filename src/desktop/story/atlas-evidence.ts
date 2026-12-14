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
    ['木箱到了。艾尔玛拆开的第一封信，艾米却留到旅途的最后才写。',
      '木箱が届く。エルマが最初に開く手紙を、エイミーは旅の終わりまで書かずにいた。',
      'The box arrives. The first letter Elma opens is the one Amy waited until the end of his journey to write.', fan],
    // 藍二乗
    ['抬头时，眼泪让天空的蓝重了一层。写到纸上，那一重蓝又成了墨水的颜色。',
      '見上げた空の藍が、涙で二重に滲む。紙の上では、その藍がインクの色になる。',
      'Through tears, the blue of the sky doubles. On the page, it is the colour of ink.', fan],
    // 八月、某、月明かり
    ['月光下，自行车飞快地穿过东伏见的高架桥。小平、富士见通，地名一个接一个，几乎赶不上车轮。',
      '月明かりの下、東伏見の高架を自転車で駆ける。小平、富士見通り。地名が車輪の速さを追いかける。',
      'A bicycle races past the Higashifushimi overpass in moonlight. Kodaira, Fujimi-dōri. The place names can barely keep up.', lyrics(13)],
    // 詩書きとコーヒー
    ['那天，艾米低头写诗。把唱片换成《エルマ》，在同一个位置，你会遇见那个看他写诗的人。',
      'あの日、エイミーは詩を書いていた。『エルマ』の同じ曲順には、その姿を見ていた人がいる。',
      'Amy bends over a poem. In the very same place on Elma’s record, you meet the person who was watching him write.', elma],
    // 7/13
    ['从八月退回七月，歌声歇了一会儿。听那一晃一晃的节拍，七月十三日就这样过去了。',
      '八月から七月へ戻り、歌声がしばらく休む。ゆったりと揺れるビートのうちに、七月十三日が過ぎていく。',
      'Back from August to July. The voice rests a while and the thirteenth of July passes in the sway of the beat.', fan],
    // 踊ろうぜ
    ['究竟是谁在领舞？艾米把艺术奉作神明，回过神来，连自己的舞步也由它摆布了。',
      '踊りを導くのは誰だろう。芸術を神様と仰いだエイミーは、いつしかその神様に踊らされている。',
      'Who leads the dance? Amy made a god of art. Now it decides his every step.', elma],
    // 六月は雨上がりの街を書く
    ['歌名里雨已经停了。写下这首歌时，斯德哥尔摩老城的雨却大得让人出不了门。',
      '題名の中ではもう雨が上がっている。詞を書いた日のガムラスタンは、外に出る気も失せるほどの土砂降りだった。',
      'The title promises a city after rain. In Stockholm’s old town, the downpour that gave rise to the song kept its writer indoors.', fan],
    // 五月は花緑青の窓辺から
    ['空教室里，窗帘被风鼓了起来。花绿青是什么颜色？等唱到眼泪时，再看一眼窗边。',
      '誰もいない教室でカーテンがふくらむ。花緑青はどんな色だろう。涙のところでもう一度、窓辺を見る。',
      'A curtain billows in an empty classroom. What shade of green is in the title? Look back at the window when the tears come.', lyrics(17)],
    // 夜紛い
    ['要把歌唱得多响，才能在一颗心上穿个洞？隔了一张唱片，艾尔玛摸到了那个洞。',
      'どれだけ歌えば心に風穴が開くのだろう。次の一枚で、その穴に触れるのはエルマだ。',
      'How loud must a song be to pierce a heart? One record later, Elma feels the hole it left.', elma],
    // 5/6 · the order of the songs
    ['七月过了，怎么又是五月？沿着日历能走一遍艾米的旅途，沿着曲序，才是他想讲给艾尔玛听的那一遍。',
      '七月のあとに、なぜ五月が来るのだろう。日付を追えば旅の道順に、曲を追えばエルマに聴かせたかった順になる。',
      'May after July? Follow the dates for the journey Amy took. Follow the music for the way he wanted Elma to hear it.', fan],
    // パレード
    ['游行的队伍里究竟有什么？艾米在信里留了谜底。换到《声》，先别等人开口，听吉他。',
      'パレードの正体は何だろう。答えはエイミーの手紙の中にある。「声」では歌を待たずにギターを聴いてみて。',
      'What passes by in this parade? Amy put the answer in a letter. On 声, listen for the guitar before you listen for a voice.', elma],
    // エルマ
    ['墨迹一封比一封淡。合上木箱前，艾米用最后一点墨水，写了一首以她为名的歌。',
      '手紙を追うごとにインクがかすれる。木箱を閉じる前、最後のひとしずくで書いた曲に、彼女の名がある。',
      'The ink grows fainter with each letter. Before closing the box, Amy spends the last of it on a song that bears her name.', fan],
    // 4/10
    ['快到唱片尽头，日历却翻回了四月。留一点时间，听听这几拍松松的摇摆。',
      'レコードも終わりに近いのに、暦は四月へ戻る。少しだけ、このゆるいビートに揺られていたい。',
      'The record is almost over and the calendar has slipped back to April. There is still time to sway to that loose beat.', fan],
    // だから僕は音楽を辞めた
    ['明明早就不弹琴了。可一坐到桌前，手指又在找那些看不见的琴键。',
      'とっくにピアノは辞めたのに。机の前に座ると、指がまた、そこにない鍵盤を探してしまう。',
      'He gave up the piano long ago. At a desk, his fingers still go looking for keys that aren’t there.', lyrics(21)],
  ],
  '2': [
    // 車窓
    ['车窗外，哪一处算是国境呢？等列车员来查护照，艾尔玛才知道，早就过了。',
      '車窓のどこが国境だったのだろう。車掌にパスポートを求められて、エルマはとっくに越えていたことに気づく。',
      'Which bit of the view was the border? Only when the conductor asks for her passport does Elma realize it’s behind her.', elma],
    // 憂一乗
    ['艾米的「藍」念作 i，艾尔玛用「憂」答了一声 You。她仰头望月的地方，在湖底。',
      'エイミーの「藍」は i。エルマは「憂」で You と返した。月を見上げる彼女のいる場所は、湖の底だ。',
      'Amy’s 藍 sounds like i. Elma answers with 憂, the sound of You. She looks up at the moon from the bottom of a lake.', elma],
    // 夕凪、某、花惑い
    ['楼房挡住了半边烟花。只剩半个圆，也足够让艾尔玛想起，他们曾经一起仰过头。',
      'ビルに隠れて、花火は半分しか見えない。半円の光に、エルマが二人で空を見上げた夜が重なる。',
      'A building cuts a firework in half. Half a circle of light is enough to recall a night when two people looked up together.', elma],
    // 雨とカプチーノ
    ['在艾尔玛的记忆里，初遇那天还在下雨。露台上，有个喝卡布奇诺的人，正低头写诗。',
      'エルマの記憶の中で、出会った日の雨がまだ降っている。テラスに、カプチーノを飲みながら詩を書く人がいる。',
      'In Elma’s memory it is still raining on the day they met. Out on the terrace, someone is writing a poem over a cappuccino.', elma],
    // 湖の街
    ['先是鞋底碾过沙子的细响。脚步停了，韦特恩湖的水还在一下一下地拍岸。',
      '砂を踏む音がざくざくとする。足音が止んでも、ヴェッテルン湖の波は繰り返し岸に寄せる。',
      'The crunch of footsteps on sand. They stop. The waves of Lake Vättern keep coming ashore.', elma],
    // 神様のダンス
    ['听钢琴跳起舞来。艾米说是神让他起舞，艾尔玛听着他的音乐，心里的神却是他。',
      'ピアノが踊りだす。神様に踊らされていると書いたエイミーが、彼の曲を聴くエルマにとっては神様だった。',
      'The piano dances. Amy wrote about a god who made him dance. To Elma, listening to his music, that god was Amy.', elma],
    // 雨晴るる
    ['艾米想写一座雨后的城。等艾尔玛写到六月，那座城里的雨，终于停了。',
      'エイミーが書きたかった雨上がりの街。エルマが六月を書くと、その街に降っていた雨がようやく止む。',
      'Amy wanted to write about a city after rain. By the time Elma writes her June, the rain has finally stopped.', elma],
    // 歩く
    ['艾尔玛走在他走过的街上。五月窗边的那抹花绿青，如今正沿着她的脸颊往下淌。',
      'エイミーの歩いた街をエルマが歩く。五月の窓辺にあった花緑青が、今は彼女の頬をつたっている。',
      'Elma walks the streets he walked. The green from the window in May is running down her cheek.', elma],
    // 心に穴が空いた
    ['暮色里，艾尔玛唱出了《夜紛い》的名字。胸口破了个小洞，心跳一声一声，像在替她缝补。',
      '夕暮れに、エルマが「夜紛い」と歌う。胸の小さな穴を、鼓動がひと針ずつ繕うように響く。',
      'At dusk Elma sings the words 夜紛い. Each heartbeat sounds like a stitch drawn across the little hole in her chest.', lyrics(28)],
    // 森の教会
    ['走进林子，艾尔玛认出了木箱里那张照片。现在，连照片里听不见的寂静也有了声音。',
      '森の中で、エルマは木箱の写真と同じ教会を見つけた。写真には写らなかった静けさまで、ここでは聴こえる。',
      'In the woods Elma recognizes the church from a photograph in the box. Here you can hear the quiet the photograph couldn’t hold.', elma],
    // 声
    ['吉他一响，《パレード》又经过了一次。这回艾尔玛把谜底写在了歌名上。',
      'ギターが鳴ると、もう一度「パレード」が通り過ぎる。今度はエルマが答えを曲名に書いている。',
      'At the sound of the guitar, the parade passes by once more. This time Elma has put the answer in the title.', elma],
    // エイミー
    ['翻到写着艾米名字的这一页，字迹忽然变了。一路学他写字的艾尔玛，终于用回了自己的笔迹。',
      'エイミーの名のあるページで、ふと字が変わる。彼の真似を続けてきたエルマが、自分の筆跡に戻っている。',
      'The handwriting changes on the page that bears Amy’s name. After all that time imitating his hand, Elma writes in her own.', elma],
    // 海底、月明かり
    ['气泡往上升。从水底望去，明明是白天，照下来的光却像月亮。',
      '泡が昇っていく。水の底から見上げると、昼の光が月明かりに見えた。',
      'Bubbles rise. From the bottom of the water, the light of day looks like moonlight.', elma],
    // ノーチラス
    ['醒过来需要多久？一艘潜艇从海底缓缓上浮，走过的正是从梦里到清醒的那段路。',
      '目を覚ますまでに、どれほどかかるだろう。海底から潜水艦が浮かび上がる。その深さだけ、夢の中にいた。',
      'How far is it from a dream to waking? A submarine rises slowly from the seabed, travelling just that distance.', elma],
  ],
  '15': [
    // 音楽泥棒の自白
    ['男人断断续续地讲着自己的一生。那些东拼西凑的声音，听到最后，竟拼出了贝多芬的《月光》。',
      '男がぽつりぽつりと半生を語る。拾い集めた音の断片が、最後にベートーヴェンの「月光」になる。',
      'A man tells his life in fits and starts. By the end the scattered sounds have pieced themselves into Beethoven’s Moonlight.', stolen],
    // 昼鳶
    ['从高处望下去，整片住宅区都在发亮。看得见别人家的灯火，却不知道那样的幸福值多少钱。',
      '高いところから、灯のともる住宅街を見下ろす。よその家の明かりは見えても、あの幸せの値段まではわからない。',
      'From up here you can see the lights of a whole neighbourhood. What you can’t see is how much that kind of happiness costs.', lyrics(32)],
    // 春ひさぎ
    ['一来一往，听着像在调情。可要是唱歌的人也得拿自己换口饭吃，这首歌又该卖多少钱？',
      '交わす言葉は色っぽい。けれど歌い手も自分を売って暮らすのなら、この歌にはいくらの値がつくのだろう。',
      'The voices flirt back and forth. If a singer has to sell a little of themselves to get by, what would this song cost?', stolen],
    // 爆弾魔
    ['整座城、整个夏天，连你也想一并抹掉。可唱到最后，他偏偏只想记得你。',
      '街も夏も、君まで消してしまいたかった。歌の終わりに覚えていたいのは、よりによって君だけだった。',
      'He wants the town gone, the summer gone, even you. By the end you’re the only thing he wants to remember.', lyrics(34)],
    // 青年期、空き巣
    ['听见格里格的《晨景》了吗？那时候，窃贼还年轻，听到什么好听的，都想据为己有。',
      'グリーグの「朝」が聴こえただろうか。泥棒はまだ若く、耳にした音を片っ端から自分のものにしたかった。',
      'Did you catch Grieg’s Morning Mood? The thief was young then. Every sound he liked, he wanted for his own.', stolen],
    // レプリカント
    ['空荡荡的电影院里，银幕上不断有人死去。你看着那部科幻片，歌里却在盼一个谁也不会死的将来。',
      'がらんとした映画館で、スクリーンの中の人が次々と死んでいく。君が観ているのはSFで、歌が夢見るのは誰も死ななくなる未来だ。',
      'In an empty cinema, one character after another dies on screen. You watch science fiction while the song dreams of a future in which nobody dies.', lyrics(35)],
    // 花人局
    ['一觉醒来，身边空了。洗手台上的牙刷、织到一半的围巾，怎么每一样都比人记得清楚？',
      '目を覚ますと隣に誰もいない。洗面台の歯ブラシも編みかけのマフラーも、どうして自分よりよく覚えているのだろう。',
      'No one beside you when you wake. How is it that a toothbrush and a half-knitted scarf remember more than you do?', lyrics(36)],
    // 朱夏期、音楽泥棒
    ['年轻时，听见什么都想偷。如今窃贼挑剔起来，萨蒂的《吉姆诺佩第》响了，才听出他这次看中了什么。',
      '若い頃は手当たり次第だった。今は音を選ぶ泥棒だ。サティの「ジムノペディ」が聴こえて、今度の獲物がわかる。',
      'In his youth the thief took everything. Now he picks his treasures. A phrase from Satie’s Gymnopédie gives this one away.', stolen],
    // 盗作
    ['最初是怎么接触音乐的？男人想起了父亲的唱片。',
      '最初に音楽に触れたのはいつだったか。男は父のレコードを思い出す。',
      'When did he first hear music? The man remembers his father’s records.', lyrics(37)],
    // 思想犯
    ['玻璃碎了，纸张撕开了。想让人听见的，怎么偏偏是道别以后，那天的夕阳有多好看。',
      '硝子が割れ、紙が裂ける。なのに伝えたいのは、別れたあとの夕陽がどれほどきれいだったかということ。',
      'Glass shatters. Paper tears. And what he wants someone to understand is how beautiful the sunset was after goodbye.', lyrics(38)],
    // 逃亡
    ['下了坡就是夜祭，屋檐下的风铃还在响。一路说着要逃去没人的小镇，真到了，才发现连你也不在。',
      '坂の下は夜祭り。軒先ではまだ風鈴が鳴っている。誰もいない街を目指して、着いてようやく気づいた。君もいない。',
      'A festival down the hill, a wind chime under the eaves. Only on reaching the empty town do you realize what empty means. You’re gone too.', lyrics(39)],
    // 幼年期、思い出の中
    ['躺在草地上，等天一点点暗下来。小时候，似乎有一整个傍晚可以这样等。',
      '原っぱに寝転んで、日が暮れるのを待つ。子供の頃には、そうして待てるだけの長い夕方があった。',
      'Lying in the grass, waiting for dusk. As a child you had a whole evening to spend like that.', stolen],
    // 夜行
    ['上一曲还躺在草地上等黄昏。等到夜色真的漫过来，那个孩子也长大了。',
      'さっきまで原っぱで夕暮れを待っていた。夜がやって来る頃には、あの子も大人になっている。',
      'A moment ago a child lay in the grass waiting for dusk. By the time night arrives, the child has grown up.', stolen],
    // 花に亡霊
    ['听着像是晴得晃眼的夏天，其实天早就黑了。只是有些花一开，那年夏天就又亮了起来。',
      '眩しいほどの夏が見えるのに、もう夜なのだ。花が咲くと、あの夏だけが明るさを取り戻す。',
      'It sounds like the glare of high summer, though it’s already night. A flower opens and one particular summer lights up again.', stolen],
  ],
  '18': [
    // 強盗と花束
    ['送给病危的妻子，同样一束花，从地里摘来和从店里抢来，到了她手上，还能看出分别吗？',
      '死を間近にした妻へ。野で摘んだ花束と、店先で奪った花束。彼女の手の中で、その違いは見えるだろうか。',
      'Flowers picked in a field, flowers snatched from a shop. Once they’re in his dying wife’s hands, can you tell them apart?', creation],
    // 春泥棒
    ['他和妻子一起看樱花。风每吹来一次，眼前就更好看一点，枝头的春天也就少了一点。',
      '妻と二人で桜を見る。風が吹くたびに花吹雪は美しくなり、枝に残る春は少なくなる。',
      'He watches the cherry blossoms with his wife. Each gust makes a lovelier flurry and leaves a little less spring on the branches.', creation],
    // 創作
    ['一声拍手，几声鸟鸣，连风也来和钢琴合奏了。旋律究竟是从哪一个声音开始的？',
      '手を打つ音、鳥のさえずり、風までがピアノと一緒に奏でている。どの音から旋律になったんだろう。',
      'A clap, birdsong, even the wind joins the piano. At what point did these sounds become a melody?', creation],
    // 風を食む
    ['快打烊了。货架上那颗十五日元的心，贴了打折的标签，还是没人带回家。',
      'もうすぐ閉店。棚の上の十五円の心は、値引きのシールがついても、まだ誰にも選ばれない。',
      'Almost closing time. Even with a discount sticker, the fifteen-yen heart is still on the shelf.', lyrics(44)],
    // 嘘月
    ['这么好的月亮，一个人看。拿漏了底的水瓢去舀爱，送到嘴边，还剩多少呢？',
      'こんなにいい月を一人で見ている。底の抜けた柄杓で愛をすくって、口もとまでどれほど残るだろう。',
      'All alone under such a beautiful moon. Scoop up love with a bottomless dipper. How much reaches your lips?', lyrics(45)],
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
    17: durations, 18: durations, 19: durations, 20: durations, 21: durations,
    22: durations, 23: durations, 24: durations, 25: durations,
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
// A single personal upload, outside the discography and listening tracker.
export const sunflowerVideo = 'https://www.youtube.com/watch?v=sh-_Arc_Rh0';

// Pair the exact video, not just a song title. 春の夢 uses the full animated
// short 冬のおくりもの, not the standalone theme song.
const reposts = new Map([
  [artwork['collab-n-haru-no-yume'][1], 'https://www.bilibili.com/video/BV1mV4y197cL/'],
  [artwork['collab-n-gunjou'][1], 'https://www.bilibili.com/video/BV12s411r7b5/'],
  [artwork['collab-s-romance'][1], 'https://www.bilibili.com/video/BV1Av4y1L77T/'],
  [artwork['collab-s-melt'][1], 'https://www.bilibili.com/video/BV1eE41197wf/'],
  [artwork['collab-s-ソウルズ'][1], 'https://www.bilibili.com/video/BV1sts6eVEHd/'],
  [sunflowerVideo, 'https://www.bilibili.com/video/BV1uW33zdEps/'],
]);

export function bilibiliRepost(original: string) {
  return reposts.get(original);
}

const destinations = new Set([
  sunflowerVideo,
  ...reposts.values(),
  ...Object.values(sectionReferences).flat().map(ref => ref.url),
  ...Object.values(tieIns).map(row => row[3]),
  ...Object.values(notes).flat().map(row => row[3]),
  ...Object.values(artwork).flatMap(row => Object.values(row)),
  ...Object.values(stage).flatMap(row => Object.values(row).map(ref => ref.url)),
]);

export function isTrackReference(url: unknown): boolean {
  return typeof url === 'string' && url.startsWith('https://') && destinations.has(url);
}
