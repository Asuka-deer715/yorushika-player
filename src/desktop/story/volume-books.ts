import type { Volume } from './story-volumes.js';

export const books = [
  {
    id: '30',
    sections: [
      // J-WAVE, 2023-04-14, the order of work and the rehearsal take of 都落ち
      // https://news.j-wave.co.jp/2023/04/content-1623.html
      {
        key: 'portrait', source: 'portrait', tracks: [1, 2, 3, 4, 5], cover: 1,
        title: ['夏の肖像', '夏の肖像', 'Portrait of Summer'],
        more: [
          '《都落ち》取材的和歌里，女子在清晨渡河去见心上人。n-buna 从中读出了离别。他把对方的脑海想成一座都城，把渐渐从那个人的记忆里消失，写成离开都城。',
          '「都落ち」のもとになった万葉歌では、女性が早朝に川を渡って恋しい人に会いに行く。そこから別れの気配をすくったn-bunaは、相手の頭の中を都に見立て、そこから自分が消えていくことを歌にした。',
          'In the verse from the Man’yōshū behind 都落ち, a woman crosses a river at dawn to see the one she loves. What stayed with n-buna was the possibility of parting. He pictured the other person’s mind as a capital city, and the end of a memory as an exile.',
        ],
        text: [
          '第一章里，加藤隆先听歌，再动笔作画。《都落ち》里那声清嗓，原是 suis 试录时给自己鼓劲。n-buna 听着像有人正要吟诗，就把它留了下来。',
          '第一章では、加藤隆が曲を聴いてから絵筆を取った。「都落ち」で聞こえる咳払いは、仮録りでsuisが気合を入れたときのもの。今にも詩を吟じそうなその一声を、n-bunaは曲に残した。',
          'For the first chapter, Ryu Kato listened to the songs before he painted. In a rehearsal for 都落ち, suis cleared her throat to steady herself. To n-buna it sounded like someone about to recite a poem, so he kept it.',
        ],
      },
      // https://www.aozora.gr.jp/cards/000081/files/462_15405.html
      // https://yorushika.com/lyrics/detail/54/
      {
        key: 'portrait-wind', source: 'portrait', tracks: [6, 7, 8, 9, 10], cover: 9,
        title: ['等风的人', '風を待つ人', 'Waiting for the Wind'],
        more: [
          '宫泽贤治的另一篇童话《やまなし》，在开头就写到了幻灯。n-buna 和加藤隆商量画集的名字时，从那里取了《幻燈》两个字。歌名里的风和封面上的书名，都能循着同一位作家找回去。',
          '宮沢賢治のもう一つの童話「やまなし」には、冒頭に幻燈が出てくる。n-bunaと加藤隆が画集の題を考えたときに選んだのは、その二文字だった。曲名の風も画集の題も、同じ作家に行き着く。',
          'The opening of another story by Kenji Miyazawa, やまなし, mentions a magic lantern. When n-buna and Ryu Kato discussed a title for the book, they chose those two characters, 幻燈. The wind in the song and the book’s title lead back to the same writer.',
        ],
        text: [
          '宫泽贤治的《風の又三郎》一开篇，风就要吹走青核桃和酸木瓜。夜鹿的《又三郎》里，有人把脚伸进水洼，打了个大哈欠，等了好久才唱到这两句。',
          '宮沢賢治の『風の又三郎』は、青い胡桃も酸っぱいかりんも吹き飛ばす風の歌で始まる。ヨルシカの「又三郎」では、水たまりに足を入れて大あくび。風を待ち続けて、ようやくあの二行にたどり着く。',
          'Miyazawa’s story opens with a call for the wind to sweep away green walnuts and sour quinces. In 又三郎, a foot dips into a puddle. A long yawn, a long wait, and at last those two lines return.',
        ],
      },
      // https://www.gutenberg.org/files/902/902-h/902-h.htm
      // https://yorushika.com/lyrics/detail/59/
      {
        key: 'portrait-prince', source: 'portrait', tracks: [11, 12, 13, 14, 15], cover: 14,
        title: ['剑柄上的红宝石', '剣の柄のルビー', 'The Ruby on the Sword'],
        more: [
          '王子不能离开底座，燕子替他把宝石送给城里的人。到了《左右盲》，一件件失去的还有记忆。n-buna 说，时间久了，连那个人的脸和小动作也一点点记不清了，就像忽然分不清左右。',
          '台座から動けない王子の代わりに、ツバメが街の人々へ宝石を届ける。「左右盲」で少しずつ失われるのは記憶でもある。相手の顔や仕草を忘れていく感覚を、左右がわからなくなることに重ねたとn-bunaは語った。',
          'The prince is fixed to his pedestal, so the swallow carries his jewels to people in the city. The loss in 左右盲 also concerns memory. For n-buna, losing the details of a familiar face or gesture felt like losing the distinction between left and right.',
        ],
        text: [
          '王尔德的《快乐王子》里，燕子从王子剑柄上衔走一颗红宝石。《左右盲》唱到这颗宝石之前，还在想，那本小说当时是拿在左手，还是右手？',
          'ワイルドの『幸福な王子』で、ツバメは王子の剣の柄からルビーをくわえて飛び立つ。「左右盲」にその石が出てくる少し前、ふと記憶が曖昧になる。君が小説を持っていたのは、右手だったか、左手だったか。',
          'In Oscar Wilde’s The Happy Prince, a swallow carries off the ruby from the prince’s sword hilt. Before the jewel appears in 左右盲, the singer is trying to recall something smaller. Which hand held the novel?',
        ],
      },
      // https://news.j-wave.co.jp/2023/04/content-1623.html
      // https://skream.jp/feature/2023/04/yorushika.php
      {
        key: 'animals', source: 'animals', tracks: [16, 17, 18, 19], cover: 16,
        title: ['踊る動物', '踊る動物', 'Dancing Animals'],
        more: [
          '画集里的十个夜晚，到了 2024 年《月と猫のダンス》有明场，又有了朗读剧的讲法。和恋人分开后，画家住进海边的房间。画不下去时，他就走到旧钢琴旁，弹自己会的那几小节《月光》。',
          '画集の十の夜を、2024年の有明公演「月と猫のダンス」では朗読劇からもたどれる。恋人と別れた画家は海辺の部屋に住んでいる。絵に行き詰まると、古いピアノで、唯一弾ける「月光」の冒頭をなぞる。',
          'The 2024 Ariake production of 月と猫のダンス gives the animal paintings a stage story. A painter lives by the sea after parting from his lover. Whenever his work stalls, he sits at an old piano and plays the opening of Beethoven’s Moonlight, the little he knows.',
        ],
        text: [
          '翻到第二章，这回是加藤隆先画下跳舞的动物，n-buna 对着画写曲。十个夜晚里，只有《第一夜》听得见 suis 的歌声。',
          '第二章では、先に加藤隆が踊る動物を描き、その絵を見てn-bunaが曲をつけた。十の夜のうち、suisの歌声が聞こえるのは「第一夜」だけだ。',
          'In the second chapter, Kato painted the dancing animals first and n-buna wrote music to the pictures. Of the ten nights, only the first carries the voice of suis.',
        ],
      },
      // The 2024 staging, not a one-to-one key to the paintings
      // https://diskgarage.com/digaonline/liverepo/199825
      {
        key: 'animals-studio', source: 'animals', tracks: [20, 21, 22], cover: 20,
        title: ['画家的房间', '絵描きの部屋', 'The Painter’s Room'],
        more: [
          '画家想把脑海里的风景原样留在画布上，却总画不出来。一天，琴声响起，他发现屋子周围的动物有了反应。演出里，乐手们也拿起各自的乐器，替动物们发出叫声。',
          '頭に浮かぶ風景をそのまま描きたいのに、絵筆が進まない。ある日、ピアノを弾くと、部屋の周りの動物たちがその音に反応していることに気づく。舞台ではバンドのメンバーが楽器で動物の鳴き声を演じた。',
          'He wants to put the landscape in his mind straight onto canvas, but his brush stalls. One day he notices the animals outside responding to his piano. On stage, the musicians give the animals voices on their instruments.',
        ],
        text: [
          '在《月と猫のダンス》的舞台上，飞虫、变色龙、鹿和猫头鹰先后来到画家的房间。等画家又想画画了，《第五夜》才响起来。演出临近尾声，台上摆出了十幅画。',
          '「月と猫のダンス」の舞台で、絵描きの部屋を羽虫、カメレオン、鹿、フクロウが訪れる。もう一度絵を描きたくなったところで「第五夜」が流れた。終幕には、舞台に十枚の絵が並んだ。',
          'On stage in 月と猫のダンス, a winged insect, a chameleon, a deer and an owl visited a painter’s room. When he wanted to paint again, 第五夜 began. By the final scene, ten paintings stood on stage.',
        ],
      },
      // A literary parallel, not a claim that the whole book adapts Sōseki
      // https://skream.jp/feature/2023/04/yorushika.php
      // https://www.aozora.gr.jp/cards/000148/files/799_14972.html
      // https://yorushika.com/lyrics/detail/61/
      {
        key: 'animals-lily', source: 'animals', tracks: [23, 24, 25], cover: 25,
        title: ['翻回第一夜', '第一夜に戻る', 'Back to the First Night'],
        more: [
          '有明场的最后一幕是画展。十幅画画的都是来过房间的动物。画家的旧恋人也来了，由 suis 饰演。两人久别重逢，聊着聊着，他才意识到，时间也一直在她身上流过。',
          '有明公演の幕切れは展覧会。並ぶ十枚には、部屋を訪れた動物たちが描かれている。そこへsuisが演じるかつての恋人がやってくる。久しぶりに言葉を交わし、画家は彼女にも同じように時が流れていたことに気づく。',
          'The Ariake performance ends at an exhibition of ten paintings of the animals that visited the room. The painter’s former lover, played by suis, arrives. As they talk again after so long, he realises that time has been passing for her too.',
        ],
        text: [
          '读到《第十夜》，不妨翻回开头，和夏目漱石的《梦十夜》对读。漱石笔下，等了一百年的人闻到白百合的香气。夜鹿的《第一夜》里，花香在奔跑的路上。',
          '「第十夜」まで来たら、最初の夜に戻って夏目漱石の『夢十夜』と読み比べてみる。漱石の「第一夜」では、百年待った人の鼻先で白百合が匂う。ヨルシカの「第一夜」では、駆けていく道に白百合が香る。',
          'After the tenth night, revisit the first with Natsume Sōseki’s Ten Nights of Dreams. In his first dream, a century of waiting ends with the scent of a white lily. In 第一夜, that fragrance follows a runner down a path.',
        ],
      },
    ],
  },
  {
    id: '70',
    sections: [
      // https://yorushika.com/discography/detail/69/
      // https://music.apple.com/us/album/second-person/1876728371 — Early morning, mailbox and Sunny
      {
        key: 'second-person-letter', source: 'second-person', tracks: [1, 2, 3, 4, 5, 6, 7, 8], cover: 8,
        title: ['第一封信', '最初の手紙', 'The First Letter'],
        more: [
          '这场通信持续了半年。三十二个信封有厚有薄，里面夹着少年写的诗，也有老师用红笔写下的批语。老师让他想象一片辽阔的沙海，自己要从中找出一粒琥珀。',
          '往復書簡は半年にわたる。三十二通の封筒には厚いものも薄いものもあり、少年の詩と先生の赤い添削が入っている。先生が少年に示したのは、広い砂の海から一粒の琥珀を探すというたとえだった。',
          'The correspondence lasts half a year. Some of the thirty-two envelopes are thick, others thin. They hold the boy’s poems and his teacher’s corrections in red. The teacher gives him an image to work with, one piece of amber to find in a sea of sand.',
        ],
        text: [
          '少年看见一张传单，写信请老师替他改诗。唱片开头，剪刀剪开信封，乐器一件件加进来。听到《晴る》的最后一句，伴奏又一下子收住了。',
          'チラシを見た少年が、自作の詩を添削してほしいと先生に手紙を書く。アルバムの冒頭、はさみで封を切る音に楽器が一つずつ重なる。「晴る」の最後の一節で、ふっと伴奏が消える。',
          'A boy sees a leaflet and writes to ask a teacher to look over his poems. The album begins with the snip of scissors opening an envelope. The instruments enter one by one. On the last line of 晴る, they fall silent together.',
        ],
      },
      // https://ototoy.jp/feature/2026030402/2
      // https://shoshimin-anime.com/news/index00950000.html
      {
        key: 'second-person-quotation', source: 'second-person', tracks: [9, 10, 11, 12, 13, 14, 15], cover: 11,
        title: ['借来的月亮', '借りてきた月', 'A Borrowed Moon'],
        more: [
          '把《忘れてください》《修羅》和《火星人》放在一起听，能听到北原白秋、宫泽贤治和萩原朔太郎的回声。n-buna 说，几年前为不同作品写这些歌时，他就已经在为少年后来走出的那一步做准备。',
          '「忘れてください」「修羅」「火星人」を並べると、北原白秋、宮沢賢治、萩原朔太郎の言葉が響く。別々の作品に向けて曲を書きながら、何年もかけて少年が踏み出す一歩を準備していたとn-bunaは語った。',
          '忘れてください, 修羅 and 火星人 echo Hakushū Kitahara, Kenji Miyazawa and Sakutarō Hagiwara. As n-buna wrote songs for different projects over several years, he was already preparing the step the boy would eventually take.',
        ],
        text: [
          '少年写诗，常借别人的句子。《火星人》里，猫尾尖上那弯细月借自萩原朔太郎的《猫》。n-buna 让这行诗变了几次模样，最后才唱出原句。',
          '少年は詩を書くとき、よく誰かの言葉を借りる。「火星人」で猫の尾の先にかかる細い月は、萩原朔太郎の「猫」から。n-bunaはその一行を少しずつ変え、最後に原詩のまま聴かせた。',
          'The boy often borrows lines for his poems. The sliver of moon at the tip of a cat’s tail in 火星人 comes from Sakutarō Hagiwara’s poem Cat. Only after several variations does the original line come through.',
        ],
      },
      // https://yorushika.com/lyrics/detail/80/
      // https://yorushika.com/lyrics/detail/8/
      // https://ototoy.jp/feature/2026030402/2
      {
        key: 'second-person', source: 'second-person', tracks: [16, 17, 18], cover: 18,
        title: ['写给老师', '先生へ', 'Dear Teacher'],
        more: [
          '起初，少年想问的是诗该怎么写。信一来一往，有些地方渐渐让他觉得不对劲。他开始追问，信那头的老师究竟是怎样的人。n-buna 说，其中一封信还会突然转向正在拆信的读者。',
          '初めに知りたかったのは、詩をどう書けばいいか。手紙を交わすうちに、少年は小さな違和感を覚え、先生がどんな人なのかを尋ねる。n-bunaによれば、ある手紙で物語はふいに、封を切った読者のほうを向く。',
          'At first the boy wants help with his poems. As the letters pass between them, something feels amiss. He begins to ask what kind of person his teacher is. In one letter, n-buna says, the story suddenly turns towards the reader opening the envelope.',
        ],
        text: [
          '《啄木鳥》里，笔尖还在敲桌子。下一首《ヒッチコック》一声声唤着老师。早在写这首歌时，n-buna 就想过，有个少年会把自己的诗寄给老师。',
          '「啄木鳥」で机をたたいていたのは筆の先。次の「ヒッチコック」では何度も先生に呼びかける。この曲を書いた頃から、n-bunaは先生に詩を送る少年を思い描いていた。',
          'In 啄木鳥, a pen taps against a desk. The next song, ヒッチコック, calls out to a teacher again and again. Even when he first wrote it, n-buna had a boy in mind who would send a teacher his poems.',
        ],
      },
      // https://ototoy.jp/feature/2026030402/2
      // https://yorushika.com/lyrics/detail/81/
      {
        key: 'second-person-pen', source: 'second-person', tracks: [19, 20], cover: 20,
        title: ['自己的笔', '自分の筆で', 'A Pen of His Own'],
        more: [
          '写这两个人时，n-buna 要亲手批改自己写的诗。他想起小时候握住笔、却不知道该写什么的自己，再从长大后的自己这边落下批语。这是他写信时采用的两种视角。',
          '二人の手紙を書くために、n-bunaは自分で書いた詩を自分で添削した。筆を取っても何を書けばよいかわからなかった幼い自分と、そこへ言葉を返す大人の自分。執筆の際に置いた二つの視点だ。',
          'Writing both sides meant correcting his own poems. To write the boy, n-buna remembered holding a pen as a child with no idea how to begin. He wrote the replies from the perspective of his older self. These were his two vantage points as a writer.',
        ],
        text: [
          '《千鳥》开头，风在外面呼唤。唱到后来，换成了「我」呼唤风。n-buna 说，少年从这里开始摸索，慢慢明白引用也只是手里的一支笔。',
          '「千鳥」の初めには外で風が呼んでいる。やがて風を呼ぶのは「私」になる。引用も手にした筆の一本にすぎないと少年が気づく、そのきっかけがこの曲だとn-bunaは言う。',
          'At the start of 千鳥 the wind is calling outside. By the end, the singer calls to the wind. For n-buna, this is where the boy begins to see that quotation is only one of the pens in his hand.',
        ],
      },
      // https://yorushika.com/lyrics/detail/82/
      // https://music.apple.com/us/album/second-person/1876728371 — Paddle and To the sea
      {
        key: 'second-person-sea', source: 'second-person', tracks: [21, 22], cover: 22,
        title: ['向海而去', '海へ', 'To the Sea'],
        more: [
          '读到这片沙海，不妨再想想老师信里那一粒琥珀。读到结尾，OTOTOY 的采访者看到的是少年独自迈步。对 n-buna 来说，明白自己还有别的写法，已经是向前走下去所必需的一小步。',
          '砂の海から先生の手紙にあった琥珀を思い出すと、最初の手紙まで読み返したくなる。結末に少年が一人で歩き出す姿を見たのはOTOTOYの聞き手。ほかの書き方もあると知る小さな一歩が、その先へ進むのに必要だったとn-bunaは答えた。',
          'The sea of sand recalls the teacher’s piece of amber. The OTOTOY interviewer read the ending as the boy stepping out alone. For n-buna, finding out that he had other ways to write was a small step he needed before he could go any further.',
        ],
        text: [
          '《櫂》里，想向你借的是一支桨。n-buna 特意提到，这首歌里没有一句引用。到最后的《海へ》，他在家拨着木吉他，眼前是一片沙海。',
          '「櫂」であなたに借りたいのは、舟を漕ぐための櫂。この曲には引用が一つもないとn-bunaは語った。終曲「海へ」の録音で自宅のアコースティックギターを爪弾きながら、思い浮かべたのは砂の海だった。',
          'In 櫂, what the singer asks to borrow is an oar. As n-buna points out, this song contains no quotations. Playing acoustic guitar at home for the final track, 海へ, he pictured a sea of sand.',
        ],
      },
    ],
  },
] as const satisfies readonly Volume[];
