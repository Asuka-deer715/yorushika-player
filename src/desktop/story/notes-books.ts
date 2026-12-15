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
    ['雨停了，想邀你出去走走。等到下雨，又想邀你出去走走。原来等的也未必是天晴。',
      '雨が上がれば散歩に誘い、また降り出しても散歩に誘う。待っていたのは晴れ間だけじゃなかったのかもしれない。',
      'An invitation to walk when the rain stops. Another when it starts again. Perhaps it wasn’t clear skies we were waiting for.',
      'https://yorushika.com/lyrics/detail/46/'],
    // 都落ち · 朝の川と都の比喩
    ['《万叶集》里，有人趁清早渡河去见心上人。到了这首歌里，离开的那座都城，竟是心上人的记忆。',
      '『万葉集』では朝の川を渡って恋しい人に逢いに行く。この歌で去っていく都は、その人の記憶の中にある。',
      'In the Man’yōshū, a lover crosses a river at dawn for a tryst. Here the capital one must leave is a place in the beloved’s memory.',
      'https://news.j-wave.co.jp/2023/04/content-1623.html'],
    // ブレーメン · 格林童话与两个人的进行曲
    ['格林童话里的乐队有四只动物。这里两个人就够了，连脚下的雨声都能拿来伴奏。',
      'グリム童話の楽隊は動物が四匹。ここでは二人もいればいい。足もとの雨音まで伴奏になる。',
      'The Grimms needed four animals for their band. Here it only takes two people, with the rain at their feet playing along.',
      feature],
    // チノカテ · 花を替える人
    ['花瓶里的白花又该换了。一件这么小的事，偏偏轮到自己动手，才想起从前是谁在做。',
      '花瓶の白い花、もう替えどきだ。こんな小さなこと、いざ自分の番になって、いつも誰がしてくれたかに気づく。',
      'Time to replace the white flowers in the vase. Such a small job. Only when it falls to you do you notice who always did it.',
      feature],
    // 雪国 · reflections in the two verses
    ['水面上并排的两个人，竟然一碗汤就盛得下。雪国忽然近了，近到就在餐桌上。',
      '水面に並んでいた二人が、スープの器ひとつに収まってしまう。雪国が、食卓まで近づいてくる。',
      'Two figures side by side on the water fit into a single bowl of soup. Suddenly snow country is as close as the kitchen table.',
      'https://yorushika.com/lyrics/detail/50/'],
    // 月に吠える · Skream! on the use of sampled breaths
    ['朝月亮吼的那头野兽，离人有多近？仔细听，连人的呼吸也在给它打拍子。',
      '月に吠える獣は、どれくらい近くにいるんだろう。耳を澄ますと、拍子を刻んでいるのも誰かの吐息だ。',
      'How close is the beast howling at the moon? Listen closely. Even the sound of a human breath is keeping time.',
      feature],
    // 451 · first verse and the crowd
    ['胸口的火，旁人看不见。等纸烧起来，火光里一下子多了那么多张脸。',
      '胸の内の火は人の目に映らない。紙に燃え移ったとたん、火に照らされた顔がこんなにもたくさん。',
      'The fire in a chest is invisible to others. Once the paper catches, look how many faces it lights up.',
      'https://yorushika.com/lyrics/detail/52/'],
    // パドドゥ · the school scene
    ['暑假的长走廊，一直通到夜里的操场。原来一所学校只剩下两个人，就有了舞厅。',
      '夏休みの長い廊下の先に、夜の校庭。学校に二人きりになると、こんなところがダンスホールになる。',
      'At the end of the long corridor, a schoolyard on a summer night. With just two people left, a place like that can be a ballroom.',
      'https://yorushika.com/lyrics/detail/53/'],
    // 又三郎 · Miyazawa and the wind
    ['宫泽贤治笔下吹起的风，多久才吹得到这里？等它吹走青核桃，也顺手把一成不变的日子掀一掀。',
      '宮沢賢治の物語に吹く風は、いつここまで届くだろう。青い胡桃を飛ばすついでに、代わり映えのしない日々もひとつ揺らしてほしい。',
      'How long until the wind in Kenji Miyazawa’s story reaches us? Let it shake up a few of these identical days along with the green walnuts.',
      feature],
    // 靴の花火 · sight gives way to sound
    ['鞋尖下的烟花那样亮。可后来想起那个夏天，只消一声响。',
      '初めは靴の先の花火に目を奪われる。けれど、ひと夏を思い出すには、音ひとつで足りることがある。',
      'At first it’s the fireworks at your feet that catch the eye. Sometimes all it takes to bring back a whole summer is one sound.',
      'https://yorushika.com/lyrics/detail/55/'],
    // 老人と海 · 海明威与鞋带
    ['一路惦记着你那根松开的鞋带。终于蹲下身，才发现海已经这么近了。',
      '歩いているあいだ、ほどけた靴紐がずっと気になっていた。ようやくしゃがんでみたら、海はもう目の前だ。',
      'All the way there, it’s that loose shoelace that catches the eye. By the time you crouch down, the sea is right there.',
      feature],
    // さよならモルテン · pages on the river path
    ['那本借来的书，停在离结尾还有两页的地方。再到河边，书都褪了色，这才舍得和莫尔滕道别。',
      '借りた本の、あと二ページ。川沿いの道を歩き、本が色褪せるほど経って、やっとモルテンにさよならが言える。',
      'Two pages left in a borrowed book. It takes a walk by the river and time enough for the book to fade to say goodbye to Morten.',
      'https://yorushika.com/lyrics/detail/57/'],
    // いさな · window and sofa
    ['刚才游过窗边的那片鳍，已经看不见了。沙发上的树影还在晃，像潮水没退干净。',
      '窓辺を泳いだひれはもう見えない。ソファの上では、まだ潮が引ききらないように木漏れ日が揺れている。',
      'The fin that swam past the window is gone. Light through the leaves still ripples on the sofa, as if the tide hasn’t quite gone out.',
      'https://yorushika.com/lyrics/detail/58/'],
    // 左右盲 · 右眉と左眉
    ['你有一边眉毛微微垂着。头一遍是右边，再唱却成了左边。忘记一个人，竟从这么细小的地方开始。',
      '片方の眉が少し下がっていたのは覚えている。初めは右、次に歌うと左。人を忘れるのは、こんなに小さなところから。',
      'One eyebrow dipped a little. The first time she sings it, it’s the right one. The next, the left. Forgetting someone can start that small.',
      feature],
    // アルジャーノン · the pace of change
    ['盯着面团看，很难看出它在膨胀。每天见面，是不是也一样难察觉一个人在慢慢改变？',
      '膨らむパンをじっと見ていると、かえって変化に気づかない。毎日会う人が変わっていくのも、そんなふうに見えにくいのだろうか。',
      'It’s hard to see dough rise when you’re watching it. Is it as hard to notice the changes in someone you see every day?',
      'https://yorushika.com/lyrics/detail/60/'],
    // 第一夜 · two mornings and the dream
    ['又是刷牙，吃早饭。两个早晨几乎一模一样，梦里那条路上的百合花香，却像是醒来还闻得到。',
      'また歯を磨いて、朝ご飯。そっくりな二つの朝。夢の中のあの道の白百合が、目を覚ましてもまだ香るようだ。',
      'Toothbrush, breakfast, two mornings almost exactly alike. You can almost smell the white lilies on that road in the dream even after waking.',
      'https://yorushika.com/lyrics/detail/61/'],
    // 第二夜 · 蛙とピアノ
    ['还在等上一夜的歌声回来，钢琴已经跳了起来。画里的青蛙，倒像先听见了。',
      '前の夜の歌声を待っているうちに、ピアノが跳ねだす。絵の蛙のほうが先に聴きつけたらしい。',
      'Still waiting for the voice from the first night, you hear the piano skip ahead. The frog in the painting seems to have heard it first.',
      listening],
    // 第三夜 · マイルス・デイヴィスの肖像と蝙蝠
    ['画里的蝙蝠有一副绅士派头。翻到欧文·佩恩拍的迈尔斯·戴维斯，会认出那副神态来。',
      '一枚の肖像写真とコウモリ。アーヴィング・ペンが撮ったマイルス・デイヴィスの姿に、絵の中のあの紳士的な佇まいが重なる。',
      'A bat and a portrait of Miles Davis. Look from Irving Penn’s photograph to the painting and notice how the bat carries itself.',
      artIndex],
    // 第四夜 · 眠る鹿の心音
    ['画里的女孩贴着熟睡的鹿。她在听什么？钢琴把同一个音又弹了一遍，像一颗心在跳。',
      '眠る鹿に寄り添って、絵の中の少女は何を聴いているのか。ピアノがまた同じ音を鳴らす。心臓のように。',
      'What is the girl in the painting listening for, so close to the sleeping deer? The same piano note sounds again. A heartbeat.',
      listening],
    // 第五夜 · 2024 年《月と猫のダンス》现场
    ['有明的舞台上，搁下画笔的人又想画画了。来做模特的，有鹿，有猫头鹰，还有一只小得几乎看不见的飞虫。',
      '有明の舞台で、絵描きがまた絵を描きたくなる。モデルは鹿に梟、それに見落としそうな小さな羽虫まで。',
      'On stage at Ariake the painter wants to paint again. His models include a deer, an owl and a winged insect small enough to miss.',
      'https://diskgarage.com/digaonline/liverepo/199825'],
    // 第六夜 · 画集を開いて聴く
    ['这页刚翻开时是无声的。画集初版里，得等镜头认出纸上的画，指尖轻轻一点，第六夜才开始。',
      'この頁を開いたばかりのときは、まだ無音。発売当時の画集では、カメラが絵を読み取ってから、指先でそっと第六夜を始めた。',
      'At first the page is silent. When the book came out, the sixth night began with a light tap of a finger, once the camera had recognised the painting.',
      'https://sp.universal-music.co.jp/yorushika/gentou/'],
    // 第七夜 · カナリアと、J-WAVEで語った絵から音への順序
    ['画里的金丝雀替人捎来灵感。最先收到的，或许就是看着这幅画谱曲的 n-buna。',
      '絵の中でひらめきを運ぶカナリア。最初の受取人は、この絵を見て曲を書いたn-bunaかもしれない。',
      'The canary in the picture delivers inspiration. Perhaps its first recipient was n-buna, who wrote the music looking at this painting.',
      listening],
    // 第八夜 · ブラッサイ『夜のパリ』との照合
    ['布拉塞的镜头定住了巴黎的夜。和这段乐曲放在一起，怎么整座城都像有些坐立不安？',
      'ブラッサイがカメラに収めた夜のパリ。ぴたりと静止した街の一枚に、じっとしていられないこの音楽が重なる。',
      'A Paris night caught by Brassaï’s camera. The street holds perfectly still in a photograph. The music can hardly sit still at all.',
      artIndex],
    // 第九夜 · ネオンとカメレオン
    ['霓虹灯下，一时分不清哪里是变色龙，哪里是夜色。听着听着，连声音的轮廓也模糊起来。',
      'ネオンの下、どこまでがカメレオンで、どこからが夜だろう。聴いているうちに、音の輪郭まで溶け合っていく。',
      'Under the neon, where does the chameleon end and the night begin? Even the edges of the sounds seem to blur.',
      listening],
    // 第十夜 · 空き部屋の猫
    ['最后一幅画里，屋主人不在。猫还在房间里走来走去。十个夜晚都过去了，它这一趟还没走完。',
      '最後の絵に部屋の主はいない。猫が一匹、部屋を歩き回っている。十の夜が過ぎても、猫の散歩は終わらない。',
      'The room in the last picture is empty except for a cat wandering about. Ten nights are over. The cat is still making its rounds.',
      listening],
  ],
  '70': [
    // 早朝、郵便受け · Apple Music, Early morning, mailbox
    ['咔嚓一声，信封剪开了。等听完整张唱片再回到这里，会认出好几首歌，早在拆信时就听过了。',
      '封を切ったばかりで、手紙はまだ一字も読んでいない。二度目に聴くと、これから歌われる曲がいくつもわかる。',
      'The envelope is open. You haven’t read a word yet. On a second listen, you can already pick out tunes you won’t hear sung until later.',
      music],
    // 雲になる · first and second verses
    ['从田埂上望去，是一片积云。等唱到水母，整片天都像是能游泳的海。',
      '畦道から見上げていた、あの入道雲。クラゲのところまで来ると、空が丸ごと泳げる海に見えてくる。',
      'A towering cloud seen from a ridge between fields. By the time the jellyfish appears, the whole sky looks like a sea you could swim in.',
      'https://yorushika.com/lyrics/detail/75/'],
    // 花も騒めく · white cloud and sleeve
    ['正午的云有多白？等月亮藏起来，看你拂去雨水的那一截衣袖就知道了。',
      '昼の雲はどれほど白かっただろう。月の隠れたあと、雨を払う袖の白さで思い出す。',
      'How white was the cloud at noon? When the moon slips out of sight, I remember it in the sleeve you shake the rain from.',
      'https://yorushika.com/lyrics/detail/76/'],
    // 魔性 · curtains at the start, light in the refrain
    ['夏天刚走，连孤独和窗帘都分不清。那一片红倒是认得路，追进小巷，连洗衣店也不放过。',
      '夏が去って、孤独とカーテンの見分けもつかない。あの赤のほうは迷いもせず、路地裏のランドリーまで染めに行く。',
      'Summer is gone and it’s hard to tell a curtain from loneliness. That red knows its way, though, right down to the laundry in the alley.',
      'https://yorushika.com/lyrics/detail/77/'],
    // プレイシック · repeated weather questions
    ['问了两次明天的天气。晴也好，雨也好，听起来都只是在找个由头，约你去看向日葵。',
      '明日の天気を二度も尋ねる。晴れでも雨でも、ひまわりを見に行こうと誘う口実がほしかったように聞こえる。',
      'Twice the question of tomorrow’s weather comes up. Rain or shine, it sounds like an excuse to ask you out to see the sunflowers.',
      'https://yorushika.com/lyrics/detail/73/'],
    // ポスト春 · opening street scene
    ['凌晨四点，东京像一部黑白有声电影。把声音关掉，还有什么能让人一眼认出春天？',
      '午前四時の東京は白黒のトーキーのよう。音を消したら、どこで春だとわかるだろう。',
      'At four in the morning Tokyo looks like a black-and-white talkie. Switch off the sound. What gives spring away?',
      'https://yorushika.com/lyrics/detail/83/'],
    // 太陽 · Apple Music, Sun
    ['n-buna 的书架上，伸手就够得着萩原朔太郎的《蝶を夢む》。歌里那轮太阳，也轻得像要振翅了。',
      '手を伸ばせば届く棚に、萩原朔太郎の『蝶を夢む』。歌の中の太陽も、今にも羽ばたきそうに軽い。',
      'On n-buna’s shelf, Sakutarō Hagiwara’s Dreaming of Butterflies is always within reach. Even the sun in this song seems light enough to take wing.',
      music],
    // 晴る · repeated homophones and changes in weather
    ['隔着一层雨云，听见一声 haru。是天要放晴，还是春天要来了？',
      'まだ雨雲を一枚隔てたまま。耳に届いた「はる」は、空が晴れることだろうか。それとも、季節が春になることだろうか。',
      'There’s still a layer of rain cloud overhead. Is the haru you hear the sky beginning to clear, or the arrival of spring?',
      'https://yorushika.com/lyrics/detail/65/'],
    // 忘れてください · the kitchen window
    ['越是请人忘记，回去的路就指得越细。连从厨房的哪一扇小窗望出去能看见庭院，都还记得。',
      '忘れてほしいと願うほど、道案内が細かくなる。小さな家のどの窓から二人の庭が見えるかまで、覚えている。',
      'The more the singer asks to be forgotten, the more precise the directions home become. Even which little window looks out on the garden they shared.',
      'https://yorushika.com/lyrics/detail/67/'],
    // 修羅 · the two winds and a running figure
    ['起初还站得远，望得见山影，望得见风。等修罗跑起来，风就迎面撞过来了。',
      '山の影も風も、初めは遠くから眺めていた。修羅が駆け出すと、その風がこちらの頬に当たる。',
      'At first the mountain shadows and the wind seem far away. As soon as the asura starts to run, you can feel the wind on your face.',
      'https://yorushika.com/lyrics/detail/72/'],
    // 火星人 · n-buna’s comment for the anime, final paragraph
    ['离火星还有多远？猫尾尖上那弯月，几经变奏才回到萩原朔太郎的《猫》。那首诗就是 n-buna 的火星。',
      '火星まであとどれくらいだろう。尾の先の三日月は、形を変えながら萩原朔太郎の「猫」にたどり着く。n-bunaにとって火星は、その原詩だ。',
      'How far to Mars? The crescent at the tip of a tail takes several turns to find its way back to Sakutarō Hagiwara’s poem Cat. For n-buna, that poem is Mars.',
      'https://shoshimin-anime.com/news/index00950000.html'],
    // ルバート · Apple Music, Rubato
    ['n-buna 写歌时，眼前有个跳舞的女子。间奏里小号也跳了起来，下一步往哪儿，留给寺久保伶矢当场决定。',
      'n-bunaが思い描いたのは踊る女性。間奏ではトランペットも踊りだす。次の一歩は、その場で寺久保伶矢が決める。',
      'As he wrote, n-buna pictured a woman dancing. In the interlude the trumpet joins in, with Reiya Terakubo making up each step as he goes.',
      music],
    // 火葬 · two mirror discoveries
    ['洗脸台前，镜子里嘴巴的位置空了一块。再看那处空白，竟亮着那么小的一点萤火。',
      '洗面台の鏡に、口のあたりだけぽっかりと空いた場所。もう一度そこを見ると、蛍の小さな明かりがともっている。',
      'In the mirror over the sink there’s a gap where a mouth should be. Look again and that same space holds a tiny firefly’s light.',
      'https://yorushika.com/lyrics/detail/78/'],
    // アポリア · Apple Music, Aporia
    ['数到七，下一回又多出一拍。气球不断往上升，像一个问题刚问完，又忍不住多问一句。',
      '七つ数えると、次は一拍多い。もうひとつだけと問いが続くように、気球はどこまでも昇っていく。',
      'Count seven beats. Next time there’s one more. The balloon keeps rising, like the urge to ask just one more question.',
      music],
    // へび · Apple Music, Snake
    ['元稹诗里，海阔，云高。写到自己，n-buna 想到一条蛇，刚挨过冬天，从土里探出头。',
      '元稹の詩に広がる大海と巫山の雲。その広さの中で、n-bunaが自分に重ねたのは、冬を越して土から顔を出す一匹の蛇だった。',
      'An ocean and the clouds over Mount Wu fill Yuan Zhen’s poem. In all that space n-buna saw himself as a single snake nosing out of the ground after winter.',
      music],
    // うめき · the pencil question
    ['纸上写的「我」越来越多，手里的铅笔越来越短。到底是哪一个在一点点消失？',
      '紙の上には「私」が増えて、手の中の鉛筆は短くなる。少しずつ減っているのは、いったいどっちだろう。',
      'More and more of the page fills up with the word “I”. The pencil gets shorter. Which one is wearing away?',
      'https://yorushika.com/lyrics/detail/79/'],
    // 啄木鳥 · the tapping of a pen
    ['笃，笃。听见啄木鸟，目光却从树梢落回了桌上。笔尖又敲了一下。',
      'こつ、こつ。啄木鳥かと見上げた目が、机の上に戻る。筆の先がまたひとつ机をたたいた。',
      'Tap, tap. A woodpecker? Your eyes come back down from the branches to the desk. The pen taps once more.',
      'https://yorushika.com/lyrics/detail/80/'],
    // ヒッチコック · OTOTOY, question following the music video
    ['当年听见一声声「老师」，只顾着等回答。多年后才知道，写这首歌时，n-buna 心里已经有了那个寄诗的少年。',
      '初めて聴いたときは、先生への問いかけが耳に残った。何年も経って聴き直す。あの頃すでに、n-bunaの中では少年が先生に詩を送っていた。',
      'On a first listen, it’s all questions for a teacher. Years later we learn that even then, in n-buna’s mind, a boy was already mailing poems to that teacher.',
      'https://ototoy.jp/feature/2026030402/2'],
    // 月光浴 · Apple Music, Moonbath
    ['假如月光是流逝的时间，在月光里游的鱼，又怎么知道时间过去了呢？',
      'もし月の光が過ぎゆく時間なら、その中を泳ぐ魚は、どうやって時の流れに気づくのだろう。',
      'If moonlight is time passing, how would a fish swimming through it know that time was going by?',
      music],
    // 千鳥 · 男孩第一次试着摆脱引用
    ['少年的笔下，有那么多别人的好句子。要是暂且把它们放在一旁，自己的第一行，该从哪个字写起？',
      '少年の筆の先には、誰かの名句がいくつもある。しばらくそれらを脇に置いたら、自分の一行目はどんな言葉で書き出そう。',
      'The boy has so many fine lines by other people at his fingertips. If he sets them aside, which word will he choose to start a line of his own?',
      'https://ototoy.jp/feature/2026030402/2'],
    // 櫂 · the borrowed oar and the anchor
    ['你的桨能带我往前。可要说起为什么还停在这里，就得让你看一看我的锚了。',
      'あなたの櫂を借りれば前に進める。それでもここにとどまる訳を伝えるには、私の錨を見てもらわなくては。',
      'Your oar could take me forward. To explain why I’m still here, I’d have to show you my anchor.',
      'https://yorushika.com/lyrics/detail/82/'],
    // 海へ · Apple Music, To the sea
    ['木吉他一个音一个音地拨过去。走到唱片尽头，终于望见海了。n-buna 眼前的那片海，全是沙。',
      'アコースティックギターの弦を一本ずつたどって、ようやく海に出る。アルバムの終わりにn-bunaが見ていたのは、一面の砂だった。',
      'Follow the notes of the acoustic guitar, one by one, to the sea at the end of the record. The sea n-buna saw was all sand.',
      music],
  ],
};
