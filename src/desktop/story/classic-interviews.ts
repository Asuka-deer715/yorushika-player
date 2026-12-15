import { t } from '../localization/i18n.js';
import { atlasTranslate } from './atlas-text.js';
import type { StoryChapterKey } from './classic-progress.js';

export interface InterviewQA {
  q: string;
  speaker: 'n-buna' | 'suis' | 'n-buna / suis';
  a: string;
}

export interface ChapterInterview {
  key: StoryChapterKey;
  chapterLabel: string;
  title: string;
  meta: string;
  lead: string;
  qa: InterviewQA[];
  sourceNote: string;
  sourceUrl?: string;
}

/** 按时间线篇章整理的创作者访谈整理（取材自 Fanplus Music、CINRA、Mikiki、Rockin'On、Billboard Japan、ONTOMO 等公开采访）。 */
export const CHAPTER_INTERVIEWS: Record<StoryChapterKey, ChapterInterview> = {
  prologue: {
    key: 'prologue',
    chapterLabel: '序章 · 作品背景',
    title: '两张互为镜像的概念专辑：《だから僕は音楽を辞めた》与《エルマ》',
    meta: '整理自 Fanplus Music / Mikiki / Rockin’On 2019 年访谈 · 受访：n-buna、suis',
    lead: '从最初构思第一张全长专辑时起，n-buna 就已经把《だから僕は音楽を辞めた》与《エルマ》设计成前后呼应的一整套故事——一面是离开音乐的青年艾米，另一面是收到木箱后启程的艾尔玛。',
    qa: [
      {
        q: '为什么会选择用“概念专辑 + 实体书信/日记”的方式来讲述艾米与艾尔玛的故事？',
        speaker: 'n-buna',
        a: '我一直想做的是“用音乐本身去写小说”。如果只在歌词里零碎地埋线索，很多情感的重量会散掉；把青年写给艾尔玛的书信、照片放进木箱里作为初回限定盘的一部分，让听众像艾尔玛一样亲手拆开它，专辑就不再只是十几首歌的合集，而是一段可以被触碰的追体验。',
      },
      {
        q: '如果听众不读附带的信件与日记，只听歌曲本身可以吗？',
        speaker: 'n-buna',
        a: '当然可以，而且我甚至希望大家第一次听的时候“放空脑袋”，把每一首都当成单纯好听的流行乐去听。故事、书信和文学引用都是藏在后面的第二扇门——当你在某一句歌词里停下来、想知道“这究竟是谁写给谁的”时候，再推开这扇门就足够了。',
      },
      {
        q: '作为主唱，suis 在录制这两张互为对照的专辑时，会如何代入不同角色？',
        speaker: 'suis',
        a: '我不会去向 n-buna 追问所谓的“标准答案”，而是像电影演员拿到剧本一样，先从歌词和旋律里接住人物的呼吸。在《だから僕は音楽を辞めた》里我会更贴近青年艾米那种焦躁、克制又带着告别的语气；到了《エルマ》，则自然而然转换成留下来的艾尔玛的视角去唱。',
      },
    ],
    sourceNote: '综合整理自 Fanplus Music（2019.04）、Mikiki（2019.08）、Rockin’On Japan 访谈报道。',
    sourceUrl: 'https://music.fanplus.co.jp/news/20190413321e430f7',
  },
  meeting: {
    key: 'meeting',
    chapterLabel: '第一章 · 东京街角、咖啡与夏夜',
    title: '艾米与艾尔玛：不急于命名的关系，与真实街景里的记忆',
    meta: '整理自 Rockin’On / CINRA 2019 年访谈 · 受访：n-buna、suis',
    lead: '在东京街头、咖啡馆与钢琴声之间，艾米和艾尔玛因音乐相识。n-buna 特意把个人记忆里真实存在的街道与生活细节融进故事，让虚构人物拥有近乎触手可及的体温。',
    qa: [
      {
        q: '艾米和艾尔玛究竟是恋人、师徒，还是彼此唯一的理解者？',
        speaker: 'n-buna',
        a: '我刻意没有用单一的标签去定义他们。艾米是一个靠打工维持生计、却始终无法靠音乐被世界认可的青年；艾尔玛则是真正懂得他作品价值的人。比起给关系贴上“恋爱”之类的现成标签，音乐在两人之间传递、回响的过程本身才是最核心的东西。',
      },
      {
        q: '歌词与特典里多次出现东伏见、小平、关町等具体地名，这背后有什么用意？',
        speaker: 'n-buna',
        a: '那些都是我自己真正生活过、走过的街道。越是虚构的故事，越需要借助极度真实的细节才能立得住。把记忆里夏天的风、电车声、咖啡馆和街道的名字放进去，艾米的失落和艾尔玛的追寻就会变得像发生在身边的往事。',
      },
      {
        q: 'suis 眼中，艾米写给艾尔玛的这些歌带着怎样的情绪底色？',
        speaker: 'suis',
        a: '里面既有对世界的不甘，也有非常温柔的一面。他嘴上说着“所以我放弃了音乐”，但直到生命最后都在用歌曲向艾尔玛倾诉——这种口是心非的执着，本身就是最打动人的地方。',
      },
    ],
    sourceNote: '综合整理自 Rockin’On / CINRA（2019）公开采访。',
    sourceUrl: 'https://music.fanplus.co.jp/news/20190413321e430f7',
  },
  'amy-departure': {
    key: 'amy-departure',
    chapterLabel: '第二章 · 雨后的街与告别之意',
    title: '五月花绿青与六月雨后：在告别前夕写下的街景',
    meta: '整理自 Fanplus Music / Rockin’On 2019 年访谈 · 受访：n-buna',
    lead: '从《五月は花緑青の窓辺から》到《六月は雨上がりの街を書く》，艾米的笔调逐渐被潮湿与倦意笼罩。色彩、季节与不断重复的日常，共同把他推向告别音乐的边缘。',
    qa: [
      {
        q: '专辑前半段大量出现“五月”“六月”“花绿青”“雨后”等极具画面感的意象，创作时有什么考虑？',
        speaker: 'n-buna',
        a: '我习惯用具体的颜色、天气和月份去替代直白的抒情。“花绿青”是绿青色颜料的名字，放在五月的窗边，就自然带有一种既明亮又略带毒性的青春感；写雨后的街道，也是把心里说不出口的失落寄托在空气与水汽里。',
      },
      {
        q: '《パレード》等曲目听起来节奏并不悲伤，却藏着强烈的疏离感？',
        speaker: 'n-buna',
        a: '人在真正决定放弃某件事之前，往往不是痛哭流涕，而是看着喧闹的世界像一场游行一样从眼前经过，突然觉得自己和这一切都没有关系了。',
      },
    ],
    sourceNote: '综合整理自 Fanplus Music（2019.04）与 Rockin’On 访谈。',
    sourceUrl: 'https://music.fanplus.co.jp/news/20190413321e430f7',
  },
  'amy-journey': {
    key: 'amy-journey',
    chapterLabel: '第三章 · 瑞典尽头的最后一封信',
    title: '为什么是瑞典？离开音乐的青年与人生最后一年',
    meta: '整理自 Fanplus Music / Universal Music 官方特设页 2019 · 受访：n-buna',
    lead: '艾尔玛离开之后，意识到自己时日无多的艾米决定放弃作为职业的音乐，独自踏上前往北欧瑞典的旅程，在异国街景里写下最后一批歌曲与书信。',
    qa: [
      {
        q: '《だから僕は音楽を辞めた》里的“放弃音乐”，是不是意味着彻底告别创作？',
        speaker: 'n-buna',
        a: '恰恰相反。艾米放弃的是“为了迎合世俗、为了卖出去而做音乐”的执念。当他把一切抛在身后、知道自己只剩下最后一段时光时，反而终于能够只为了艾尔玛、只为了留下自己的存在而写歌。这是一种极其矛盾、也极其纯粹的创作状态。',
      },
      {
        q: '为什么把艾米的最终旅途设在瑞典？',
        speaker: 'n-buna',
        a: '北欧有一种清冷、透明又略带疏离的空气感，和青年独自面对人生终点的心境非常契合。为了写出真实的光线和风景，我们也实际去了瑞典采风拍照，专辑里附带的那些照片和书信，就是希望听众能顺着他的视线看到同一片海与天空。',
      },
      {
        q: '专辑从艾尔玛打开木箱的瞬间切入，这种倒叙结构想带来什么感受？',
        speaker: 'n-buna',
        a: '当艾尔玛收到木箱时，艾米的旅途其实已经结束了。听众一边听着旋律里明亮的夏天与奔跑，一边隐隐知道写信的人早已不在——这种“迟到的回音”正是整张专辑最核心的余韵。',
      },
    ],
    sourceNote: '综合整理自 Fanplus Music 采访与 Universal Music 官方专辑特设说明。',
    sourceUrl: 'https://sp.universal-music.co.jp/yorushika/elma/',
  },
  'elma-journey': {
    key: 'elma-journey',
    chapterLabel: '第四章 · 沿着足迹启程的艾尔玛',
    title: '“人生模仿艺术”：沿着艾米的足迹重新写歌的艾尔玛',
    meta: '整理自 CINRA / Mikiki 2019 年访谈 · 受访：n-buna、suis',
    lead: '收到艾米的木箱与书信后，艾尔玛前往瑞典重走他曾走过的街道、教堂与海边。她不再只是听众，而是在追寻“不在之人”的途中，自己也开始写诗与作曲。',
    qa: [
      {
        q: '《エルマ》在创作时提到了奥斯卡·王尔德的“人生模仿艺术”，它和艾尔玛的旅程有什么关系？',
        speaker: 'n-buna',
        a: '王尔德说过“人生模仿艺术远甚于艺术模仿人生”。艾米把自己的人生写进了作品里，而艾尔玛在读完他的信、听完他的歌之后，踏上了与作品一模一样的北欧旅途——她的行动本身，就是“人生在模仿艺术”。甚至在旅途中，她也开始用创作去回应艾米的艺术。',
      },
      {
        q: '除了王尔德，这张专辑里还融入了哪些文学气质？',
        speaker: 'n-buna',
        a: '井伏鳟二、儒勒·凡尔纳等作家的作品意象都给了我很大启发。我一直喜欢把古典文学、俳句或诗句的骨架藏在现代摇滚与流行乐里，让歌曲在旋律之外多一层可以反复咀嚼的文学质感。',
      },
      {
        q: '演唱《エルマ》时，suis 如何表现艾尔玛从“追忆”走向“自己发声”的变化？',
        speaker: 'suis',
        a: '一开始是带着失去的疼痛去寻找他的影子，但越往后唱，越能感觉到艾尔玛身上生出一种温柔而坚定的力量——她不是停留在悲伤里，而是把艾米留下的声音接了过来，变成了自己的语言。',
      },
    ],
    sourceNote: '综合整理自 CINRA（2019.08）、Mikiki（2019.08）专访。',
    sourceUrl: 'https://sp.universal-music.co.jp/yorushika/elma/',
  },
  echo: {
    key: 'echo',
    chapterLabel: '第五章 · 湖畔、鹦鹉螺与回声',
    title: '《エルマ》与《エイミー》：跨越生死的彼此呼唤',
    meta: '整理自 2019 年多篇专访与官方解说 · 受访：n-buna、suis',
    lead: '第一张专辑以《エルマ》收束，第二张专辑以《エイミー》呼应。两首以对方名字命名的曲目像一面镜子的正反两面，让一段关于音乐、记忆与“前世/转生”意象的回声不断延续。',
    qa: [
      {
        q: '为什么在两张专辑里分别放了一首《エルマ》和一首《エイミー》？',
        speaker: 'n-buna',
        a: '艾米写下的《エルマ》是他留给她的告别与托付；而艾尔玛在旅途终点写下的《エイミー》，是她用音乐向已经不在的人发出的回应。把两首歌对照着听，很多歌词的意象、措辞与情绪都是彼此咬合的。',
      },
      {
        q: '夜鹿的作品里为什么反复出现“亡灵”“轮回”“前世与今生”的意象？',
        speaker: 'n-buna',
        a: '我觉得人留下的记忆、词语和旋律，并不会随着肉体消失而彻底终结。它们会在另一个人的生命里、甚至在下一段人生里重新苏醒。所以无论是艾米留给艾尔玛的歌，还是后来演唱会与作品里反复触及的“前世”主题，本质上都是在写“已经失去的东西如何以另一种形式继续活在当下”。',
      },
    ],
    sourceNote: '综合整理自官方专辑特设页与 n-buna 历次访谈中关于叙事回声的阐述。',
    sourceUrl: 'https://sp.universal-music.co.jp/yorushika/elma/',
  },
  plagiarism: {
    key: 'plagiarism',
    chapterLabel: '第六章 · 盗作',
    title: '《盗作》访谈实录：破坏冲动、音乐窃贼，与“原创性”的迷思',
    meta: '整理自 ONTOMO / Billboard Japan / Real Sound 2020 年专访 · 受访：n-buna、suis',
    lead: '在艾米与艾尔玛的故事之后，n-buna 带着强烈的“破坏冲动”写下《盗作》——一部以“盗用音乐的男子”为主角的概念专辑与约 130 页独白小说。',
    qa: [
      {
        q: '为什么在《エルマ》获得巨大成功后，下一张专辑却选择了《盗作》这样极具冲击力的黑暗主题？',
        speaker: 'n-buna',
        a: '当时我心里有一种很强烈的“破坏冲动”。大家提到夜鹿，很容易贴上“清爽的夏天、唯美的青春与告别”这样的标签。我非常害怕自己被固定在那种安全又漂亮的模板里，所以想亲手把它打碎一次，去写一个更阴暗、更扭曲，却又极其诚实面对音乐本质的角色——“音乐泥棒（盗作的男人）”。',
      },
      {
        q: '你如何看待“盗作（抄袭）”与“致敬（オマージュ）”之间的界线？',
        speaker: 'n-buna',
        a: '流行音乐本质上只是 12 个音阶的排列组合。在这个时代，人们过度神化所谓的“完全原创性”，其实显得非常虚伪。所有创作者都是在吸收前人的旋律、文学与记忆之后再重新拼装的。我想借《盗作》这面镜子反问听众：如果一首让你落泪的歌背后藏着“盗取”，这首歌本身的价值就会因此归零吗？',
      },
      {
        q: '这背后是不是体现了你一贯的“艺术至上主义”立场？',
        speaker: 'n-buna',
        a: '是的。现代社会总是习惯把“作者的品行、八卦、背景”和“作品本身的价值”混为一谈。在《盗作》的小说里，主角不断从古典名曲与街头旋律中偷取片段，却又在最后主动揭穿自己、亲手毁掉名誉。对我而言，作品一旦诞生就应该独立于作者而存在——这也是夜鹿一直隐藏真人面孔、只让作品站在台前的原因。',
      },
    ],
    sourceNote: '综合整理自 ONTOMO、Billboard Japan、Real Sound（2020.07）及 Universal Music 官方特设访谈。',
    sourceUrl: 'https://yorushika.com/news/detail/11127',
  },
  'plagiarism-boy': {
    key: 'plagiarism-boy',
    chapterLabel: '第七章 · 少年、夏夜与逃亡',
    title: '《花に亡霊》与暗夜逃亡：在阴郁暗面里透出的透明夏光',
    meta: '整理自 Real Sound / J-WAVE / Billboard Japan 2020 年访谈 · 受访：n-buna',
    lead: '在《盗作》的阴暗独白之中，穿插着少年、幼年回忆、夜行逃亡与清澈如水的《花に亡霊》，共同撑起整张专辑明暗交织的张力。',
    qa: [
      {
        q: '专辑中的《花に亡霊》风格非常清澈，和暗黑基调的《盗作》是如何共存的？',
        speaker: 'n-buna',
        a: '《花に亡霊》是为了动画电影写下的主题曲。当时我刻意想做一首“没有任何沉重说教、只塞满美丽词句、美丽夏日风景和美丽旋律的歌”。它放在《盗作》里，反而像一束透明的夏光，照出暗面里那份挥之不去的夏之记忆与思念。',
      },
      {
        q: '《盗作》里的故事呈现方式和前两张专辑有什么不同？',
        speaker: 'n-buna',
        a: '如果说艾米与艾尔玛是“故事内部直接生长出音乐”，《盗作》则更像是从故事外侧的不同切面去折射主角的内心——有焦躁的《思想犯》、奔逃的《逃亡》，也有回望过往的《夜行》与《花に亡霊》。',
      },
    ],
    sourceNote: '综合整理自 Real Sound、J-WAVE、Billboard Japan（2020）公开访谈。',
    sourceUrl: 'https://yorushika.com/news/detail/11127',
  },
  creation: {
    key: 'creation',
    chapterLabel: '第八章 · 創作',
    title: '《創作》访谈实录：从夏之“盗作”走向春之“创作”，《春泥棒》',
    meta: '整理自 Billboard Japan / Universal Music 2021 年访谈 · 受访：n-buna',
    lead: '在《盗作》发行仅半年后问世的 EP《創作》，是与《盗作》同期孕育的“双生之作”。从盛夏的焦躁走向樱花吹散的春天。',
    qa: [
      {
        q: '《創作》和《盗作》之间是怎样的关系？',
        speaker: 'n-buna',
        a: '它们几乎是在同一段创作期里诞生的双生作品。《盗作》提出了一个刺耳的问题——“一切创作是否都包含窃取”；而《創作》则是它的另一面，去凝视“明知一切终会像春天的花瓣一样散落，我们为何仍然要继续创造”。甚至在实体设计上，我们刻意推出不含 CD 的“Type B”，用近乎行为艺术的方式继续追问“作品的载体究竟是什么”。',
      },
      {
        q: '代表曲《春泥棒》把“吹散樱花的风”比作“春天的窃贼”，灵感从何而来？',
        speaker: 'n-buna',
        a: '樱花最美的时候，恰恰是风起花落、春天即将被偷走的瞬间。在日语里，“春泥棒”既指偷走春光的风，也暗合了《盗作》以来一脉相承的“窃贼（泥棒）”意象——时间像风一样悄悄偷走生命与季节，而人只能站在花瓣雨里，记住最后一片花叶落下的刹那。',
      },
    ],
    sourceNote: '综合整理自 Billboard Japan（2021.01）与 Universal Music《創作》官方特设页。',
    sourceUrl: 'https://sp.universal-music.co.jp/yorushika/sousaku/',
  },
  'creation-moon': {
    key: 'creation-moon',
    chapterLabel: '第九章 · 创作与谎言之月',
    title: '《創作》与《嘘月》：在静谧月色下收束的余韵',
    meta: '整理自 Universal Music 官方资料与 2021 年专访 · 受访：n-buna、suis',
    lead: '无词器乐《創作》与压轴曲《嘘月》把从艾米、艾尔玛到《盗作》一路积累的焦躁、伪装、告别与温柔，轻轻安放在安静的月夜之中。',
    qa: [
      {
        q: '收尾曲《嘘月》在整张 EP 和故事余韵里扮演了怎样的角色？',
        speaker: 'n-buna / suis',
        a: '《嘘月》带着夜晚、月光与淡淡的哀愁，把前作里未曾说尽的温柔与失落轻轻接住。唱到这里的时候，会觉得之前所有的焦躁、失去、伪装与告别，最终都在静谧的夜色里慢慢沉淀了下来。',
      },
    ],
    sourceNote: '综合整理自 Universal Music《創作》官方特设页（2021）。',
    sourceUrl: 'https://sp.universal-music.co.jp/yorushika/sousaku/',
  },
};

