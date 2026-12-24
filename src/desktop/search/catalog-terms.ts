import {verifiedEnglishAlbums} from '../../shared/verified-english-titles.js';

// Discoverability only. An album reissue, a translated title or a guest credit
// must never substitute for the identity of the recording being played.
export const collections: Record<string, string> = {
  // Original release credits and jackets are in catalog/atlas-collabs-{n,s}.ts.
  'collab-n-hana-yuukei': 'はじまりの速度', // sonymusic.co.jp/artist/sangatsunophantasia/info/465917
  'collab-n-seishun': 'ガールズブルー・ハッピーサッド',
  'collab-n-eien': 'i',
  'collab-n-concerto': 'first bloom',
  'collab-n-hikari-are': "Walkin' with a song", // yorushika.com/news/detail/11539
  'collab-n-instant': "Walkin' with a song",
  'collab-n-diamonds': 'あの歌 -2-',
  'collab-n-dinosaur': 'アンチフリーズ', // yorushika.com/news/detail/11330
  'collab-n-your-trip': 'around dusk', // yorushika.com/news/detail/11371
  'collab-n-kiken-remix': 'キケンナアソビ',
  'collab-n-shinzo': 'KALEIDOSCOPE', // yorushika.com/news/detail/11457
  'collab-n-tono': 'AMNJK',
  'collab-n-haru-no-yume': 'Dear', // jvcmusic.co.jp/flyingdog/-/Discography/A025763/VTCL-60570.html
  'collab-n-balk': 'V',
  'collab-s-balk': 'V',
  'collab-s-romance': 'AMNJK',
  'collab-s-last-heart': 'BIG WORLD',
  'collab-s-melt': 'egomaniac feedback', // yorushika.com/news/detail/11345
  'collab-s-suiseibiyori': 'ワンス・アポン・ア・塊魂',
  'collab-s-Synchrome': 'Whose Blue',
  'collab-s-vous': 'ADRENA',
  'collab-s-ナイトルーティーン': 'LOVE: AMPLIFIED',
  'collab-s-宇宙の季節': 'ULTRAPANIC', // yorushika.com/news/detail/11427
};

export const albumTerms: Record<string, string[]> = {
  '70': ['第二人称', 'Second Person', 'Nininsho'],
  '30': ['幻灯', '幻灯画集', 'Magic Lantern', 'Gentou', 'Gento'],
  '18': ['创作', 'Creation', 'Sousaku'],
  '15': ['盗作', 'Plagiarism', 'Tousaku'],
  '2': ['艾尔玛', '艾尔马', '爱尔玛', 'Elma'],
  '6': ['所以我放弃了音乐', '所以我放弃音乐', 'That Is Why I Gave Up on Music', 'Dakaraboku'],
  '7': ['败犬不需要安可', '败犬无需安可', 'A Loser Doesn’t Need an Encore'],
  '8': ['夏草碍事', '夏草妨碍着我', '夏草是绊脚石', 'The Summer Grass Gets in the Way'],
  '9': ['在月球漫步', '漫步于月球', '月球漫步', 'Walking on the Moon'],
  '10': ['花与水饴 最终电车', '花与糖浆 末班电车', '花与水饴 末班车', 'Flowers and Syrup, the Final Train'],
  '11': ['谢幕之前', '在谢幕结束之前', '在谢幕停止之前', 'Before the Curtain Call Ends'],
};

// Verified original album aliases are also discoverability terms. Do not alter edition identity.
for(const [id, data] of Object.entries(verifiedEnglishAlbums)) {
  albumTerms[id]=[...new Set([...(albumTerms[id]??[]),...data.album])];
}

