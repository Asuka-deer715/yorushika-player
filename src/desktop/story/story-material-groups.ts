import {removeTrackNumber,displayMediaName} from '../../shared/media-name.js';
import {sameSongTitle} from '../../shared/song-aliases.js';
export type StoryGroup='august31'|'march14'|'ainijou';
export type StoryMaterial={src:string;label:string;alt:string;title:string;description:string;long?:boolean};
export const storyGroups:Record<StoryGroup,{date:string;materials:StoryMaterial[]}>= {
 august31:{date:'8 / 31',materials:[
  {src:'assets/story-local/photograph.jpg',label:'旅途照片',alt:'石墙旁的长椅与林荫小路',title:'一张旅途照片',description:'斯德哥尔摩 · 老城'},
  {src:'assets/story-local/august-31.jpg',label:'文字卡',alt:'8月31日文字卡',title:'「无题」',description:'鹅卵石街道上的熙攘人群'},
  {src:'assets/story-local/august-31-letter.jpg',label:'手记',alt:'8月31日手记原图',title:'8 月 31 日的手记',description:'旅途中留下的诗歌、照片与心事。',long:true}]},
 march14:{date:'3 / 14',materials:[
  {src:'assets/story-local/to-elma.jpg',label:'致 Elma',alt:'致 Elma 的标题卡',title:'致 Elma',description:'写给 Elma 的信'},
  {src:'assets/story-local/march-14-letter.jpg',label:'手记',alt:'3月14日手记原图',title:'3 月 14 日的手记',description:'《だから僕は音楽を辞めた》的书信资料。',long:true},
  {src:'assets/story-local/church.jpg',label:'教堂照片',alt:'草地旁的教堂照片',title:'旅途中的教堂',description:'与 3 月 14 日书信一同保存的照片。'}]},
 ainijou:{date:'3 / 21',materials:[
  {src:'assets/story-local/ainijou-sunset.jpg',label:'旅途照片',alt:'夕阳下的街道与屋顶',title:'夕阳下的旅途',description:'《藍二乗》相关资料'},
  {src:'assets/story-local/ainijou-letter.jpg',label:'歌词手稿',alt:'藍二乗 3月21日歌词手稿',title:'藍二乗',description:'3 月 21 日的歌词手稿',long:true}]}

};
export function groupForSong(name:string):StoryGroup|null{
 const clean=removeTrackNumber(displayMediaName(name)).replace(/\.[a-z0-9]{2,5}$/i,'').trim();
 const title=clean.replace(/^(?:ヨルシカ|yorushika|夜鹿)\s*[-–—:：]\s*/iu,'').trim();
 if(sameSongTitle(title,'8/31'))return 'august31';
 if(['藍二乗','蓝二乘','藍二乘','蓝二乗','藍二乗'].some(value=>sameSongTitle(title,value)))return 'ainijou';
 return null;
}
