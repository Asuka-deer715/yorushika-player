import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverySearchQuery} from '../dist/browser/desktop/online/track-editions.js';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';

const album='だから僕は音楽を辞めた';
for(const [title,alias] of [['8/31','8I31'],['7/13','7I13'],['5/6','5I6'],['4/10','4I10'],['詩書きとコーヒー','诗书きとコーヒー']]){
 test(`${title} QQ 正式专辑别名可找回，拒绝错歌手及错误版本`,async()=>{
  assert.equal(recoverySearchQuery(title,'ヨルシカ','qq'),`${alias} ヨルシカ`);
  assert.equal(recoverySearchQuery(title,'ヨルシカ','kugou'),`${title==='詩書きとコーヒー'?title:alias} ヨルシカ`);
  const row={id:'GOOD',title:alias,artist:'ヨルシカ',album};
  assert.deepEqual(recoveryTrackCandidates([row],title,'ヨルシカ').map(x=>x.id),['GOOD']);
  assert.equal(recoveryTrackCandidates([{...row,artist:'别的歌手'}],title,'ヨルシカ').length,0);
  assert.equal(recoveryTrackCandidates([{...row,album:'其他专辑'}],title,'ヨルシカ').length,0);
  assert.equal(recoveryTrackCandidates([{...row,album:album+' LIVE'}],title,'ヨルシカ').length,0);
  const item={id:'catalog:'+title,name:`ヨルシカ - ${title}`,routing:{title,artist:'ヨルシカ',album},kind:'audio',url:'',missing:true};
  const media=await recoverSource(item,{records:()=>[],order:()=>['qq'],connected:async()=>true,search:async()=>[row],mv:async()=>null,prefetch:()=>{}});
  assert.equal(media?.id,'qq:GOOD');
 });
}

test('recovery distinguishes album-only accompaniment from vocals',()=>{
 const title='花降らし',artist='n-buna',album='月を歩いている';
 const vocal={id:'vocal',title,artist:'n-buna / 初音ミク',album};
 for(const marker of ['伴奏','純音楽','纯音乐','純音樂','カラオケ','オフ・ボーカル','Off Vocal','ＩＮＳＴＲＵＭＥＮＴＡＬ']){
  const hint=album+' '+marker,accompaniment={...vocal,id:'acc',album:hint};
  assert.deepEqual(recoveryTrackCandidates([accompaniment,vocal],title,artist,album),[vocal],marker);
  assert.deepEqual(recoveryTrackCandidates([accompaniment,vocal],title,artist,hint),[accompaniment],marker);
  assert.deepEqual(recoveryTrackCandidates([vocal],title,artist,hint),[],marker);
 }
});

test('酷狗正式专辑日期曲名走实际恢复查询规则，并保留原曲标题',async()=>{
 const cases=[
  ['8/31','8I31','2A3E8AAD9E5D8986AD65F77467AA46AC'],
  ['7/13','7I13','41B992FA25D0D8FD0A595B472E7D1002'],
  ['5/6','5I6','9E754C5A28CA531C8952C031B91DBCD6'],
  ['4/10','4I10','FD3B9C4FA3E05E2D4FF451A46241BBD9']
 ];
 for(const [title,alias,id] of cases){
  const row={id,title:alias,artist:'ヨルシカ',album};
  const item={id:'catalog:'+title,name:'ヨルシカ - '+title,routing:{title,artist:'ヨルシカ',album},kind:'audio',url:'',missing:true};
  const queries=[];
  const media=await recoverSource(item,{records:()=>[],order:()=>['kugou'],connected:async()=>true,search:async(p,t,a)=>{
   const q=recoverySearchQuery(t,a,p);queries.push(q);
   return q===alias+' ヨルシカ'?[{...row,id:'A'.repeat(32),artist:'其他歌手'},{...row,id:'B'.repeat(32),album:album+' LIVE'},row]:[];
  },mv:async()=>null,prefetch:()=>{}});
  assert.deepEqual(queries,[alias+' ヨルシカ']);
  assert.equal(media?.id,'kugou:'+id);
  assert.equal(media?.name,'ヨルシカ - '+title);
  assert.equal(recoverySearchQuery(title,'其他歌手','kugou'),title+' 其他歌手');
  assert.equal(recoverySearchQuery(title,'ヨルシカ','netease'),title+' ヨルシカ');
 }
});