// Common listener queries and equivalents of the printed titles. These are
// not presented as official translations or used to choose a streaming track.
export const trackTerms: Record<string, string[]> = {
  '始発カフカ': ['始发与卡夫卡', '首班车与卡夫卡', '始发车与卡夫卡', 'Kafka'],
  'ウミユリ海底譚': ['海百合海底谭', '海百合海底谈', 'Umiyuri Kaiteitan'],
  '透明エレジー': ['透明哀歌', '透明挽歌'],
  '夜明けと蛍': ['黎明与萤火虫', '黎明与萤火', '拂晓与萤火虫'],
  '藍二乗': ['蓝二乘', '藍二乘', '蓝二次方', 'Ainijou'],
  '憂一乗': ['忧一乘', '忧一次方'],
  'エイミー': ['艾米', 'Amy'],
  'エルマ': ['艾尔玛', '艾尔马', 'Elma'],
  'ヒッチコック': ['希区柯克', 'Hitchcock'],
  '靴の花火': ['鞋的烟花', '鞋之花火'],
  '言って。': ['说吧', '说啊', '言说', 'Itte'],
  '雲と幽霊': ['云与幽灵'],
  '晴る': ['晴', 'Haru'],
  'ただ君に晴れ': ['只为你晴天', '只为你而晴', 'Just a Sunny Day for You'],
  '春泥棒': ['偷春贼', '春贼'],
  '詩書きとコーヒー': ['诗人与咖啡', '写诗与咖啡'],
  '森の教会': ['森林里的教堂', '森林教堂'],
  '心に穴が空いた': ['心里空了个洞', '心上破了个洞'],
  '花に夕景': ['花与夕景', '花间夕景'],
  '青春なんていらないわ': ['才不需要什么青春', '不需要青春', '才不需要青春'],
  '永遠はきらい': ['讨厌永远', '讨厌永恒'],
  '憂、燦々': ['忧灿灿'],
  '青に水底': ['青之水底', '蓝色水底'],
  '恋を落とす': ['坠入爱河', '坠入恋爱'],
  '街路、ライトの灯りだけ': ['街道 只有路灯的光', '街路灯光'],
  '煙': ['烟'],
  '君じゃない誰かと': ['和不是你的某个人', '与你以外的人'],
  'ケーキを焼く': ['烤蛋糕'],
  '輪廻': ['轮回'],
  'ファンタジック': ['Fantastic', '幻想'],
  '可能性のコンチェルト': ['可能性的协奏曲'],
  '光あれ': ['要有光', '愿有光'],
  'インスタント': ['Instant', '即刻'],
  '真夏のダイナソー': ['盛夏的恐龙', '仲夏的恐龙'],
  'ちはる': ['千春', 'Chiharu', 'ちはる feat. n-buna from ヨルシカ', 'THE FIRST TAKE'],
  'ex ダーリン': ['ex darling'],
  '心臓': ['心脏', 'Shinzo'],
  '遠野': ['远野'],
  '春の夢': ['春之梦', '春梦', '春日之梦'],
  'B∀LK': ['BALK', 'B∀LK feat. suis from ヨルシカ'],
  'ハローハロー': ['Hello Hello', '你好你好'],
  'また明日': ['明天见', '明日再见'],
  'スターナイトスノウ': ['星夜之雪', '星夜雪', 'Star Night Snow', '初音未来', '雪初音', '初音ミク'],
  '夏の境界': ['夏之境界', '夏天的边界'],
  'その群青が愛しかったようだった': ['那片群青', '那抹群青'],
  '水奏楽': ['水奏乐'],
  '灯星': ['Tomoshiboshi'],
  'スターライト': ['Starlight', '星光'],
  'この夏の光': ['这个夏天的光', '今夏之光', '夏日之光'],
  '先日はロマンス': ['昨日的浪漫', '昔日的浪漫', '先日はロマンス feat. suis from ヨルシカ'],
  '最後の心臓': ['最后的心脏', '最后一颗心脏', '最後の心臓 feat. suis（ヨルシカ）'],
  '平行線': ['平行线', 'Heikousen'],
  '時をめくる指': ['时をめくる指', '翻动时间的手指', '翻动时光的手指', '翻阅时光的手指'],
  '彗星日和': ['彗星好天气'],
  '雲を抜け風下へ私だけ': ['穿过云层', '穿过云端'],
  'あぶく': ['泡沫', '气泡', 'Abuku'],
  '茜': ['Akane'],
  '斜陽': ['斜阳', 'Shayou'],
  'テレパス': ['心灵感应', 'Telepath'],
  '猫日': ['猫之日'],
  '紙ひこうき': ['纸飞机', '纸飞行机', 'Paper Plane'],
  '若者のすべて': ['年轻人的一切', '年轻人的全部'],
  '星めぐる詩': ['巡星之诗', '环星之诗'],
  'サンサーラ': ['轮回', 'Samsara'],
  '少年時代 (あの夏のルカ ver.)': ['少年时代', '童年'],
  'ポップス': ['Pops', 'ポップス (Prod. n-buna from ヨルシカ)'],
  '風のアンセム': ['风之颂歌', '风的赞歌', '風のアンセム feat. suis from ヨルシカ'],
  'Synchrome': ['Synchrome (with suis from ヨルシカ)'],
  'ソウルズ': ['Souls', '灵魂', 'ソウルズ feat. suis from ヨルシカ'],
  'vous': ['vous (feat. suis from ヨルシカ)'],
  'ナイトルーティーン': ['夜间惯例', 'Night Routine', 'ナイトルーティーン feat. suis from ヨルシカ'],
  '宇宙の季節': ['宇宙的季节', '宇宙之季节', 'Eve', 'ぬゆり'],
};

export const artistTerms: Record<string, string[]> = {
  'ヨルシカ': ['夜鹿', 'Yorushika'],
  'n-buna': ['ナブナ', 'nabuna', '拿不拿'],
  'suis': ['suis from ヨルシカ', 'suis from Yorushika'],
  '三月のパンタシア': ['三月的幻想', '三月的幻想曲', 'Sangatsu no Phantasia', 'みあ'],
  '上白石萌音': ['Mone Kamishiraishi'],
  'TK from 凛として時雨': ['TK from 凛冽时雨', '凛冽时雨', 'TK from Ling tosite sigure'],
  '上野優華': ['上野优华', 'Yuka Ueno'],
  'さユり': ['酸欠少女', 'Sayuri'],
  'みゆはん': ['Mewhan'],
  'つばきファクトリー': ['山茶花工厂', 'Tsubaki Factory'],
  '岡野昭仁': ['冈野昭仁', 'Akihito Okano'],
  '日食なつこ': ['日食夏子', 'Natsuko Nisshoku'],
  'キタニタツヤ': ['木谷龙也', 'Tatsuya Kitani'],
  'クリープハイプ': ['CreepHyp'],
  '藍井エイル': ['蓝井艾露', 'Eir Aoi'],
  '平畑徹也': ['平畑彻也', 'Tetsuya Hirahata'],
  'SawanoHiroyuki[nZk]': ['泽野弘之', '澤野弘之', '澤野弘之[nZk]', 'Hiroyuki Sawano'],
  '田中あいみ': ['田中爱美', 'Aimi Tanaka'],
  '下村陽子': ['下村阳子', 'Yoko Shimomura'],
  '塊魂シリーズ SOUND TEAM': ['块魂', 'Katamari'],
};