const CHAPTER_ORDER: StoryChapterKey[] = [
  'prologue',
  'meeting',
  'amy-departure',
  'amy-journey',
  'elma-journey',
  'echo',
  'plagiarism',
  'plagiarism-boy',
  'creation',
  'creation-moon',
];

/** 在故事时间线页内展开沉浸式「创作者访谈实录」阅读视图，支持直接切换各篇章访谈。 */
export function openInterviewReader(origin: HTMLElement, initialKey: StoryChapterKey, trigger: HTMLButtonElement) {
  const host = origin.closest<HTMLElement>('#story-page');
  if (!host) return;
  const main = host.closest<HTMLElement>('.atlas-page, main');
  const savedScroll = main?.scrollTop ?? 0;
  const previous = Array.from(host.children) as HTMLElement[];
  previous.forEach(child => {
    child.hidden = true;
  });

  const page = document.createElement('section');
  page.className = 'story-detail-page story-interview-page';

  const topbar = document.createElement('div');
  topbar.className = 'story-interview-topbar';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'quiet story-detail-back';
  back.textContent = '← ' + t('返回故事时间线');
  topbar.append(back);

  // 顶部篇章索引条，方便读者一次连读完整系列访谈
  const nav = document.createElement('nav');
  nav.className = 'story-interview-nav';
  nav.setAttribute('aria-label', t('按篇章切换访谈'));

  const body = document.createElement('article');
  body.className = 'story-interview-article';

  let activeKey: StoryChapterKey = initialKey;

  const renderChapter = (key: StoryChapterKey) => {
    activeKey = key;
    const item = CHAPTER_INTERVIEWS[key];
    nav.replaceChildren();
    for (const k of CHAPTER_ORDER) {
      const entry = CHAPTER_INTERVIEWS[k];
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'story-interview-tab' + (k === activeKey ? ' is-active' : '');
      tab.textContent = atlasTranslate(entry.chapterLabel).split(' · ')[0];
      if (k === activeKey) tab.setAttribute('aria-current', 'page');
      tab.title = atlasTranslate(entry.title);
      tab.onclick = () => {
        renderChapter(k);
        nav.querySelector<HTMLButtonElement>('.is-active')?.focus({ preventScroll: true });
        if (main) main.scrollTop = 0;
      };
      nav.append(tab);
    }

    body.replaceChildren();
    const header = document.createElement('header');
    header.className = 'story-detail-header story-interview-header';
    const kicker = document.createElement('p');
    kicker.className = 'story-detail-label';
    kicker.textContent = `INTERVIEW ARCHIVE · ${atlasTranslate(item.chapterLabel)}`;
    const heading = document.createElement('h1');
    heading.textContent = atlasTranslate(item.title);
    const meta = document.createElement('p');
    meta.className = 'story-interview-meta';
    meta.textContent = atlasTranslate(item.meta) + ' · ' + t('以下问答由粉丝根据公开资料整理，并非逐字实录。');
    const lead = document.createElement('p');
    lead.className = 'story-detail-intro story-interview-lead';
    lead.textContent = atlasTranslate(item.lead);
    header.append(kicker, heading, meta, lead);

    const list = document.createElement('div');
    list.className = 'story-interview-qa-list';
    item.qa.forEach((pair, idx) => {
      const block = document.createElement('section');
      block.className = 'story-interview-qa';

      const qRow = document.createElement('h2');
      qRow.className = 'story-interview-q';
      const qBadge = document.createElement('span');
      qBadge.className = 'story-interview-badge is-q';
      qBadge.textContent = `Q${String(idx + 1).padStart(2, '0')}`;
      const qText = document.createElement('span');
      qText.textContent = atlasTranslate(pair.q);
      qRow.append(qBadge, qText);

      const aRow = document.createElement('div');
      aRow.className = 'story-interview-a';
      const speaker = document.createElement('span');
      speaker.className = 'story-interview-speaker';
      speaker.textContent = pair.speaker;
      const aText = document.createElement('p');
      aText.textContent = atlasTranslate(pair.a);
      aRow.append(speaker, aText);

      block.append(qRow, aRow);
      list.append(block);
    });

    const footer = document.createElement('footer');
    footer.className = 'story-interview-footer';
    const note = document.createElement('p');
    note.textContent = atlasTranslate(item.sourceNote);
    footer.append(note);
    if (item.sourceUrl) {
      const origBtn = document.createElement('button');
      origBtn.type = 'button';
      origBtn.className = 'quiet';
      origBtn.textContent = t('查看日文原始出处 ↗');
      origBtn.onclick = () => void window.storySources.open(item.sourceUrl!);
      footer.append(origBtn);
    }

    body.append(header, list, footer);
  };

  back.onclick = () => {
    page.remove();
    previous.forEach(child => {
      child.hidden = false;
    });
    if (main) main.scrollTop = savedScroll;
    trigger.focus({ preventScroll: true });
  };

  page.append(topbar, nav, body);
  renderChapter(initialKey);
  host.append(page);
  if (main) main.scrollTop = 0;
  back.focus({ preventScroll: true });
}
