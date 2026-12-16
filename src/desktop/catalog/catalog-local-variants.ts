import type {Release} from './catalog-data.js';

type LocalVariant = { spellings?: readonly string[]; translations?: readonly string[]; editionNames?: readonly string[] };
const debutTrackVariants: Readonly<Record<string, LocalVariant>> = {
 '8/31': {spellings:['8I31']},
 '7/13': {spellings:['7I13']},
 '5/6': {spellings:['5I6']},
 '4/10': {spellings:['4I10']},
 '詩書きとコーヒー': {translations:['作诗和饮咖啡']},
 '五月は花緑青の窓辺から': {translations:['五月始于花绿青的窗边']},
 '踊ろうぜ': {translations:['来一起跳舞吧']},
 'パレード': {translations:['盛装游行']},
 'エルマ': {editionNames:['エルマ (Elma)']},
 '六月は雨上がりの街を書く': {translations:['六月写下雨后的街道']},
};
const elmaTrackCaptions: Readonly<Record<string, LocalVariant>> = {
 'エイミー': {translations:['Eimy']},
 '夕凪、某、花惑い': {translations:['傍晚风平浪静、某处、烟火']},
 '海底、月明かり': {translations:['海底，月光']},
};
const plagiarismBomber = {editionNames:['爆弾魔 (Re-Recording)','Bomber (Re-Recording)']};

export function catalogLocalVariant(release: Release, track: string): LocalVariant | undefined {
 if (release.category !== 'band') return undefined;
 // Local provider spellings/parenthetical captions on the verified debut tracks.
 // https://yorushika.com/discography/detail/6/
 if (release.id === '6' && release.date === '2019-04-10' && release.name === 'だから僕は音楽を辞めた')
  return Object.hasOwn(debutTrackVariants,track) ? debutTrackVariants[track] : undefined;
 if (release.id === '2' && release.date === '2019-08-28' && release.name === 'エルマ')
  return Object.hasOwn(elmaTrackCaptions,track) ? elmaTrackCaptions[track] : undefined;
 // Keep the original 2018 version and the explicit 2020 re-recording distinct.
 // https://yorushika.com/news/detail/11192
 if (release.id === '15' && release.date === '2020-07-29' && release.name === '盗作' && track === '爆弾魔') return plagiarismBomber;
 return undefined;
}