import {loadPlaybackLyrics} from './playback-lyrics.js';
import {HorizontalLyricSearch} from './horizontal-lyric-search.js';
import {LocalKana} from './local-kana.js';
import {renderPlaybackFurigana} from './playback-furigana.js';
import {openTimingCalibration} from './timing-calibration.js';
import {calibratedTimes} from './timing-session.js';
import {timingText} from '../../shared/lyric-timing-pack.js';
import {adjustLineOffset,applyLineOffsets,readLineOffsets} from './lyric-line-offsets.js';
import {isLinkedLyricsOptInCategory,writeVideoLinkedLyricsPreference} from './video-lyrics-preference.js';
import {displayLyricTracks} from '../../shared/instrumental-lyrics.js';
import {LyricScroll} from './lyric-scroll.js';
import {playbackLyricRows} from './lyric-row-alignment.js';
import {bookmarks,toggleBookmark} from './bookmarks.js';
import {localizeLyricTranslation,t} from '../localization/i18n.js';
import {formatLyricsLrc, type CollectionApi, type Lyrics, type LyricLanguage } from '../../shared/collection.js';
import type { MediaRecord, VideoCategory } from '../../shared/library.js';
import { onlineSessionRecord } from '../playback/playback-session.js';
export class LyricsDisplay {
 private generation=0;
 private readonly localKana=new LocalKana();
 private timedRows=new WeakMap<HTMLElement,{glyphs:HTMLElement[];times:number[]}>();
 private highlighted?:HTMLElement;
 private scrolling=new LyricScroll(()=>this.followCurrent());
 private lyricSearch=new HorizontalLyricSearch(()=>{
  const viewport=this.host?.querySelector<HTMLElement>('.reading-lyrics');
  if(!viewport?.isConnected)return;
  this.scrolling.reset();
  this.scrolling.bind(viewport);
  this.followCurrent(true);
 });
 private mediaId=""; private mediaTitle=""; private fallbackAudioId:string|undefined; private isVideo=false; private videoCategory:VideoCategory|undefined;
 // 保留 MV 当前身份用于收藏状态，另存音频来源供重启后独立恢复。
 private bookmarkAudioId:string|undefined;
 private linkedLyricsEnabled=true; private usingVideoOwnLyrics=false;
 private data:Lyrics={offset:0,tracks:{original:[],translation:[],romaji:[]}};
 private rawTracks:Lyrics['tracks']={original:[],translation:[],romaji:[]};
 private host:HTMLElement|null=null;
 private active:number|null=null;
 private visible=true;
 private adjustMode=false;
 private time=0;
 /** 供全幅「原稿墨流」等沉浸场景读取当前已加载的同步歌词数据。 */
 get currentLyrics():Lyrics{return this.data;}
 /** A scene mounted on track change must not consume the previous track's lyrics. */
 lyricsFor(id:string):Lyrics|undefined{return this.mediaId===id?this.data:undefined;}
 private buildDisplayTracks(id:string,raw:Lyrics['tracks']):Lyrics['tracks']{
  const shifted=applyLineOffsets(id,raw);
  return {...shifted,translation:shifted.translation.map(line=>({...line,text:localizeLyricTranslation(line.text)}))};
 }
 constructor(private api:CollectionApi,private seek:(time:number)=>void,private onOpenCard?:(data:Lyrics,currentTime:number)=>void,
   private currentAudio?:()=>MediaRecord|null){
  window.addEventListener('lyric-calibration-changed',()=>{if(this.host?.isConnected)this.render(true);});
 }
 async mount(host:HTMLElement,id:string,fallbackId?:string,findLinkedAudio=false,title="",videoCategory?:VideoCategory){
  const changedTrack=this.mediaId!==id;
  if(changedTrack){this.rawTracks={original:[],translation:[],romaji:[]};this.data={offset:0,tracks:{original:[],translation:[],romaji:[]}};}
  this.lyricSearch.reset();this.scrolling.reset();this.mediaId=id;this.mediaTitle=title;this.fallbackAudioId=fallbackId;this.isVideo=findLinkedAudio||id.startsWith('netease-mv:');this.videoCategory=videoCategory;this.bookmarkAudioId=undefined;this.linkedLyricsEnabled=true;this.usingVideoOwnLyrics=false;
  this.host=host;this.active=null;const generation=++this.generation;host.textContent=t('正在读取歌词…');
  // 切歌先广播空数据，已自动重开的长卷不能沿用上一首歌词等待网络。
  if(changedTrack)window.dispatchEvent(new CustomEvent('playback-lyrics-ready',{detail:{id,lyrics:this.data}}));
  try{
   const result=await loadPlaybackLyrics(this.api,id,title,fallbackId,this.isVideo,undefined,this.isVideo?{videoCategory}:undefined);
   if(generation!==this.generation)return;
   this.bookmarkAudioId=result.audioId;this.linkedLyricsEnabled=result.linkedLyricsEnabled;this.usingVideoOwnLyrics=result.usingVideoOwnLyrics;this.rawTracks=displayLyricTracks(result.lyrics.tracks);this.data={...result.lyrics,tracks:this.buildDisplayTracks(id,this.rawTracks)};this.render();
   window.dispatchEvent(new CustomEvent('playback-lyrics-ready',{detail:{id,lyrics:this.data}}));
  }catch{if(generation===this.generation)host.textContent=t('歌词读取失败，请在设置中重试。');}
 }

