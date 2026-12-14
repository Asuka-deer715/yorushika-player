import {songTranslations} from './song-translations.js';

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
 ['逃亡','逃亡者','Escape'],['春泥棒','春泥棒','春泥棒小偷','Spring Thief'],
 ['強盗と花束','强盗与花束','强盗和花束','The Robber and the Bouquet'],
 ['爆弾魔','爆弹魔','Bomber'],['花に亡霊','花之亡灵','花中的亡灵','Ghost in a Flower'],
 ['だから僕は音楽を辞めた','所以我放弃了音乐','所以我放弃音乐','That Is Why I Gave Up on Music'],
 ['雨とカプチーノ','雨与卡布奇诺','Rain and Cappuccino'],['ただ君に晴れ','只为你放晴'],
 ['夜行','夜行','Night Journey'],['盗作','盗作','Plagiarism'],['思想犯','思想犯','Thoughtcrime']
];
export const songKey=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
export function titleAliases(title:string){
 const key=songKey(title);const matches=[...groups,...Object.entries(songTranslations).map(([name,aliases])=>[name,...aliases])].filter(items=>items.some(item=>songKey(item)===key));
 const canonical=new Set(matches.map(items=>songKey(items[0])));if(canonical.size!==1)return [title];
 return matches.length?[...new Set(matches.flat())]:[title];
}
export function sameSongTitle(a:string,b:string){const target=songKey(b);return titleAliases(a).some(alias=>songKey(alias)===target);}
export function localizedSongName(name:string,language:'ja'|'en'|'zh'){
 const match=name.match(/^(?:(.{1,80}?\s+[-–—:]\s+))?(.+)$/u);if(!match)return name;
 const original=match[2];const candidates=titleAliases(original);if(candidates.length<2)return name;
 const japanese=candidates[0];const translated=language==='ja'?displayCatalogTitle(japanese):language==='en'?songTranslations[japanese]?.[0]??candidates.find(value=>/^[a-z\d\s,'!?&.:-]+$/i.test(value)):candidates.find(value=>value!==japanese&&/^[\p{Script=Han}\s]+$/u.test(value));
 return (match[1]??'')+(translated??displayCatalogTitle(original));
}
