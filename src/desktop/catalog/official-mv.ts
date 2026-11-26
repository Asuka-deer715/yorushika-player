// Confirmed in Yorushika official MOVIE / announcement pages; absent entries are unverified.
const known=new Set(['だから僕は音楽を辞めた','ただ君に晴れ','雨とカプチーノ','パレード','藍二乗','雲と幽霊','ヒッチコック','準透明少年','春泥棒','風を食む','盗作','ブレーメン','月に吠える','又三郎','ノーチラス','夜行','春ひさぎ','太陽','心に穴が空いた']);
export function hasVerifiedOfficialVideo(track:string){return known.has(track);}
