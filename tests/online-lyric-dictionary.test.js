import test from 'node:test';
import assert from 'node:assert/strict';
import {getDictionaryPage,shortDictionaryTerm} from '../src/main/lyrics/online-dictionary.cjs';
import {shortDictionarySelection} from '../dist/browser/desktop/lyrics/wiktionary-lookup.js';

test('reject entire or multline selection in renderer; main accepts only bounded Japanese words',async()=>{
 for(const invalid of ['面影\n名作','面影 。','https://example.com','面影の'.repeat(6),'面 影','面影。',' x','abc','',null]){
  assert.equal(shortDictionaryTerm(invalid),null);
  if(typeof invalid==='string')assert.equal(shortDictionarySelection(invalid,true),null);
  assert.equal((await getDictionaryPage(()=>assert.fail('outbound'),invalid)).status,'invalid');
 }
 assert.equal(shortDictionarySelection('面影',false),null);
 assert.equal(shortDictionarySelection('ﾊﾞｶ',true),'バカ');
 assert.equal(shortDictionaryTerm('ﾊﾞｶ'),'バカ');
});

const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
test('official endpoint sends a single short term, no creds, body, redirects or referer',async()=>{
 const result=await getDictionaryPage((url,init)=>{
  const endpoint=new URL(url);
  assert.equal(endpoint.origin,'https://zh.wiktionary.org');
  assert.equal(endpoint.pathname,'/w/api.php');
  assert.deepEqual(Object.fromEntries(endpoint.searchParams),{action:'parse',format:'json',formatversion:'2',prop:'text|revid',page:'面影'});
  assert.deepEqual([init.method,init.redirect,init.credentials,init.referrerPolicy,init.body],['GET','error','omit','no-referrer',undefined]);
  return json({parse:{pageid:52,title:'面影',revid:123,text:'<h2>日語</h2>'}});
 },'面影');
 assert.deepEqual(result,{status:'ok',revision:123,html:'<h2>日語</h2>'});
});
test('missing dictionary term stays missing; errors, oversize and bad redirect are not success',async()=>{
 assert.equal((await getDictionaryPage(()=>json({error:{code:'missingtitle'}}),'面影')).status,'missing');
 assert.equal((await getDictionaryPage(()=>{throw new DOMException('read','TimeoutError')},'面影')).status,'timeout');
 assert.equal((await getDictionaryPage(()=>json({parse:{pageid:53,title:'別名',revid:123,text:'HTML'}}),'面影')).status,'failed');
 assert.equal((await getDictionaryPage(()=>new Response(Buffer.alloc(400*1024),{headers:{'content-type':'application/json'}}),'面影')).status,'failed');
 assert.equal((await getDictionaryPage(()=>new Response('forbidden',{status:403}),'面影')).status,'failed');
 assert.equal((await getDictionaryPage(()=>({ok:true,redirected:true}),'面影')).status,'failed');
});
