import type { Volume } from './story-volumes.js';

export const records = [
  {
    id: '8',
    sections: [
      // https://skream.jp/interview/2017/06/yorushika.php?page=2
      // https://skream.jp/interview/2017/06/yorushika.php?page=3
      // https://yorushika.com/lyrics/detail/1/
      {
        key: 'summer-grass', source: 'summer', tracks: [1, 2], cover: 1,
        title: ['草丛那边', '夏草の向こう', 'Beyond the Grass'],
        text: [
          '夏草长得密，看不清那一头。《カトレア》里的人走在满是尾气的东京，想买一颗没受过伤的心，后来又想换一双能看清东西的眼睛。',
          '夏草が茂って、向こうがよく見えない。「カトレア」の僕は排気ガスにまみれた東京を歩きながら、傷のない心を、次には曇りのない目を買おうとする。',
          'The summer grass is too thick to see through. Walking through Tokyo in a haze of exhaust, the narrator of カトレア wishes for money to buy an unscarred heart, then a pair of eyes that can see clearly.',
        ],
        more: [
          'n-buna 说，挡住视线的也许是心里的事，也许是外面的什么，也许就只是草。唱片开头那段钢琴是他自己弹的。',
          '視界を遮るのは自分の内側のものか、外にある何かか、それともただの草なのか。そう語るn-bunaが、冒頭のピアノを自ら弾いている。',
          'To n-buna, what blocks the view might be something inside us, something outside, or simply grass. He plays the piano on the opening track.',
        ],
      },
      // https://yorushika.com/lyrics/detail/2/
      // https://yorushika.com/lyrics/detail/3/
      // https://skream.jp/interview/2017/06/yorushika.php?page=2
      {
        key: 'summer-promise', source: 'summer', tracks: [3, 4], cover: 3,
        title: ['明天十点', '明日の十時', 'Ten Tomorrow'],
        text: [
          '《言って。》里的「我」早就知道，那个人已经不在了。可还是想约对方明天十点在站台见，最好再写张字条，好记住这件事。',
          '「言って。」の私は、君がもうこの世にいないことを知っている。それでも明日の十時に駅のホームで会いたい。忘れずにいられるよう、メモにも残してほしい。',
          'In 言って。, the narrator knows the person she misses is dead. Still, she would like to meet on the platform tomorrow at ten. Could they write it down for her, so she won’t forget?',
        ],
        more: [
          '录音时，suis 为每首歌想了不同的主人公。下一首里，雨中的人手里拿着红色卡特兰，眼前的写作者没能开口，只顾着把那张哭泣的脸写下来。',
          'suisは一曲ずつ別の主人公を思い浮かべて歌った。次の曲で、雨の中の君が赤いカトレアを手に泣いている。物書きの僕は声もかけず、その顔を書いている。',
          'For suis, each song had its own narrator. In the next track someone holding a red cattleya cries in the rain. The writer watching says nothing, busy putting that face into words.',
        ],
      },
      // https://skream.jp/interview/2017/06/yorushika.php?page=2
      // https://skream.jp/interview/2017/06/yorushika.php?page=3
      // https://yorushika.com/lyrics/detail/2/
      // https://yorushika.com/lyrics/detail/4/
      // https://yorushika.com/lyrics/detail/5/
      {
        key: 'summer', source: 'summer', tracks: [5, 6, 7], cover: 6,
        title: ['幽灵也有明天', '幽霊にも明日がある', 'Tomorrow for a Ghost'],
        text: [
          '《飛行》过后，脚下的城镇越来越小。等《雲と幽霊》响起，轮到离开的人说起明天了。成了幽灵的「我」打算去看看远方的你，之后呢？他还不知道。',
          '「飛行」のあと、足もとの街が小さくなっていく。「雲と幽霊」では、今度は逝った側が明日の話をする。幽霊になった僕は遠くの君を見に行くつもりだ。その先は、まだ決まっていない。',
          'After 飛行 the town below grows smaller. Now it’s the turn of the one who died to speak of tomorrow. The ghost in 雲と幽霊 plans to go and see someone far away. And after that? He doesn’t know yet.',
        ],
        more: [
          '《言って。》里，她想把天有多蓝、夜里的云有多高讲给他听。到了《雲と幽霊》，他还记得两人在车站仰望的天空。在 suis 听来，留下的人到这里才有了慰藉。',
          '「言って。」の私が伝えたかった空の青さと夜の雲の高さ。「雲と幽霊」の僕は、二人でバス停から見上げた空を覚えている。suisにとって、ここでようやく「言って。」の主人公が救われる。',
          'In 言って。 she wonders how to tell him about the blue sky and the height of the clouds at night. In 雲と幽霊 he remembers the sky they looked up at from the bus stop. Only here did suis hear some comfort for the one left behind.',
        ],
      },
    ],
  },
  {
    id: '7',
    sections: [
      // https://yorushika.com/discography/detail/7/
      // https://music.fanplus.co.jp/liveReport/2021011653832584c.html
      // https://skream.jp/feature/2021/05/yorushika.php
      // https://yorushika.com/lyrics/detail/7/
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 爆弾魔
      {
        key: 'encore-rebirth', source: 'encore', tracks: [1, 2, 3], cover: 1,
        title: ['几度转生', 'いくつもの前世', 'Several Lives Later'],
        text: [
          '唱片从《前世》开始，初回版的小册子叫《生まれ変わり》。按 Fanplus 乐评的读法，《言って。》里留下的人几度转生，才和《雲と幽霊》里离开的人重逢。',
          '一曲目は「前世」。初回盤には『生まれ変わり』という冊子が付いた。Fanplusのライブ評は、「言って。」の私が幾度も生まれ変わり、「雲と幽霊」の僕と再会するまでの物語としてこの一枚を読んでいる。',
          'The record opens with 前世. Its first pressing came with a booklet called 生まれ変わり, or Rebirth. In the Fanplus reading, the narrator of 言って。 lives many lives before meeting the ghost of 雲と幽霊 again.',
        ],
        more: [
          '在《爆弾魔》里，有人想把整个青春炸掉，又想把你写进歌里。n-buna 从那时就想做一张以犯罪为题的唱片。后来，这首歌重新录进了《盗作》。',
          '「爆弾魔」では青春を丸ごと吹き飛ばしたいのに、君のことは歌にしたい。この頃からn-bunaには犯罪を題材にしたアルバムの構想があり、のちにこの曲を『盗作』で録り直した。',
          'In 爆弾魔 someone wants to blow up every trace of youth and still write a song about you. Already thinking about an album on crime, n-buna later recorded the song again for 盗作.',
        ],
      },
      // https://yorushika.com/lyrics/detail/8/
      // https://yorushika.com/lyrics/detail/9/
      // https://ototoy.jp/feature/2026030402/2
      {
        key: 'encore', source: 'encore', tracks: [4, 5, 6], cover: 4,
        title: ['问老师', '先生への問い', 'A Question for the Teacher'],
        text: [
          '《ヒッチコック》里，学生问老师，为什么「幸」字少一横就成了「辛」？《落下》之后，午后的操场上，一个觉得自己像透明人的少年唱着歌，盼着有人注意到他。',
          '「ヒッチコック」の生徒が先生に問いを重ねる。「幸」から横棒を一本引けば「辛」になるのはなぜか。「落下」のあと、昼過ぎの校庭で、自分を透明だと感じる少年が誰かに気づいてほしくて歌う。',
          'In ヒッチコック a student asks the teacher why taking a single stroke from 幸, happiness, leaves 辛, hardship. After 落下, a boy who feels invisible sings in the schoolyard, hoping someone will notice him.',
        ],
        more: [
          '写《ヒッチコック》的时候，n-buna 心里已经隐约有个少年，会把自己写的诗寄给老师。多年后，这个念头写成了《二人称》。',
          '「ヒッチコック」を作った頃、n-bunaの中にはもう、先生に詩を送る少年の姿がぼんやりあった。何年もたって、その構想が『二人称』になった。',
          'While writing ヒッチコック, n-buna already had a hazy picture of a boy sending poems to his teacher. Years later that idea took shape in 二人称.',
        ],
      },
      // https://yorushika.com/lyrics/detail/5/
      // https://yorushika.com/lyrics/detail/6/
      // https://yorushika.com/lyrics/detail/10/
      // https://yorushika.com/lyrics/detail/11/
      // https://yorushika.com/discography/detail/7/
      {
        key: 'encore-bus-stop', source: 'encore', tracks: [7, 8, 9], cover: 9,
        title: ['又到夏天的车站', 'また夏のバス停へ', 'Back at the Bus Stop'],
        text: [
          '《ただ君に晴れ》里，往公交站背后看一眼，想起的还是那年夏天的你。《冬眠》从雨后的操场和昨天的烟花唱起，睡过秋冬，等到春天，又在盼夏天。',
          '「ただ君に晴れ」でバス停の裏をのぞけば、浮かぶのはあの夏の君だ。「冬眠」は雨上がりの校庭と昨日の花火から始まる。秋と冬を眠って過ごし、春が来ればまた夏を待つ。',
          'A glance behind the bus stop in ただ君に晴れ brings back someone from a summer long ago. 冬眠 opens in a schoolyard after the rain, remembering yesterday’s fireworks. After a long sleep and the return of spring comes the wait for summer.',
        ],
        more: [
          '上一张唱片里，幽灵记得两人曾坐在车站一起看天。这一张的同名曲里，有人想在夏天的车站等你。末曲把这个愿望写进了名字。',
          '前作の幽霊は、君とバス停に座って見上げた空を覚えていた。今作の表題曲では、夏のバス停で君を待っていたいと願う。その願いが最後の一曲の題になっている。',
          'On the first EP the ghost remembers looking up at the sky with someone at a bus stop. On this title track the singer wants to wait there for someone in summer. That wish gives the closing piece its name.',
        ],
      },
    ],
  },
  {
    id: '15',
    sections: [
      // https://ontomo-mag.com/article/column/yorushika-plagiarism/
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 音楽泥棒の自白、昼鳶、青年期、空き巣
      {
        key: 'plagiarism-confession', source: 'plagiarism', tracks: [1, 2, 3, 5], cover: 1,
        title: ['自白里的琴声', '自白に響くピアノ', 'Piano in a Confession'],
        text: [
          '一位作曲家向周刊记者讲起旧事。年轻时，他靠入室行窃为生。偶然重逢时，他听见儿时的初恋弹起贝多芬的《月光》。有那么一刻，心里的空洞被填满了。',
          '作曲家が週刊誌の記者に昔のことを語りだす。若い頃は空き巣を生業にしていた。偶然再会した初恋の人が弾くベートーヴェンの「月光」を聴いて、胸にあいた穴がふと埋まった。',
          'A composer tells a magazine reporter about his years as a burglar. By chance he met his childhood sweetheart again. As she played Beethoven’s Moonlight Sonata, the hollow in his chest filled for a moment.',
        ],
        more: [
          '《昼鳶》是入室行窃者的暗语。《青年期、空き巣》里，年轻人碰见什么声音就偷什么。回到唱片开头的自白，散落的声音却慢慢汇成了《月光》。',
          '「昼鳶」は空き巣を指す隠語。「青年期、空き巣」では若い男が手当たり次第に音を盗む。冒頭の自白に戻ると、散らばっていた音がゆっくり「月光」に集まっていく。',
          '昼鳶 is slang for a burglar. In 青年期、空き巣 the young man grabs every sound he comes across. Back in the opening confession, the scattered sounds gradually resolve into the Moonlight Sonata.',
        ],
      },
      // https://ontomo-mag.com/article/column/yorushika-plagiarism/
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 花人局
      // https://yorushika.com/lyrics/detail/36/
      {
        key: 'plagiarism-room', source: 'plagiarism-boy', tracks: [4, 6, 7, 8], cover: 7,
        title: ['枕上的花香', '枕に残る花の匂い', 'A Trace of Flowers'],
        text: [
          '他收了手，开始作曲。弹琴的人后来成了他的妻子。事业渐有起色，心里的空洞却还在。妻子去世后，他又做起了小偷，这次偷的是音乐。',
          '男は空き巣から足を洗い、曲を書き始めた。ピアノを弾いていた人とは夫婦になった。仕事が軌道に乗っても心の穴は埋まらず、妻を亡くしたあと、男は今度は音楽を盗むようになる。',
          'He gave up burglary and began to compose. The woman at the piano became his wife. Even as his career flourished, the hollow remained. After she died, he went back to stealing. This time he stole music.',
        ],
        more: [
          '《花人局》里的清晨，身边已经没有人了，枕上还留着花香。n-buna 说，那个为人生添过一抹花色又消失的人，在小说里就是男人的妻子。',
          '「花人局」の朝、隣にはもう誰もいない。枕に花の匂いだけが残る。人生に花を添えて消えた人は、小説の男にとっての妻だとn-bunaは語っている。',
          'In 花人局 he wakes alone, the scent of flowers still on the pillow. For n-buna, the person who brought flowers into a life and vanished was the wife in the novel.',
        ],
      },
      // https://ontomo-mag.com/article/column/yorushika-plagiarism/
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 盗作
      // https://yorushika.com/lyrics/detail/37/
      {
        key: 'plagiarism', source: 'plagiarism', tracks: [9], cover: 9,
        title: ['录音机里的歌', '録音機の中の歌', 'Songs on a Recorder'],
        text: [
          '他把街上的流行歌、旁人的哼唱和演奏收进录音机，拆开重组，有时原样搬进曲子里。后来，连一场国际庆典的主题曲也委托给了他。',
          '街に流れるポップスも、誰かの鼻歌も演奏も、男はレコーダーに収めた。巧みに組み替え、ときにはそのまま曲に使う。やがて国際的な祭典のテーマ曲まで任される。',
          'He recorded pop songs in the street, a stranger humming, someone playing music. He rearranged the pieces or slipped them straight into a score. Then came a commission to write the theme for an international festival.',
        ],
        more: [
          '他怎么喜欢上音乐的？也许是父亲的一张唱片。《盗作》从这段模糊的记忆唱起，到最后，他竟盼着看一看失去一切之后的夜色。',
          '音楽のきっかけは父のレコードだっただろうか。「盗作」はそんな曖昧な記憶から始まる。最後には、何もかも失ったあとの夜を見たいとさえ願っている。',
          'What first drew him to music? Perhaps a record his father owned. 盗作 begins with that uncertain memory. By the end he longs to see what the night will look like after he loses everything.',
        ],
      },
      // https://realsound.jp/book/2020/10/post-632969.html
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 初回盤のカセットテープ、逃亡
      // https://yorushika.com/news/detail/11126
      {
        key: 'plagiarism-festival', source: 'plagiarism-boy', tracks: [10, 11], cover: 11,
        title: ['第二个小偷', 'もうひとりの泥棒', 'A Second Thief'],
        text: [
          '他遇到一个男孩，把母亲做的玻璃摆件从杂货店偷出来砸碎。男孩最爱母亲做的彩窗，却受不了她为了糊口改做这些小东西。男人教他弹起了妻子当年弹过的《月光》。',
          '雑貨屋からガラス細工を盗んでは割る少年に出会う。母のステンドグラスに憧れる少年は、母が生活のために雑貨を作るのが許せなかった。男はかつて妻が弾いた「月光」を少年に教えた。',
          'He met a boy who stole glass ornaments from a shop and smashed them. The boy loved his mother’s stained glass and hated seeing her make trinkets to get by. The composer taught him the piece his wife had played, the Moonlight Sonata.',
        ],
        more: [
          '初回版的磁带里，男孩弹起了《月光》。n-buna 特地请来一个只会弹一点钢琴的孩子。到了《逃亡》，男人还想写的几乎只剩回忆，比如夏天的夜祭。',
          '初回盤のカセットには少年が弾いた「月光」が入っている。n-bunaは実際にピアノが少し弾ける男の子を呼んだ。「逃亡」の頃、男がまだ書きたいのは、夏祭りのような思い出くらいだった。',
          'The first pressing includes the boy’s Moonlight Sonata on cassette. For the recording, n-buna invited a child who knew a little piano. By 逃亡, almost all the man still wants to write about is what he remembers, like a summer festival.',
        ],
      },
      // https://ontomo-mag.com/article/column/yorushika-plagiarism/
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 夜行、花に亡霊
      // 2020 first edition, reader’s synopsis (final scene) https://floblog.info/archives/23
      // Student object report, printed p. 79, corroborates the glass piano only
      // https://human.hgu.jp/program/specialized-qualification-programs/docs/curator-publication11_34.pdf#page=80
      {
        key: 'plagiarism-boy', source: 'plagiarism-boy', tracks: [12, 13, 14], cover: 14,
        title: ['自白之后', '自白のあと', 'After the Confession'],
        text: [
          '回到开头的采访。男人主动向周刊记者承认抄袭，亲手毁掉了自己多年来积攒的名声。他一直想完成的作品，正是自己的破灭。',
          '冒頭の取材に戻る。男は自分から週刊誌の記者に盗作を打ち明け、築いた名声を自ら壊す。自分の破滅をひとつの作品として完成させたかったのだ。',
          'Back at the interview, the composer admits the plagiarism to the reporter of his own accord, ruining his reputation. His own downfall was the work he had set out to make.',
        ],
        more: [
          '据读者对初版小说的梳理，男孩临搬家前留下了一个纸袋，里面有架彩色玻璃做的钢琴。唱片收在《花に亡霊》。n-buna 说，那是夜里想起的夏天。',
          '初版を読んだ人のあらすじによると、引っ越しを控えた少年が残した紙袋には、ステンドグラスのピアノが入っていた。アルバムを閉じる「花に亡霊」は、夜に思い出す夏だとn-bunaは語る。',
          'A reader’s synopsis of the first edition describes the boy leaving a paper bag before moving away. Inside is a piano made of stained glass. The record closes with 花に亡霊, a summer remembered at night, as n-buna describes it.',
        ],
      },
    ],
  },
  {
    id: '18',
    sections: [
      // https://sp.universal-music.co.jp/yorushika/sousaku/ — 強盗と花束、春泥棒、風を食む
      // https://yorushika.com/lyrics/detail/44/
      {
        key: 'creation', source: 'creation', tracks: [1, 2, 4], cover: 2,
        title: ['枝头还剩几朵', '枝に残る花', 'Blossoms Still on the Branch'],
        text: [
          '《創作》把时间拨回妻子还在的春天。《強盗と花束》里，男人说，他抢来那束花，是想送给时日无多的妻子。《春泥棒》里，两人一起赏樱，枝头的花一朵朵少下去。',
          '『創作』は妻がまだ生きていた春に戻る。「強盗と花束」で、男は奪った花束を死にゆく妻に贈りたかったと話す。「春泥棒」では二人で桜を眺めるうちに、枝に残る花が一つずつ減っていく。',
          '創作 returns to a spring when the composer’s wife was still alive. In 強盗と花束 a man says the bouquet he stole was for his dying wife. In 春泥棒 the couple watch the cherry blossoms dwindle one by one.',
        ],
        more: [
          'n-buna 在立川的昭和纪念公园写词时，眼前其实是一棵榉树。他把榉树想成樱树，再把花期想成妻子余下的时光。第四首《風を食む》写给新闻节目《NEWS23》。suis 听见了两个人，起初觉得对方不会懂，唱到最后，却比谁都懂得对方。',
          '立川の昭和記念公園で詞を書いたとき、n-bunaの目の前にあったのは欅だった。欅を桜に、桜を妻に残された命に見立てた。四曲目は『NEWS23』のために書かれた「風を食む」。suisに見えたのは二人の姿だった。わかってもらえないという歌が、最後には相手を誰よりもわかってあげる歌になる。',
          'The tree n-buna was looking at while writing in Showa Kinen Park was a zelkova. He imagined it as a cherry tree, its blossoms the time the wife had left. In track four, 風を食む, written for NEWS23, suis pictured two people. The singer starts out feeling misunderstood and ends up understanding the other person better than anyone.',
        ],
      },
      // https://sp.universal-music.co.jp/yorushika/sousaku/ — 創作
      // https://ontomo-mag.com/article/column/yorushika-plagiarism/
      {
        key: 'creation-sounds', source: 'creation-moon', tracks: [3], cover: 3,
        title: ['给风声定音', '風の音に音程を', 'Tuning the Wind'],
        text: [
          '《盗作》里的男人把街上听来的歌录下来。这次，和钢琴合奏的是掌声、交谈、风声和鸟鸣。n-buna 为《創作》收集这些声音，一一调出音高，排成旋律。',
          '『盗作』の男は街に流れる歌を録音した。今度ピアノと一緒に鳴るのは、拍手や話し声、風の音、鳥のさえずり。「創作」でn-bunaはこうした音を集め、一つずつ音程をつけて旋律にした。',
          'The composer in 盗作 recorded songs he heard in the street. Here the piano plays alongside applause, conversation, wind and birdsong. For 創作, n-buna gathered these sounds and tuned them one by one to form a melody.',
        ],
        more: [
          '这首器乐曲几乎不变换曲式。仔细听，声音一层一层叠在一起。写《盗作》时留下的那个问题，n-buna 在这里答了一次。即使旋律早就有人写过，挑选哪些声音、怎样把它们放在一起，也可以是创作。',
          '曲の展開はごく単調で、いくつもの音が重なっていく。『盗作』で問うたオリジナリティに、n-bunaはここで一つの答えを出した。たとえ旋律が出尽くしていても、どの音をどう組み上げるかという行為そのものが創作になりうる。',
          'The form barely changes. Listen for the layers of sound building up. For n-buna this was one answer to the question of originality in 盗作. Even if every melody has been written, there is still the creative act of choosing sounds and fitting them together.',
        ],
      },
      // https://yorushika.com/lyrics/detail/45/
      // https://sp.universal-music.co.jp/yorushika/sousaku/ — 嘘月
      // https://sp.universal-music.co.jp/yorushika/tousaku/ — 思想犯
      // https://yorushika.com/lyrics/detail/38/
      {
        key: 'creation-moon', source: 'creation-moon', tracks: [5], cover: 5,
        title: ['独自看月亮', 'ひとりで眺める月', 'Alone with the Moon'],
        text: [
          '《嘘月》里，夏天过去了，屋里的人独自看月亮。等到又长了一岁，空屋里已经是春天。对方的声音早就记不清了，他却还想听一听那个人哼歌。',
          '「嘘月」では、夏が過ぎて部屋に戻った僕がひとりで月を眺めている。歳を一つ取ると、空っぽの部屋に春が来る。声はとうに忘れたのに、まだ君の鼻歌が聴きたい。',
          'In 嘘月, summer is over. Back in his room, the singer watches the moon alone. A year older, he finds spring in an empty room. He can no longer recall the voice he still longs to hear humming.',
        ],
        more: [
          '《思想犯》里春山背后的烟，《嘘月》里一个人看的月亮和一只掉了底的水瓢，都能在尾崎放哉的俳句里找到。写《嘘月》时，n-buna 想着诗人孤独的晚年。',
          '「思想犯」の春山の向こうの煙も、「嘘月」のひとりで眺める月や底の抜けた柄杓も、尾崎放哉の句にある。「嘘月」を作るとき、n-bunaは放哉の孤独な晩年を思い浮かべていた。',
          'The smoke behind a mountain in 思想犯, the moon seen alone and the bottomless dipper in 嘘月 all come from haiku by Hōsai Ozaki. Writing 嘘月, n-buna had the poet’s solitary last years in mind.',
        ],
      },
    ],
  },
] as const satisfies readonly Volume[];
