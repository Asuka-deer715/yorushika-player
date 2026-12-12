import {removeTrackNumber,displayMediaName} from '../../shared/media-name.js';
import {sameSongTitle} from '../../shared/song-aliases.js';
export type StoryGroup='august31'|'march14'|'ainijou';
export type StoryMaterial={src:string;label:string;alt:string;title:string;description:string;long?:boolean};
export const storyGroups:Record<StoryGroup,{date:string;materials:StoryMaterial[]}>= {
 august31:{date:'8 / 31',materials:[]},
 march14:{date:'3 / 14',materials:[]},
 ainijou:{date:'3 / 21',materials:[]}

};
export function groupForSong(name:string):StoryGroup|null{
 const clean=removeTrackNumber(displayMediaName(name)).replace(/\.[a-z0-9]{2,5}$/i,'').trim();
 const title=clean.replace(/^(?:ヨルシカ|yorushika|夜鹿)\s*[-–—:：]\s*/iu,'').trim();
 if(sameSongTitle(title,'8/31'))return 'august31';
 if(['藍二乗','蓝二乘','藍二乘','蓝二乗','藍二乗'].some(value=>sameSongTitle(title,value)))return 'ainijou';
 return null;
}
