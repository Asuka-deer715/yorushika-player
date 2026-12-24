'use strict';
// Source: fixed Tomoshi v2026-11-16 release, rest of the app's code is not part of this data license.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:path');
const [database,out]=process.argv.slice(2);
if (!database || !out || fs.existsSync(out)) throw Error('provide verified database and a new output path');
const d=new DatabaseSync(database,{readOnly:true});
const sources=['entries','forms','freq_rank','zh_defs'];
for(const t of sources)if(d.prepare('select license from table_licenses where table_name=?').get(t)?.license!=='CC-BY-SA-4.0')throw Error(t);
const wanted=d.prepare("select entry_id,rank from freq_rank order by rank,entry_id limit 7500").all().map(x=>x.entry_id);
const selectIds=d.prepare('select entry_id from forms where text=?');
const special=['彼奴','馬鹿','名作','読む','朝露','明日','食べる','走る','聞く','歩く','待つ','飲む','遊ぶ','立つ','話す','泳ぐ','帰る','見る','言う','書く','死ぬ','静か','美しい','小さな'];
for(const t of special)for(const row of selectIds.all(t))if(!wanted.includes(row.entry_id))wanted.push(row.entry_id);
const read=d.prepare("select e.data as entry,z.data as zh from entries e left join zh_defs z on z.entry_id=e.id where e.id=?");
const wantedIds=new Set(wanted), forms=new Map();
for(const form of d.prepare('select text,entry_id,is_kana from forms').iterate())if(wantedIds.has(form.entry_id)){
  let list=forms.get(form.entry_id);if(!list)forms.set(form.entry_id,list=[]);list.push(form);
}
for(const items of forms.values())items.sort((a,b)=>a.is_kana-b.is_kana||(a.text<b.text?-1:a.text>b.text?1:0));
const trimmed=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
const unique=a=>[...new Set(a.filter(Boolean))];
const cleanForms=/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ヶー・]+$/u;
const rows=[];
for(const id of wanted){
  const result=read.get(id);
  if(!result)continue;
  const data=JSON.parse(result.entry),z=JSON.parse(result.zh??'null')?.senses??{};
  const reading=unique(data.kana.map(x=>trimmed(x.text,30))).filter(t=>cleanForms.test(t)).slice(0,6);
  const aliases=unique([...(data.kanji??[]).map(x=>x.text),...data.kana.map(x=>x.text),...(forms.get(id)??[]).map(x=>x.text)]).filter(t=>t.length<=30&&cleanForms.test(t)).slice(0,18);
  if(!reading.length||!aliases.length)continue;
  const gloss=Object.entries(z).slice(0,7).map(([i,s])=> {
    const sense=unique((s.glosses??[]).map(g=>trimmed(g.text,80))).slice(0,4).join('；');
    const info=data.senses[Number(i)]?.misc??[];
    return sense && (info.includes('derogatory')?'【贬义】':info.includes('slang')?'【俚语】':'') + sense;
  }).filter(Boolean);
  const english=!gloss.length;
  if (english) for (const s of data.senses.slice(0,6)) {
    const text=unique(s.glosses.filter(g=>g.lang==='eng').map(g=>trimmed(g.text,100))).slice(0,4).join('; ');
    if(text)gloss.push(text);
  }
  if(!gloss.length)continue;
  const pos=unique(data.senses.flatMap(s=>s.pos));
  const kind=pos.some(p=>p.startsWith('Ichidan verb'))?'v1':pos.some(p=>p.startsWith('Godan verb'))?'v5':'';
  const old=data.senses.every(s=>s.misc.includes('dated term')||s.misc.includes('archaic'));
  rows.push([aliases,reading,gloss,english,kind,old]);
}
const payload='// Tomoshi/Y1Z & EDRDG — data CC BY-SA 4.0. See resources/lyric-dictionary-notice.txt.\n'+
 '/** @type {[string[],string[],string[],boolean,string,boolean][]} */\n'+
 'export const words = [\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n];\n';
fs.mkdirSync(cp.dirname(out),{recursive:true});
fs.writeFileSync(out,payload,{flag:'wx',encoding:'utf8'});
console.log(rows.length,Buffer.byteLength(payload),'bytes',crypto.createHash('sha256').update(payload).digest('hex'));
for(const q of ['彼奴','馬鹿','名作','読む'])console.log(q,JSON.stringify(rows.filter(r=>r[0].includes(q))));
