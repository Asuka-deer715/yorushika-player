import {songTranslations} from './song-translations.js';
import {verifiedEnglishTitleGroups} from './verified-english-titles.js';

// The original catalogue strings are also keys in the user's assignments,
// exclusions and video links. Never rewrite them when rendering a title.
const displayTitles = new Map([
  // https://www.youtube.com/watch?v=j-cQ97A0OPM
  ['始発カフカ', '始発とカフカ'],
  // https://sp.universal-music.co.jp/yorushika/gentou/
  ['第ニ夜', '第二夜'],
  // https://yorushika.com/discography/detail/44/
  ['時をめくる指', '#時をめくる指'],
]);
const storedTitles = new Map(Array.from(displayTitles, ([key, title]) => [title, key]));
export function displayCatalogTitle(title: string) {
  return displayTitles.get(title) ?? title;
}
export function catalogTitleKey(title: string) {
  return storedTitles.get(title) ?? title;
}

/** Known title aliases; ambiguous matches are not selected automatically. */
const groups=[
 ...Array.from(displayTitles, ([key, title]) => [key, title]),
 ...verifiedEnglishTitleGroups.map(row=>[...row]),
 ['逃亡','逃亡者','Escape'],['春泥棒','春泥棒','春泥棒小偷','Spring Thief'],
 ['強盗と花束','强盗与花束','强盗和花束','The Robber and the Bouquet'],
 ['爆弾魔','爆弹魔','Bomber'],['花に亡霊','花之亡灵','花中的亡灵','Ghost in a Flower'],
 ['だから僕は音楽を辞めた','所以我放弃了音乐','所以我放弃音乐','That Is Why I Gave Up on Music'],
 ['雨とカプチーノ','雨与卡布奇诺','Rain and Cappuccino'],['ただ君に晴れ','只为你放晴'],
 ['夜行','夜行','Night Journey'],['盗作','盗作','Plagiarism'],['思想犯','思想犯','Thoughtcrime']
];

/** 仅用于展示标题还原的 QQ 音乐已知改写映射（不影响搜歌与严格专辑校验）。 */
const QQ_DISPLAY_FIXES:Record<string,string>={
 '8i31':'8/31','7i13':'7/13','5i6':'5/6','4i10':'4/10','诗书きとコーヒー':'詩書きとコーヒー',
 '蓝二乘':'藍二乗','蓝二乗':'藍二乗','花に亡灵':'花に亡霊',
};

/** QQ 音乐等平台常将日文曲名中的汉字替换为简体中文，仅用于索引归一匹配，不改写非夜鹿曲目。 */
const SIMPLIFIED_TO_JP_KANJI:Record<string,string>={
 '诗':'詩','书':'書','蓝':'藍','乘':'乗','弹':'弾','灵':'霊','云':'雲','强':'強',
 '樱':'桜','风':'風','灯':'燈','电':'電','车':'車','飞':'飛','鸟':'鳥','龙':'龍',
 '乐':'楽','梦':'夢','泪':'涙','伤':'傷','谎':'嘘','卖':'売','买':'買','听':'聴',
 '说':'説','话':'話','读':'読','见':'見','贝':'貝','东':'東','门':'門','间':'間',
 '开':'開','关':'関','阳':'陽','阴':'陰','际':'際','离':'離','难':'難','雾':'霧',
 '响':'響','页':'頁','顶':'頂','题':'題','颜':'顔','愿':'願','类':'類','顾':'顧',
 '显':'顕','飘':'飄','饮':'飲','饭':'飯','馆':'館','马':'馬','驱':'駆','验':'験',
 '骑':'騎','骚':'騒','鱼':'魚','鲜':'鮮','鸣':'鳴','鸦':'鴉','鹤':'鶴','黑':'黒',
 '齿':'歯','龄':'齢','邮':'郵','钟':'鐘','镜':'鏡','铁':'鉄','银':'銀','钱':'銭',
 '错':'錯','长':'長','闪':'閃','闭':'閉','问':'問','闻':'聞','线':'線','纸':'紙',
 '红':'紅','绿':'緑','终':'終','绝':'絶','绘':'絵','续':'続','维':'維','纲':'綱',
 '网':'網','罗':'羅','罚':'罰','罢':'罷','义':'義','习':'習','联':'聯','职':'職',
 '脑':'脳','脏':'臓','脸':'顔','节':'節','苏':'蘇','苍':'蒼','药':'薬','观':'観',
 '觉':'覚','亲':'親','记':'記','讲':'講','许':'許','论':'論','访':'訪','设':'設',
 '证':'証','评':'評','识':'識','诉':'訴','词':'詞','译':'訳','试':'試','诚':'誠',
 '语':'語','误':'誤','请':'請','诺':'諾','谁':'誰','调':'調','谈':'談','谋':'謀',
 '谢':'謝','谨':'謹','谱':'譜','负':'負','财':'財','责':'責','贤':'賢','败':'敗',
 '货':'貨','质':'質','贪':'貪','贫':'貧','购':'購','贮':'貯','贯':'貫','贱':'賤',
 '贴':'貼','贵':'貴','贷':'貸','贸':'貿','费':'費','贺':'賀','贼':'賊','贾':'賈',
 '资':'資','赋':'賦','赌':'賭','赏':'賞','赐':'賜','赔':'賠','赖':'頼','赚':'稼',
 '赛':'賽','赞':'賛','赠':'贈','赢':'贏','赵':'趙','赶':'趕','跃':'躍','转':'転',
 '轮':'輪','软':'軟','轰':'轟','轻':'軽','载':'載','较':'較','辅':'輔','辆':'輌',
 '辈':'輩','辉':'輝','辑':'輯','输':'輸','边':'辺','达':'達','迁':'遷','过':'過',
 '迈':'邁','运':'運','还':'還','这':'這','进':'進','远':'遠','违':'違','连':'連',
 '迟':'遅','适':'適','选':'選','逊':'遜','递':'逓','逻':'邏','遗':'遺','邻':'隣',
 '郁':'鬱','郑':'鄭','乡':'郷','醉':'酔','采':'採','释':'釈','针':'針','钓':'釣',
 '铃':'鈴','铅':'鉛','铜':'銅','铭':'銘','锋':'鋒','锚':'錨','键':'鍵','锯':'鋸',
 '镇':'鎮','链':'鎖','销':'銷','锁':'鎖','锅':'鍋','锈':'錆','锐':'鋭','锻':'鍛',
 '镀':'鍍','镁':'鎂',
};

