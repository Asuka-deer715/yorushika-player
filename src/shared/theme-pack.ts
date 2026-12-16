/** v1 仅六色；v2 只允许调用播放器自带的雨城模板，不解释远程代码或资源路径。 */
export const fields = ['bg','surface','text','muted','accent','line'] as const;
export type ThemeColors = Record<typeof fields[number], string>;
export const licenses = ['personal', 'CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0'] as const;
interface PackInfo {
  name:string;
  author:string;
  license:typeof licenses[number];
  colors:ThemeColors;
}
export interface PalettePack extends PackInfo { format:'yorushika-palette'; version:1 }
export interface RainParams {
  drops:number; sky:string; far:string; near:string;
  rainSpeed:number; farSpeed:number; nearSpeed:number;
}
export interface RainPack extends PackInfo {
  format:'yorushika-theme';
  version:2;
  id:string;
  revision:number;
  requires:{desktopThemeApi:2};
  playback:{template:'rain-city@1';params:RainParams};
}
export type ThemePack=PalettePack|RainPack;
export const maxPackBytes = 8192;
export interface ThemeCatalog {
  version:1;
  revision:number;
  themes:ThemePack[];
}
export interface HubResult {
  source:'disabled'|'network'|'cache'|'offline';
  catalog:ThemeCatalog|null;
}
export interface ThemeHubApi {
  list():Promise<HubResult>;
  exportPack(pack:ThemePack):Promise<boolean>;
  exportTimingPack(pack:import('./lyric-timing-pack.js').TimingPack):Promise<boolean>;
}
declare global {interface Window {themeHub:ThemeHubApi}}

export function luminance(hex:string) {
  const c=hex.slice(1).match(/../g)!.map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return c[0]*.2126+c[1]*.7152+c[2]*.0722;
}
export function contrast(a:string,b:string) {
  const x=luminance(a), y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

function exact(input:unknown, keys:readonly string[]):input is Record<string,unknown> {
  return !!input && typeof input==='object' && !Array.isArray(input)
    && Object.keys(input).length===keys.length && keys.every(k=>Object.hasOwn(input,k));
}
function label(s:unknown):s is string {
  return typeof s==='string' && s.length>0 && s.length<=40 && s===s.trim()
    && /^[\p{L}\p{M}\p{N} ·・ー（）()_—-]+$/u.test(s) && /[\p{L}\p{N}]/u.test(s);
}

export function packProblem(input:unknown):string|null {
  const v2=typeof input==='object' && input!==null && 'version' in input && input.version===2;
  const keys=['format','version','name','author','license','colors'];
  if(v2)keys.push('id','revision','requires','playback');
  if (!exact(input,keys)) return 'fields';
  if (v2) {
    if (input.format!=='yorushika-theme') return 'version';
    if (typeof input.id!=='string' || input.id.length>64 || !/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(input.id)) return 'id';
    if (typeof input.revision!=='number' || !Number.isSafeInteger(input.revision) || input.revision<1) return 'revision';
    if (!exact(input.requires,['desktopThemeApi']) || input.requires.desktopThemeApi!==2) return 'requires';
    const scene=input.playback;
    if (!exact(scene,['template','params']) || scene.template!=='rain-city@1') return 'template';
    const p=scene.params;
    if (!exact(p,['drops','sky','far','near','rainSpeed','farSpeed','nearSpeed'])) return 'params';
    for (const key of ['sky','far','near']) {
      const value=p[key];
      if (typeof value!=='string' || !/^#[0-9a-f]{6}$/i.test(value)) return 'params.'+key;
    }
    const range=(v:unknown,min:number,max:number)=>typeof v==='number' && Number.isInteger(v) && v>=min && v<=max;
    if(!range(p.drops,20,800))return 'params.drops';
    if(!range(p.rainSpeed,40,320))return 'params.rainSpeed';
    if(!range(p.farSpeed,0,12))return 'params.farSpeed';
    if(!range(p.nearSpeed,0,24))return 'params.nearSpeed';
  } else if (input.format!=='yorushika-palette' || input.version!==1) return 'version';
  if (!label(input.name)) return 'name';
  if (!label(input.author)) return 'author';
  if (!licenses.some(key=>key===input.license)) return 'license';
  const colors=input.colors;
  if (!exact(colors,fields)) return 'colors';
  for (const key of fields) {
    const value=colors[key];
    if (typeof value!=='string' || !/^#[0-9a-f]{6}$/i.test(value)) return 'colors.'+key;
  }
  const c=colors as ThemeColors;
  for (const bg of ['bg','surface'] as const) {
    for (const fg of ['text','muted','accent'] as const) {
      if (contrast(c[bg],c[fg])<(fg==='text'?4.5:3)) return fg+' / '+bg;
    }
  }
  if (v2 && contrast(c.text,(input.playback as RainPack['playback']).params.sky)<4.5) return 'text / sky';
  return null;
}

export function samePack(a:ThemePack,b:ThemePack):boolean {
  if(a.name!==b.name || a.author!==b.author || a.license!==b.license
    || !fields.every(k=>a.colors[k]===b.colors[k]))return false;
  if(a.version===1 || b.version===1)return a.version===b.version;
  const keys=Object.keys(a.playback.params) as (keyof RainParams)[];
  return a.id===b.id && a.revision===b.revision && a.playback.template===b.playback.template
    && keys.every(key=>a.playback.params[key]===b.playback.params[key]);
}

export function validPack(input:unknown):input is ThemePack {
  return packProblem(input)===null;
}

export function validCatalog(input:unknown):input is ThemeCatalog {
  if (!exact(input,['version','revision','themes']) || input.version!==1 || typeof input.revision!=='number'
    || !Number.isSafeInteger(input.revision) || input.revision<1 || !Array.isArray(input.themes)
    || input.themes.length>100 || !input.themes.every(pack=>validPack(pack) && pack.version===1 && pack.license!=='personal')) return false;
  return new Set(input.themes.map(p=>p.author+'\n'+p.name)).size===input.themes.length;
}

export function decodePack(text:string):ThemePack {
  if (new TextEncoder().encode(text).length>maxPackBytes) throw Error('size');
  const input:unknown=JSON.parse(text);
  if (!validPack(input)) throw Error(packProblem(input)??'palette');
  return input;
}
