import {t} from '../localization/i18n.js';
import {applyLyricFonts} from '../lyrics/lyric-font-settings.js';

export function createThemePreview(){
 const preview=document.createElement('div');preview.className='setup-player-preview';preview.setAttribute('aria-label',t('配色预览'));
 const header=document.createElement('div');header.className='setup-preview-header';header.textContent='Yorushika';
 const content=document.createElement('div');content.className='setup-preview-content';const artwork=document.createElement('div');artwork.className='setup-preview-art';const mark=document.createElement('img');mark.src='../renderer/yorushika-official-mark.svg';mark.alt='';artwork.append(mark);const words=document.createElement('div');const title=document.createElement('strong');title.textContent=t('正在播放');const text=document.createElement('small');text.textContent=t('你的音乐与歌词');words.append(title,text);content.append(artwork,words);
 const bar=document.createElement('div');bar.className='setup-preview-bar';const track=document.createElement('span');bar.append(track);preview.append(header,content,bar);return preview;
}

export function createLyricPreview(){
 const wrapper=document.createElement('section');wrapper.className='setup-lyric-options';const title=document.createElement('h2');title.textContent=t('歌词字号与预览');wrapper.append(title);
 const preview=document.createElement('div');preview.className='setup-lyric-preview';preview.setAttribute('aria-label',t('歌词预览'));
 for(const [key,text] of [['original','音楽と、ここから。'],['translation','从这里，和音乐一起。'],['romaji','ongaku to, koko kara.']] as const){const line=document.createElement('p');line.className='setup-lyric-'+key;line.textContent=text;preview.append(line);}
 const sync=()=>{preview.querySelector<HTMLElement>('.setup-lyric-translation')!.hidden=localStorage.getItem('lyrics-translation')!=='true';preview.querySelector<HTMLElement>('.setup-lyric-romaji')!.hidden=localStorage.getItem('lyrics-romaji')!=='true';};sync();wrapper.append(preview);
 const controls=document.createElement('div');controls.className='setup-lyric-sizes';
 for(const [key,label,base] of [['original','原文字号',22],['translation','翻译字号',18],['romaji','罗马音字号',18]] as const){const row=document.createElement('label');row.className='setup-lyric-size';const name=document.createElement('span');name.textContent=t(label);const input=document.createElement('input');input.type='range';input.min='12';input.max='48';input.step='1';input.setAttribute('aria-label',t(label));const saved=Number(localStorage.getItem('lyric-font-'+key));input.value=String(saved>=12&&saved<=48?saved:base);const output=document.createElement('output');output.textContent=input.value+' px';input.oninput=()=>{localStorage.setItem('lyric-font-'+key,input.value);output.textContent=input.value+' px';applyLyricFonts();};row.append(name,input,output);controls.append(row);}
 wrapper.append(controls);return {element:wrapper,sync};
}