const toCanonicalSearchKey=(value:string)=>{
 let out='';
 for(const ch of value.normalize('NFKC')) out+=SIMPLIFIED_TO_JP_KANJI[ch]??ch;
 return out.toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
};

export const songKey=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');

/** Character-level forms for local catalog matching; does not pick a song or alter online identity. */
export const catalogCharacterKey=(value:string)=>toCanonicalSearchKey(value);

const yorushikaCanonicalMap=new Map<string,string>();
for(const name of Object.keys(songTranslations)){
 yorushikaCanonicalMap.set(songKey(name),name);
 yorushikaCanonicalMap.set(toCanonicalSearchKey(name),name);
}
for(const group of groups){
 const official=displayCatalogTitle(group[0]);
 for(const alias of group){
  yorushikaCanonicalMap.set(songKey(alias),official);
  yorushikaCanonicalMap.set(toCanonicalSearchKey(alias),official);
 }
}

for(const [alias,official] of Object.entries(QQ_DISPLAY_FIXES)){
 yorushikaCanonicalMap.set(songKey(alias),official);
 yorushikaCanonicalMap.set(toCanonicalSearchKey(alias),official);
}

/** 判断歌手署名是否属于夜鹿（ヨルシカ / Yorushika / n-buna / suis）体系。 */
export function isYorushikaArtist(artist?:string):boolean {
 if(!artist)return false;
 return /ヨルシカ|yorushika|夜鹿|n-?buna|ナブナ|\bsuis\b/i.test(artist);
}

/**
 * 将 QQ 音乐等平台改写过的夜鹿曲名还原为官方原名（如 8I31 → 8/31、诗书きとコーヒー → 詩書きとコーヒー）；
 * 搜索阶段仍兼容平台写法，展示与播放标题始终遵循夜鹿官方原名，非夜鹿曲目原样返回。
 */
export function canonicalYorushikaTitle(title:string,artist?:string):string {
 const trimmed=title.trim();
 if(!trimmed)return title;
 const direct=yorushikaCanonicalMap.get(songKey(trimmed));
 if(direct&&(!artist||isYorushikaArtist(artist)))return direct;
 if(artist&&!isYorushikaArtist(artist))return title;
 return yorushikaCanonicalMap.get(toCanonicalSearchKey(trimmed))??title;
}

// The catalogue's aliases are static. Index once so per-track timeline checks and
// a large FLAC scan do not rebuild hundreds of groups for every single lookup.
const aliasGroupsByKey=new Map<string,string[][]>();
for(const group of [...groups,...Object.entries(songTranslations).map(([name,aliases])=>[name,...aliases])]){
 for(const key of new Set(group.map(songKey))){
  const matches=aliasGroupsByKey.get(key)??[];matches.push(group);aliasGroupsByKey.set(key,matches);
 }
}
const indexedTitleAliases=new Map<string,string[]>();
for(const [key,matches] of aliasGroupsByKey){
 if(new Set(matches.map(items=>songKey(items[0]))).size===1)indexedTitleAliases.set(key,[...new Set(matches.flat())]);
}
export function titleAliases(title:string){
 const matches=indexedTitleAliases.get(songKey(title));return matches?[...matches]:[title];
}
export function sameSongTitle(a:string,b:string){const target=songKey(b);return titleAliases(a).some(alias=>songKey(alias)===target);}
export function localizedSongName(name:string,language:'ja'|'en'|'zh'){
 const match=name.match(/^(?:(.{1,80}?\s+[-–—:]\s+))?(.+)$/u);if(!match)return name;
 const prefix=match[1]??'';
 const artistPart=prefix?prefix.replace(/\s+[-–—:]\s+$/u,''):undefined;
 const canonical=canonicalYorushikaTitle(match[2],artistPart);
 const candidates=titleAliases(canonical);
 if(candidates.length<2)return prefix+displayCatalogTitle(canonical);
 const japanese=candidates[0];
 const translated=language==='ja'?displayCatalogTitle(japanese):language==='en'?songTranslations[japanese]?.[0]??candidates.find(value=>/^[a-z\d\s,'!?&.:-]+$/i.test(value)):candidates.find(value=>value!==japanese&&/^[\p{Script=Han}\s]+$/u.test(value));
 return prefix+(translated||displayCatalogTitle(canonical));
}
