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
    ['艾尔玛，开箱以后，先读八月的最后一天。\n这句叮嘱，我也留到了最后才写。',
      '木箱が届く。エルマが最初に開く手紙を、エイミーは旅の終わりまで書かずにいた。',
      'The box arrives. The first letter Elma opens is the one Amy waited until the end of his journey to write.', fan],
    // 藍二乗
    ['艾尔玛，今天的天蓝了两次。一次在我眼里，一次在墨水里。',
      '見上げた空の藍が、涙で二重に滲む。紙の上では、その藍がインクの色になる。',
      'Through tears, the blue of the sky doubles. On the page, it is the colour of ink.', fan],
    // 八月、某、月明かり
    ['东伏见的高架桥，小平，富士见通。脚下蹬得飞快，月亮还在车把上。',
      '月明かりの下、東伏見の高架を自転車で駆ける。小平、富士見通り。地名が車輪の速さを追いかける。',
      'A bicycle races past the Higashifushimi overpass in moonlight. Kodaira, Fujimi-dōri. The place names can barely keep up.', lyrics(13)],
    // 詩書きとコーヒー
    ['咖啡凉了。写完这一行就喝。\n写到你，又多了一行。',
      'あの日、エイミーは詩を書いていた。『エルマ』の同じ曲順には、その姿を見ていた人がいる。',
      'Amy bends over a poem. In the very same place on Elma’s record, you meet the person who was watching him write.', elma],
    // 7/13
    ['七月十三日。先搁一搁笔，让桌上的东西跟着拍子轻轻晃一会儿。',
      '八月から七月へ戻り、歌声がしばらく休む。ゆったりと揺れるビートのうちに、七月十三日が過ぎていく。',
      'Back from August to July. The voice rests a while and the thirteenth of July passes in the sway of the beat.', fan],
    // 踊ろうぜ
    ['脚跟，脚尖，转个身。真有意思，我供起来的那位神，连我下一步往哪儿踩都要管。',
      '踊りを導くのは誰だろう。芸術を神様と仰いだエイミーは、いつしかその神様に踊らされている。',
      'Who leads the dance? Amy made a god of art. Now it decides his every step.', elma],
    // 六月は雨上がりの街を書く
    ['老城的雨大得连门都出不了。我在纸上把雨停了，沿街走了一趟。',
      '題名の中ではもう雨が上がっている。詞を書いた日のガムラスタンは、外に出る気も失せるほどの土砂降りだった。',
      'The title promises a city after rain. In Stockholm’s old town, the downpour that gave rise to the song kept its writer indoors.', fan],
    // 五月は花緑青の窓辺から
    ['五月的空教室，风把窗帘吹得很高。我在窗边调了一下午的绿，还差一点水。',
      '誰もいない教室でカーテンがふくらむ。花緑青はどんな色だろう。涙のところでもう一度、窓辺を見る。',
      'A curtain billows in an empty classroom. What shade of green is in the title? Look back at the window when the tears come.', lyrics(17)],
    // 夜紛い
    ['再响一点。隔着这么远，只要能在你心上打出一个小小的洞，走调也成。',
      'どれだけ歌えば心に風穴が開くのだろう。次の一枚で、その穴に触れるのはエルマだ。',
      'How loud must a song be to pierce a heart? One record later, Elma feels the hole it left.', elma],
    // 5/6 · the order of the songs
    ['五月六日。艾尔玛，七月的事我已经告诉你了。\n现在来说说五月。',
      '七月のあとに、なぜ五月が来るのだろう。日付を追えば旅の道順に、曲を追えばエルマに聴かせたかった順になる。',
      'May after July? Follow the dates for the journey Amy took. Follow the music for the way he wanted Elma to hear it.', fan],
    // パレード
    ['整夜有一支队伍，在我喉咙深处走。等天亮了，你猜，谁会先走出来？',
      'パレードの正体は何だろう。答えはエイミーの手紙の中にある。「声」では歌を待たずにギターを聴いてみて。',
      'What passes by in this parade? Amy put the answer in a letter. On 声, listen for the guitar before you listen for a voice.', elma],
    // エルマ
    ['墨水快没了。省着点写，还够写一遍。\n艾尔玛。',
      '手紙を追うごとにインクがかすれる。木箱を閉じる前、最後のひとしずくで書いた曲に、彼女の名がある。',
      'The ink grows fainter with each letter. Before closing the box, Amy spends the last of it on a song that bears her name.', fan],
    // 4/10
    ['四月十日。信纸只剩薄薄一张，整个夏天倒还在前头。',
      'レコードも終わりに近いのに、暦は四月へ戻る。少しだけ、このゆるいビートに揺られていたい。',
      'The record is almost over and the calendar has slipped back to April. There is still time to sway to that loose beat.', fan],
    // だから僕は音楽を辞めた
    ['我早就不弹琴了。\n手指还在桌上找下一个音。',
      'とっくにピアノは辞めたのに。机の前に座ると、指がまた、そこにない鍵盤を探してしまう。',
      'He gave up the piano long ago. At a desk, his fingers still go looking for keys that aren’t there.', lyrics(21)],
  ],
  '2': [
    // 車窓
    ['列车员来查护照，我才知道已经过了国境。刚才一直看着窗外，连眼睛都没舍得眨。',
      '車窓のどこが国境だったのだろう。車掌にパスポートを求められて、エルマはとっくに越えていたことに気づく。',
      'Which bit of the view was the border? Only when the conductor asks for her passport does Elma realize it’s behind her.', elma],
    // 憂一乗
    ['今天的月亮升得很慢。我在湖底吐了一个泡泡，看它一路赶上去。',
      'エイミーの「藍」は i。エルマは「憂」で You と返した。月を見上げる彼女のいる場所は、湖の底だ。',
      'Amy’s 藍 sounds like i. Elma answers with 憂, the sound of You. She looks up at the moon from the bottom of a lake.', elma],
    // 夕凪、某、花惑い
    ['楼房挡住了半朵烟花。我们两个，不约而同地往同一边歪了歪头。',
      'ビルに隠れて、花火は半分しか見えない。半円の光に、エルマが二人で空を見上げた夜が重なる。',
      'A building cuts a firework in half. Half a circle of light is enough to recall a night when two people looked up together.', elma],
    // 雨とカプチーノ
    ['露台上，写诗的人低着头。\n我等了好几行，他也没喝那杯咖啡。',
      'エルマの記憶の中で、出会った日の雨がまだ降っている。テラスに、カプチーノを飲みながら詩を書く人がいる。',
      'In Elma’s memory it is still raining on the day they met. Out on the terrace, someone is writing a poem over a cappuccino.', elma],
    // 湖の街
    ['沙子在鞋底下响，湖水在岸边响。试着站住不动，韦特恩湖就多走了几步。',
      '砂を踏む音がざくざくとする。足音が止んでも、ヴェッテルン湖の波は繰り返し岸に寄せる。',
      'The crunch of footsteps on sand. They stop. The waves of Lake Vättern keep coming ashore.', elma],
    // 神様のダンス
    ['你说起神的时候，我总想起你弹琴的手。\n这一步，该换哪只脚了？',
      'ピアノが踊りだす。神様に踊らされていると書いたエイミーが、彼の曲を聴くエルマにとっては神様だった。',
      'The piano dances. Amy wrote about a god who made him dance. To Elma, listening to his music, that god was Amy.', elma],
    // 雨晴るる
    ['六月。今天走过你写的那条街。\n雨真的停了。',
      'エイミーが書きたかった雨上がりの街。エルマが六月を書くと、その街に降っていた雨がようやく止む。',
      'Amy wanted to write about a city after rain. By the time Elma writes her June, the rain has finally stopped.', elma],
    // 歩く
    ['走着走着，脸颊上有一线凉意。原来你说的花绿青，要这样才调得出来。',
      'エイミーの歩いた街をエルマが歩く。五月の窓辺にあった花緑青が、今は彼女の頬をつたっている。',
      'Elma walks the streets he walked. The green from the window in May is running down her cheek.', elma],
    // 心に穴が空いた
    ['胸口破了一个小洞。风从那儿进来，哼的是你的《夜紛い》。',
      '夕暮れに、エルマが「夜紛い」と歌う。胸の小さな穴を、鼓動がひと針ずつ繕うように響く。',
      'At dusk Elma sings the words 夜紛い. Each heartbeat sounds like a stitch drawn across the little hole in her chest.', lyrics(28)],
    // 森の教会
    ['树林深处，和照片上一模一样的教堂。站到你按下快门的地方，四周一下子静了。',
      '森の中で、エルマは木箱の写真と同じ教会を見つけた。写真には写らなかった静けさまで、ここでは聴こえる。',
      'In the woods Elma recognizes the church from a photograph in the box. Here you can hear the quiet the photograph couldn’t hold.', elma],
    // 声
    ['天亮了。吉他把那支队伍又领了一遍。\n这回我认得，是你的声音。',
      'ギターが鳴ると、もう一度「パレード」が通り過ぎる。今度はエルマが答えを曲名に書いている。',
      'At the sound of the guitar, the parade passes by once more. This time Elma has put the answer in the title.', elma],
    // エイミー
    ['一路上，连笔迹也学得像你。\n写下「艾米」，认出了自己的字。',
      'エイミーの名のあるページで、ふと字が変わる。彼の真似を続けてきたエルマが、自分の筆跡に戻っている。',
      'The handwriting changes on the page that bears Amy’s name. After all that time imitating his hand, Elma writes in her own.', elma],
    // 海底、月明かり
    ['气泡们争先恐后地上浮。我留在湖底，看了整整一个白天的月亮。',
      '泡が昇っていく。水の底から見上げると、昼の光が月明かりに見えた。',
      'Bubbles rise. From the bottom of the water, the light of day looks like moonlight.', elma],
    // ノーチラス
    ['闹钟在水面上响。等我慢慢浮上来，房间里已经是早晨了。',
      '目を覚ますまでに、どれほどかかるだろう。海底から潜水艦が浮かび上がる。その深さだけ、夢の中にいた。',
      'How far is it from a dream to waking? A submarine rises slowly from the seabed, travelling just that distance.', elma],
  ],
  '15': [
    // 音楽泥棒の自白
    ['这里一句，那里半句。我的一生交代完了。\n您听出来了？对，贝多芬的《月光》。',
      '男がぽつりぽつりと半生を語る。拾い集めた音の断片が、最後にベートーヴェンの「月光」になる。',
      'A man tells his life in fits and starts. By the end the scattered sounds have pieced themselves into Beethoven’s Moonlight.', stolen],
    // 昼鳶
    ['天一黑，这片住宅区就富得不得了。每扇窗里都有一样我想要的东西。',
      '高いところから、灯のともる住宅街を見下ろす。よその家の明かりは見えても、あの幸せの値段まではわからない。',
      'From up here you can see the lights of a whole neighbourhood. What you can’t see is how much that kind of happiness costs.', lyrics(32)],
    // 春ひさぎ
    ['靠近些，价钱好商量。您想听的那句，我还可以再唱一遍。',
      '交わす言葉は色っぽい。けれど歌い手も自分を売って暮らすのなら、この歌にはいくらの値がつくのだろう。',
      'The voices flirt back and forth. If a singer has to sell a little of themselves to get by, what would this song cost?', stolen],
    // 爆弾魔
    ['城也好，夏天也好，统统炸个干净。\n等一下。让我先把你的样子背下来。',
      '街も夏も、君まで消してしまいたかった。歌の終わりに覚えていたいのは、よりによって君だけだった。',
      'He wants the town gone, the summer gone, even you. By the end you’re the only thing he wants to remember.', lyrics(34)],
    // 青年期、空き巣
    ['那时候我手脚很轻。进屋一趟，揣走了格里格的一个早晨。',
      'グリーグの「朝」が聴こえただろうか。泥棒はまだ若く、耳にした音を片っ端から自分のものにしたかった。',
      'Did you catch Grieg’s Morning Mood? The thief was young then. Every sound he liked, he wanted for his own.', stolen],
    // レプリカント
    ['银幕上不断有人死去。放映厅里空荡荡的，借着一阵白光，我看了看邻座的你。',
      'がらんとした映画館で、スクリーンの中の人が次々と死んでいく。君が観ているのはSFで、歌が夢見るのは誰も死ななくなる未来だ。',
      'In an empty cinema, one character after another dies on screen. You watch science fiction while the song dreams of a future in which nobody dies.', lyrics(35)],
    // 花人局
    ['谁的牙刷，谁的杯子，谁织到一半的围巾。\n我在自己家里，样样都得猜。',
      '目を覚ますと隣に誰もいない。洗面台の歯ブラシも編みかけのマフラーも、どうして自分よりよく覚えているのだろう。',
      'No one beside you when you wake. How is it that a toothbrush and a half-knitted scarf remember more than you do?', lyrics(36)],
    // 朱夏期、音楽泥棒
    ['这一回，我在萨蒂的《吉姆诺佩第》里挑了很久。只取几小节就好。',
      '若い頃は手当たり次第だった。今は音を選ぶ泥棒だ。サティの「ジムノペディ」が聴こえて、今度の獲物がわかる。',
      'In his youth the thief took everything. Now he picks his treasures. A phrase from Satie’s Gymnopédie gives this one away.', stolen],
    // 盗作
    ['您问我，头一回听见音乐是什么时候？\n那张唱片是父亲的。',
      '最初に音楽に触れたのはいつだったか。男は父のレコードを思い出す。',
      'When did he first hear music? The man remembers his father’s records.', lyrics(37)],
    // 思想犯
    ['摔碎玻璃，撕烂稿纸。好容易有人听了，我又只想说，那天的晚霞真好看。',
      '硝子が割れ、紙が裂ける。なのに伝えたいのは、別れたあとの夕陽がどれほどきれいだったかということ。',
      'Glass shatters. Paper tears. And what he wants someone to understand is how beautiful the sunset was after goodbye.', lyrics(38)],
    // 逃亡
    ['顺着风铃声下坡，正赶上夜祭。我一路挑着没人的小巷走，一路回头。',
      '坂の下は夜祭り。軒先ではまだ風鈴が鳴っている。誰もいない街を目指して、着いてようやく気づいた。君もいない。',
      'A festival down the hill, a wind chime under the eaves. Only on reaching the empty town do you realize what empty means. You’re gone too.', lyrics(39)],
    // 幼年期、思い出の中
    ['小时候，躺在草地上看天黑，得躺好久。久到能看清一根草的影子慢慢爬过手背。',
      '原っぱに寝転んで、日が暮れるのを待つ。子供の頃には、そうして待てるだけの長い夕方があった。',
      'Lying in the grass, waiting for dusk. As a child you had a whole evening to spend like that.', stolen],
    // 夜行
    ['还记得躺在草地上的那个下午吗？天总算黑了。我们也走出了好远。',
      'さっきまで原っぱで夕暮れを待っていた。夜がやって来る頃には、あの子も大人になっている。',
      'A moment ago a child lay in the grass waiting for dusk. By the time night arrives, the child has grown up.', stolen],
    // 花に亡霊
    ['明明已经是夜里了。一想起你坐在树荫下吃冰的样子，我就眯起了眼睛。',
      '眩しいほどの夏が見えるのに、もう夜なのだ。花が咲くと、あの夏だけが明るさを取り戻す。',
      'It sounds like the glare of high summer, though it’s already night. A flower opens and one particular summer lights up again.', stolen],
  ],
  '18': [
    // 強盗と花束
    ['一束花，钱还差一点。隔壁花店今天又歇业。\n我把她收到花的样子，先想了一遍。',
      '死を間近にした妻へ。野で摘んだ花束と、店先で奪った花束。彼女の手の中で、その違いは見えるだろうか。',
      'Flowers picked in a field, flowers snatched from a shop. Once they’re in his dying wife’s hands, can you tell them apart?', creation],
    // 春泥棒
    ['风一来，她就抬头。\n我盼着风来，又数着枝头的花。',
      '妻と二人で桜を見る。風が吹くたびに花吹雪は美しくなり、枝に残る春は少なくなる。',
      'He watches the cherry blossoms with his wife. Each gust makes a lovelier flurry and leaves a little less spring on the branches.', creation],
    // 創作
    ['我只拍了一下手。风接了过去，鸟也接了过去。轮到钢琴，已经是一支曲子了。',
      '手を打つ音、鳥のさえずり、風までがピアノと一緒に奏でている。どの音から旋律になったんだろう。',
      'A clap, birdsong, even the wind joins the piano. At what point did these sounds become a melody?', creation],
    // 風を食む
    ['快打烊了。一颗心，十五日元。\n折价的贴纸又盖上去一层。',
      'もうすぐ閉店。棚の上の十五円の心は、値引きのシールがついても、まだ誰にも選ばれない。',
      'Almost closing time. Even with a discount sticker, the fifteen-yen heart is still on the shelf.', lyrics(44)],
    // 嘘月
    ['这么好的月亮，独自看了半宿。拿漏了底的水瓢去舀，还没送到唇边，又是一轮满月。',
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
