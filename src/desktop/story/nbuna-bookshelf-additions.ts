import type { BookshelfEntry, BookshelfCategory } from './nbuna-bookshelf.js';
import { releases } from '../catalog/catalog-data.js';

const interview = 'https://spice.eplus.jp/articles/65707';
const category: Record<BookshelfCategory,string> = {foreign:'外国文学',japan:'日本文学',poetry:'诗歌与古典'};
type Reading = [BookshelfCategory, string, string, string, string, string, string, string?];
const readings: Reading[] = [
  ["foreign","《灰姑娘》","Cinderella","欧洲民间童话","ルラ","9","不是受苦后终于获救的童话结局。n-buna借灰姑娘写等待救赎的羡慕和自暴自弃，并没有让主人公得到同样的回报。"],
  ["foreign","《狼来了》","The Boy Who Cried Wolf","伊索寓言","三月と狼少年","9","发行介绍把《狼少年》列为专辑母题。访谈谈的是歌曲故意拧巴的口气，以及它怎样反衬下一首的情歌，不宜当作寓言的逐段改写。","https://spice.eplus.jp/articles/52718"],
  ["foreign","《海的女儿》与塞壬","Den lille havfrue / Σειρῆνες","安徒生／希腊神话","歌う睡蓮","9","n-buna同时想到人鱼公主和希腊神话里的塞壬。重点不是重演某个结局，而是人在听到歌声时被它吸引的感觉。"],
  ["foreign","《红鞋》","De røde Sko","安徒生","花降らし","9","作者发布原曲时明示红鞋意象，但歌里的舞蹈发生在樱花飘落的路上。紧接的器乐《落花》延续那种浮游感，不对应另一则童话。","https://www.youtube.com/watch?v=z8IpY_XeusQ"],
  ["foreign","《白雪公主》","Schneewittchen","格林兄弟","白ゆき","9","作者说白雪公主是河边长椅上睡着的黑发人，不是叙述者。她也是《泣いた振りをした》的童话作家，并在《白ゆきの独白》中开口；《落陽》与这段独白原本是一首器乐曲。"],
  ["foreign","《莴苣姑娘》","Rapunzel","格林兄弟","ラプンツェル","9","引子是原作里多年寻找公主、被眼泪治愈的盲眼王子。歌曲把失明改写成内心的盲目，不是照搬故事。"],
  ["japan","《大提琴手高修》","セロ弾きのゴーシュ","宫泽贤治","セロ弾き群青","9","n-buna确认创作时想到了《大提琴手高修》。歌里浮现的是曾放下琴的人重新独自演奏的房间；曲名和取材都不等于原故事的复述。"],
  ["foreign","《糖果屋》","Hänsel und Gretel","格林兄弟","それでもいいよ。","9","兄妹逃出魔女的糖果屋，在这里变成逃离难以生活的世界的念头。作者特意让靠近专辑末尾的这首歌有反抗、向前走的力量。"],
  ["poetry","《竹取物语》","竹取物語","日本古典物语","かぐや","9","借辉夜姬与月亮开出另一重空间，写一个人独自在月上行走、逃向理想的故事。专辑标题由这首而来，随后由钢琴《エピローグ》收束。","https://spice.eplus.jp/articles/52718"],
  ["japan","《开花的青蛙》","花の咲いたカエル","n-buna","泣いた振りをした","9","n-buna原创童话，初回限定实体版的附册。它在专辑世界里是黑发童话作家创作的书；该作家也是《白ゆき》《白ゆきの独白》中的人。《カエルのはなし》是另外收录的限定歌曲，这张卡的播放按钮连接正篇里的作家主题曲。"],
  ["japan","《夜鹰之星》","よだかの星","宫泽贤治","靴の花火","8","n-buna确认夜鹰的意象来自宫泽贤治。把它和《飛行》《雲と幽霊》放回《夏草》曲序阅读，再与《负犬》的器乐《落下》并读，是两张专辑里的内部关联，不是四首分别改编四本书。","https://natalie.mu/music/pp/yorushika02/page/3"],
  ["poetry","加贺千代女的百日红俳句","加賀千代女・百日紅","加贺千代女","爆弾魔","7","作者确认歌词里反复出现的散落、再开与百日红，借自江户时期俳人加贺千代女。这里记录的是句子层面的借用，不把整首歌标作俳句改编。","https://natalie.mu/music/pp/yorushika02/page/3"],
  ["poetry","正冈子规的夏野俳句","絶えず人 いこふ夏野の 石一つ","正冈子规","ただ君に晴れ","7","作者把原句里的旅人和歇脚意象改写成指向“你”的一句。这是歌词引用，不是专辑故事的原作。","https://natalie.mu/music/pp/yorushika02/page/3"],
  ["poetry","《负犬》俳句集","負け犬","岸田稚鱼","負け犬にアンコールはいらない","7","作者确认专辑《敗犬にアンコールはいらない》的标题向岸田稚鱼的俳句集致意。这里记的是标题来源，不等于所有歌词来自该集。","https://natalie.mu/music/pp/yorushika02/page/3"],
  ["japan","《梦十夜》","夢十夜","夏目漱石","第一夜","30","《幻燈》实体画集第二章按第一夜至第十夜命名，与夏目漱石《梦十夜》对应。卡片播放首篇《第一夜》；其余夜次属于同一文学来源。","https://www.j-wave.co.jp/original/tokyounited/archives/the-hidden-story/2023/04/21-104018.html"],
  ["japan","《山梨》","やまなし","宫泽贤治","","30","n-buna与加藤隆从宫泽贤治《山梨》的开头取出《幻燈》这一题名。这里的关联是整册画集的命名，而不是把所连接的歌曲标成改编本。","https://news.j-wave.co.jp/2023/04/content-1623.html"],
  ["japan","《山椒鱼》","山椒魚","井伏鳟二","","2","n-buna指出，井伏鳟二的《山椒鱼》是《エルマ》整体故事的骨架，而不是某一首歌词的直接引文。《雨とカプチーノ》另用了井伏译诗里的告别句。","https://sp.universal-music.co.jp/yorushika/elma/"],
  ["poetry","正冈子规的宵雨俳句","水草の 花の白さよ 宵の雨","正冈子规","雨とカプチーノ","2","作者明确把子规写水草白花与傍晚雨色的一句，融进《雨与卡布奇诺》的歌词。","https://sp.universal-music.co.jp/yorushika/elma/"],
  ["japan","《转生》","生まれ変わり","n-buna","負け犬にアンコールはいらない","7","《负犬》初回限定盘附的原创短篇。它与《前世》以及《夏草》里的重复相逢互相呼应，不是改编自外部民间故事。","https://yorushika.com/discography/detail/7/"],
];

export const additionalBookshelfEntries: BookshelfEntry[] = readings.map(([cat, book, orig, author, song, releaseId, synopsis, source], index) => {
  const release = releases.find(item => item.id === releaseId);
  return {
    no: 'LIT · ' + String(index + 14).padStart(2, '0'),
    cat, catLabel: category[cat], book, orig, author, song: song || (releaseId === '30' ? '整张画集' : '整张专辑'),
    playTitle: song, album: release?.name ?? '', releaseId,
    band: ['#5f7382', '#8d7b48', '#52786a', '#873b53'][index % 4],
    lyric: '', synopsis, source: source ?? interview,
  };
});
