// Album order follows the player. The last field links each note to the
// track text, first-person interview or release listing behind it.
const moonInterview = 'https://spice.eplus.jp/articles/65707';
const summerInterview = 'https://skream.jp/interview/2017/06/yorushika.php?page=2';

export const earlyNotes: Record<string, readonly (readonly [string, string, string, string])[]> = {
  '11': [
    // 01 一人きりロックショー · the back of the hall
    ['会场很窄。独自唱着的人，却还在担心声音能不能传到观众席深处。',
      'ひとりきりの舞台。歌の途中で気にかけるのは、客席の奥まで音が届くかどうか。',
      'Alone on stage, the singer wonders whether the sound will reach someone at the back of the hall.',
      'https://utaten.com/lyric/tu19061009/'],
    // 02 スロイド · clouds, then a voice beyond a wall
    ['蓝天上，云朵聚得像一群羊。后来，隔着一面墙传来人声。',
      '初めは青空に羊雲が浮かぶ。やがて、壁を隔てた向こうから人の声が聞こえてくる。',
      'At first the clouds look like a flock of sheep in a blue sky. Later, a voice comes through a wall.',
      'https://utaten.com/lyric/iz16070724/'],
    // 03 透明エレジー · 2014 listing, opening and return
    ['两次写到顶楼，都有一道影子。起初它在晃，后来往下落。',
      '最上階が二度描かれる。初めは揺れていた影が、次に出てくるときには落ちていく。',
      'The song returns to the top floor. The shadow that swayed there at first is falling the second time around.',
      'https://s.awa.fm/track/c169c785d662dad4f888'],
    // 04 アイラ · globe and drops
    ['地球仪第一次出现时在转。等到它摇晃起来，旋转的已经成了星空。',
      '初めは地球儀が回る。やがて地球儀が揺れ始めると、今度は星空のほうが回り出す。',
      'At first the globe turns. When the globe begins to sway, it is the starry sky that turns instead.',
      'https://utaten.com/lyric/tu19061011/'],
    // 05 また雨が降ったら · umbrella and city lights
    ['一把伞在夜空里转。顺着歌里的光往下看，还有街灯和霓虹。',
      '夜空を巡る一本の傘。歌の中の光をたどると、街灯やネオンも見えてくる。',
      'An umbrella turns against the night sky. Follow the lights down to the streetlamps and neon.',
      'https://utaten.com/lyric/tu19061012/'],
    // 06 七月、影法師、藍色、ロッカー · drawing paper and stage lighting
    ['开头的蓝透过画纸，后来舞台灯把天空照成傍晚的颜色。',
      '冒頭の青は画用紙に透けている。やがてステージの照明が夕空を描く。',
      'Blue shows through drawing paper at the opening. Later, stage lights paint an evening sky.',
      'https://utaten.com/lyric/tu19061224/'],
    // 夕立ち(inst) · the next song after the shower
    ['《夕立ち》是傍晚的一场骤雨，接下来的《背景、夏に溺れる》里，雨停了，伞下还留着蝉蜕的轮廓。',
      '夕方のにわか雨を指す「夕立ち」に続く「背景、夏に溺れる」には、雨の切れ間と傘の下の空蝉のかたちが出てくる。',
      'The title means a sudden evening shower. In the following song, “背景、夏に溺れる”, the rain lets up and the shape of a cicada’s empty shell appears under an umbrella.',
      'https://utaten.com/lyric/tu19061014/'],
    // 08 背景、夏に溺れる · wind chime and bouquet
    ['风铃的影子里有一束花，伞下有蝉蜕的轮廓。歌里的夏天藏在这两小片阴影里。',
      '風鈴の影に花束があり、傘の下には空蝉の形が浮かぶ。二つの日陰に夏が見える。',
      'The summer appears in two patches of shade, a bouquet in the shadow of a wind chime and a cicada shell under an umbrella.',
      'https://utaten.com/lyric/tu19061014/'],
    // 09 カーテンコールが止む前に · curtain, swallow and fish
    ['开场先从后台说起。等幕布落下，歌里还有一只见过深海的燕子和浮在天上的鱼。',
      '話は舞台裏から始まる。幕が下りたあとも、深海を知るツバメや空に浮かぶ魚が歌に現れる。',
      'The song begins backstage. After the curtain falls, a swallow familiar with the deep sea appears, and a fish floats in the sky.',
      'https://s.awa.fm/track/ff4f53d6c7730d9ec994'],
    // 10 ウミユリ海底譚 · 2014 listing, bubbles and light
    ['从海底往上望，成串的气泡像一座花园，游动的是天空里的光。',
      '海の底から空を見上げる。泡は庭になり、空を泳いでいるのは光だ。',
      'Seen from the seabed, the bubbles form a garden. High above, light swims across the sky.',
      'https://s.awa.fm/track/22c9c89b6c13dae69595'],
    // 11 ハイカラ色の · two flowers
    ['先是桔梗覆住胸口，中途又唱到薰衣草。等桔梗再开，花已经遮住了另一个人。',
      '胸を覆う桔梗のあとに、ラベンダーが歌われる。桔梗がもう一度現れると、今度は「君」を覆っている。',
      'Bellflowers cover a chest. Lavender enters the song, and when the bellflowers return, they cover the person being addressed.',
      'https://s.awa.fm/track/7f1eb0ad0a08d3f7de96'],
    // 12 夜に染まるまで · Southern Cross
    ['两人头顶的星空中，南十字座被单独点了名。到了后半首，朝霞染红了天边。',
      '二人の頭上に輝く星には南十字の名がある。歌の後半には朝焼けの朱が差してくる。',
      'One constellation above the pair has a name, the Southern Cross. Later in the song the red of dawn appears.',
      'https://s.awa.fm/track/21c378114c343ebe6097'],
    // 13 劇場愛歌 · a seat outside the spotlight
    ['剧场里有个聚光灯照不到的座位。再往下听，舞台上的灯却亮得刺眼。',
      '劇場にはピンスポットの光が届かない席がある。その先で思い出す舞台の照明は、目がくらむほど明るい。',
      'One seat in the theatre lies beyond the spotlight. A few lines later, the stage lights are painfully bright.',
      'https://utaten.com/lyric/tu19061016/'],
    // 14 さよならワンダーノイズ · streetlights
    ['告别的话从一排街灯旁开始。第二次沿着街灯走，已经能俯瞰暮色里的街道。',
      '別れの挨拶は街灯の並ぶ道から始まる。二度目に街灯が現れると、夕暮れの街を見下ろしている。',
      'The goodbye begins along a row of streetlamps. When they reappear, the town at dusk lies below.',
      'https://utaten.com/lyric/tu19061017/'],
  ],
  '10': [
    // 01 もうじき夏が終わるから · repeated summer landmarks
    ['昼颜与凤仙花之间，隔着一座鸟居。临近结尾，它们和公交站一起又出现了一次。',
      '昼顔と鳳仙花の間に鳥居がある。終わり近くで、バス停も含めた四つの風景がもう一度そろう。',
      'A shrine gate stands between the names of two flowers, bindweed and garden balsam. Both flowers, the gate and a bus stop return near the end.',
      'https://s.awa.fm/track/beb724bc49f1e6db2700'],
    // 02 無人駅 · painting, station
    ['看着涂过蓝色的画具，歌里的人讲起自己画过的一幅画。画里有人在挥手告别。',
      '青を塗るのに使った画材を眺める。描いた絵の一枚には、最後に手を振る相手の姿がある。',
      'The artist looks at the tools used to paint in blue. One picture shows someone waving at the very end.',
      'https://s.awa.fm/track/a4bb9dbd10bb01916a01'],
    // 03 始発カフカ · window frame, winged insect
    ['从高处俯瞰街道，再把目光收回到窗框上。那里有一只极小的飞虫。',
      '眼下に広がる街から窓の桟へと視線が戻る。そこにいるのは、ごく小さな羽虫だ。',
      'The view takes in the town below, then narrows to the window frame and a tiny winged insect.',
      'https://s.awa.fm/track/dec99660ba8e36faef02'],
    // 04 ウミユリ海底譚 · underwater train and metre
    ['歌里的列车从海里驶过。等脚步移到空中，连拍子也写了出来，是四拍子。',
      '列車が通るのは海の中。やがて空を歩くくだりになると、四拍子という拍子まで言葉にしている。',
      'A train travels underwater. When the walk takes to the air, the words even specify the metre, four beats to a bar.',
      'https://utaten.com/lyric/mo15031729/'],
    // 昼青 · a sound from the library
    ['《昼青》里，海边小镇的收音机播着抒情歌，蝉鸣却另有来处，n-buna 说自己用的是现成的音效素材。',
      '海辺の街でラジオがバラードを流す「昼青」から聞こえてくる蝉の声には、既成の効果音を使ったとn-bunaは明かした。',
      'As the radio plays ballads in a seaside town, listen for the cicadas. Their calls came from a sound effects library, says n-buna.',
      'https://barks.jp/?p=752650'],
    // 06 拝啓、夏に溺れる · a cicada shell under the umbrella
    ['清晨，雨停了一阵。到了傍晚，伞下浮现出蝉蜕的形状，歌里也提到那阵已经远去的蝉鸣。',
      '雨が途切れるのは朝。夕凪のころには、傘の下に空蝉の形が浮かび、いつか消えた蝉の声が歌われる。',
      'The rain breaks in the morning. In the evening calm, the outline of a shed shell appears beneath an umbrella, alongside a memory of cicadas gone quiet.',
      'https://s.awa.fm/track/229b9ce4c78002d85405'],
    // 07 ヒグレギ · colours of dusk
    ['黄昏不只一种颜色。除了茜红，歌里还两次用到「緑青」，铜器生锈时那种青绿。',
      '日暮れには茜色に加えて、青みを帯びた緑もある。銅に浮くさびの色、「緑青」が二度歌われる。',
      'Dusk has more than one colour here. Beside the madder red, the song twice names verdigris, the blue-green patina of copper.',
      'https://s.awa.fm/track/99fe00d38f612f099e06'],
    // 08 透明エレジー · heartbeat in the room
    ['朝霞里，那个人的身影又一次变得透明。一间门窗紧闭的屋子里，听得见心跳。',
      '朝焼けの中で、相手の姿がまた透けていく。閉めきった部屋の中に響くのは鼓動だ。',
      'In the light of dawn, a figure turns transparent again. A heartbeat echoes in a room closed off from the outside.',
      'https://utaten.com/lyric/mo15051301/'],
    // 夜祭前に · lanterns in the next song
    ['曲名把时间停在夜祭之前，下一首《メリュー》里，灯笼已经在星海里开了花。',
      '曲名が夜祭の前で時を止めると、次の「メリュー」では星の海に灯籠が花を咲かせる。',
      'The title stops just short of the night festival. In the next song, “メリュー”, lanterns bloom in a sea of stars.',
      'https://s.awa.fm/track/95f84d20e712e638ed09'],
    // 10 メリュー · bus and weathered stop
    ['公交车第一次出现时，讲述的人已经在车上。后来场景换到老车站，手里多了一把伞。',
      'バスが初めて出てくるとき、語り手はもう車内にいる。やがて古いバス停の端に、傘を手にした姿が見える。',
      'We first meet the speaker aboard a bus. Later, there is the same figure, umbrella in hand, at the edge of an old bus stop.',
      'https://s.awa.fm/track/95f84d20e712e638ed09'],
    // 着火、カウントダウン · two different samples
    ['开头也听过的那段倒数来自 NASA 公布的阿波罗 11 号录音，n-buna 另找了烟花音效，才有了升空和炸开的两声。',
      '冒頭でも聞こえたカウントダウンにはNASAが公開したアポロ11号の音声を、打ち上がってはじける音には花火の素材を使ったとn-bunaは言う。',
      'n-buna used NASA’s Apollo 11 countdown here and on the opening track. The whistle and pop came from a separate fireworks sample.',
      'https://barks.jp/?p=752650'],
    // 敬具 · the letter in 始発とカフカ
    ['《敬具》是信末的礼辞，回听《始発とカフカ》，那个担心信寄不到的人，手里还握着对方的来信。',
      '手紙を結ぶ「敬具」から「始発とカフカ」に戻ると、自分の手紙が届かないと案じる人が、相手の手紙を握っている。',
      'The title is a formal sign-off. Back in “始発とカフカ”, the person who fears their letter will never arrive is holding one from the person they wrote to.',
      'https://s.awa.fm/track/dec99660ba8e36faef02'],
    // 13 ずっと空を見ていた · station and gardenias
    ['曲名说一直望着天空，歌词里却有两次把目光收回到站台和栀子花上。',
      '空を見上げ続ける題の曲に、駅のホームとクチナシが二度、隣り合わせで現れる。',
      'The title keeps our eyes on the sky. Twice the words bring them back down to a railway platform and gardenias.',
      'https://s.awa.fm/track/cc31ab1cf29142a98c12'],
    // 14 夜明けと蛍 · moon reflected in water
    ['开头看月亮，看得连脚下的路也没留意。后来低头望进水里，月亮和花都在那里。',
      '初めは月に見とれて足もとが見えない。やがて水に目を落とすと、そこにも月があり、花が映っている。',
      'At first the moon draws the eye away from the ground. Later, looking down into the water reveals the moon again, alongside a flower.',
      'https://s.awa.fm/track/0d44ea9167a504691d13'],
    // 花と水飴、最終電車 · the voice of Miku
    ['同名曲里那略带稚气的咬字也出自初音未来，n-buna 反复调整 Append 的参数，才找到了适合自己作品的声线。',
      '「花と水飴、最終電車」のあどけない歌声も初音ミクで、Appendのパラメーターを調整して作ったとn-bunaは語っている。',
      'That childlike voice on the title track belongs to Hatsune Miku, too. n-buna recalls coaxing it out by adjusting the settings in Append.',
      'https://barks.jp/?p=753078'],
  ],
  '9': [
    // 01 モノローグ · SPICE, first question on the opening instrumental
    ['开场听不到人声，小册子上却印着词。n-buna 希望人们在钢琴响起时，边听边读。',
      '歌声のない一曲目にも、ブックレットには詞がある。ピアノの音を聴きながら読んでほしいと、n-bunaは考えた。',
      'The opening instrumental has words printed in the booklet. n-buna wanted listeners to read along as the piano plays.',
      moonInterview],
    // 02 ルラ · Cinderella and rent
    ['南瓜马车、舞会、礼服，灰姑娘的故事里忽然多了一笔很现实的开销，房租。',
      'かぼちゃの馬車、舞踏会、ドレス。シンデレラの物語に、ふいに家賃という現実的な出費が顔を出す。',
      'A pumpkin coach, a ball, a dress. Into the world of Cinderella comes a very ordinary expense, the rent.',
      'https://s.awa.fm/track/8f7f3a1bacf8f16ce572'],
    // 03 三月と狼少年 · two questions about writing
    ['狼少年对笔下的文字有两重怀疑。一重关乎写作能改变多少事，一重关乎什么样的歌才卖得出去。',
      '狼少年は、ペン一本で世界を変えられるのかと疑う。すぐあとには、どんな歌なら売れるのかという疑問まで顔を出す。',
      'The doubts here run from the power of writing to change the world to the much more practical problem of what makes a song sell.',
      'https://utaten.com/lyric/tu19061002/'],
    // 04 歌う睡蓮 · sound remembered behind the school
    ['歌里的地点很具体，是黄昏时分的教学楼背后。在那里听见的歌声，后来一直没有散去。',
      '場所は夕暮れの校舎の裏。あの日そこから聞こえた歌声が、いつまでも耳に残っている。',
      'The setting is precise, behind the school building at dusk. The singing heard there that day stays with the listener.',
      'https://utaten.com/lyric/tu19061003/'],
    // 05 花降らし · red sandals
    ['先看见一双腾空的凉鞋，稍后才知道它是红色的。穿鞋的人走上了春天的樱花道。',
      '初めに宙を舞う一足のサンダル。少しあとでその色が赤だと分かり、履き主は春の桜並木を歩く。',
      'A pair of sandals flies into the air. Only later do we learn they are red and follow their wearer along a spring avenue of cherry trees.',
      'https://utaten.com/lyric/iz17020971/'],
    // 06 落花 · SPICE, connection to 花降らし
    ['为了接住上一曲的飘浮感，n-buna 用琶音开头。整张专辑里，只有这一曲换了鼓音源。',
      '「花降らし」から自然につながるよう、浮遊感のあるアルペジオで始めた。ドラムのソフトを替えたのもこの曲だけだという。',
      'An arpeggio carries the floating feel over from the preceding song. For this track alone, n-buna switched drum software.',
      moonInterview],
    // 07 泣いた振りをした · the frog in the story
    ['童话里有只青蛙，头顶开了一朵花。它不喜欢那朵花，于是出门寻找让花枯萎的办法。',
      '作中の童話には、頭に花を咲かせたカエルがいる。花が気に入らず、枯らす方法を探す旅に出る。',
      'The tale inside the song features a frog with a flower growing on its head. Unhappy with the bloom, it goes looking for a way to make it wilt.',
      'https://utaten.com/lyric/tu19061004/'],
    // 08 白ゆき · SPICE, who the title names
    ['谁是这里的白雪公主？n-buna 指向了河边长椅上睡着的黑发人。',
      'この曲の白雪姫は誰か。n-bunaが挙げたのは、川辺のベンチで眠っていた黒髪の人だ。',
      'Who is Snow White in this song? n-buna points to the dark-haired figure asleep on a bench beside the river.',
      moonInterview],
    // 09 ラプンツェル · tower and windowless room
    ['长发公主的高塔到了后半首才出现。开头的房间连窗户都没有，想看落日也看不到。',
      'ラプンツェルの高い塔が現れるのは後半。冒頭の部屋には窓がなく、夕陽を見ることさえできない。',
      'Rapunzel’s tall tower appears late in the song. It opens in a room without a window, where even the sunset is out of sight.',
      'https://utaten.com/lyric/iz16082525/'],
    // 10 落陽 · SPICE, one composition split across two tracks
    ['创作从暮色里站着的一个人开始。《落陽》和紧随其后的独白，原是同一首器乐曲的前后两半。',
      '夕暮れの中に一人の人が立つ情景から始まった。「落陽」と次の独白は、もともと一つだったインストの前半と後半だ。',
      'It began with an image of someone standing at dusk. “落陽” and the monologue that follows were once a single instrumental, later split in two.',
      moonInterview],
    // 11 白ゆきの独白 · SPICE, the author of the fairy tale
    ['河边长椅上睡着的人，原来是位童话作家。n-buna 写这段独白时，想的是这位作家断断续续说话的样子。',
      '川辺のベンチで眠っていた人は童話作家だった。その人がぽつりぽつりと語る姿を思い浮かべて、n-bunaはこの独白を書いた。',
      'The sleeper on the riverside bench writes fairy tales. For this monologue, n-buna pictured the writer speaking a few words at a time.',
      moonInterview],
    // 12 セロ弾き群青 · the cello in the corner
    ['大提琴斜靠在房间角落，眼下用来晾衣服。再往下听，才知道演奏的人已经离开了乐团。',
      '部屋の隅に立てかけたセロは、今や洗濯物を干すためのもの。少し先で、弾き手がオーケストラを辞めたことが分かる。',
      'The cello in the corner now serves as a clothes rack. A little later we learn that its player has left the orchestra.',
      'https://utaten.com/lyric/tu19061006/'],
    // 13 それでもいいよ。 · Gretel and the lamp
    ['这首唱给格蕾特的歌里有一本图画书。两个人曾点起偷来的灯，躲在毯子下读它。',
      'グレーテルに語りかける歌に、一冊の絵本が出てくる。二人で毛布にくるまり、盗んだランプの明かりで読んだ本だ。',
      'A picture book appears in this song addressed to Gretel. Two readers once shared it under a blanket by the light of a stolen lamp.',
      'https://utaten.com/lyric/tu19061007/'],
    // 14 かぐや · cold window and the moon
    ['窗玻璃还冷，月亮上已经是春天。专辑名里的月上漫步，唱到这里，脚步也倦了。',
      '冷たい窓の向こうで、月にはもう春が来ている。アルバムの題にある月の上を、ここでは疲れるほどに歩く。',
      'Beyond a cold window, spring has reached the moon. The walk that gives the album its title goes on here until the walker is tired.',
      'https://utaten.com/lyric/tu19061008/'],
    // 15 エピローグ · SPICE, cinematic ending
    ['n-buna 想象的是一部电影的结尾。既然第一曲从钢琴开始，他就让钢琴回来收尾。',
      'n-bunaが思い描いたのは映画の終わり。「モノローグ」をピアノで始めたから、最後もピアノで締めくくることにした。',
      'n-buna pictured the ending of a film. Since a piano opened the first track, he brought it back to close the record.',
      moonInterview],
  ],
  '8': [
    // 01 夏陰、ピアノを弾く · Skream!, planned order
    ['动笔前，n-buna 已经想好了七曲的次序。第一首先让乐器说话，接下来连着两首摇滚。',
      '七曲の流れは曲を作る前から決まっていた。最初はインストで始め、続けて二曲のロックを置くという構想だった。',
      'n-buna had the shape of the seven tracks in mind before writing them. An instrumental would open the record, followed by two rock songs.',
      summerInterview],
    // 02 カトレア · the vase
    ['歌名是一种兰花，词里也有一只靠窗的花瓶。想要插进瓶里的，偏偏是被唱作「你」的那个人。',
      '題は蘭の名で、詞には窓際の花瓶が出てくる。そこに挿そうとしているのは、歌いかける相手の「君」だ。',
      'The title names an orchid. The song has a vase by the window, but what the singer imagines placing there is the person being addressed.',
      'https://yorushika.com/lyrics/detail/1/'],
    // 03 言って。 · a note and a meeting
    ['约人见面的提议具体到可以写张便签。时间是明天十点，地点在站台。',
      '忘れないようにと、メモに書けるほど具体的な待ち合わせの話が出る。時刻は明日の十時、場所は駅のホーム。',
      'The proposed meeting is precise enough to jot down as a reminder. Tomorrow at ten, on the platform.',
      'https://yorushika.com/lyrics/detail/2/'],
    // 04 あの夏に咲け · cattleya in the rain
    ['雨里的路边，那个人一只手拿着卡特兰。这里连花的颜色也唱了出来，是红色。',
      '雨の降る道の脇に、片手にカトレアを持った人が立つ。ここではその花の色まで歌われる。赤だ。',
      'Someone stands by the road in the rain, a cattleya in one hand. This time the song gives the orchid a colour. It is red.',
      'https://yorushika.com/lyrics/detail/3/'],
    // 飛行 · the quiet rise
    ['n-buna 构想这张唱片时，就想让摇滚过后的这段器乐静下来，让情绪在安静里慢慢升高。',
      'アルバムを構想したときから、n-bunaはロックの後に、静かなまま感情が高まっていくインストを置こうと考えていた。',
      'When planning the record, n-buna wanted the rock songs to give way to a quiet instrumental that would keep building in emotional intensity.',
      summerInterview],
    // 06 靴の花火 · nightjar, dusk and dawn
    ['烟花之外还有两种天空的颜色，暮色与朝霞。紧挨着朝霞出现的，是夜鹰的名字。',
      '花火を歌ううち、空の色は夕暮れから朝焼けへ。朝焼けが現れる直前に、ヨダカの名が出てくる。',
      'A song about fireworks takes in the colours of both dusk and dawn. Just before the morning sky appears, the words name a nightjar.',
      'https://yorushika.com/lyrics/detail/4/'],
    // 07 雲と幽霊 · night walk and bus stop
    ['夜里沿着诱蛾灯踢石子，坐在公交站仰望天空。幽灵眼里的夏天，连这些细节都还在。',
      '夜の誘蛾灯に沿って石を蹴り、バス停に座って空を見上げる。幽霊の夏には、そんな細かな景色が残っている。',
      'Kicking a stone along a row of moth lights at night, looking up from a bus stop. These small details endure in the ghost’s summer.',
      'https://yorushika.com/lyrics/detail/5/'],
  ],
  '7': [
    // 01 前世 · first pressing
    ['第一曲的名字向前一世回望，初回版随唱片附的小册子则叫《生まれ変わり》，意为转生。',
      '一曲目の題は「前世」。初回生産限定盤には、次の生へと目を向ける「生まれ変わり」という小冊子が付く。',
      'The first title looks back to a previous life. The booklet tucked into the limited first pressing looks ahead with the title “Rebirth.”',
      'https://yorushika.com/discography/detail/7/'],
    // 02 負け犬にアンコールはいらない · bus stop
    ['歌名里推辞了安可，歌里却有一个愿望。想在夏天的公交站等一个人。',
      'アンコールはいらないという題の曲に、一つの願いがある。夏のバス停で相手を待っていたいという願いだ。',
      'The title turns down an encore. The wish in the song is to wait for someone at a bus stop in summer.',
      'https://yorushika.com/lyrics/detail/6/'],
    // 03 爆弾魔 · crape myrtle
    ['回忆夏天时，花还没有名字。快到尾声，歌里才唤出紫薇，希望花落之后还能再开。',
      '夏を思い出すくだりでは、花にまだ名前がない。終盤で、散ってもまた咲いてほしいと呼びかける花の名は百日紅だ。',
      'The flowers in the summer memory go unnamed at first. Late in the song a crape myrtle is called on to bloom again after its flowers fall.',
      'https://yorushika.com/lyrics/detail/7/'],
    // 04 ヒッチコック · 幸 vs 辛
    ['问老师的难题里有一道拆字题。「幸」少一横就成了「辛」，幸福和辛苦隔得这么近。',
      '先生に向けた問いの中に、漢字の話が一つある。「幸」から横線を一本取ると、つらさを表す「辛」になる。',
      'One question for the teacher turns on the written word. Take a horizontal stroke from 幸, happiness, and it becomes 辛, hardship.',
      'https://yorushika.com/lyrics/detail/8/'],
    // 落下 · two fifth tracks
    ['翻开两张迷你专辑合出的钢琴谱，前一张的第五曲叫《飛行》，这一张的第五曲叫《落下》。',
      'ミニアルバム二枚を収めたピアノ曲集を開くと、一枚目の五曲目は「飛行」、二枚目の五曲目は「落下」だ。',
      'In the piano collection that pairs the two mini-albums, the fifth piece on the first is “Flight” and the fifth on the second is “Fall.”',
      'https://www.shinko-music.co.jp/item/pid0037111/'],
    // 06 準透明少年 · schoolyard and station
    ['刚过正午，操场上只有一个透明人。后来换到喧闹的车站前，问题还是怎样才能被人看见。',
      '正午を過ぎた校庭に、ひとりの透明人間がいる。駅前の喧騒に場所が移っても、人の目に映る方法を探している。',
      'A lone invisible figure stands in a schoolyard just after noon. Later, in the bustle outside a station, the search for a way to be seen continues.',
      'https://yorushika.com/lyrics/detail/9/'],
    // 07 ただ君に晴れ · moon and jellyfish
    ['开头把月亮比作水母。日文里水母也写作「海月」，月亮早就藏在字里了。',
      '冒頭では月をクラゲにたとえている。クラゲを漢字で「海月」と書けば、その中にもう一つの月がある。',
      'The moon is compared to a jellyfish. Written as 海月, the Japanese word for jellyfish already holds a moon, 月, inside it.',
      'https://yorushika.com/lyrics/detail/10/'],
    // 08 冬眠 · returning to the schoolyard
    ['两次回到操场，想起的都是昨天。雨刚停时想起烟花，花摇动时想起夕阳。',
      '二度の校庭で思い出すのは、どちらも昨日のこと。雨上がりには花火を、花が揺れるときには夕陽を思い出す。',
      'The schoolyard brings back yesterday twice. After the rain it recalls fireworks. When the flowers sway, it recalls the setting sun.',
      'https://yorushika.com/lyrics/detail/11/'],
    // 夏、バス停、君を待つ · a return to the title track
    ['在夏天的公交站等你，是《負け犬にアンコールはいらない》里唱过的心愿，到了唱片末尾，成了这首器乐曲的名字。',
      '夏のバス停で君を待ちたいと「負け犬にアンコールはいらない」で歌った願いが、最後のインストの曲名になった。',
      'The wish to wait for you at a bus stop in summer, sung in the title track, returns as the name of the closing instrumental.',
      'https://yorushika.com/lyrics/detail/6/'],
  ],
};
