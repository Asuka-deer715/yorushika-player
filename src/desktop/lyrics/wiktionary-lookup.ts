type Reply =
  | {status:'ok';revision:number;html:string}
  | {status:'invalid'|'failed'|'timeout'|'missing'|'busy'};
declare global {
  interface Window {
    onlineLyricDictionary?: {
      lookUp(word:string):Promise<Reply>;
      openSource(revision:number):Promise<boolean>;
    };
  }
}

// Online opt-in intentionally rejects spaces and punctuation anywhere in the selection.
export function shortDictionarySelection(text:string, partialLine:boolean) {
  const term=text.normalize('NFKC');
  return partialLine&&/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]{1,16}$/u.test(term) ? term : null;
}

const kana=(text:string)=>{
  const clean=text.normalize('NFKC').replace(/\s+/gu,'').replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  return /^[ぁ-ゖー]{1,24}$/u.test(clean)?clean:'';
};
const senses=/^(?:名[詞词]|[動动][詞词]|形容[詞词]|形容[動动][詞词]|副[詞词]|代[詞词]|連体[詞词]|[连連][词詞]|助[詞词]|助[動动][詞词]|感[嘆叹][詞词]|[接前后後][辞辭][词詞]?|短[語语]|[釋释][義义]|定義|定义|[慣惯]用[語语]|熟[語语]|成[語语]|[數数][詞词]|[量词詞]{2})(?:\s*[\d一二三四五]+)?$/u;
function rubyReading(node:Node):string {
  if(node.nodeType===Node.TEXT_NODE)return node.textContent??'';
  if(node instanceof Element && node.matches('ruby'))return node.querySelector('rt')?.textContent??'';
  return [...node.childNodes].map(rubyReading).join('');
}

/** Never insert remote markup into the live document. HTML is decoded in an inert template and reduced to text. */
export function readChineseWiktionary(html:string) {
  const template=document.createElement('template');
  template.innerHTML=html;
  template.content.querySelectorAll('script,style,iframe,svg,audio,img,form,video,object,link,meta,base,noscript').forEach(el=>el.remove());
  const readings=new Set<string>(), meanings=new Set<string>();
  let japanese=false, section:'none'|'meaning'|'sound'='none';
  for(const item of template.content.querySelectorAll('h2,h3,h4,h5,h6,ol,.headword,.Jpan[lang="ja"]')) {
    if(item.matches('h2')){
      japanese=/^(?:日語|日语|日本語)$/.test(item.textContent?.trim()??'');
      section='none';
      continue;
    }
    if(!japanese)continue;
    const text=item.textContent?.trim()??'';
    if(item.matches('h3,h4,h5,h6')){
      section=senses.test(text)?'meaning':/^(?:發音|发音|讀音|读音|發聲|发声)$/.test(text)?'sound':'none';
    } else if(section==='sound'&&item.matches('.Jpan[lang="ja"]')){
      const value=kana(text);
      if(value&&readings.size<5)readings.add(value);
    } else if(section==='meaning'&&item.classList.contains('headword')){
      const value=kana(rubyReading(item));
      if(value&&readings.size<5&&!item.closest('ol'))readings.add(value);
    } else if(section==='meaning'&&item.matches('ol:not(.references)')&&!item.closest('ol ol,ul,dl,table')){
      for(const child of item.children){
        if(!child.matches('li')||meanings.size>=6)continue;
        const copy=child.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('ul,ol,dl,table,rt,rp,.reference,.example,.e-example,[lang=ja]').forEach(el=>el.remove());
        const value=copy.textContent?.replace(/\s+/gu,' ').trim()??'';
        if(value.length<=150&&/\p{Script=Han}/u.test(value)&&!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value))meanings.add(value);
      }
    }
  }
  return {readings:[...readings],meanings:[...meanings]};
}