 private render(preservePosition=false){
  const host=this.host!;
  const searchFocused=this.lyricSearch.focused;
  const previous=preservePosition?host.querySelector<HTMLElement>('.reading-lyrics'):null;
  const oldScroll=previous?.scrollTop??0;
  const anchor=previous&&!previous.hidden?[...previous.querySelectorAll<HTMLElement>('.lyric-group')].find(row=>row.getBoundingClientRect().bottom>previous.getBoundingClientRect().top):undefined;
  const anchorTime=anchor?.dataset.time;
  const anchorTop=anchor&&previous?anchor.getBoundingClientRect().top-previous.getBoundingClientRect().top:0;
  host.replaceChildren();
  const optInVideo=this.isVideo&&isLinkedLyricsOptInCategory(this.videoCategory);
  if(optInVideo){
   const bar=document.createElement('div');bar.className='linked-lyrics-bar';
   const linkedToggle=document.createElement('button');linkedToggle.type='button';linkedToggle.className='linked-lyrics-toggle';
   linkedToggle.textContent=t('关联歌曲歌词');
   linkedToggle.setAttribute('aria-pressed',String(this.linkedLyricsEnabled));
   linkedToggle.disabled=!this.bookmarkAudioId;
   linkedToggle.onclick=()=>{
    const next=!this.linkedLyricsEnabled;
    writeVideoLinkedLyricsPreference(this.mediaId,next);
    void this.mount(host,this.mediaId,this.fallbackAudioId,this.isVideo,this.mediaTitle,this.videoCategory);
   };
   bar.append(linkedToggle);
   const note=document.createElement('small');note.className='linked-lyrics-note';
   note.textContent=this.usingVideoOwnLyrics
    ?t('优先显示视频自带歌词')
    :!this.bookmarkAudioId
      ?t('尚未关联歌曲')
      :this.linkedLyricsEnabled
        ?t('可用底部 ±0.5s 调偏移')
        :t('LIVE / 待分类默认关闭');
   bar.append(note);
   host.append(bar);
  }
  const viewport=document.createElement('div');viewport.className='lyrics reading-lyrics'+(this.adjustMode?' is-adjust-mode':'');viewport.hidden=!this.visible;viewport.setAttribute('aria-label',t('同步歌词'));this.scrolling.bind(viewport);
  const languages:LyricLanguage[]=['original'];for(const language of ['translation','romaji'] as const)if(localStorage.getItem('lyrics-'+language)==='true')languages.push(language);
  const rows=playbackLyricRows(this.data.tracks,languages);
  if(rows.some(row=>row.secondary)&&!document.querySelector('link[data-lyric-auxiliary-rows]')){
   const style=document.createElement('link');style.rel='stylesheet';style.href='lyrics/lyric-row-alignment.css';style.dataset.lyricAuxiliaryRows='';document.head.append(style);
  }
  this.localKana.bind(this.data.tracks.original);
  const showReadings=localStorage.getItem('lyrics-furigana')!=='false';
  let hasReadings=false;
  const renderText=(el:HTMLElement,language:LyricLanguage,value:string)=>{
   if(language!=='original'){el.textContent=value;return false;}
   const annotated=renderPlaybackFurigana(el,value,showReadings);
   if(annotated)hasReadings=true;
   // 注音标记占用原始字符下标；不能把这套下标套在去标记后的显示文字上。
   return annotated||el.textContent!==value;
  };
  const lineOffsets=readLineOffsets(this.mediaId,this.rawTracks);
  const nudgeLine=(baseTime:number,delta:number,reset=false)=>{
   adjustLineOffset(this.mediaId,baseTime,delta,reset,this.rawTracks);
   this.data={...this.data,tracks:this.buildDisplayTracks(this.mediaId,this.rawTracks)};
   this.render(true);
   window.dispatchEvent(new CustomEvent('playback-lyrics-ready',{detail:{id:this.mediaId,lyrics:this.data}}));
  };
  // 两种歌词入口都只保存同一首在线音频的署名。旧 MV 补查的歌词不能借用别的录音。
  const audio=this.currentAudio?.();
  const online=audio && audio.id===(this.bookmarkAudioId??this.mediaId) ? onlineSessionRecord(audio) : undefined;
  const bookmark={id:this.mediaId,title:this.mediaTitle,...(this.bookmarkAudioId?{audioId:this.bookmarkAudioId}:{}),...(online?{online}:{})};
  for(const row of rows){
   if(row.secondary){
    const context=document.createElement('div');context.className='lyric-secondary-entry';context.setAttribute('role','group');context.setAttribute('aria-label',t('未配对的辅助歌词'));context.title=t('未配对的辅助歌词');
    if(Number.isFinite(row.time)){
     const time=row.time;context.dataset.auxTime=String(time);
     const stamp=document.createElement('small');stamp.className='lyric-secondary-time';stamp.textContent=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0');stamp.setAttribute('aria-hidden','true');context.append(stamp);
    }
    for(const language of ['translation','romaji'] as const)for(const line of row.tracks[language]){
     const text=document.createElement('p');text.className='lyric-'+language;text.textContent=line.text;context.append(text);
    }
    viewport.append(context);continue;
   }
   const time=row.time;const group=document.createElement('div');group.className='lyric-group';group.dataset.time=String(time);group.tabIndex=0;group.setAttribute('role','button');group.setAttribute('aria-label',t('跳转到 ')+Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0'));const actual=Math.max(0,time+this.data.offset/1000);const stamp=document.createElement('span');stamp.className='lyric-timestamp';stamp.textContent=Math.floor(actual/60)+':'+String(Math.floor(actual%60)).padStart(2,'0');stamp.setAttribute('aria-hidden','true');group.append(stamp);group.title=t('跳转到 ')+stamp.textContent;const seek=()=>this.seek(actual);group.onclick=event=>{if(this.lyricSearch.allowRowClick(event))seek();};group.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();seek();}};for(const language of languages)for(const line of row.tracks[language]){const text=document.createElement('p');text.className='lyric-'+language;const formatted=renderText(text,language,line.text);
   const times=language==='original'&&!formatted?calibratedTimes(line):undefined;
   if(times){
    const glyphs=[...timingText(line.text)].map(ch=>{const span=document.createElement('span');span.textContent=ch;return span;});
    text.replaceChildren(...glyphs);this.timedRows.set(group,{glyphs,times});
   }
   if(language==='original'&&!formatted)this.localKana.decorate(text,line.text);
   group.append(text);}const original=row.tracks.original[0] as (Lyrics['tracks']['original'][number]&{baseTime?:number})|undefined;if(original){const favorite=document.createElement('button');favorite.className='lyric-bookmark';favorite.textContent='♡';favorite.title=t('收藏这句歌词');const item={...bookmark,time,text:original.text};const sync=()=>{const saved=bookmarks().some(b=>b.id===item.id&&b.time===item.time&&b.text===item.text);favorite.textContent=saved?'♥':'♡';favorite.setAttribute('aria-pressed',String(saved));};sync();favorite.onclick=event=>{event.stopPropagation();if(!bookmarks().some(b=>b.id===item.id&&b.time===item.time&&b.text===item.text))toggleBookmark(item);sync();};favorite.onkeydown=event=>event.stopPropagation();group.append(favorite);if(this.adjustMode){const base=original.baseTime??time;const curDelta=lineOffsets[base.toFixed(2)]??0;const nudge=document.createElement('span');nudge.className='lyric-line-nudge'+(curDelta!==0?' is-adjusted':'');const minus=document.createElement('button');minus.type='button';minus.textContent='−';minus.title=t('从本句起提前 0.5 秒');minus.setAttribute('aria-label',minus.title);minus.onclick=e=>{e.stopPropagation();nudgeLine(base,-0.5);};const value=document.createElement('button');value.type='button';value.className='lyric-line-nudge-val';value.textContent=(curDelta>0?'+':'')+curDelta.toFixed(1)+'s';value.title=t('从本句起的偏移（点击重置）');value.onclick=e=>{e.stopPropagation();if(curDelta!==0)nudgeLine(base,0,true);};const plus=document.createElement('button');plus.type='button';plus.textContent='+';plus.title=t('从本句起延后 0.5 秒');plus.setAttribute('aria-label',plus.title);plus.onclick=e=>{e.stopPropagation();nudgeLine(base,0.5);};nudge.append(minus,value,plus);nudge.onkeydown=e=>e.stopPropagation();group.append(nudge);}}viewport.append(group);}
  for(const language of languages){const plain=this.data.tracks[language].filter(line=>line.time===null);if(plain.length){const section=document.createElement('section');for(const line of plain){const text=document.createElement('p');text.className='lyric-'+language;const formatted=renderText(text,language,line.text);if(language==='original'&&!formatted)this.localKana.decorate(text,line.text);section.append(text);if(language==='original'){text.tabIndex=0;text.setAttribute('role','button');text.title=t('选择这句歌词');const select=()=>{section.querySelector('.lyric-bookmark-plain')?.remove();const favorite=document.createElement('button');favorite.className='lyric-bookmark-plain';favorite.textContent='♡';favorite.title=t('收藏这句歌词');const item={...bookmark,time:null,text:line.text};const sync=()=>{const saved=bookmarks().some(b=>b.id===item.id&&b.time===null&&b.text===item.text);favorite.textContent=saved?'♥':'♡';favorite.setAttribute('aria-pressed',String(saved));};favorite.onclick=()=>{if(!bookmarks().some(b=>b.id===item.id&&b.time===null&&b.text===item.text))toggleBookmark(item);sync();};sync();text.after(favorite);};text.onclick=select;text.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select();}};}}viewport.append(section);}}
  if(!viewport.childElementCount)viewport.textContent=optInVideo&&!this.linkedLyricsEnabled
   ?t('默认不叠加关联歌曲歌词；如需参考，可开启上方“关联歌曲歌词”。')
   :t('暂无歌词，可在设置中在线查找或导入。');
  host.append(viewport);const tools=document.createElement('div');tools.className='lyric-shortcuts';
  for(const [language,label,title] of [['translation','译','显示中文翻译'],['romaji','音','显示罗马音']] as const){const button=document.createElement('button');button.textContent=t(label);button.title=t(title);button.setAttribute('aria-label',t(title));button.setAttribute('aria-pressed',String(localStorage.getItem('lyrics-'+language)==='true'));button.disabled=!this.data.tracks[language].length;if(button.disabled)button.title=t('当前版本没有')+(language==='translation'?t('翻译'):t('罗马音'));button.onclick=()=>{localStorage.setItem('lyrics-'+language,String(localStorage.getItem('lyrics-'+language)!=='true'));this.render(true);};tools.append(button);}
  const toggle=document.createElement('button');toggle.textContent=t('词');toggle.title=t('显示或隐藏歌词');toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-pressed',String(this.visible));toggle.onclick=()=>{this.visible=!this.visible;viewport.hidden=!this.visible;if(!this.visible&&this.lyricSearch.active)this.lyricSearch.close();toggle.setAttribute('aria-pressed',String(this.visible));if(this.visible){this.active=null;this.update(this.time);}};tools.append(toggle);
  this.localKana.mount(tools,()=>this.render(true));
  // 搜索只进入原歌词区，不再打开弹窗或重复列出歌词。
  let searchOpener:HTMLElement|undefined, searchEntry:HTMLButtonElement|undefined;
  {
   const more=document.createElement('details');more.className='lyric-more-menu';
   const trigger=document.createElement('summary');trigger.textContent='⋯';trigger.title=t('更多歌词工具');trigger.setAttribute('aria-label',trigger.title);
   if(this.adjustMode)trigger.classList.add('is-active');
   const menu=document.createElement('div');menu.className='lyric-more-panel';
   const search=document.createElement('button');search.type='button';search.textContent=t('歌词搜索');
   search.disabled=!viewport.querySelector('.lyric-group, section > p');
   search.onclick=()=>{
    more.open=false;
    if(!this.visible)toggle.click();
    this.lyricSearch.toggle();
   };
   menu.append(search);
   searchOpener=trigger;searchEntry=search;
   if(hasReadings){
    const ruby=document.createElement('button');ruby.type='button';
    ruby.textContent=showReadings?t('隐藏歌词自带注音'):t('显示歌词自带注音');
    ruby.onclick=()=>{more.open=false;localStorage.setItem('lyrics-furigana',String(!showReadings));this.render(true);};
    menu.append(ruby);
   }
   if(this.onOpenCard){
    const shareCard=document.createElement('button');shareCard.type='button';shareCard.textContent=t('生成歌词卡片');
    shareCard.onclick=()=>{more.open=false;this.onOpenCard!(this.data,this.time);};
    menu.append(shareCard);
   }
   if(this.api.exportLyrics){
    const adjust=document.createElement('button');adjust.type='button';
    adjust.textContent=this.adjustMode?t('关闭单句调轴'):t('开启单句调轴');
    adjust.disabled=!this.data.tracks.original.length;
    adjust.onclick=()=>{more.open=false;this.adjustMode=!this.adjustMode;this.render(true);};
    const exp=document.createElement('button');exp.type='button';exp.textContent=t('导出微调 LRC');
    exp.disabled=!this.data.tracks.original.length;
    exp.onclick=()=>{more.open=false;const lrc=formatLyricsLrc(this.data,this.mediaTitle);if(!lrc.trim())return;void this.api.exportLyrics!(lrc,this.mediaTitle||'lyrics').catch(()=>{});};
    menu.append(adjust,exp);
   }
   if(!this.isVideo){
    const calibrate=document.createElement('button');calibrate.type='button';calibrate.textContent=t('歌词校准');
    calibrate.onclick=()=>{more.open=false;void openTimingCalibration();};
    menu.append(calibrate);
   }
   const lyricSettings=document.createElement('button');lyricSettings.type='button';lyricSettings.textContent=t('歌词设置');
   lyricSettings.onclick=()=>{more.open=false;window.dispatchEvent(new Event('open-lyrics-settings'));};
   menu.append(lyricSettings);
   more.append(trigger,menu);
   tools.append(more);
  }
  host.append(tools);
  if(preservePosition){
   viewport.style.scrollBehavior='auto';
   viewport.scrollTop=oldScroll;
   const newAnchor=[...viewport.querySelectorAll<HTMLElement>('.lyric-group')].find(row=>row.dataset.time===anchorTime);
   if(newAnchor&&!viewport.hidden)viewport.scrollTop+=newAnchor.getBoundingClientRect().top-viewport.getBoundingClientRect().top-anchorTop;
   viewport.style.removeProperty('scroll-behavior');
   const active=[...viewport.querySelectorAll<HTMLElement>('.lyric-group')].filter(row=>Number(row.dataset.time)<=this.time-this.data.offset/1000).at(-1);
   this.active=active?Number(active.dataset.time):null;
  }
  this.lyricSearch.bind(viewport,searchOpener,searchEntry,searchFocused);
  this.update(this.time,!preservePosition);
 }
 setOffset(offset:number){this.data.offset=offset;if(this.host?.isConnected)this.render(true);window.dispatchEvent(new CustomEvent('playback-lyrics-ready',{detail:{id:this.mediaId,lyrics:this.data}}));}
 update(time:number,instant=false){this.time=time;if(!this.host?.isConnected)return;const rows=[...this.host.querySelectorAll<HTMLElement>('.lyric-group')];const active=rows.filter(row=>Number(row.dataset.time)<=time-this.data.offset/1000).at(-1);for(const row of rows){row.classList.toggle('active',row===active);row.classList.toggle('played',!!active&&Number(row.dataset.time)<Number(active.dataset.time));}const timing=active?this.timedRows.get(active):undefined;
  const glyph=timing?.glyphs[timing.times.filter(sec=>sec<=time).length-1];
  if(this.highlighted!==glyph){
   if(this.highlighted)this.highlighted.style.textDecoration='';
   if(glyph)glyph.style.textDecoration='underline';
   this.highlighted=glyph;
  }
  const stamp=active?Number(active.dataset.time):null;if(active&&stamp!==this.active&&this.visible&&!this.scrolling.paused)this.followCurrent(instant);this.active=stamp;}
 private followCurrent(instant=false){if(!this.host?.isConnected||!this.visible||this.scrolling.paused||this.lyricSearch.active)return;const viewport=this.host.querySelector<HTMLElement>('.reading-lyrics');const active=this.host.querySelector<HTMLElement>('.lyric-group.active');if(!viewport||!active)return;const top=viewport.scrollTop+active.getBoundingClientRect().top-viewport.getBoundingClientRect().top-viewport.clientHeight/2+active.clientHeight/2;if(instant){viewport.style.scrollBehavior='auto';viewport.scrollTop=top;viewport.style.removeProperty('scroll-behavior');}else viewport.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
}
