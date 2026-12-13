import {t} from '../localization/i18n.js';
export function mountLyricSettingsPreview(host:HTMLElement):void{
 const section=document.createElement('section');section.className='lyric-settings-preview';section.setAttribute('aria-label',t('歌词效果预览'));
 const label=document.createElement('small');label.textContent=t('歌词预览');const sample=document.createElement('div');sample.className='lyric-settings-preview-lines';
 for(const [kind,text] of [['original','風がそっと吹いている'],['translation',t('风轻轻吹过')],['romaji','Kaze ga sotto fuite iru']] as const){const line=document.createElement('p');line.className='lyric-preview-'+kind;line.textContent=text;sample.append(line);}section.append(label,sample);host.append(section);
}
