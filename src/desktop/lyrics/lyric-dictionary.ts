/** Lazy local data only; no lyric or lookup request leaves the app. */
type Record = [string[],string[],string[],boolean,string,boolean];
type Rule = {ending:string; base:string; pos:string};
const rules: Rule[] = [
  ...[['んだ','む,ぶ,ぬ'],['んで','む,ぶ,ぬ'],['いた','く'],['いて','く'],['いだ','ぐ'],['いで','ぐ'],
     ['した','す'],['して','す'],['った','う,つ,る'],['って','う,つ,る']].flatMap(([ending,bases]) =>
    bases.split(',').map(base=>({ending,base,pos:'v5'}))),
  ...['た','て','ない','なかった','ました','ません','ます'].map(ending=>({ending,base:'る',pos:'v1'})),
];
const key=(value:string)=>value.normalize('NFKC').trim().replace(/[ァ-ヶ]/gu,ch=>String.fromCharCode(ch.charCodeAt(0)-96));
const plain=/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ヶー・]+$/u;
let ready: Promise<Map<string,Record[]>> | undefined;

async function lexicon() {
  ready ??= import('./resources/lyric-dictionary-data.js').then(({words})=>{
    const entries=new Map<string,Record[]>();
    for(const word of words) for(const alias of new Set(word[0].map(key))) {
      const group=entries.get(alias);
      if(group)group.push(word);else entries.set(alias,[word]);
    }
    return entries;
  }).catch(error=>{ ready=undefined; throw error; });
  return ready;
}

export async function lookUpLyricWord(value: string) {
  const query=key(value);
  if(!query||[...query].length>20||!plain.test(query))return [];
  const entries=await lexicon(), exact=entries.get(query);
  const shape=(row:Record, transformed?:Rule)=>{
    const [forms,kana,meanings,english,,old]=row;
    const typed=kana.filter(s=>key(s)===query);
    const readings=[...new Set((typed.length?typed:kana).map(key))];
    const shown=transformed ? readings.filter(r=>r.endsWith(transformed.base)).map(r=>r.slice(0,-1)+transformed.ending) : readings;
    return {headword:forms[0], readings:shown, meanings, english, old, dictionaryForm:transformed ? readings[0] : undefined};
  };
  if(exact) return exact.slice(0,4).map(row=>shape(row));
  const found = new Map<Record,Rule>();
  for(const rule of rules) {
    if(query.length<=rule.ending.length||!query.endsWith(rule.ending))continue;
    const base=query.slice(0,-rule.ending.length)+rule.base;
    for(const word of entries.get(base)??[])if(word[4]===rule.pos&&!found.has(word))found.set(word,rule);
  }
  return [...found].slice(0,4).map(([row,rule])=>shape(row,rule)).filter(item=>item.readings.length);
}
