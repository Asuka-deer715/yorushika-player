import type { AtlasPage } from './atlas-editions.js';
import { storyText } from './story-volumes.js';

// Track numbers are one-based within a recording. A common title, track
// number or search alias is never evidence that two songs share a story.
type Caption = readonly [string, string, string];
type Pair = readonly [from: string, to: string, label: Caption, source: string, passage: Caption];
const elma = 'https://sp.universal-music.co.jp/yorushika/elma/';
const theft = 'https://sp.universal-music.co.jp/yorushika/tousaku/';
const creation = 'https://sp.universal-music.co.jp/yorushika/sousaku/';
const letter = 'https://ototoy.jp/feature/2026030402/2';
const writer = 'https://spice.eplus.jp/articles/65707';

export const echoes: readonly Pair[] = [
  ['collab-n-unravel:1', 'collab-band-unravel:1', ['一根线的两端', '糸の両端', 'Two ends of a thread'], 'https://yorushika.com/news/detail/11851', [
    '2021 年，n-buna 把 TK 的歌织进展厅的光里。五年后，循着同一根线，听见了 suis 的声音。',
    '2021年、n-bunaが展覧会の光に織り込んだTKの曲。五年後、その糸をたどるとsuisの声に行き着く。',
    'In 2021, n-buna wove TK’s song into the light of an exhibition. Five years on, follow the thread to the voice of suis.',
  ]],
  ['10:6', '10:12', ['一封信的起笔与落款', '手紙の書き出しと結び', 'A letter opens and closes'], 'https://yorushika.com/discography/detail/10/', [
    '从信头的「拝啓」到落款的「敬具」，中间放得下五首歌。',
    '「拝啓」から「敬具」まで、五曲を挟んだ手紙。',
    'Five songs fit between the salutation and the sign-off.',
  ]],
  ['9:5', '9:6', ['花落进琶音里', '花からアルペジオへ', 'Petals into arpeggios'], writer, [
    '花瓣从歌声里飘出来，落进下一曲开头的琶音。',
    '歌声から舞い出た花びらを、次の曲のアルペジオが受け止める。',
    'The arpeggio at the start of 落花 catches the petals as the singing ends.',
  ]],
  ['9:7', '9:8', ['同一位童话作家', '同じ童話作家', 'The same fairy-tale writer'], writer, [
    '河边长椅上睡着的人，正是前一首里的童话作家。',
    '川辺のベンチで眠っているのは、前の曲の童話作家。',
    'The person asleep on the riverside bench is the fairy-tale writer from the previous song.',
  ]],
  ['9:10', '9:11', ['原是一首曲子', 'もとは一曲', 'Once a single piece'], writer, [
    '把两首连起来听。夕阳落下去，才轮到作家开口。',
    '続けて聴くと、陽が沈んでから作家の独白が始まる。',
    'Let the two play together. The sun goes down and the writer begins to speak.',
  ]],

  ['8:3', '8:7', ['留下的人与离开的人', '遺された人と旅立った人', 'Two sides of loss'], 'https://skream.jp/interview/2017/06/yorushika.php?page=3', [
    '《言って。》里的约定等不到回答。听到幽灵说起明天，suis 才替留下的人松了一口气。',
    '「言って。」の主人公が「雲と幽霊」で初めて救われると、suisは話す。',
    'For suis, it takes the ghost talking about tomorrow to bring comfort to the person left behind in 言って。.',
  ]],
  ['7:2', '7:9', ['想等的人', '待ちたい人', 'Someone to wait for'], 'https://yorushika.com/lyrics/detail/6/', [
    '第二首里想回去等你的那个夏天，到了唱片尽头，连公交站也有了自己的曲子。',
    '二曲目で君を待ちたかった夏のバス停。最後にはその場所が一曲になる。',
    'The summer bus stop mentioned in the second song gets a piece of its own at the end.',
  ]],
  ['7:9', '7:7', ['夏天的公交站', '夏のバス停', 'A summer bus stop'], 'https://yorushika.com/lyrics/detail/10/', [
    '一首歌里绕到站牌背后去看天，另一首把等待留在了站牌下。',
    '片方はバス停の裏で空を見て、もう片方はバス停で君を待つ。',
    'One song looks up at the sky from behind the bus stop. The other waits there for you.',
  ]],

  ['6:2', '2:2', ['从 i 到 You', 'i から You へ', 'From i to You'], elma, [
    '把「藍」和「憂」念出来。艾米写下的 i，到了艾尔玛笔下成了 You。',
    '「藍」と「憂」を声に出してみる。エイミーの i が、エルマの筆で You になる。',
    'Say 藍 and 憂 aloud. Amy’s i becomes You in Elma’s hand.',
  ]],
  ['6:3', '2:3', ['两个人的摇滚', '二人のロックンロール', 'Two takes on rock ’n’ roll'], elma, [
    '艾米写了一首摇滚，艾尔玛也写了一首。他骑车穿过月夜，她想起两人看过的烟花。',
    '二人が書いたロックンロール。彼は月夜を自転車で駆け、彼女は二人で見た花火を思い出す。',
    'Two rock songs. He cycles through moonlight. She remembers the fireworks they watched together.',
  ]],
  ['6:4', '2:4', ['雨中初遇的两面', '雨の日の出会い', 'One rainy meeting'], elma, [
    '同一场雨。艾米低着头写诗，艾尔玛记住了这个喝咖啡的人。',
    '同じ雨の中、エイミーは詩を書き、エルマはコーヒーを飲む彼を覚えていた。',
    'The same rain. Amy writes a poem. Elma remembers the man drinking coffee.',
  ]],
  ['6:6', '2:6', ['谁让谁起舞？', '誰が誰を踊らせる？', 'Who leads the dance?'], elma, [
    '艾米听命于艺术，艾尔玛却把他写的音乐听成了神的舞步。',
    'エイミーを踊らせるのは芸術。エルマには彼の音楽が神様のダンスに聴こえる。',
    'Art makes Amy dance. To Elma, his music is a god dancing.',
  ]],
  ['6:7', '2:7', ['六月的雨停了', '六月の雨が上がる', 'The June rain clears'], elma, [
    '艾米只来得及想象雨后的街景，艾尔玛走进了放晴的六月。',
    'エイミーが思い描いた雨上がりの街を、エルマは晴れた六月に書いた。',
    'Amy imagined the city after rain. Elma wrote the June day when the sky cleared.',
  ]],
  ['6:8', '2:8', ['花绿青色的泪', '花緑青の涙', 'Tears of emerald green'], elma, [
    '艾米形容眼泪的颜色，从五月的窗边一直流到了艾尔玛的脸上。',
    'エイミーが涙にたとえた五月の色が、エルマの頬をつたう。',
    'The colour Amy gave to tears in May runs down Elma’s cheek.',
  ]],
  ['6:9', '2:9', ['歌在心里留下的洞', '歌が開けた穴', 'A hole left by a song'], elma, [
    '艾米想用歌打动她，像穿出一个洞。艾尔玛用那个洞给歌起了名。',
    '歌で風穴を開けたいと書いたエイミーに、エルマはその穴を曲名にして返した。',
    'Amy wanted his song to pierce a heart. Elma answered by naming a song after the hole.',
  ]],
  ['6:11', '2:11', ['同一段吉他', '同じギターリフ', 'The same guitar riff'], elma, [
    '两张唱片的第十一首，吉他弹的是同一段。艾米信里那场游行，谜底就是「声」。',
    '二枚の十一曲目で、同じリフが鳴る。手紙の「パレード」の答えは「声」。',
    'The same riff runs through both eleventh tracks. The answer to the parade riddle is a voice.',
  ]],
  ['6:12', '2:12', ['写下彼此的名字', '互いの名を綴る', 'Each other’s names'], elma, [
    '一首用最后的墨水写成，一首换回了自己的笔迹。歌名都是对方的名字。',
    '最後のインクと、自分に戻った筆跡。二人は曲に互いの名をつけた。',
    'One song uses the last of the ink. In the other, Elma writes in her own hand again. Each bears the other person’s name.',
  ]],
  ['2:2', '2:13', ['从水底望见的月光', '水底からの月明かり', 'Moonlight underwater'], elma, [
    '唱片开头在水底望见的月光，到了倒数第二曲，才听清那是白天的光。',
    '冒頭の水底の月明かり。最後から二曲目で、昼の光が月のように見えてくる。',
    'What looked like moonlight from the lakebed near the start sounds like daylight on the penultimate track.',
  ]],
  ['2:13', '2:14', ['从水底醒来', '水底からの目覚め', 'Waking from the depths'], elma, [
    '一首从水底向上看，一首像潜艇一样浮上来。水面那头，是梦醒的时候。',
    '水の底から見上げ、潜水艦のように浮かび上がる。水面の先には目覚めがある。',
    'One piece looks up from below. The next rises like a submarine, towards waking.',
  ]],

  ['15:5', '15:8', ['窃贼从年轻到壮年', '泥棒の青春と朱夏', 'The thief grows older'], theft, [
    '年少时连《晨景》也偷，到了壮年，他挑中了萨蒂的一段旋律。',
    '青年の頃は「朝」まで盗み、朱夏にはサティの旋律を選び取った。',
    'The young thief took even Morning Mood. Years later he chooses a melody by Satie.',
  ]],
  ['15:7', '18:2', ['他和妻子的春天', '妻と過ごした春', 'Spring with his wife'], creation, [
    '从留着她生活痕迹的房间，回到两个人还能一起看花的那天。',
    '彼女の暮らした跡が残る部屋から、二人で桜を見た日へ。',
    'From a room full of traces of her to a day when they could still watch the cherry blossoms together.',
  ]],
  ['15:9', '18:3', ['怎样才算创作？', '創作とは何か', 'What makes it original?'], creation, [
    '旋律若早就有人写过呢？《創作》把风声、鸟鸣和掌声也谱进了曲子。',
    '旋律がもう誰かのものなら。「創作」は風や鳥や拍手の音を組み上げる。',
    'What if every tune has been written? 創作 builds music out of wind, birdsong and applause.',
  ]],
  ['15:10', '18:5', ['尾崎放哉的俳句', '尾崎放哉の俳句', 'Haiku by Hōsai Ozaki'], creation, [
    '山后的烟，漏了底的水瓢。两首歌都向尾崎放哉借过一句。',
    '山の後ろの煙と、底の抜けた柄杓。二曲とも尾崎放哉の句を借りている。',
    'Smoke behind a hill, a bottomless dipper. Both songs borrow from Hōsai Ozaki.',
  ]],
  ['15:12', '15:13', ['黄昏里长大的孩子', '夕暮れと成長', 'Growing up at dusk'], theft, [
    '钢琴还在等黄昏。《夜行》一响，天色和孩子的年岁一起往前走了。',
    'ピアノが夕暮れを待つ。「夜行」で日が暮れて、子供は大人になっていく。',
    'The piano waits for dusk. As 夜行 begins, night falls and the child grows older.',
  ]],
  ['15:13', '15:14', ['入夜后想起的夏天', '夜に思い出す夏', 'Summer recalled at night'], theft, [
    '《夜行》之后天没有亮。那片明晃晃的夏天，是夜里想起来的。',
    '「夜行」のあともまだ夜だ。眩しい夏は夜の中で思い出している。',
    'It is still night after 夜行. The bright summer is a memory.',
  ]],
  ['18:2', '18:1', ['献给妻子的花', '妻に贈る花と桜', 'Flowers for his wife'], creation, [
    '一束花要送给妻子，一树樱花要和她一起看。',
    '妻に届ける花束と、妻と一緒に見る桜。',
    'A bouquet to take to his wife, a tree in bloom to stand beneath together.',
  ]],

  ['30:16', '30:25', ['十夜的首尾', '十夜の始まりと終わり', 'The first and last nights'], 'https://skream.jp/feature/2023/04/yorushika.php', [
    '从第一夜走到第十夜，只有开头那一晚，画里传来了歌声。',
    '十の夜のうち、歌声が聴こえるのは最初の夜だけ。',
    'Of the ten nights, only the first has a singing voice.',
  ]],
  ['70:11', '70:20', ['从借诗到落笔', '引用から自分の筆へ', 'Finding a voice in verse'], letter, [
    '《火星人》的月亮借自一首旧诗。写到《千鳥》，少年试着用自己的话呼唤风。',
    '「火星人」の月は詩から借りたもの。「千鳥」では少年が自分の言葉で風を呼ぼうとする。',
    'The moon in 火星人 came from a poem. In 千鳥 the boy tries calling to the wind in his own words.',
  ]],
  ['70:20', '70:21', ['放下借来的诗句', '引用を手放す', 'Leaving quotations behind'], 'https://music.apple.com/us/album/second-person/1876728371', [
    '《千鳥》里，少年试着放下别人的句子。到了《櫂》，他想借一支桨，倒没再借一句诗。',
    '「千鳥」で人の言葉から離れようとする。「櫂」で借りたいのは櫂だけ。詩の引用はもうない。',
    'In 千鳥 he tries to leave borrowed lines behind. In 櫂 he asks for an oar and borrows no verse.',
  ]],
];

const key = (page: AtlasPage) => page.album.id + ':' + (page.index + 1);

// Return the other song and its source in either reading direction.
export function songEchoes(scene: AtlasPage, pages: readonly AtlasPage[]) {
  const current = key(scene);
  if (!pages.includes(scene)) return [];
  return echoes.flatMap(([from, to, label, source, passage]) => {
    if (from !== current && to !== current) return [];
    const forward = from === current;
    const target = pages.find(page => key(page) === (forward ? to : from));
    return target ? [{ target, forward, label: storyText(label), source, passage: storyText(passage) }] : [];
  });
}
