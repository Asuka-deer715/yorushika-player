// Reading notes, in release order. The fourth field points to the lyric,
// artist commentary, live report or reading behind the observation.
const music = 'https://music.apple.com/us/album/second-person/1876728371';
// Reader commentary on the paintings in 踊る動物, not artist quotations.
const listening = 'https://note.com/springthief99/n/na475099c8b71';
const artIndex = 'https://bokutsu.com/home/artworks/';
export const readerSources = new Set([listening, artIndex]);
const feature = 'https://skream.jp/feature/2023/04/yorushika.php';

export const bookNotes: Record<string, readonly (readonly [string, string, string, string])[]> = {
  '30': [
    // 夏の肖像 · rain at the start and the second walk
    ['雨停了，出去走走吧。\n……下雨了。要不要出去走走？',
      '雨が上がれば散歩に誘い、また降り出しても散歩に誘う。待っていたのは晴れ間だけじゃなかったのかもしれない。',
      'An invitation to walk when the rain stops. Another when it starts again. Perhaps it wasn’t clear skies we were waiting for.',
      'https://yorushika.com/lyrics/detail/46/'],
    // 都落ち · 朝の川と都の比喩
    ['清早，有人渡河去见心上人。也有人趁着天早，悄悄搬出了心上人的记忆。',
      '『万葉集』では朝の川を渡って恋しい人に逢いに行く。この歌で去っていく都は、その人の記憶の中にある。',
      'In the Man’yōshū, a lover crosses a river at dawn for a tryst. Here the capital one must leave is a place in the beloved’s memory.',
      'https://news.j-wave.co.jp/2023/04/content-1623.html'],
    // ブレーメン · 格林童话与两个人的进行曲
    ['我踩一脚水，你跟一脚。去不来梅的乐队还缺两个人，整条街的雨都来应征了。',
      'グリム童話の楽隊は動物が四匹。ここでは二人もいればいい。足もとの雨音まで伴奏になる。',
      'The Grimms needed four animals for their band. Here it only takes two people, with the rain at their feet playing along.',
      feature],
    // チノカテ · 花を替える人
    ['白花该换了。\n以前我总以为，这一瓶花能开很久。',
      '花瓶の白い花、もう替えどきだ。こんな小さなこと、いざ自分の番になって、いつも誰がしてくれたかに気づく。',
      'Time to replace the white flowers in the vase. Such a small job. Only when it falls to you do you notice who always did it.',
      feature],
    // 雪国 · reflections in the two verses
    ['雪国的夜很静。汤面上挨着两个人，一动勺子，就下起了雪。',
      '水面に並んでいた二人が、スープの器ひとつに収まってしまう。雪国が、食卓まで近づいてくる。',
      'Two figures side by side on the water fit into a single bowl of soup. Suddenly snow country is as close as the kitchen table.',
      'https://yorushika.com/lyrics/detail/50/'],
    // 月に吠える · Skream! on the use of sampled breaths
    ['月亮照着路边那头野兽。我屏住呼吸，想听听它的叫声。它也停了。',
      '月に吠える獣は、どれくらい近くにいるんだろう。耳を澄ますと、拍子を刻んでいるのも誰かの吐息だ。',
      'How close is the beast howling at the moon? Listen closely. Even the sound of a human breath is keeping time.',
      feature],
    // 451 · first verse and the crowd
    ['胸口烧了这么久，街上谁也没回头。才点着一张纸，四下里就亮起了许多张脸。',
      '胸の内の火は人の目に映らない。紙に燃え移ったとたん、火に照らされた顔がこんなにもたくさん。',
      'The fire in a chest is invisible to others. Once the paper catches, look how many faces it lights up.',
      'https://yorushika.com/lyrics/detail/52/'],
    // パドドゥ · the school scene
    ['暑假，整座学校都借给我们跳舞。从长廊这一头，笨手笨脚地，一直转到月光底下。',
      '夏休みの長い廊下の先に、夜の校庭。学校に二人きりになると、こんなところがダンスホールになる。',
      'At the end of the long corridor, a schoolyard on a summer night. With just two people left, a place like that can be a ballroom.',
      'https://yorushika.com/lyrics/detail/53/'],
    // 又三郎 · Miyazawa and the wind
    ['又三郎，往这边吹！青核桃也好，酸木瓜也好，连同这个纹丝不动的下午，一起摇下来。',
      '宮沢賢治の物語に吹く風は、いつここまで届くだろう。青い胡桃を飛ばすついでに、代わり映えのしない日々もひとつ揺らしてほしい。',
      'How long until the wind in Kenji Miyazawa’s story reaches us? Let it shake up a few of these identical days along with the green walnuts.',
      feature],
    // 靴の花火 · sight gives way to sound
    ['那一朵开得很低。合上画册，隔了一会儿，才听见它响。',
      '初めは靴の先の花火に目を奪われる。けれど、ひと夏を思い出すには、音ひとつで足りることがある。',
      'At first it’s the fireworks at your feet that catch the eye. Sometimes all it takes to bring back a whole summer is one sound.',
      'https://yorushika.com/lyrics/detail/55/'],
    // 老人と海 · 海明威与鞋带
    ['一路上都想着提醒你，鞋带松了。走着走着，海水已经漫过两双赤脚。',
      '歩いているあいだ、ほどけた靴紐がずっと気になっていた。ようやくしゃがんでみたら、海はもう目の前だ。',
      'All the way there, it’s that loose shoelace that catches the eye. By the time you crouch down, the sea is right there.',
      feature],
    // さよならモルテン · pages on the river path
    ['莫尔滕，书又带到河边来了。封面晒褪了色。\n离说再见，还是差两页。',
      '借りた本の、あと二ページ。川沿いの道を歩き、本が色褪せるほど経って、やっとモルテンにさよならが言える。',
      'Two pages left in a borrowed book. It takes a walk by the river and time enough for the book to fade to say goodbye to Morten.',
      'https://yorushika.com/lyrics/detail/57/'],
    // いさな · window and sofa
    ['一尾巨鲸游过客厅，没碰倒一件家具。沙发上的树影荡了好久。',
      '窓辺を泳いだひれはもう見えない。ソファの上では、まだ潮が引ききらないように木漏れ日が揺れている。',
      'The fin that swam past the window is gone. Light through the leaves still ripples on the sofa, as if the tide hasn’t quite gone out.',
      'https://yorushika.com/lyrics/detail/58/'],
    // 左右盲 · 右眉と左眉
    ['你有一边眉毛微微垂着。\n右边。\n等一下。',
      '片方の眉が少し下がっていたのは覚えている。初めは右、次に歌うと左。人を忘れるのは、こんなに小さなところから。',
      'One eyebrow dipped a little. The first time she sings it, it’s the right one. The next, the left. Forgetting someone can start that small.',
      feature],
    // アルジャーノン · the pace of change
    ['看了半天，面团一点也没长大。洗个手回来，指尖刚搭上盆沿，就碰到了它。',
      '膨らむパンをじっと見ていると、かえって変化に気づかない。毎日会う人が変わっていくのも、そんなふうに見えにくいのだろうか。',
      'It’s hard to see dough rise when you’re watching it. Is it as hard to notice the changes in someone you see every day?',
      'https://yorushika.com/lyrics/detail/60/'],
    // 第一夜 · two mornings and the dream
    ['刷牙，吃早饭。又刷牙，又吃早饭。两个早晨之间，有一条开满百合的长路。',
      'また歯を磨いて、朝ご飯。そっくりな二つの朝。夢の中のあの道の白百合が、目を覚ましてもまだ香るようだ。',
      'Toothbrush, breakfast, two mornings almost exactly alike. You can almost smell the white lilies on that road in the dream even after waking.',
      'https://yorushika.com/lyrics/detail/61/'],
    // 第二夜 · 蛙とピアノ
    ['歌声到昨夜为止。今夜，青蛙在琴键上试了试水。',
      '前の夜の歌声を待っているうちに、ピアノが跳ねだす。絵の蛙のほうが先に聴きつけたらしい。',
      'Still waiting for the voice from the first night, you hear the piano skip ahead. The frog in the painting seems to have heard it first.',
      listening],
    // 第三夜 · マイルス・デイヴィスの肖像と蝙蝠
    ['蝙蝠先生把翅膀一收。快门响过，夜色替他洗出一张爵士乐手的肖像。',
      '一枚の肖像写真とコウモリ。アーヴィング・ペンが撮ったマイルス・デイヴィスの姿に、絵の中のあの紳士的な佇まいが重なる。',
      'A bat and a portrait of Miles Davis. Look from Irving Penn’s photograph to the painting and notice how the bat carries itself.',
      artIndex],
    // 第四夜 · 眠る鹿の心音
    ['她把耳朵贴近熟睡的鹿。琴键轻轻落下，又是同一个音。',
      '眠る鹿に寄り添って、絵の中の少女は何を聴いているのか。ピアノがまた同じ音を鳴らす。心臓のように。',
      'What is the girl in the painting listening for, so close to the sleeping deer? The same piano note sounds again. A heartbeat.',
      listening],
    // 第五夜 · 2024 年《月と猫のダンス》现场
    ['有明的舞台上，画家又想画画了。要多细的一支笔，才好请一只飞虫来做模特？',
      '有明の舞台で、絵描きがまた絵を描きたくなる。モデルは鹿に梟、それに見落としそうな小さな羽虫まで。',
      'On stage at Ariake the painter wants to paint again. His models include a deer, an owl and a winged insect small enough to miss.',
      'https://diskgarage.com/digaonline/liverepo/199825'],
    // 第六夜 · 画集を開いて聴く
    ['这一页的夜晚很薄。隔着镜头，指尖轻轻碰一下，就有了声音。',
      'この頁を開いたばかりのときは、まだ無音。発売当時の画集では、カメラが絵を読み取ってから、指先でそっと第六夜を始めた。',
      'At first the page is silent. When the book came out, the sixth night began with a light tap of a finger, once the camera had recognised the painting.',
      'https://sp.universal-music.co.jp/yorushika/gentou/'],
    // 第七夜 · カナリアと、J-WAVEで語った絵から音への順序
    ['金丝雀衔来半句曲子。余下的半句，停在画外那个人的指尖。',
      '絵の中でひらめきを運ぶカナリア。最初の受取人は、この絵を見て曲を書いたn-bunaかもしれない。',
      'The canary in the picture delivers inspiration. Perhaps its first recipient was n-buna, who wrote the music looking at this painting.',
      listening],
    // 第八夜 · ブラッサイ『夜のパリ』との照合
    ['布拉塞镜头里的巴黎，连一盏灯也不晃。钢琴在暗处来来回回地踱步。',
      'ブラッサイがカメラに収めた夜のパリ。ぴたりと静止した街の一枚に、じっとしていられないこの音楽が重なる。',
      'A Paris night caught by Brassaï’s camera. The street holds perfectly still in a photograph. The music can hardly sit still at all.',
      artIndex],
    // 第九夜 · ネオンとカメレオン
    ['霓虹亮了一瞬，照出一条蜷着的尾巴。灯一换颜色，变色龙又藏好了。',
      'ネオンの下、どこまでがカメレオンで、どこからが夜だろう。聴いているうちに、音の輪郭まで溶け合っていく。',
      'Under the neon, where does the chameleon end and the night begin? Even the edges of the sounds seem to blur.',
      listening],
    // 第十夜 · 空き部屋の猫
    ['房间空了。猫从这头踱到那头，又从那头踱回来。\n第十夜已经翻过去了。',
      '最後の絵に部屋の主はいない。猫が一匹、部屋を歩き回っている。十の夜が過ぎても、猫の散歩は終わらない。',
      'The room in the last picture is empty except for a cat wandering about. Ten nights are over. The cat is still making its rounds.',
      listening],
  ],
  '70': [
    // 早朝、郵便受け · Apple Music, Early morning, mailbox
    ['咔嚓。剪刀沿着信封走了一遍。\n信还没读，里面的声音已经漏出来了。',
      '封を切ったばかりで、手紙はまだ一字も読んでいない。二度目に聴くと、これから歌われる曲がいくつもわかる。',
      'The envelope is open. You haven’t read a word yet. On a second listen, you can already pick out tunes you won’t hear sung until later.',
      music],
    // 雲になる · first and second verses
    ['正午，水母从田埂那头游过来。\n我仰起脸，看一朵云慢慢长出触须。',
      '畦道から見上げていた、あの入道雲。クラゲのところまで来ると、空が丸ごと泳げる海に見えてくる。',
      'A towering cloud seen from a ridge between fields. By the time the jellyfish appears, the whole sky looks like a sea you could swim in.',
      'https://yorushika.com/lyrics/detail/75/'],
    // 花も騒めく · white cloud and sleeve
    ['正午那朵云有多白，我到夜里才看清。你一抬手，雨珠纷纷从袖口滚落。',
      '昼の雲はどれほど白かっただろう。月の隠れたあと、雨を払う袖の白さで思い出す。',
      'How white was the cloud at noon? When the moon slips out of sight, I remember it in the sleeve you shake the rain from.',
      'https://yorushika.com/lyrics/detail/76/'],
    // 魔性 · curtains at the start, light in the refrain
    ['看岔了。刚才在屋里动了一下的是窗帘。巷子里那一抹红呢，怎么跟到洗衣店来了。',
      '夏が去って、孤独とカーテンの見分けもつかない。あの赤のほうは迷いもせず、路地裏のランドリーまで染めに行く。',
      'Summer is gone and it’s hard to tell a curtain from loneliness. That red knows its way, though, right down to the laundry in the alley.',
      'https://yorushika.com/lyrics/detail/77/'],
    // プレイシック · repeated weather questions
    ['明天会放晴吗？\n下雨也去看向日葵，好不好？',
      '明日の天気を二度も尋ねる。晴れでも雨でも、ひまわりを見に行こうと誘う口実がほしかったように聞こえる。',
      'Twice the question of tomorrow’s weather comes up. Rain or shine, it sounds like an excuse to ask you out to see the sunflowers.',
      'https://yorushika.com/lyrics/detail/73/'],
    // ポスト春 · opening street scene
    ['凌晨四点的东京，一部黑白片。信号灯一变，春天和行人一起过了马路。',
      '午前四時の東京は白黒のトーキーのよう。音を消したら、どこで春だとわかるだろう。',
      'At four in the morning Tokyo looks like a black-and-white talkie. Switch off the sound. What gives spring away?',
      'https://yorushika.com/lyrics/detail/83/'],
    // 太陽 · Apple Music, Sun
    ['翻开萩原朔太郎的《蝶を夢む》。一对薄薄的翅膀，驮得动那么大一个太阳。',
      '手を伸ばせば届く棚に、萩原朔太郎の『蝶を夢む』。歌の中の太陽も、今にも羽ばたきそうに軽い。',
      'On n-buna’s shelf, Sakutarō Hagiwara’s Dreaming of Butterflies is always within reach. Even the sun in this song seems light enough to take wing.',
      music],
    // 晴る · repeated homophones and changes in weather
    ['风把你那一声「はる」送过来的时候，我抬头看了看天，又低头看了看花。',
      'まだ雨雲を一枚隔てたまま。耳に届いた「はる」は、空が晴れることだろうか。それとも、季節が春になることだろうか。',
      'There’s still a layer of rain cloud overhead. Is the haru you hear the sky beginning to clear, or the arrival of spring?',
      'https://yorushika.com/lyrics/detail/65/'],
    // 忘れてください · the kitchen window
    ['从厨房的小窗看出去，能看见那座院子吧。枇杷偶尔浇点水就好。\n等它结果子，你再忘了我。',
      '忘れてほしいと願うほど、道案内が細かくなる。小さな家のどの窓から二人の庭が見えるかまで、覚えている。',
      'The more the singer asks to be forgotten, the more precise the directions home become. Even which little window looks out on the garden they shared.',
      'https://yorushika.com/lyrics/detail/67/'],
    // 修羅 · the two winds and a running figure
    ['远山那边有一阵风。修罗迎面跑来，忽然，整座山都在我耳边呼呼地响。',
      '山の影も風も、初めは遠くから眺めていた。修羅が駆け出すと、その風がこちらの頬に当たる。',
      'At first the mountain shadows and the wind seem far away. As soon as the asura starts to run, you can feel the wind on your face.',
      'https://yorushika.com/lyrics/detail/72/'],
    // 火星人 · n-buna’s comment for the anime, final paragraph
    ['去火星的路，画着画着就弯了。最后一钩，是萩原朔太郎笔下那只猫尾尖上的月亮。',
      '火星まであとどれくらいだろう。尾の先の三日月は、形を変えながら萩原朔太郎の「猫」にたどり着く。n-bunaにとって火星は、その原詩だ。',
      'How far to Mars? The crescent at the tip of a tail takes several turns to find its way back to Sakutarō Hagiwara’s poem Cat. For n-buna, that poem is Mars.',
      'https://shoshimin-anime.com/news/index00950000.html'],
    // ルバート · Apple Music, Rubato
    ['舞步错了半拍。小号也跟着拐了个弯。\n好，就这么跳。',
      'n-bunaが思い描いたのは踊る女性。間奏ではトランペットも踊りだす。次の一歩は、その場で寺久保伶矢が決める。',
      'As he wrote, n-buna pictured a woman dancing. In the interlude the trumpet joins in, with Reiya Terakubo making up each step as he goes.',
      music],
    // 火葬 · two mirror discoveries
    ['洗脸的时候，镜子里的嘴不见了。凑近些，那里有一只萤火虫，忽明忽暗。',
      '洗面台の鏡に、口のあたりだけぽっかりと空いた場所。もう一度そこを見ると、蛍の小さな明かりがともっている。',
      'In the mirror over the sink there’s a gap where a mouth should be. Look again and that same space holds a tiny firefly’s light.',
      'https://yorushika.com/lyrics/detail/78/'],
    // アポリア · Apple Music, Aporia
    ['第七拍，我松开了手。多出来的那一拍，气球正好够得着月亮。',
      '七つ数えると、次は一拍多い。もうひとつだけと問いが続くように、気球はどこまでも昇っていく。',
      'Count seven beats. Next time there’s one more. The balloon keeps rising, like the urge to ask just one more question.',
      music],
    // へび · Apple Music, Snake
    ['书里读过的巫山那么高。春天刚到，我像条睡过了冬的蛇，探出一点头，去看那朵云。',
      '元稹の詩に広がる大海と巫山の雲。その広さの中で、n-bunaが自分に重ねたのは、冬を越して土から顔を出す一匹の蛇だった。',
      'An ocean and the clouds over Mount Wu fill Yuan Zhen’s poem. In all that space n-buna saw himself as a single snake nosing out of the ground after winter.',
      music],
    // うめき · the pencil question
    ['纸上的「我」又多了一个。\n铅笔短了一截。',
      '紙の上には「私」が増えて、手の中の鉛筆は短くなる。少しずつ減っているのは、いったいどっちだろう。',
      'More and more of the page fills up with the word “I”. The pencil gets shorter. Which one is wearing away?',
      'https://yorushika.com/lyrics/detail/79/'],
    // 啄木鳥 · the tapping of a pen
    ['笃，笃。窗外的树一动没动。\n我把笔尖从桌上挪开。',
      'こつ、こつ。啄木鳥かと見上げた目が、机の上に戻る。筆の先がまたひとつ机をたたいた。',
      'Tap, tap. A woodpecker? Your eyes come back down from the branches to the desk. The pen taps once more.',
      'https://yorushika.com/lyrics/detail/80/'],
    // ヒッチコック · OTOTOY, question following the music video
    ['老师，信纸背面还空着。\n这回，能写一点您自己的事吗？',
      '初めて聴いたときは、先生への問いかけが耳に残った。何年も経って聴き直す。あの頃すでに、n-bunaの中では少年が先生に詩を送っていた。',
      'On a first listen, it’s all questions for a teacher. Years later we learn that even then, in n-buna’s mind, a boy was already mailing poems to that teacher.',
      'https://ototoy.jp/feature/2026030402/2'],
    // 月光浴 · Apple Music, Moonbath
    ['月亮在水里碎了一次，又圆了一次。鱼才摆了一下尾巴。',
      'もし月の光が過ぎゆく時間なら、その中を泳ぐ魚は、どうやって時の流れに気づくのだろう。',
      'If moonlight is time passing, how would a fish swimming through it know that time was going by?',
      music],
    // 千鳥 · 男孩第一次试着摆脱引用
    ['风在外面叫我。我找遍了书，没找到合适的答句。\n喂，风！',
      '少年の筆の先には、誰かの名句がいくつもある。しばらくそれらを脇に置いたら、自分の一行目はどんな言葉で書き出そう。',
      'The boy has so many fine lines by other people at his fingertips. If he sets them aside, which word will he choose to start a line of his own?',
      'https://ototoy.jp/feature/2026030402/2'],
    // 櫂 · the borrowed oar and the anchor
    ['桨能借我用用吗？\n先别划。水底下还有我的锚。',
      'あなたの櫂を借りれば前に進める。それでもここにとどまる訳を伝えるには、私の錨を見てもらわなくては。',
      'Your oar could take me forward. To explain why I’m still here, I’d have to show you my anchor.',
      'https://yorushika.com/lyrics/detail/82/'],
    // 海へ · Apple Music, To the sea
    ['沿着琴弦走到海边。脚下是沙，远处起起伏伏的，也全是沙。',
      'アコースティックギターの弦を一本ずつたどって、ようやく海に出る。アルバムの終わりにn-bunaが見ていたのは、一面の砂だった。',
      'Follow the notes of the acoustic guitar, one by one, to the sea at the end of the record. The sea n-buna saw was all sand.',
      music],
  ],
};
