import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineAudioRecord, recoverSource} from '../dist/browser/desktop/online/source-recovery.js';

const song = {title: '晴る', artist: 'ヨルシカ'};
const single = {...song, id: 'a'.repeat(32), album: '晴る'};
const album = {...song, id: 'b'.repeat(32), album: '二人称'};
const unknown = {...song, id: 'c'.repeat(32)};
function sources(kg, qq = []) {
  return {
    records: () => [], order: () => ['kugou', 'qq'], connected: async () => true,
    search: async p => p === 'kugou' ? kg : qq, prefetch() {}
  };
}
for (const duplicate of [false,true]) {
  test('同平台已拒绝正式发行时，跳过无版本信息的同名录音，保留原始专辑提示，重复编号='+duplicate, async () => {
    const deps = sources([single, duplicate ? {...album, id: single.id} : album, unknown], [{...song,id:'other'}]);
    const picked = onlineAudioRecord('kugou', single);
    const attempted = new Set([picked.id]);
    let next = await recoverSource(picked, deps, attempted);
    if (!duplicate) {
      assert.equal(next.id, 'kugou:'+album.id);
      assert.equal(next.actualTrack.album, album.album);
      attempted.add(next.id);
      next = await recoverSource(next, deps, attempted);
    }
    assert.equal(next.id,'qq:other');
    assert.equal(next.routing.album, single.album);
    assert.equal(next.actualTrack.album, undefined);
  });
}
test('无其他可用平台时，不把同平台无发行信息的片段当作专辑原曲',async()=>{
  const picked = onlineAudioRecord('kugou',single);
  assert.equal(await recoverSource(picked,sources([unknown]),new Set([picked.id])),null);
});
test('明确点播的无专辑曲目保持原样，未知版本间仍能换源',async()=>{
  const picked = onlineAudioRecord('kugou',unknown);
  assert.equal(await recoverSource(picked,sources([])),picked);
  const next=await recoverSource(picked,sources([{...unknown,id:'d'.repeat(32)}]),new Set([picked.id]));
  assert.equal(next.id,'kugou:'+'d'.repeat(32));
});

for (const missingFirst of [true, false]) {
  test('同一音频编号同时返回空白与完整专辑记录时仍能换源，空白在前=' + missingFirst, async () => {
    const picked = onlineAudioRecord('kugou', single);
    const unlabelled = {...unknown, id: album.id};
    const rows = missingFirst ? [unlabelled, album] : [album, unlabelled];
    const next = await recoverSource(picked, sources([single, ...rows]), new Set([picked.id]));
    assert.equal(next?.id, 'kugou:' + album.id);
    assert.equal(next.actualTrack.album, album.album);
    assert.equal(next.routing.album, single.album);
  });
}
