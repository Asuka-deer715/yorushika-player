import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverySearchQuery} from '../dist/browser/desktop/online/track-editions.js';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';

const album='だから僕は音楽を辞めた';
for(const [title,alias] of [['8/31','8I31'],['7/13','7I13'],['5/6','5I6'],['4/10','4I10'],['詩書きとコーヒー','诗书きとコーヒー']]){
 test(`${title} QQ 正式专辑别名可找回，拒绝错歌手及错误版本`,async()=>{
  assert.equal(recoverySearchQuery(title,'ヨルシカ','qq'),`${alias} ヨルシカ`);
  assert.equal(recoverySearchQuery(title,'ヨルシカ','kugou'),`${title} ヨルシカ`);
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
