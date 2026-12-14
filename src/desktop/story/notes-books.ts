// Reading notes, in release order. The fourth field points to the lyric,
// artist commentary or edition that supports that particular observation.
const music = 'https://music.apple.com/us/album/second-person/1876728371';
const tracks = 'https://ototoy.jp/_/default/p/3874966';
const feature = 'https://skream.jp/feature/2023/04/yorushika.php';

export const bookNotes: Record<string, readonly (readonly [string, string, string, string])[]> = {
  '30': [
    // 夏の肖像 · rain at the start and the second walk
    ['第一次邀人散步，趁风还在吹。再一次开口，雨已经落下来了。',
      '最初に散歩に誘うのは風の吹く間。もう一度誘う頃には、雨が降っている。',
      'The first invitation to walk comes while the breeze lasts. By the second, it’s raining.',
      'https://yorushika.com/lyrics/detail/46/'],
    // 都落ち · n-buna 谈《万叶集》卷二第一一六首
    ['n-buna 从学生时代就喜欢《万叶集》卷二第一一六首，写《都落ち》时，他把离开恋人的脑海比作离开都城。',
      '学生時代から心に残る『万葉集』巻二の一一六番から別れの気配を汲み、n-bunaは相手の頭の中を離れることを都落ちにたとえた。',
      'Reading poem 116 in the second book of the Man’yōshū, a favourite since his school days, n-buna imagined leaving a lover’s mind as exile from a capital.',
      'https://news.j-wave.co.jp/2023/04/content-1623.html'],
    // ブレーメン · 格林童话与两个人的进行曲
    ['题目借自格林童话《不来梅的音乐家》，歌里却是两个人的进行曲，雨声、脚步和春风轮流打着拍子。',
      'グリム童話『ブレーメンの音楽隊』を下敷きにした二人の行進曲に、雨と足音と春風が順に拍子を刻む。',
      'In this march for two inspired by the Grimms’ Town Musicians of Bremen, rain, footsteps and a spring breeze take turns keeping time.',
      feature],
    // チノカテ · 纪德与花瓶
    ['《チノカテ》取材于纪德的《地の糧》，歌里从一瓶该换的白花，想起向来替自己换花的人。',
      'ジッドの『地の糧』に着想を得たこの歌では、白い花を替えようとして、いつも替えてくれた人を思い出す。',
      'In this song inspired by André Gide’s The Fruits of the Earth, fading white flowers bring back the person who used to replace them.',
      feature],
    // 雪国 · reflections in the two verses
    ['同样是低头看两个人的倒影，头一次在水面，下一次在餐桌上的汤里。',
      '並んで映る二人の姿。初めは水面に、次の節では食卓のスープに。',
      'Two faces reflected side by side. First in water, then in a bowl of soup at the table.',
      'https://yorushika.com/lyrics/detail/50/'],
    // 月に吠える · 萩原朔太郎与兽的声音
    ['和萩原朔太郎的诗集同名，歌里的野兽先是街上人的扮相，最后却在人的喉咙里嚎叫。',
      '萩原朔太郎の詩集と同じ題の歌で、街の人が扮していた獣は、やがて人の喉の中で吠える。',
      'The song takes its name from Sakutarō Hagiwara’s poetry collection, and its beast goes from a disguise in the street to a howl inside a human throat.',
      feature],
    // 451 · first verse and the crowd
    ['太阳在燃烧，胸口也渐渐发烫。等指尖碰过的纸着了火，围观的人开始猜点火的用意。',
      '太陽から胸のあたりへ、そして指が触れた紙へ。火の周りに人が集まり、火をつけた理由を探り始める。',
      'The fire travels from the sun to the chest, then to a sheet of paper. A crowd gathers to guess why it was lit.',
      'https://yorushika.com/lyrics/detail/52/'],
    // パドドゥ · the school scene
    ['穿过暑假里那条长走廊，双人舞的场地才露出来。是入夜后的学校操场。',
      '夏休みの校舎の長い廊下を抜けた先で、二人の踊る場所が見えてくる。夜の校庭だ。',
      'A long school corridor in the summer holidays leads to the setting for the duet, a schoolyard after dark.',
      'https://yorushika.com/lyrics/detail/53/'],
    // 又三郎 · Miyazawa and the wind
    ['这首歌取材于宫泽贤治的《風の又三郎》，歌里的人盼着一阵大风，把青核桃和酸涩的木瓜都卷走。',
      '宮沢賢治の『風の又三郎』を下敷きにした歌で、待ち望むのは青い胡桃も酸っぱいかりんも巻き上げる風だ。',
      'In this song inspired by Kenji Miyazawa’s Matasaburō of the Wind, the wish is for a gust strong enough to sweep up green walnuts and tart Chinese quinces.',
      feature],
    // 靴の花火 · sight gives way to sound
    ['先看见鞋尖的焰火，再听见脚下远处的响声。同一个夏天，一次用眼睛记住，一次用耳朵。',
      '靴の先で花火が開き、やがてはるか下から音が届く。同じ夏を、目と耳で一度ずつ思い出す。',
      'Fireworks bloom at the toes. Later the sound comes from far below. Summer returns once in sight and once in sound.',
      'https://yorushika.com/lyrics/detail/55/'],
    // 老人と海 · 海明威与鞋带
    ['借了海明威小说的题目，这首歌却一路惦记着鞋带，等到两个人都脱了鞋，海已经到了脚下。',
      'ヘミングウェイの小説の名を借りた歌で、何度も気にかかるのはほどけた靴紐、海に着けば二人とも靴を脱ぐ。',
      'The title comes from Hemingway’s The Old Man and the Sea, but the song keeps returning to a loose shoelace until both people take off their shoes by the water.',
      feature],
    // さよならモルテン · pages on the river path
    ['沿河读那本借来的书，只剩两页，舍不得看结局。再走回河边，书褪了色，最后一页终于翻过去了。',
      '川沿いで読む借りた本は、結末を知りたくなくて残り二ページのまま。色褪せた本を手に、同じ道でようやく最後の紙をめくる。',
      'Two pages left in a borrowed book by the river, its ending put off. Back on the same path, the book has faded. The last page turns.',
      'https://yorushika.com/lyrics/detail/57/'],
    // いさな · window and sofa
    ['最早掠过的是窗边的一片胸鳍。后来，沙发上摇晃的树影也有了海边的样子。',
      '窓辺をまず胸びれが横切る。やがてソファの上で揺れる木漏れ日までが、海辺に見えてくる。',
      'A fin glides past the window. Later even the dappled light moving on the sofa looks like the shore.',
      'https://yorushika.com/lyrics/detail/58/'],
    // 左右盲 · 王尔德与小说
    ['王尔德的《快乐王子》给了这首歌灵感，词里的人还记得对方拿杯子的手，却想不起小说是拿在哪一边。',
      'ワイルドの『幸福な王子』に着想を得た歌では、カップを持つ手は覚えていても、小説を持っていたのが左右どちらかは思い出せない。',
      'Inspired by Oscar Wilde’s The Happy Prince, the song traces a memory that preserves which hand held a cup but loses which one held a novel.',
      feature],
    // アルジャーノン · two comparisons and the recurring maze
    ['迷宫一次次出现。变化的速度，拿面包慢慢膨起作比。换成遗忘，便是一座塔一点点坍塌。',
      '何度も現れる迷路。変化の遅さをパンの膨らみで測り、忘れていく遅さを少しずつ崩れる塔で測る。',
      'The maze keeps returning. Rising bread measures how slowly we change. A crumbling tower measures how slowly we forget.',
      'https://yorushika.com/lyrics/detail/60/'],
    // 第一夜 · two mornings and the dream
    ['两个早晨都从刷牙和早饭开始。第二次，云从窗外移到山丘那头，梦里重逢的路上有白百合的香气。',
      '歯磨きと朝食で始まる二つの朝。二度目の雲は窓の外から丘の向こうへ。夢で再会する道に白百合が香る。',
      'Both mornings start with a toothbrush and breakfast. The cloud beyond the window returns behind a hill. White lilies scent the road to a reunion in a dream.',
      'https://yorushika.com/lyrics/detail/61/'],
    // 第二夜 · 从歌声转向九段器乐
    ['《第一夜》唱完，suis 的歌声便在这本画集中止步，余下九个夜晚都交给了乐器。',
      '「第一夜」を歌い終えるとsuisの歌声はここで途切れ、この先九つの夜を楽器がつないでいく。',
      'The voice of suis falls silent after the first night, leaving the instruments to carry the next nine.',
      feature],
    // 第三夜 · 作画与作曲的先后
    ['写到《第三夜》这样的器乐曲，创作顺序已经倒转过来，先有加藤隆笔下的动物，再有 n-buna 写给画的音乐。',
      '「第三夜」を含む第二章では制作の順が逆転し、加藤隆が先に踊る動物を描き、n-bunaがその絵に曲をつけた。',
      'By the third night the order of work has reversed, with Ryu Kato painting the dancing animals first and n-buna composing to the pictures.',
      'https://news.j-wave.co.jp/2023/04/content-1623.html'],
    // 第四夜 · Disc 2, tracks 3–5
    ['这首夹在两段稍长的音乐中间。第三夜到第五夜连起来，10 分 53 秒里有 3 分 22 秒属于这一夜。',
      '第三夜から第五夜までを続けて聴くと10分53秒。真ん中の「第四夜」がいちばん短く、3分22秒。',
      'Nights three to five run to 10 minutes 53 seconds together. At 3 minutes 22 seconds, the middle one is the shortest of the three.',
      tracks],
    // 第五夜 · 2024 年《月と猫のダンス》现场
    ['《月と猫のダンス》的舞台上，飞虫、变色龙、鹿和猫头鹰来到画家的房间，等他重拾画笔的兴致，《第五夜》便响了起来。',
      '「月と猫のダンス」では、羽虫、カメレオン、鹿、梟が部屋を訪れ、絵描きが創作意欲を取り戻したところで「第五夜」が始まった。',
      'On stage in 月と猫のダンス, the fifth night began after a little winged insect, a chameleon, a deer and an owl visited the painter and his desire to paint returned.',
      'https://diskgarage.com/digaonline/liverepo/199825'],
    // 第六夜 · Disc 2, first track under three minutes
    ['十夜的后半程从这里开始。比上一曲短了 1 分 14 秒，第一次不到三分钟，就入了下一夜。',
      '十の夜の折り返し。「第六夜」で初めて3分を切り、前の曲より1分14秒短くなる。',
      'The second half of the ten nights opens with the first piece under three minutes, a minute and 14 seconds shorter than the fifth.',
      tracks],
    // 第七夜 · 从纸页进入音乐
    ['画集刚发行时，想听《第七夜》，得先把手机镜头对准那一页，等画面浮起，轻触它才会打开播放器。',
      '画集の発売当時は、「第七夜」の絵にスマートフォンをかざし、画面に浮かんだ絵に触れるとプレイヤーが開いた。',
      'When the book first appeared, pointing a phone at the seventh night’s painting brought it up on screen, where a tap opened the player.',
      'https://sp.universal-music.co.jp/yorushika/gentou/'],
    // 第八夜 · Disc 2, durations of tracks 7–9
    ['从第七夜到第九夜，曲子一首比一首短。《第八夜》正好停在三分钟往后一秒。',
      '第七夜から第九夜にかけて、一曲ずつ短くなる。「第八夜」が終わるのは、3分をちょうど1秒過ぎたところ。',
      'The pieces get shorter from the seventh night to the ninth. The eighth stops one second past the three-minute mark.',
      tracks],
    // 第九夜 · Disc 2 minimum duration
    ['十夜里最短的一首，2 分 23 秒。另一个不到三分钟的夜晚是《第六夜》，两首只差三秒。',
      '十の夜でいちばん短い2分23秒。もう一つの3分に満たない曲「第六夜」とは、わずか3秒差。',
      'At 2 minutes 23 seconds, this is the shortest night. It runs just three seconds less than the sixth, the only other night under three minutes.',
      tracks],
    // 第十夜 · Skream! 对章节结构的读法
    ['从《第一夜》到《第十夜》，这十幅画与乐曲的编排，让《Skream!》的撰稿人想起了夏目漱石的《梦十夜》。',
      '「第一夜」に始まり「第十夜」で閉じるこの章の構成に、音楽誌『Skream!』は夏目漱石の『夢十夜』を重ねている。',
      'The writer in Skream! hears an echo of Natsume Sōseki’s Ten Nights of Dreams in the way this chapter unfolds across ten nights.',
      feature],
  ],
  '70': [
    // 早朝、郵便受け · Apple Music, Early morning, mailbox
    ['取信，回到客厅，用剪刀拆开信封。n-buna 把乐器一件件叠到这些声音上，后面几首的旋律已经藏在里面。',
      '郵便受けから手紙を取り、居間で封を切る。その録音に楽器を一つずつ重ね、後の曲の旋律を忍ばせた。',
      'A letter comes out of the mailbox. Scissors open it in the living room. Over that recording n-buna layered instruments and hints of melodies to come.',
      music],
    // 雲になる · first and second verses
    ['正午在田埂上等风，望着高耸的积云。到傍晚，雨中的「我」成了水母，想变成一朵能降下一整片海的云。',
      '昼の畦道で風を待ち、入道雲を見上げる。夕立の中の「私」はクラゲになり、海を丸ごと降らせる雲を夢見る。',
      'At noon, a towering cloud above a field path. By sunset the speaker is a jellyfish in the rain, wishing to be a cloud that could rain down a sea.',
      'https://yorushika.com/lyrics/detail/75/'],
    // 花も騒めく · white cloud and sleeve
    ['白色先在正午的云上。月亮隐去的时候，亮着的是一截衣袖，后来还要拂去袖上的雨水。',
      '昼の雲の白さが、月の隠れた空の下では袖に移る。後にはその白い袖の雨を払う。',
      'White first appears in the midday cloud. When the moon hides, a sleeve shines in its place. Later the rain is brushed from that sleeve.',
      'https://yorushika.com/lyrics/detail/76/'],
    // 魔性 · curtains at the start, light in the refrain
    ['夏天走后，窗帘和孤独一时难分。把整座城染红，连小巷里的洗衣店也染红吧。',
      '夏が去ったあとのカーテンと孤独の見分けがつかない。町も、路地裏の洗濯屋まで赤く染めて。',
      'After summer leaves, it is hard to tell the curtain and loneliness apart. Colour the town red, down to the laundry in the alley.',
      'https://yorushika.com/lyrics/detail/77/'],
    // プレイシック · repeated weather questions
    ['问明天晴不晴，紧跟着就邀人出门。后来改问会不会下雨，邀请也具体起来，去找开了花的向日葵。',
      '明日は晴れるかと聞いて、どこかへ行こうと誘う。次は雨を気にしながら、咲いたヒマワリを探しに誘う。',
      'Will it be sunny tomorrow? An invitation to go out follows. The next question is about rain, and now there’s a destination, sunflowers in bloom.',
      'https://yorushika.com/lyrics/detail/73/'],
    // ポスト春 · opening street scene
    ['凌晨四点，东京已经入春。街上有光，声音却被抽走了，像一部关掉了声音的黑白电影。',
      '午前四時、東京は春。明かりのついた通りから音だけが消え、白黒のトーキーを無音で観るような光景になる。',
      'Four in the morning in springtime Tokyo. The street is lit but silent, like a black-and-white talkie with the sound switched off.',
      'https://yorushika.com/lyrics/detail/83/'],
    // 太陽 · Apple Music, Sun
    ['n-buna 写这首歌，从把太阳想成蝴蝶开始。听来一层层展开的弦乐，是四重奏反复录下再叠起来的。',
      '太陽を蝶に見立てるところから生まれた曲。弦の響きには、四重奏を何度も録った音が重なっている。',
      'The song began with n-buna imagining the sun as a butterfly. A string quartet recorded several takes that were layered together.',
      music],
    // 晴る · repeated homophones and changes in weather
    ['歌里写放晴的「晴る」和写季节的「春」，唱出来都是 haru。云下的雨还没停，云上已经天晴。',
      '「晴る」も「春」も、歌えば同じ「はる」。地上では雨が降り続く間も、雲の上には晴れた空がある。',
      '晴る, a clearing sky, and 春, spring, both sound like haru. While the rain keeps falling, the sky above the clouds is already clear.',
      'https://yorushika.com/lyrics/detail/65/'],
    // 忘れてください · first garden and the final breakfast table
    ['穿过盒子里的小屋、厨房的窗和窗帘，才看见记忆里的庭院。埋下的是一缕春光，等来的是一颗小枇杷。',
      '箱の中の家、台所の小窓、そのカーテンの先にある庭。春の光を埋めたところに、小さなビワが実る。',
      'Inside a box is a house. Beyond the kitchen curtain lies a garden where a little loquat ripens from a scrap of spring sunlight.',
      'https://yorushika.com/lyrics/detail/67/'],
    // 修羅 · the two winds and a running figure
    ['山影旁刮起的风，起初像一场风暴，到了晚霞下又像一片树林。修罗迎着风跑起来了。',
      '山影に立つ風は、初めは嵐のよう。夕焼けの中では木立のよう。その風を受けて修羅が走り出す。',
      'The wind rises like a storm against the mountains, then like a stand of trees at sunset. Into that wind runs the asura.',
      'https://yorushika.com/lyrics/detail/72/'],
    // 火星人 · n-buna’s comment for the anime, final paragraph
    ['猫尾尖上那弯细月，出自萩原朔太郎的《猫》。几次变奏之后，原句才出现。n-buna 说，对他而言，原诗就是火星。',
      '萩原朔太郎の「猫」の一節を少しずつ変え、最後に原形を聴かせる。猫の尾の先の細い月は、そこから来た。n-bunaにとっての火星は、その原典だという。',
      'The sliver of moon above the tail comes from Sakutaro Hagiwara’s Cat. Only after several variations does the original line appear. For n-buna, that poem is Mars.',
      'https://shoshimin-anime.com/news/index00950000.html'],
    // ルバート · Apple Music, Rubato
    ['作曲时，n-buna 想象着一位女子跳舞的样子。间奏响起的小号，交给寺久保伶矢即兴演奏。',
      'n-buna が作曲中に思い浮かべていたのは踊る女性。間奏のトランペットは寺久保伶矢の即興だ。',
      'n-buna pictured a woman dancing as he wrote. The trumpet solo in the interlude is an improvisation by Reiya Terakubo.',
      music],
    // 火葬 · two mirror discoveries
    ['洗脸台的镜子里，脸的下半部有个空洞。再唱到嘴边，那里多了一点萤火。',
      '洗面台の鏡に映る顔の下の方には、ぽっかり穴がある。次に口元が歌われるとき、そこに蛍の光がある。',
      'In the bathroom mirror a hollow opens in the lower half of a face. The next glimpse of the mouth brings a firefly’s glimmer.',
      'https://yorushika.com/lyrics/detail/78/'],
    // アポリア · Apple Music, Aporia
    ['越想知道，气球就升得越高。n-buna 用这个比喻写求知欲，曲子里的七拍和八拍也一直轮换。',
      '知りたい気持ちを上昇する気球にたとえた曲。8分の7拍子と8分の8拍子が入れ替わりながら進む。',
      'A rising balloon stands for the urge to know more. The music keeps alternating between 7/8 and 8/8.',
      music],
    // へび · Apple Music, Snake
    ['从元稹笔下的沧海与巫山云出发，n-buna 把自己想成一条蛇，熬过漫长的冬天，刚从土里钻出来。',
      '元稹が詠んだ海と巫山の雲から詩が生まれた。n-buna が自分に重ねたのは、長い冬を経て土から出てくる蛇だ。',
      'Inspired by the sea and clouds of Mount Wu in a poem by Yuan Zhen, n-buna pictured himself as a snake emerging from the earth after winter.',
      music],
    // うめき · the pencil question and the moon
    ['每讲一次自己，好像就短了一截，于是怀疑自己是支铅笔。轮到说月亮，又看成了碎开的白蛋壳。',
      '自分を語るたびに減っていくから、鉛筆になったのかと疑う。月の話になると、今度は割れた卵の白い殻に見える。',
      'Each attempt at self-description wears the speaker down a little, like a pencil. Then the moon looks like a broken white eggshell.',
      'https://yorushika.com/lyrics/detail/79/'],
    // 啄木鳥 · opening and returning sound of writing
    ['题目里是啄木鸟，开头写的却是笔在敲桌面。写到后来，又惦记着该买新纸了。',
      '題は「啄木鳥」。歌い出しで机をたたくのは筆だ。やがて新しい紙を買うことが頭をよぎる。',
      'The title names a woodpecker. In the opening line it’s a pen tapping the desk. Later comes a reminder to buy fresh paper.',
      'https://yorushika.com/lyrics/detail/80/'],
    // ヒッチコック · OTOTOY, question following the music video
    ['写这首歌时，n-buna 已经在想一个向老师寄诗的少年。等它重新录进《二人称》，当年的念头有了完整的书信故事。',
      'この曲を書いた頃から、先生に詩を送る少年を n-buna は思い描いていた。『二人称』での再録とともに、その構想が書簡の物語になった。',
      'When he wrote this song, n-buna already pictured a boy mailing poems to a teacher. By the time he recorded it again for 二人称, the letters had become a novel.',
      'https://ototoy.jp/feature/2026030402/2'],
    // 月光浴 · Apple Music, Moonbath
    ['n-buna 把时间的流逝写成沐浴月光。顺着这个念头，他想象自己是一尾鱼，在时间里游泳。',
      '時が過ぎていくことを月光浴にたとえた n-buna は、自分をその中で泳ぐ魚に見立てた。',
      'To n-buna, time passing felt like a bath of moonlight. He imagined himself as a fish swimming through it.',
      music],
    // 千鳥 · 男孩第一次试着摆脱引用
    ['n-buna 把《千鳥》看作转折，那个总爱借别人话语的少年，从这里开始试着用自己的笔写诗。',
      'n-bunaが転機に挙げた「千鳥」では、引用を繰り返してきた少年が、自分の言葉で詩を書こうともがき始める。',
      'For n-buna, “千鳥” marks the point where the boy who keeps quoting others begins struggling to write in his own words.',
      'https://ototoy.jp/feature/2026030402/2'],
    // 櫂 · the borrowed oar and the anchor
    ['唱到船桨和锚时，留意是谁的物件。想借来划船的是「你」的桨，想让对方知道的是「我」的锚。',
      '櫂と錨の持ち主に耳を澄ます。借りて漕ぎたいのはあなたの櫂で、知ってほしいのは私の錨。',
      'Listen for the owners of the two objects. The oar to borrow is yours. The anchor the singer wants you to know about is mine.',
      'https://yorushika.com/lyrics/detail/82/'],
    // 海へ · Apple Music, To the sea
    ['最后这片海，n-buna 弹琴时想的是沙海。他在家拿起木吉他，用自己觉得自然的速度弹分解和弦，后来录的一遍原样留了下来。',
      '最後の海は、演奏中に思い浮かべた砂の海。自宅でアコースティックギターを手にし、自然な速さで弾いたアルペジオが、後のテイクのまま残った。',
      'The sea n-buna imagined was made of sand. At home he picked out arpeggios on an acoustic guitar at his own pace. One of the later takes went straight onto the record.',
      music],
  ],
};
