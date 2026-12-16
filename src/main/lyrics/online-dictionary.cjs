'use strict';

// Official MediaWiki read API: https://www.mediawiki.org/wiki/API:Parsing_wikitext
// This is a dedicated dictionary channel, not a general URL fetcher.
const API = 'https://zh.wiktionary.org/w/api.php';
const AGENT = 'YorushikaPlayer/0.1.7 (opt-in dictionary lookup; https://github.com/Asuka-deer715/yorushika-player)';
const LIMIT = 384*1024;

function shortDictionaryTerm(raw) {
  if (typeof raw !== 'string' || raw.length > 32) return null;
  const term = raw.normalize('NFKC');
  return /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]{1,16}$/u.test(term) ? term : null;
}

async function getDictionaryPage(fetchPage, raw) {
  const term = shortDictionaryTerm(raw);
  if (!term) return {status:'invalid'};
  const url=new URL(API);
  url.search=new URLSearchParams({action:'parse',format:'json',formatversion:'2',prop:'text|revid',page:term});
  const uri=url.href;
  try {
    const response=await fetchPage(uri, {
      method:'GET', redirect:'error', credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store',
      headers:{Accept:'application/json','User-Agent':AGENT},
      signal:AbortSignal.timeout(7000),
    });
    if(!response.ok||response.redirected||(response.url&&response.url!==uri)||!response.body||
      !/^application\/json\b/i.test(response.headers.get('content-type')??''))return {status:'failed'};
    const length=Number(response.headers.get('content-length'));
    if (length>LIMIT)return {status:'failed'};
    let total=0;
    const chunks=[];
    for await(const part of response.body){
      total+=part.byteLength;
      if(total>LIMIT)return {status:'failed'};
      chunks.push(Buffer.from(part));
    }
    const page=JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
    if(page?.error?.code==='missingtitle')return {status:'missing'};
    const {title,revid,ns,pageid,text}=page?.parse??{};
    if((ns!==undefined&&ns!==0)||!Number.isSafeInteger(pageid)||pageid<1||
       shortDictionaryTerm(title)!==term||!Number.isSafeInteger(revid)||revid<1||
       typeof text!=='string'||!text.length||text.length>LIMIT)return {status:'failed'};
    return {status:'ok',revision:revid,html:text};
  } catch(error) {
    return {status:error?.name==='TimeoutError'||error?.name==='AbortError'?'timeout':'failed'};
  }
}

function registerOnlineLyricDictionary(entryUrl) {
  const {ipcMain,net,shell}=require('electron');
  const authorize=event=>{
    if(!event.senderFrame||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw Error('source');
  };
  // No song info, session, or disk history. One request at a time; source links are fixed to returned revisions.
  const revisions=new Set();
  let pending=false;
  ipcMain.handle('lyric-word:online', async(event,term)=>{
    authorize(event);
    if(pending)return {status:'busy'};
    pending=true;
    try {
      const result=await getDictionaryPage((uri,init)=>net.fetch(uri,init),term);
      if(result.status==='ok'){
        revisions.add(result.revision);
        if(revisions.size>100)revisions.delete(revisions.values().next().value);
      }
      return result;
    } finally { pending=false; }
  });
  ipcMain.handle('lyric-word:source',async(event,revision)=>{
    authorize(event);
    if(!Number.isSafeInteger(revision)||!revisions.has(revision))return false;
    await shell.openExternal('https://zh.wiktionary.org/w/index.php?oldid='+revision+'#日語');
    return true;
  });
}
module.exports={shortDictionaryTerm,getDictionaryPage,registerOnlineLyricDictionary};
