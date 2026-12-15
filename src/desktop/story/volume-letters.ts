import type { Volume } from './story-volumes.js';

// Track numbers follow the two official editions, not the dates on the letters.
// https://yorushika.com/discography/detail/6/ and https://yorushika.com/discography/detail/2/
export const letters = [
  {
    id: '6',
    sections: [
      // Fanplus Music, n-buna on opening the box and writing 8/31 last.
      // https://music.fanplus.co.jp/special/20190413321e430f7
      // Skream!, n-buna on the decision to quit music and what goes into the box.
      // https://skream.jp/interview/2019/04/yorushika.php?page=2
      {
        key: 'prologue', source: 'prologue', tracks: [1, 2], cover: 2,
        title: ['寄给艾尔玛的木箱', 'エルマに届いた木箱', 'A Wooden Box for Elma'],
        text: [
          '艾米决定不再做音乐。艾尔玛收到他寄来的木箱，里面是他在瑞典旅行时写的歌和信。唱片从《8/31》开始，八月三十一日那封信却是他最后写的。',
          'エイミーは音楽を辞めると決めた。エルマに届いた木箱には、彼がスウェーデンを旅しながら書いた曲と手紙が入っている。アルバムの始まりは「8/31」。八月三十一日の手紙を、彼は最後に書いた。',
          'Amy has decided to give up music. A wooden box arrives for Elma with the songs and letters he wrote on his travels through Sweden. The record opens with 8/31, the date of the letter he wrote last.',
        ],
        more: [
          '对艾米来说，音乐停下，自己的一生也就走到了尽头。n-buna 说，他想把这一生装进木箱，寄给艾尔玛。',
          'エイミーにとって音楽を辞めることは、人生が終わることと同じだった。彼は自分の人生を木箱に詰めてエルマに贈るのだと、n-bunaは語っている。',
          'For Amy, giving up music meant the end of his life. As n-buna tells it, what Amy packed into that box and sent to Elma was his whole life.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on the two viewpoints in 「雨とカプチーノ」.
      // https://sp.universal-music.co.jp/yorushika/elma/
      // Fanplus Music, n-buna on the addressee and suis on the unnamed relationship.
      {
        key: 'meeting', source: 'meeting', tracks: [3, 4], cover: 4,
        title: ['雨中的咖啡馆', '雨のカフェテラス', 'The Café Terrace in the Rain'],
        text: [
          '两人相遇的那天，咖啡馆的露台上下着雨。两张唱片都从第四首回望那一天。《詩書きとコーヒー》里艾米在写诗，《雨とカプチーノ》里艾尔玛看着他喝咖啡。',
          '二人が出会ったのは雨のカフェテラス。エルマはカプチーノを飲むエイミーを見ていた。二枚のアルバムの四曲目に、詩を書く彼と、それを見ている彼女がそれぞれ描かれている。',
          'They met on a rainy café terrace. Elma saw Amy drinking a cappuccino. The fourth track on each record remembers that meeting, first through the eyes of the young man writing poetry, then through hers.',
        ],
        more: [
          '日记里，艾尔玛到九月初才把那场雨写成歌。n-buna 说，第一张唱片里每一次唱到「你」，指的都是她。两人是朋友还是恋人，连唱这些歌的 suis 也不知道。',
          '日記によると、エルマが「雨とカプチーノ」を書いたのは九月の初め。n-bunaによれば、一枚目の「君」はすべて彼女を指す。二人が友人だったのか、恋人だったのかは、歌ったsuisにもわからなかった。',
          'Elma’s diary dates 雨とカプチーノ to early September. Every “you” on the first record is Elma, n-buna says. Were they friends or lovers? Even suis, who sang these songs, didn’t know.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on 「踊ろうぜ」 and 「神様のダンス」.
      // UNIVERSAL MUSIC, piano as the thread running through both records.
      {
        key: 'amy-dance', source: 'meeting', tracks: [5, 6], cover: 6,
        title: ['谁在起舞', '踊るのは誰', 'Who Is Dancing?'],
        text: [
          '艾米曾想成为钢琴家。艾尔玛仰慕他，也开始学琴。到她的《神様のダンス》里，钢琴成了领奏的乐器。',
          'エイミーはピアニストに憧れていた。エルマも彼に憧れてピアノを始める。「神様のダンス」で主役を務めるのは、そのピアノだ。',
          'Amy once dreamed of being a pianist. Elma took up the piano because she looked up to him. It is the piano that takes the lead in 神様のダンス.',
        ],
        more: [
          '两张唱片的第六首都写舞蹈。《踊ろうぜ》里，艺术是让艾米起舞的神。艾尔玛眼里的神是艾米，他写的音乐就是神的舞蹈。',
          '二枚とも六曲目はダンスの歌。「踊ろうぜ」のエイミーは芸術という神様に踊らされている。エルマにとって神様はエイミーで、彼の作る音楽が神様のダンスだった。',
          'Both sixth tracks are about dancing. In 踊ろうぜ, art is the god who makes Amy dance. For Elma, Amy is the god and the music he writes is the dance.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on the seventh and eighth pairs, 「雨晴るる」 and 「歩く」.
      // Fanplus Music, n-buna on retracing the trip from March rather than following the track order.
      {
        key: 'amy-departure', source: 'amy-departure', tracks: [7, 8, 9, 11], cover: 7,
        title: ['六月的雨，五月的绿', '六月の雨、五月の花緑青', 'June Rain, May Green'],
        text: [
          '按信上的日子读，故事从三月讲起。四月，艾米动身去瑞典。唱片里的月份却往回走，从六月想写的那座雨后的城，退回五月的窗边。',
          '手紙を日付順に読むと、物語は三月から始まる。四月、エイミーはスウェーデンへ旅立つ。アルバムでは、六月に彼が書きたかった雨上がりの街から、五月の窓辺へと季節が戻る。',
          'Read the letters in date order and the story starts in March. In April, Amy sets out for Sweden. On the record the months run backwards, from the rain-washed city he wanted to write about in June to a window in May.',
        ],
        more: [
          '到了艾尔玛的第七首《雨晴るる》，六月的雨真的停了。再听《歩く》，艾米在五月用来比喻眼泪的花绿青，沿着脸颊淌了下来。',
          'エルマの七曲目「雨晴るる」では、六月の雨がもう上がっている。次の「歩く」では、五月にエイミーが涙の色に選んだ花緑青が頬を伝う。',
          'By Elma’s seventh track, 雨晴るる, the June rain has cleared. In 歩く, the green Amy gave his tears in May reappears on a cheek.',
        ],
      },
      // Fanplus Music, n-buna on the running order and the ink left for 「エルマ」.
      // Fanplus Music, suis and n-buna on the one track missing from the trailer.
      {
        key: 'amy-journey', source: 'amy-journey', tracks: [10, 12], cover: 12,
        title: ['最后一点墨水', '最後に残ったインク', 'The Last of the Ink'],
        text: [
          '《5/6》排在《7/13》之后。艾米想让艾尔玛按这个顺序听。信上的墨迹越来越淡，到了八月三十一日，他用最后一点墨水写下《エルマ》，合上木箱。',
          '「7/13」のあとに「5/6」が来る。エイミーがエルマに聴いてほしかった順番だ。手紙の文字は次第にかすれ、八月三十一日、彼は残りのインクで「エルマ」を書いて木箱を閉じた。',
          '5/6 comes after 7/13. Amy wanted Elma to hear the songs in this order. The ink grows fainter with each letter. On 31 August he used the last of it to write エルマ and closed the box.',
        ],
        more: [
          '唱片的预告片里，唯独听不到第十二首。suis 提起这件事时，n-buna 说，预告片绕回八月三十一日的那一刻，艾米还没写下《エルマ》。',
          'アルバムのトレーラーには十二曲目だけが入っていない。suisがそのことに触れると、n-bunaは、映像が八月三十一日に戻ったその時点では「エルマ」はまだ書かれていなかったと答えた。',
          'Only track twelve is missing from the album trailer. When suis brought this up, n-buna explained that at the point on 31 August where the trailer loops back, Amy hadn’t written エルマ yet.',
        ],
      },
      // Official title track lyrics, playing the piano on a tabletop.
      // https://yorushika.com/lyrics/detail/21/
      // Livedoor News, n-buna on Amy and his audience, suis on singing the part of the one left behind.
      // https://news.livedoor.com/article/detail/16994181/
      {
        key: 'amy-piano', source: 'amy-journey', tracks: [13, 14], cover: 14,
        title: ['桌上的钢琴', '机の上のピアノ', 'A Piano on the Tabletop'],
        text: [
          '艾米把艺术看得比什么都重，也为自己的歌卖不出去而苦恼。唱到最后一首，他已经不弹钢琴了，手指却还会在桌面上弹起来。',
          '芸術を何より大切にしていたエイミーは、曲が売れないことにも悩んでいた。最後の曲ではもうピアノを辞めている。それでも机の上でつい指が動く。',
          'Amy put art above everything. It still hurt that his songs didn’t sell. In the closing song he has given up the piano, but his fingers keep playing on the tabletop.',
        ],
        more: [
          '艾米已经不在，艾尔玛的日子还得过下去。suis 说，第二张唱片更难唱。她得一边想着那个已经离开的人，一边走过他去过的地方。',
          'エイミーがいなくなったあとも、エルマの人生は続く。彼のことを思いながら、彼と同じ場所を旅する。残されたエルマとして歌う二枚目のほうがつらかったと、suisは振り返る。',
          'Amy is gone. Elma still has a life to live. For suis, the second record was harder to sing. As Elma, she had to travel through the same places with the absent Amy on her mind.',
        ],
      },
    ],
  },
  {
    id: '2',
    sections: [
      // UNIVERSAL MUSIC, n-buna on the diary entry for 14 March, 「車窓」 and 「憂一乗」.
      // https://sp.universal-music.co.jp/yorushika/elma/
      // UNIVERSAL MUSIC, n-buna on how closely Elma imitates Amy, down to his first-person pronoun.
      {
        key: 'elma-journey', source: 'elma-journey', tracks: [1, 2, 3, 4], cover: 2,
        title: ['艾尔玛的日记', 'エルマの日記帳', 'Elma’s Diary'],
        text: [
          '读过艾米的信，艾尔玛也动身了。三月十四日，列车从哥本哈根开往隆德。直到列车员来查护照，她才知道自己已经越过国境，到了瑞典。',
          'エイミーの手紙を読んで、エルマも旅に出る。三月十四日、コペンハーゲンからルンドへ向かう列車の中。車掌にパスポートを求められて、もうスウェーデンに入ったことに気づく。',
          'After reading Amy’s letters, Elma sets out too. On 14 March, on the train from Copenhagen to Lund, the conductor asks for her passport. Only then does she realise she’s already in Sweden.',
        ],
        more: [
          '她想知道艾米当时的心情，学他写诗、作曲，连自称都和他一样。从第二首《藍二乗》里的 i，她想到了 You，写进自己的第二首《憂一乗》。',
          '彼の気持ちになりたくて、エルマは詩も曲も、一人称まで彼に似せていく。エイミーの二曲目「藍二乗」の i からは You を連想し、自分の二曲目を「憂一乗」と名づけた。',
          'To feel what Amy felt, Elma imitates his poems and music, even the pronoun he used for himself. The i in his second track, 藍二乗, gives her the You in her own second track, 憂一乗.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on 「湖の街」, the 5 April entry and his field recording.
      // UNIVERSAL MUSIC, n-buna on tracing Amy’s steps in 「歩く」.
      {
        key: 'elma-lake', source: 'echo', tracks: [5, 6, 7, 8], cover: 5,
        title: ['韦特恩湖畔', 'ヴェッテルン湖のほとり', 'On the Shore of Lake Vättern'],
        text: [
          '四月五日，艾尔玛住在延雪平，望着韦特恩湖畔迟迟不落的夕阳。一路上，她沿着艾米的足迹穿过街巷，把这段旅程写成了《歩く》。',
          '四月五日、エルマはヨンショーピンに泊まり、ヴェッテルン湖のほとりでなかなか沈まない夕日を眺める。エイミーが旅した街を自分の足で歩く。その旅を歌にしたのが「歩く」だった。',
          'On 5 April, Elma stays in Jönköping, watching the sun linger over Lake Vättern. She walks the streets Amy once walked and writes about that journey in 歩く.',
        ],
        more: [
          '《湖の街》里，先是踩在沙滩上的脚步声，接着是湖水拍岸。n-buna 在延雪平走过一段沙地，放下录音机，听着湖水，把这一段也录了下来。',
          '「湖の街」では、砂を踏む足音のあとに湖の波の音が聞こえる。n-bunaがヨンショーピンで砂の上を歩き、レコーダーを置いて波に耳を澄ませたときの録音だ。',
          'In 湖の街, footsteps crunch on sand, then waves lap at the shore. In Jönköping, n-buna walked across the sand, put down his recorder and listened. That recording became part of the song.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on the photograph from the box and 「森の教会」.
      // UNIVERSAL MUSIC, n-buna on the reply to 「夜紛い」, the 4 July diary entry and the pier.
      // Livedoor News, n-buna on the danger of following Amy’s example to its end.
      // https://news.livedoor.com/article/detail/16994181/
      {
        key: 'elma-church', source: 'elma-journey', tracks: [9, 10], cover: 10,
        title: ['照片里的教堂', '写真の中の教会', 'The Church in the Photograph'],
        text: [
          '艾尔玛循着木箱里的照片，找到了哥特兰岛林间的那座教堂。七月四日的日记里，她写到在那里与一位老妇人重逢。',
          '木箱に入っていた写真の場所だと気づいて、エルマはゴットランド島の森の教会を訪ねる。七月四日の日記には、そこでおばあさんに再会したことが記されている。',
          'Elma recognises a place from a photograph in the box and visits the church in the woods on Gotland. Her diary entry for 4 July tells of meeting the old woman again there.',
        ],
        more: [
          '艾米想用音乐在她心里开一个洞。她用《心に穴が空いた》回答了《夜紛い》。后来，她也走向艾米到过的栈桥。n-buna 说，她一度连死亡也想模仿他。',
          '「夜紛い」で彼が音楽で開けたいと願った風穴に、エルマは「心に穴が空いた」と答える。やがて彼女もエイミーのたどり着いた桟橋へ向かう。死までも真似ようとしていたと、n-bunaは語る。',
          'In 夜紛い, Amy wanted his music to leave a hole in her heart. Elma replies with 心に穴が空いた. She heads towards the pier Amy reached. At one point, n-buna says, she even meant to follow him in death.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on 「エイミー」 and the change of handwriting in the diary.
      // UNIVERSAL MUSIC, n-buna on the reprise of 「パレード」 in 「声」 and the quotation from 「エルマ」.
      {
        key: 'echo', source: 'echo', tracks: [11, 12], cover: 12,
        title: ['日记里的笔迹', '筆跡の変わる頁', 'A Change of Handwriting'],
        text: [
          '两张唱片的第十二首都写着对方的名字。旅途中最后写下《エイミー》时，艾尔玛第一次想做自己的音乐。日记翻到这一页，笔迹变了。',
          '二枚の十二曲目には、それぞれ相手の名前がついている。「エイミー」は旅の最後に、エルマが初めて自分の音楽を作りたいと思って書いた曲だ。日記のこの頁だけ筆跡が違う。',
          'Each twelfth track bears the other person’s name. エイミー is the last song Elma wrote on her journey, the first she wrote out of a desire to make music of her own. On this page alone, her handwriting changes.',
        ],
        more: [
          '前一首《声》还沿用了《パレード》的乐句。《エイミー》里也有一句诗，直接引自《エルマ》。但 n-buna 说，写下这首歌时，她已经不再模仿艾米了。',
          'ひとつ前の「声」には「パレード」のリフがそのまま戻ってくる。「エイミー」にも「エルマ」から引いた一節がある。それでも、この曲を書いた頃にはもうエイミーの模倣をやめていたとn-bunaは言う。',
          'In 声, just before this, the riff from パレード returns unchanged. Even エイミー borrows a line from エルマ. Yet by the time she wrote this song, n-buna says, Elma had stopped imitating Amy.',
        ],
      },
      // UNIVERSAL MUSIC, n-buna on 「海底、月明かり」 and who wrote and sang 「ノーチラス」.
      // n-buna on the order in which Elma makes the two records and whose voice we hear on the first.
      // https://www.cinra.net/article/interview-201908-yorushika_nktkk
      // https://news.livedoor.com/article/detail/16994181/
      {
        key: 'elma-nautilus', source: 'echo', tracks: [13, 14], cover: 14,
        title: ['从水底望上去', '水の底から見上げて', 'Looking Up from Underwater'],
        text: [
          '艾尔玛从湖底望上去，透进来的日光像月光。唱片的末尾，她唱起艾米留下的最后一首歌《ノーチラス》。从深梦中醒来，就像潜艇浮出水面。',
          'エルマが湖の底から見上げた日の光は、月明かりのようだった。アルバムを締めくくるのは、エイミーが最後に残し、エルマが歌う「ノーチラス」。深い夢から目を覚ますことを、潜水艦の浮上に重ねた曲だ。',
          'Looking up from the lakebed, Elma sees sunlight that resembles moonlight. She closes the record with ノーチラス, the last song Amy left behind. Waking from a deep dream is like a submarine surfacing.',
        ],
        more: [
          '在故事里，《エルマ》完成在先。直到此刻，艾尔玛才想把木箱里的诗和音乐做成唱片。那就是《だから僕は音楽を辞めた》。回头再听，原来从第一张起，唱歌的人就是她。',
          '物語の時間では「エルマ」が先に来る。ここまで来て、エルマは木箱の中の詩と音楽で一枚のアルバムを作ろうと思う。それが「だから僕は音楽を辞めた」。一枚目から、歌っていたのは彼女だった。',
          'In the story, エルマ comes first. Only now does Elma decide to make a record from the poems and music in the box. That record is だから僕は音楽を辞めた. Listen to the first album again. It was her voice all along.',
        ],
      },
    ],
  },
] as const satisfies readonly Volume[];
