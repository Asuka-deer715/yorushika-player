import test from 'node:test';
import assert from 'node:assert/strict';
import {searchRecoveryCandidates} from '../dist/browser/desktop/online/recovery-search.js';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';

test('原始关键词无结果时使用已登记别名，严格按原曲身份匹配',async()=>{
 const calls=[];
 const result=await searchRecoveryCandidates(async(_p,title,artist)=>{calls.push([title,artist]);return title==='雨与卡布奇诺'?[{id:'GOOD',title:'雨与卡布奇诺',artist:'ヨルシカ',album:'エルマ'}]:[]},'qq','雨とカプチーノ','ヨルシカ');
 assert.equal(result[0]?.id,'GOOD');assert.ok(calls.length>1);
});
test('搜索词去掉歌手可找回，但返回错误歌手和钢琴版仍被拒绝',async()=>{
 const result=await searchRecoveryCandidates(async(_p,_t,a)=>a?[]:[{id:'wrong',title:'春泥棒',artist:'他人',album:'創作'},{id:'piano',title:'春泥棒',artist:'ヨルシカ',album:'Piano'},{id:'good',title:'春泥棒',artist:'ヨルシカ',album:'創作'}],'qq','春泥棒','ヨルシカ');
 assert.deepEqual(result.map(x=>x.id),['good']);
});
test('已知发行内简繁字形差异可匹配，异专辑及错歌手不能通过',()=>{
 const row={id:'x',title:'诗书きとコーヒー',artist:'ヨルシカ',album:'だから僕は音楽を辞めた'};
 assert.equal(recoveryTrackCandidates([row],'詩書きとコーヒー','ヨルシカ').length,1);
 assert.equal(recoveryTrackCandidates([{...row,album:'其他'}],'詩書きとコーヒー','ヨルシカ').length,0);
 assert.equal(recoveryTrackCandidates([{...row,artist:'他人'}],'詩書きとコーヒー','ヨルシカ').length,0);
});
test('首个查询失败仍尝试其他查询，全部失败向调用者报告',async()=>{
 let n=0; const rows=await searchRecoveryCandidates(async()=>{if(++n===1)throw Error('temporary');return [{id:'1',title:'春泥棒',artist:'ヨルシカ'}]},'qq','春泥棒','ヨルシカ');assert.equal(rows.length,1);
 await assert.rejects(searchRecoveryCandidates(async()=>{throw Error('offline')},'qq','春泥棒','ヨルシカ'),/offline/);
});
test('无本地音源时保留平台顺位并在同平台完成替代查询',async()=>{
 const calls=[];const item={id:'missing',name:'ヨルシカ - 春泥棒',kind:'audio',url:'',missing:true};
 const media=await recoverSource(item,{records:()=>[],order:()=>['qq','netease'],connected:async()=>true,search:async(p,t,a)=>{calls.push([p,t,a]);return a?[]:[{id:'GOOD',title:'春泥棒',artist:'ヨルシカ'}]},mv:async()=>null,prefetch:()=>{}});
 assert.equal(media?.id,'qq:GOOD');assert.ok(calls.every(x=>x[0]==='qq'));
});
test('已失败候选不会阻止同平台其他检索找到新编号',async()=>{
 let calls=0;const result=await searchRecoveryCandidates(async()=>[{id:++calls===1?'old':'new',title:'春泥棒',artist:'ヨルシカ'}],'qq','春泥棒','ヨルシカ',undefined,row=>row.id!=='old');
 assert.equal(result[0]?.id,'new');assert.equal(calls,2);
});
test('QQ 搜索返回空或失败时，精确官方编号找回詩書きとコーヒー并保留权限取流',async()=>{
 for(const search of [async()=>[],async()=>{throw Error('search failure')}]){
  const item={id:'catalog',name:'ヨルシカ - 詩書きとコーヒー',routing:{title:'詩書きとコーヒー',artist:'ヨルシカ',album:'だから僕は音楽を辞めた'},kind:'audio',url:'',missing:true};
  const deps={records:()=>[],order:()=>['qq'],connected:async()=>true,search,mv:async()=>null,prefetch:()=>{}};
  assert.equal((await recoverSource(item,deps))?.id,'qq:000e0jSO211kFh');
  assert.equal(await recoverSource(item,deps,new Set(['qq:000e0jSO211kFh'])),null);
  assert.equal(await recoverSource({...item,routing:{...item.routing,artist:'别的歌手'}},deps),null);
  assert.equal(await recoverSource({...item,routing:{...item.routing,album:'其他专辑'}},deps),null);
 }
});
