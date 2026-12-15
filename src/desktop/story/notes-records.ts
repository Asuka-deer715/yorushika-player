// Album order follows the player. The last field links each note to the
// track text, first-person interview or release listing behind it.
const moonInterview = 'https://spice.eplus.jp/articles/65707';
const summerInterview = 'https://skream.jp/interview/2017/06/yorushika.php?page=2';

export const earlyNotes: Record<string, readonly (readonly [string, string, string, string])[]> = {
  '11': [
    // 01 一人きりロックショー · the back of the hall
    ['场子明明这么小。可一想到要唱给你听，后排就远了。',
      'こんな小さなホールなのに。君に聴いてほしいと思ったとたん、客席の奥がずいぶん遠い。',
      'Such a small hall. How far away the back rows seem when there’s one person there you want to reach.',
      'https://utaten.com/lyric/tu19061009/'],
    // 02 スロイド · a song cut short
    ['隔着一堵墙，别人的闲话还听得一清二楚。偏偏最想听的那支歌，断在了半途。',
      '壁の向こうの、君を悪く言う声はよく通る。聴きたいのは、途中で途切れた君の歌のほうだ。',
      'Every unkind word about you comes through the wall. I’d rather hear the rest of the song you broke off halfway.',
      'https://utaten.com/lyric/iz16070724/'],
    // 03 透明エレジー · 2014 listing, opening and return
    ['再想起顶楼时，那道摇晃的影子已经在往下落了。有些话，听见了也来不及。',
      '最上階の景色をたどり直すと、揺れていた影はもう落ちていく。聞こえていても、間に合わない言葉がある。',
      'Back on the top floor, the shadow that swayed is already falling. Sometimes you hear every word and it’s still too late.',
      'https://s.awa.fm/track/c169c785d662dad4f888'],
    // 04 アイラ · globe and smile
    ['地球仪在转，满天的星也跟着转。连你笑起来的样子都画得出，想说的话却一句也没告诉你。',
      '地球儀が回り、星空まで回り出す。君の笑う顔なら描けるのに、君にはまだ何も伝えられない。',
      'The globe spins, then the whole sky goes round. I can draw your smile so easily. Why can’t I tell you how I feel?',
      'https://utaten.com/lyric/tu19061011/'],
    // 05 また雨が降ったら · rain and a pale moon
    ['说是早把你忘了。可一想起雨来，连想和你一起看的那轮月亮有多淡，都还记得。',
      '君のことはもう忘れたはずだった。雨のことを考えると、一緒に見たい月の淡さまで浮かんでくる。',
      'I thought I’d forgotten you. Then I think of rain and know just how pale a moon I’d like to see with you.',
      'https://utaten.com/lyric/tu19061012/'],
    // 06 七月、影法師、藍色、ロッカー · stage lights at dusk
    ['舞台灯一亮，天就停在了傍晚。要是两个人盼过的那个夏天，也能这样迟迟不暗下来。',
      'ステージの灯りで夕暮れのままの空が描ける。二人で願ったあの夏も、こんなふうに暮れずにいたら。',
      'With stage lights you can hold the sky at dusk. If only the summer we wished for together could stay that way.',
      'https://utaten.com/lyric/tu19061224/'],
    // 夕立ち(inst) · the next song after the shower
    ['一场骤雨，刚好隔开两首歌。到《背景、夏に溺れる》里，雨歇了，伞下还看得见蝉蜕的形状。',
      '歌と歌のあいだを夕立が通り過ぎる。次の「背景、夏に溺れる」で雨が途切れると、傘の下には空蝉のかたちが残る。',
      'A shower passes between two songs. As the rain lets up in “背景、夏に溺れる”, the outline of a cicada shell lingers under an umbrella.',
      'https://utaten.com/lyric/tu19061014/'],
    // 08 背景、夏に溺れる · wind chime and bouquet
    ['风铃的影子里搁着一束花。快到夏天的尽头了，那么多声音叠在一起，还认得出你的。',
      '風鈴の影に花束がある。夏の終わり、いくつもの声が重なっても、君の声は聞き分けられる。',
      'A bouquet rests in the shadow of a wind chime. Even in the swell of voices at summer’s end, I can pick out yours.',
      'https://utaten.com/lyric/tu19061014/'],
    // 09 カーテンコールが止む前に · backstage lines
    ['幕布在你身后落下来。后台那段没聊完的闲话，从哪一句起就成了我的台词？',
      '君の背に幕が下りる。舞台裏で話しそびれた続きは、どこからが僕の台詞だろう。',
      'The curtain falls behind you. At what point did our idle talk backstage turn into my lines?',
      'https://s.awa.fm/track/ff4f53d6c7730d9ec994'],
    // 10 ウミユリ海底譚 · 2014 listing, bubbles and light
    ['从海底望上去，头顶有一座气泡做的花园。光游得那么远，你也越来越远了。',
      '海の底から見上げると、頭の上には泡でできた庭。光が遠くを泳いでいる。君も遠くなっていく。',
      'From the seabed I look up at a garden made of bubbles. High above, light swims by and you drift further away.',
      'https://s.awa.fm/track/22c9c89b6c13dae69595'],
    // 11 ハイカラ色の · bellflowers
    ['想叫住你，连名字也喊不出口。胸前的桔梗越开越多，开到快看不见你了。',
      '呼び止めたいのに声が出ない。胸を覆っていた桔梗の花が、いつしか君の姿まで隠してしまう。',
      'I can’t bring myself to call out to you. The bellflowers that covered my chest are hiding you from sight now, too.',
      'https://s.awa.fm/track/7f1eb0ad0a08d3f7de96'],
    // 12 夜に染まるまで · the changing invitation
    ['南十字星下，起初还在相约去远方。后来再提起远行，动身的就只剩你了。',
      '南十字の下で遠くへ行こうと誘っていた。もう一度遠い場所の話が出るころには、旅立つのは君だけになっている。',
      'Under the Southern Cross it sounds like a journey for two. The next time there’s talk of going far away, only one of us is leaving.',
      'https://s.awa.fm/track/21c378114c343ebe6097'],
    // 13 劇場愛歌 · a seat outside the spotlight
    ['坐到聚光灯照不到的地方，舞台还是亮得刺眼。怪你的那些话，怎么越听越像在怪自己。',
      '光の当たらない席にいても、舞台がまぶしい。君を責める声が、だんだん自分を責める声に聞こえてくる。',
      'Even from a seat in the dark the stage hurts my eyes. Am I blaming you, or myself?',
      'https://utaten.com/lyric/tu19061016/'],
    // 14 さよならワンダーノイズ · streetlights
    ['沿着一盏又一盏街灯，说了那么多遍再见。到头来，是那个刚止住眼泪的人先提起回家。',
      '街灯をいくつも過ぎるほど、何度も別れを告げた。帰ろうと言い出したのは、ようやく泣きやんだ君だった。',
      'Goodbye after goodbye along the row of streetlights. You were the one in tears, and the one who finally suggested going home.',
      'https://utaten.com/lyric/tu19061017/'],
  ],
  '10': [
    // 01 もうじき夏が終わるから · a novel and fireworks
    ['早晨翻开小说等你。等到听见烟花，才发觉又过了一天。夏天原来是这样过完的。',
      '朝、本を開いて君を待つ。花火が聞こえて、今日も一日待っていたと気づく。こうして夏が終わっていく。',
      'I opened a novel in the morning to wait for you. At the sound of fireworks I knew another day had gone. So that’s how a summer ends.',
      'https://s.awa.fm/track/beb724bc49f1e6db2700'],
    // 02 無人駅 · painting, station
    ['树荫下的车站空无一人，画里的你还在挥手。原来一幅画能把告别留这么久。',
      '木陰の駅には誰もいない。絵の中で君はまだ手を振っている。一枚の絵で、別れはこんなにも長くなる。',
      'The station in the shade is empty. In the picture you’re still waving. How long a single painting can make a goodbye last.',
      'https://s.awa.fm/track/a4bb9dbd10bb01916a01'],
    // 03 始発とカフカ · changing into an insect
    ['窗台上的小虫，指尖一捏就能捉住。再看看自己这一身的腿，怎么连迈出一步都难。',
      '窓辺の羽虫は指先に収まるほど小さい。虫になった自分にはこんなに脚があるのに、どうして一歩が出ないのか。',
      'The insect on the sill fits between two fingers. Now that I’m a bug myself, how can I have so many legs and still struggle to take a step?',
      'https://s.awa.fm/track/dec99660ba8e36faef02'],
    // 04 ウミユリ海底譚 · train, metre and SOS
    ['海里的列车开远了，脚下却踏着轻快的四拍。要听得多仔细，才不会把那一声求救听漏？',
      '海の中を列車が遠ざかり、足どりは軽い四拍子。うっかりすると、助けを呼ぶ声まで聞き流してしまいそうだ。',
      'A train recedes underwater. It’s easy to get so caught up in the lilt of those four beats that you miss the call for help.',
      'https://utaten.com/lyric/mo15031729/'],
    // 昼青 · the radio and the coming festival
    ['海边的镇子上，收音机尽放些慢歌。夜祭还早，光是想起你等着过节的样子，一天就过去了。',
      '海辺の町でラジオはバラードばかり。夜祭はまだ先なのに、それを待つ君のことを思うだけで一日が過ぎる。',
      'The radio in this seaside town plays nothing but ballads. The festival is a long way off. I lose a whole day remembering how you looked forward to it.',
      'https://s.awa.fm/track/2a7b7fa5f8e96662f704'],
    // 06 拝啓、夏に溺れる · end credits
    ['片尾字幕都出来了，两个人还忘了起身。夏天就要过去，能不能也这样赖一会儿。',
      'エンドロールが流れても、二人は席を立つのを忘れている。終わりかけの夏にも、こうしてもう少し居残れたら。',
      'The credits roll and we forget to get up. If only we could linger like this at the end of summer, too.',
      'https://s.awa.fm/track/229b9ce4c78002d85405'],
    // 07 ヒグレギ · verdigris and a forgotten voice
    ['那天的晚霞里有一抹青绿，至今还能准确地叫出它的名字。是铜绿。你的声音倒已经想不起来了。',
      'あの夕暮れに目を奪われた色は、緑青と今でも言える。君の声のほうはもう思い出せない。',
      'I can still put a name to the blue-green that caught my eye at dusk. Verdigris. It’s the sound of your voice I can’t recall.',
      'https://s.awa.fm/track/99fe00d38f612f099e06'],
    // 08 透明エレジー · heartbeat in the room
    ['晨光一点点透过你的身影。门窗都关紧了，房间里只听得出一个人的心跳。',
      '朝の光が君の姿を透かしていく。閉めきった部屋で、耳に届く鼓動は一人分しかない。',
      'Dawn begins to show through you. In a room shut tight, I can hear only one heart beating.',
      'https://utaten.com/lyric/mo15051301/'],
    // 夜祭前に · lanterns in the next song
    ['夜祭将近，灯还没亮。等到下一首《メリュー》，一盏盏灯笼就和星星分不清了。',
      '夜祭の少し前。次の「メリュー」で灯籠がともれば、もうどこまでが星かわからない。',
      'Just before the festival. By the next song, “メリュー”, you can hardly tell the lanterns from the stars.',
      'https://s.awa.fm/track/95f84d20e712e638ed09'],
    // 10 メリュー · heartbeat on the bus
    ['上了公交车，心跳响得像耳鸣。要把你的离去说出口，得先把这声音藏好。',
      'バスに乗ると、耳鳴りかと思うほど心臓がうるさい。君を失うことを口にする前に、この音を隠さなくては。',
      'On the bus my heart beats so loudly I think my ears are ringing. How do I hide that sound long enough to speak of losing you?',
      'https://s.awa.fm/track/95f84d20e712e638ed09'],
    // 着火、カウントダウン · two different samples
    ['同一声倒数，送阿波罗十一号去了月球。轮到这个夏天，升空的是一朵烟花。',
      'ゼロになったら、何が飛び立つだろう。アポロ11号を送り出した声が、この夏は一発の花火を打ち上げる。',
      'What goes up at zero? The voice that counted down to Apollo 11 sends a firework into the summer sky.',
      'https://barks.jp/?p=752650'],
    // 敬具 · the letter in 始発とカフカ
    ['写到信末的「敬具」，又想起《始発とカフカ》里那双手。回信不知能不能寄到，来信却一直捏在指间。',
      '手紙の結びの「敬具」で、「始発とカフカ」の指先を思い出す。返事の届くあてもないのに、君の手紙はまだつまんでいる。',
      'At the formal sign-off I think of those hands in “始発とカフカ”. A reply may never reach you, yet your letter is still between my fingers.',
      'https://s.awa.fm/track/dec99660ba8e36faef02'],
    // 13 ずっと空を見ていた · two wishes for tomorrow
    ['曾经盼着明天还能见你。后来盼的是明天放晴，好再画一回天空。',
      '明日も会えたらと思っていた。いつしか、明日も晴れたらと思うようになった。また空が描けるから。',
      'I used to hope I’d see you tomorrow. Now I hope tomorrow will be clear enough to paint the sky again.',
      'https://s.awa.fm/track/cc31ab1cf29142a98c12'],
    // 14 夜明けと蛍 · moon reflected in water
    ['仰头看月亮，看得连摔了一跤都没发觉。低下头去，水里又有一个月亮。',
      '月に見とれて、転んだことにも気づかなかった。うつむけば、水の中にも月がいる。',
      'So caught up in the moon, I didn’t even notice I’d fallen. I look down and there it is again, in the water.',
      'https://s.awa.fm/track/0d44ea9167a504691d13'],
    // 花と水飴、最終電車 · a painting of flowers
    ['你画的天空一直没褪色。轮到我把这个夏天画下来，纸上开了一朵花。',
      '君の描いた空は今も消えない。あの夏を今度は僕が描いてみたら、紙の上に花が咲いた。',
      'The sky you painted has never faded. When it came my turn to paint that summer, a flower opened on the page.',
      'https://s.awa.fm/track/5a83ad925e8fa1c8f114'],
  ],
  '9': [
    // 01 モノローグ · SPICE, first question on the opening instrumental
    ['钢琴响了，唱词还躺在小册子里。开篇这段独白，得借你的声音来念。',
      'ピアノが鳴り出しても、詞はまだ冊子の中。最初の独白は、きっと読む人の声で聞こえる。',
      'The piano begins. The words stay on the page. This first monologue borrows the voice of whoever reads it.',
      moonInterview],
    // 02 ルラ · Cinderella and rent
    ['十九岁的灰姑娘，连舞会的请帖都没收到。真有魔法的话，先把梦想变成房租吧。',
      '十九歳のシンデレラに、舞踏会の招待状は届かない。魔法が使えるなら、まず夢を家賃に変えたい。',
      'At nineteen, Cinderella hasn’t even had an invitation to the ball. A little magic would help with turning dreams into rent.',
      'https://s.awa.fm/track/8f7f3a1bacf8f16ce572'],
    // 03 三月と狼少年 · telling the truth
    ['狼少年最难说出口的，恰好是实话。可要是一直闭口不说，岂不也成了撒谎？',
      '狼少年がいちばん言い出しにくいのは、本当のことだ。けれど黙っていたら、それも嘘になってしまわないか。',
      'The hardest thing for the boy who cried wolf to say is the truth. But wouldn’t keeping quiet be another lie?',
      'https://utaten.com/lyric/tu19061002/'],
    // 04 歌う睡蓮 · song and white paint
    ['黄昏的教学楼后，她只是唱了支歌。要用白颜料画下那一刻，连嗓音里的一点沙哑也想画进去。',
      '夕暮れの校舎裏で、彼女はただ歌っていた。白い絵の具でその姿を描くなら、あの声のかすれまで描きたい。',
      'All she did was sing behind the school at dusk. Painting her in white, I’d want to get even that little catch in her voice onto the canvas.',
      'https://utaten.com/lyric/tu19061003/'],
    // 05 花降らし · red sandals
    ['满路的人都低着头走，倒显得樱花飞得格外快活。一双红凉鞋也跟着跳了起来。',
      'うつむいて歩く人ばかりの並木道で、桜だけがやけに楽しそうだ。赤いサンダルもつられて踊り出す。',
      'Everyone on the avenue walks with their head down. Only the cherry blossom seems to be enjoying itself, until a pair of red sandals joins the dance.',
      'https://utaten.com/lyric/iz17020971/'],
    // 06 落花 · SPICE, connection to 花降らし
    ['《花降らし》里扬起来的花瓣，到这里还没落地。开头几个音错开来响，托着它们又飘了一会儿。',
      '「花降らし」で舞い上がった花びらが、まだ地面に着かない。最初のアルペジオに乗って、もう少し宙を漂う。',
      'The petals from “花降らし” haven’t quite reached the ground. The first few notes come one by one and hold them in the air a little longer.',
      moonInterview],
    // 07 泣いた振りをした · the frog in the story
    ['谁会盼着一朵花早些枯掉呢？有只青蛙为这事出了远门。花正开在它头顶。',
      '花が早く枯れればいいと、誰が願うだろう。そのために旅に出たカエルがいる。花はその頭の上に咲いている。',
      'Who would wish a flower would wilt? One frog goes on a whole journey to find out how to make it happen. The flower grows on its head.',
      'https://utaten.com/lyric/tu19061004/'],
    // 08 白ゆき · SPICE, who the title names
    ['沿河走，很容易就错过了白雪公主。长椅上睡着的那位，一头黑发，就是了。',
      '川辺を歩いていたら、白雪姫と気づかずに通り過ぎそうだ。あのベンチで眠っている、黒髪の人だ。',
      'You could walk right past Snow White by the river. There, on the bench, is the sleeper with the dark hair.',
      moonInterview],
    // 09 ラプンツェル · the moon beyond a windowless room
    ['小时候连月亮都去得了。如今在这间没窗的屋子里，想看一眼落日也难。',
      '子供のころなら月までひとっ飛びだった。今は窓のない部屋から、沈む日をひと目見ることさえ難しい。',
      'As a child I could get all the way to the moon. Now, in a room without a window, even the sunset is out of reach.',
      'https://utaten.com/lyric/iz16082525/'],
    // 10 落陽 · SPICE, one composition split across two tracks
    ['暮色里站着一个人。等曲名换成《白ゆきの独白》，仍是同一个黄昏。',
      '夕暮れの中に、人が一人立っている。曲名が「白ゆきの独白」に変わっても、まだ同じ夕暮れの中にいる。',
      'Someone stands in the dusk. When the title changes to “白ゆきの独白”, we’re still in the same falling light.',
      moonInterview],
    // 11 白ゆきの独白 · SPICE, the author of the frog story
    ['还记得那只头上开花的青蛙吗？写下它的童话作家，正是《白ゆき》里睡在河边长椅上的人。',
      '頭に花が咲いたカエルを覚えているだろうか。あの話を書いた童話作家が、「白ゆき」で川辺のベンチに眠っていた人だ。',
      'Remember the frog with a flower on its head? The writer who gave us that tale was asleep on the riverside bench in “白ゆき”.',
      moonInterview],
    // 12 セロ弾き群青 · the cello in the corner
    ['退出乐团后，墙角的大提琴倒还有用处，能晾衣服。只是偶尔，还是想拉琴。',
      'オーケストラを辞めてからも、部屋の隅のセロには洗濯物を干す役目がある。やっぱり弾きたくなる。',
      'Since leaving the orchestra I’ve found a use for the cello in the corner. I hang my laundry on it. I still want to play.',
      'https://utaten.com/lyric/tu19061006/'],
    // 13 それでもいいよ。 · Gretel and the lamp
    ['和格蕾特一起过的那些日子，最亮的地方在毯子底下。两个人就着一盏偷来的灯，读同一本绘本。',
      'グレーテルと過ごした日の記憶で、いちばん明るいのは毛布の中だ。盗んだランプで二人、一冊の絵本を読んだ。',
      'The brightest patch in those memories of Gretel is under a blanket. Two readers bent over one picture book by the light of a stolen lamp.',
      'https://utaten.com/lyric/tu19061007/'],
    // 14 かぐや · cold window and the moon
    ['隔着冰凉的窗玻璃，月亮上已经入春。走到那么远，就可以假装没听见了吧。',
      '窓ガラスは冷たいのに、月ではもう春だ。そこまで歩いていけば、聞こえないふりをしてもいいだろうか。',
      'The windowpane is cold. On the moon it’s spring already. Could I walk that far and get away with pretending I can’t hear?',
      'https://utaten.com/lyric/tu19061008/'],
    // 15 エピローグ · SPICE, cinematic ending
    ['钢琴又响了，像电影将要散场。恍惚间，好像又翻回了第一页。',
      '映画がそろそろ終わるように、またピアノの音。ふと、最初のページを開いた気がする。',
      'The piano returns, as if a film were drawing to a close. For a moment it feels like opening the first page again.',
      moonInterview],
  ],
  '8': [
    // 01 夏陰、ピアノを弾く · album opener and the shade in 雲と幽霊
    ['夏天从一片树荫、一架钢琴开始。听到最后一首《雲と幽霊》，树荫里多了个看云的人。',
      '木陰とピアノで夏が始まる。最後の「雲と幽霊」まで来ると、夏の陰に座って雲を眺める人がいる。',
      'Summer begins with shade and a piano. By the closing song, “雲と幽霊”, someone is sitting in the shade, watching clouds.',
      'https://yorushika.com/lyrics/detail/5/'],
    // 02 カトレア · the vase
    ['窗边那只花瓶，插一枝卡特兰正好。可一想到要告别，想留在窗边的就成了你。',
      '窓辺の花瓶にカトレアを一輪。別れが近づくと、そこに残しておきたいのは君のほうだ。',
      'A single cattleya would look right in that vase by the window. With goodbye so close, it’s you I want to keep there.',
      'https://yorushika.com/lyrics/detail/1/'],
    // 03 言って。 · a meeting on the platform
    ['明天十点，站台上。和你约个见面，还是这么顺口。有那么一瞬，几乎忘了你已经不在。',
      '明日、十時、駅のホーム。待ち合わせの話があんまりすらすら出てくるので、君がもういないことを一瞬忘れそうになる。',
      'Ten tomorrow, on the platform. It’s so easy to make plans to see you that for a moment I almost forget you’re gone.',
      'https://yorushika.com/lyrics/detail/2/'],
    // 04 あの夏に咲け · cattleya in the rain
    ['你手里拿着一枝红色卡特兰，在雨里哭。我连一句安慰的话都没说，手却忙着记下你的脸。',
      '赤いカトレアを手に、君が雨の中で泣いている。声もかけられない僕の手が、君の顔を書きとめていく。',
      'You’re crying in the rain, a red cattleya in your hand. I can’t find a word to comfort you, yet my hand is busy capturing your face.',
      'https://yorushika.com/lyrics/detail/3/'],
    // 飛行 · the change in perspective
    ['歌声歇了，心还在往高处去。从《言って。》到《雲と幽霊》，我们慢慢从送别的人这边，到了离去的人那边。',
      '歌声がやんでも、気持ちはまだ昇っていく。「言って。」で見送った側から、「雲と幽霊」で見送られた側へ。',
      'The singing stops and something keeps rising. Between “言って。” and “雲と幽霊” we pass from the one left behind to the one who left.',
      summerInterview],
    // 06 靴の花火 · fireworks heard from above
    ['烟花从鞋尖底下开出来，你住过的城越来越小。飞得那么高了，怎么一听见烟花响，还是想哭。',
      '靴の先で花火が開き、君のいた町が小さくなっていく。こんなに高くまで来たのに、花火の音だけで泣きそうになる。',
      'Fireworks bloom at my toes and the town where you lived shrinks below me. Even up here, just the sound of them makes me want to cry.',
      'https://yorushika.com/lyrics/detail/4/'],
    // 07 雲と幽霊 · the tired ghost
    ['做了幽灵，走久了脚也会酸。找张长椅坐下来等车，车来了以后呢？',
      '幽霊になっても、歩き続ければ脚が疲れる。ベンチに腰を下ろしてバスを待つ。バスが来たら、その先はどうしよう。',
      'Even a ghost gets tired legs. A bench to sit on, a bus to wait for. And when the bus comes, what then?',
      'https://yorushika.com/lyrics/detail/5/'],
  ],
  '7': [
    // 01 前世 · first pressing
    ['唱片从《前世》放起。翻开初回版里那本薄薄的册子，已经是下一生了。',
      '一曲目の「前世」を聴きながら、初回盤の小さな冊子を開く。そこにはもう「生まれ変わり」の文字がある。',
      'The record opens with “Previous Life”. Open the little book tucked inside the first pressing and it’s “Rebirth” already.',
      'https://yorushika.com/discography/detail/7/'],
    // 02 負け犬にアンコールはいらない · bus stop
    ['嘴上说着不要安可。真能再来一遍，想要的却是回到夏天的公交站，等你。',
      'アンコールはいらない。そんな人がもう一度だけと願うのは、夏のバス停で君を待つ時間だ。',
      'What would someone who turns down an encore do with one more chance? Go back to a summer bus stop and wait for you.',
      'https://yorushika.com/lyrics/detail/6/'],
    // 03 爆弾魔 · crape myrtle
    ['嚷着要炸掉一切的人，心里还惦记着一树紫薇。花谢了，还会再开吗？',
      '何もかも吹き飛ばしたい人が、百日紅のことを気にかけている。花が散ったあと、また咲いてくれるだろうか。',
      'For all that talk of blowing everything up, there’s still the crape myrtle to worry about. Will it bloom again after the flowers fall?',
      'https://yorushika.com/lyrics/detail/7/'],
    // 04 ヒッチコック · 幸 vs 辛
    ['问了老师那么多道难题，有一道只差一横。「幸」字少了它就成了「辛」。添回去，也这么容易吗？',
      '先生への難問の一つは、たった横棒一本のこと。「幸」から引けば「辛」。書き足すのも、同じくらい簡単だろうか。',
      'Among all those questions for the teacher, one comes down to a single stroke. Take it from 幸, happiness, and you get 辛, hardship. Is it as easy to put back?',
      'https://yorushika.com/lyrics/detail/8/'],
    // 落下 · two fifth tracks
    ['两张唱片，都翻到第五曲。上个夏天从这里起飞，这一次，恰好从这里往下落。',
      '二枚のミニアルバムを、どちらも五曲目から聴いてみる。前の夏に「飛行」が始まったところで、今度は「落下」が始まる。',
      'Play the fifth track on each record. Right where we took flight last summer, we begin to fall.',
      'https://www.shinko-music.co.jp/item/pid0037111/'],
    // 06 準透明少年 · invisible singer
    ['正午刚过，操场上有个看不见的少年。他一唱歌，人群里就起了嘀咕。是谁在唱？',
      '昼を少し過ぎた校庭に、目に見えない少年がいる。歌い出すと、あれは誰の声かと周りがざわめく。',
      'Just past noon there’s an invisible boy in the schoolyard. He starts singing and a murmur goes around. Whose voice is that?',
      'https://yorushika.com/lyrics/detail/9/'],
    // 07 ただ君に晴れ · the view behind the bus stop
    ['小时候玩累了，就绕到公交站背后看天。长大再往那儿探一下头，看见的还是那年夏天的你。',
      '遊び疲れるとバス停の裏で空を見た。大人になってそこをのぞくと、浮かぶのはあの夏の君だ。',
      'As children we’d slip behind the bus stop to look at the sky when we tired of playing. I still peek around the back. There you are, just as you were that summer.',
      'https://yorushika.com/lyrics/detail/10/'],
    // 08 冬眠 · fireworks and a face
    ['雨后的操场还有夏天的气味。想起昨晚的烟花，先浮上来的，倒是你看得出神的那张脸。',
      '雨上がりの校庭には、まだ夏の匂いがする。昨日の花火を思い出すと、真っ先に浮かぶのはぼんやりした君の顔だ。',
      'The schoolyard still smells of summer after the rain. I think of last night’s fireworks and the first thing I see is your faraway expression.',
      'https://yorushika.com/lyrics/detail/11/'],
    // 夏、バス停、君を待つ · a return to the title track
    ['第二首里，还只是想回公交站等你。到了最后一首，已经在等了。连歌声也静了下来。',
      '二曲目では、バス停で君を待ちたいと歌っていた。最後の曲ではもう待っている。歌声はなくていい。',
      'On the second track, waiting at the bus stop was a wish. By the last track I’m there, waiting for you. Nothing left to sing.',
      'https://yorushika.com/lyrics/detail/6/'],
  ],
};
