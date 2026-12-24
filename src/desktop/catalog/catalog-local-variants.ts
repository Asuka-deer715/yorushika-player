import type {Release} from './catalog-data.js';
import {verifiedEnglishRecordingNames} from '../../shared/verified-english-titles.js';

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
 // Apple Music's two storefronts publish the same explicit rerecording song IDs.
 // Preserve the version suffix and restrict the labels to these two releases.
 if((release.id==='70'&&release.name==='二人称'&&release.date==='2026-03-04')||
    (release.id==='30'&&release.name==='幻燈'&&release.date==='2023-04-05')){
  const editionNames=verifiedEnglishRecordingNames[release.id]?.[track];
  if(editionNames)return {editionNames};
 }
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