import { t, formatText, localizeLyricTranslation } from '../localization/i18n.js';
import { lookUpLyricWord } from './lyric-dictionary.js';
import { shortDictionarySelection, readChineseWiktionary } from './wiktionary-lookup.js';

export async function showLyricWord(box: HTMLElement, query: string, close: () => void, place: () => void, partialLine = false) {
  box.classList.add('lyric-word-card');
  box.setAttribute('aria-label',t('本机日语词典'));
  const header=document.createElement('div'), term=document.createElement('strong');
  term.textContent=query;
  const dismiss=document.createElement('button');
  dismiss.type='button';dismiss.textContent='×';dismiss.title=t('关闭查词');
  dismiss.setAttribute('aria-label',dismiss.title);dismiss.onclick=close;
  header.append(term,dismiss);
  const section=document.createElement('div');
  section.className='lyric-word-meanings';
  section.tabIndex=0;section.setAttribute('role','region');section.setAttribute('aria-label',t('词义和读音'));
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent=t('正在查词…');
  section.append(status);
  const source=document.createElement('small');
  source.className='lyric-word-source';source.textContent=t('词典：Tomoshi / JMdict · CC BY-SA 4.0');
  box.replaceChildren(header,section,source);
  place();
  function offerOnline() {
    const word=shortDictionarySelection(query,partialLine), api=window.onlineLyricDictionary;
    if(!word || !api){
      if(!word){
        const hint=document.createElement('p');
        hint.textContent=t('联网查词请只选 1–16 字的单个日语词，不要选整行。');
        section.append(hint);
      }
      return;
    }
    const controls=document.createElement('div'), find=document.createElement('button'), info=document.createElement('p');
    controls.className='lyric-word-online';
    find.type='button';find.textContent=t('联网查词');
    info.setAttribute('role','status');
    info.textContent=t('点击后只将所选短词发送给中文维基词典。');
    controls.append(find,info);
    section.append(controls);
    const showSource=(revision:number)=>{
      source.textContent=t('中文维基词典贡献者 · CC BY-SA 4.0（节选）');
      const original=document.createElement('button');
      original.type='button';original.textContent=t('打开来源');
      original.onclick=()=>{void api.openSource(revision).catch(()=>{});};
      source.append(' ',original);
    };
    find.onclick=async()=>{
      find.disabled=true;
      info.textContent=t('正在查询中文维基词典…');
      try {
        const result=await api.lookUp(word);
        if(!box.isConnected)return;
        if(result.status!=='ok'){
          const message=result.status==='missing'?'中文维基词典没有这个词条。':result.status==='timeout'?
            '联网查词超时，请重试。':result.status==='busy'?'已有一个查询在进行，请稍后重试。':
            result.status==='invalid'?'请选择单个日语词。':'暂时无法联网查词，请检查网络后重试。';
          info.textContent=t(message);
          return;
        }
        const {readings,meanings}=readChineseWiktionary(result.html);
        if(!meanings.length){
          info.textContent=t('中文维基词典没有可显示的日语释义。');
          showSource(result.revision);
          return;
        }
        const article=document.createElement('article'), reading=document.createElement('strong');
        reading.textContent=readings.length?readings.join('／'):t('来源未注明读音');
        const list=document.createElement('ol');
        for(const meaning of meanings){
          const li=document.createElement('li'); li.textContent=localizeLyricTranslation(meaning);list.append(li);
        }
        article.append(reading,list);
        section.replaceChildren(article);
        showSource(result.revision);
      } catch {
        if(box.isConnected)info.textContent=t('暂时无法联网查词，请检查网络后重试。');
      } finally {
        if(box.isConnected){ find.disabled=false; place(); }
      }
    };
  }
  try {
    const entries=await lookUpLyricWord(query);
    if(!box.isConnected)return;
    if(!entries.length){
      status.textContent=t('本机词典未收录。');
    } else {
      const fragment=document.createDocumentFragment();
      for(const entry of entries){
        const article=document.createElement('article'), reading=document.createElement('strong');
        reading.textContent=entry.readings.join('／');
        article.append(reading);
        if(entry.old || entry.dictionaryForm) {
          const note=document.createElement('small');
          note.textContent=entry.old?t('旧用法'):formatText('原形：{1}（{2}）',entry.headword,entry.dictionaryForm);
          article.append(note);
        }
        const list=document.createElement('ol');
        if(entry.english){const label=document.createElement('small');label.textContent=t('英文释义');article.append(label);}
        for(const meaning of entry.meanings) {
          const li=document.createElement('li');
          li.textContent=entry.english?meaning:localizeLyricTranslation(meaning);
          list.append(li);
        }
        article.append(list);fragment.append(article);
      }
      section.replaceChildren(fragment);
    }
    if(!entries.length||entries.every(entry=>entry.english)) offerOnline();
    place();
  } catch {
    if(box.isConnected){status.textContent=t('本机词典读取失败；可重开播放器再试。');place();}
  }
}
