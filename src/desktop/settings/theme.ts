import {recordThemeChange} from '../shell/theme-hint.js';
import {is451ThemeUnlocked} from '../story/story-unlock.js';
import {contrast,fields,luminance,validPack,samePack,type ThemePack,type ThemeColors} from '../../shared/theme-pack.js';
import rainData from '../theme-hub/rain-city.yoru-theme.json' with {type:'json'};
export {contrast,fields,luminance};
export interface Palette extends ThemeColors {id:string; name:string; pack?:ThemePack}
// 旧设置仅保留本机别名 rain；外部包永远不能指定本机 ID。
if (!validPack(rainData) || rainData.version!==2) throw Error('invalid bundled rain manifest');
const rainPreset:Palette={id:'rain',name:rainData.name,...rainData.colors,pack:rainData};
export const presets:Palette[]=[
 {id:'paper',name:'暖白 · Paper',bg:'#f5f5f1',surface:'#ffffff',text:'#202c35',muted:'#65717b',accent:'#356d8b',line:'#dedfd9'},
 {id:'charcoal',name:'柔黑 · Charcoal',bg:'#1c1d20',surface:'#26282c',text:'#eeeae3',muted:'#b1b0ad',accent:'#c9b18b',line:'#45474c'},
 rainPreset,
 {id:'haru-hisagi',name:'春泥棒 · 春日樱色',bg:'#e9ded8',surface:'#d8c5c2',text:'#302d34',muted:'#5f5558',accent:'#873b53',line:'#a8908d'},
 {id:'blue-hour',name:'蓝调夜色 · Blue Hour',bg:'#192630',surface:'#233540',text:'#e5eceb',muted:'#a8bbc3',accent:'#97c8cf',line:'#405760'},
 {id:'makeinu',name:'負け犬にアンコールはいらない',bg:'#f2ece2',surface:'#e8dfd1',text:'#231c17',muted:'#6e6054',accent:'#a66336',line:'#d6c8b6'},
 {id:'manuscript',name:'原稿墨流 · 手书文字流',bg:'#dfd7d2',surface:'#ebe4e0',text:'#24272c',muted:'#665c5d',accent:'#8e4c5c',line:'#b7a8a4'},
 {id:'tsuki',name:'月を歩いている',bg:'#0e1d42',surface:'#152857',text:'#f4ecd4',muted:'#9ab2db',accent:'#f3e4a2',line:'#25407d'},
 // Stable ID keeps playback layout and settings. Cool ink substrate, warm
 // paper and luminous vermilion adapt the Tousaku wash signature for UI use.
 {id:'toubou',name:'盗作',bg:'#101023',surface:'#1b1b38',text:'#f6f1ed',muted:'#b5b5d5',accent:'#ff526e',line:'#404065'},
 {id:'451',name:'451 · 紙が燃える温度',bg:'#120e0f',surface:'#1d1618',text:'#ece7df',muted:'#a39390',accent:'#e64a4f',line:'#3b2b2e'}
];
export function validPalette(value:unknown):value is Palette {if(!value||typeof value!=='object')return false;const p=value as Palette;return typeof p.id==='string'&&typeof p.name==='string'&&p.name.length>0&&p.name.length<=40&&fields.every(key=>typeof p[key]==='string'&&/^#[0-9a-f]{6}$/i.test(p[key]));}
export class ThemeManager {
 custom:Palette[]=[];
 current=presets[0];
 constructor(private native:(background:string,foreground:string)=>Promise<void>){
  try{const saved=JSON.parse(localStorage.getItem('desktop-themes')??'[]');if(Array.isArray(saved))this.custom=saved.filter(validPalette).filter(p=>p.id.startsWith('custom-') && (!p.pack || validPack(p.pack)));}catch{localStorage.removeItem('desktop-themes');}
  const selected=localStorage.getItem('desktop-theme');
  this.current=this.all.find(p=>p.id===selected)??presets[0];this.apply(this.current);
 }
 get all(){return [...presets,...this.custom];}
 get previous(){
  const id=localStorage.getItem('desktop-previous-theme');
  return this.all.find(p=>p.id===id && p.id!==this.current.id && (p.id!=='451'||is451ThemeUnlocked()));
 }
 findPack(pack:ThemePack){
  return this.custom.find(p=>validPack(p.pack) && samePack(p.pack,pack));
 }
 install(pack:ThemePack){
  if(!validPack(pack))throw Error('palette');
  const installed=this.findPack(pack);
  if(installed)return installed;
  if(this.custom.filter(p=>p.pack).length>=64)throw Error('limit');
  const p:Palette={id:'custom-'+crypto.randomUUID(),name:pack.name,...pack.colors,pack};
  const next=[...this.custom,p];
  localStorage.setItem('desktop-themes',JSON.stringify(next));
  this.custom=next;
  return p;
 }
 get rain(){
  const pack=this.current.pack;
  return validPack(pack) && pack.version===2 ? pack.playback.params : undefined;
 }
 private paint(p:Palette){
  const root=document.documentElement;
  const pack=p.pack;
  if(validPack(pack) && pack.version===2) {
   root.dataset.rainCity='1';
   root.style.setProperty('--rain-sky',pack.playback.params.sky.slice(1).match(/../g)!.map(v=>parseInt(v,16)).join(','));
  } else {
   delete root.dataset.rainCity;
   root.style.removeProperty?.('--rain-sky');
  }
  for(const key of fields)root.style.setProperty('--'+key,p[key]);const base=p.bg.slice(1).match(/../g)!.map(v=>parseInt(v,16));const surface=p.surface.slice(1).match(/../g)!.map(v=>parseInt(v,16));for(let level=1;level<=3;level++){const color=base.map((v,i)=>Math.max(0,Math.min(255,v+Math.sign(surface[i]-v)*Math.min(Math.abs(surface[i]-v),level*5))));root.style.setProperty('--layer-'+level,'#'+color.map(v=>v.toString(16).padStart(2,'0')).join(''));}const dark=luminance(p.bg)<.3;root.style.colorScheme=dark?'dark':'light';root.dataset.theme=p.id;root.style.setProperty('--mark-filter',dark?'none':'brightness(.35)');root.style.setProperty('--on-accent',contrast(p.accent,'#ffffff')>=contrast(p.accent,'#17242c')?'#ffffff':'#17242c');}
 preview(pack:ThemePack|null){
  if(pack && !validPack(pack))throw Error('palette');
  this.paint(pack?{...pack.colors,name:pack.name,id:'custom-preview',pack}:this.current);
 }
 apply(p:Palette){
  if(p.id==='451'&&!is451ThemeUnlocked())p=presets[0];
  if(p.id!==this.current.id){
   localStorage.setItem('desktop-previous-theme',this.current.id);
   recordThemeChange(localStorage);
  }
  localStorage.setItem('desktop-theme',p.id);
  this.current=p;
  this.paint(p);
  void this.native(p.bg,p.text).catch(error=>console.error('窗口配色同步失败',error));
 }
 save(p:Palette){if(!validPalette(p))throw new Error('请填写名称和有效的六位颜色值');const index=this.custom.findIndex(row=>row.id===p.id);if(index<0)this.custom.push(p);else this.custom[index]=p;this.persist();this.apply(p);}
 remove(id:string){this.custom=this.custom.filter(p=>p.id!==id);this.persist();if(this.current.id===id)this.apply(presets[0]);}
 private persist(){localStorage.setItem('desktop-themes',JSON.stringify(this.custom));}
}
