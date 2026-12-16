import type {ThemeColors, ThemePack} from '../../shared/theme-pack.js';

function seed(name:string, colors:ThemeColors):ThemePack {
  return {format:'yorushika-palette',version:1,name,author:'Yorushika Player',license:'CC0-1.0',colors};
}

// 仅含本地六色样例。内置动态场景和解锁条件仍归设置管理。
export const seedPacks = [
  seed('潮汐手记', {bg:'#e8f2ef',surface:'#f8fcfa',text:'#173d42',muted:'#506e71',accent:'#246971',line:'#acc9c2'}),
  seed('深夜电台', {bg:'#191c32',surface:'#282b48',text:'#fff2db',muted:'#bbb7d6',accent:'#f9bd88',line:'#525473'}),
  seed('杏色信笺', {bg:'#f9ecdd',surface:'#fff9f2',text:'#452c2a',muted:'#815b54',accent:'#993e44',line:'#d7b8a2'}),
];
