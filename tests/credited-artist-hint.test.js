
import test from 'node:test';
import assert from 'node:assert/strict';
import {creditedArtistHint} from '../dist/browser/desktop/search/credited-artist-hint.js';
const row=(i,artist,title='song '+i)=>({id:String(i),artist,title,platform:'qq'});
const z='ずっと真夜中でいいのに。';
test('resolves the partial singer query from several independent QQ recordings',()=>{
  assert.equal(creditedArtistHint('真夜中',[row(1,z),row(2,z),row(3,z),row(4,'別の歌手')]),z);
  assert.equal(creditedArtistHint(z,[row(1,z),row(2,z),row(3,z)]),undefined);
});
test('does not treat copied recordings, song-title-only hits, or conflicting artists as a singer match',()=>{
  assert.equal(creditedArtistHint('真夜中',[row(1,z,'same'),row(2,z,'same'),row(3,z,'same')]),undefined);
  assert.equal(creditedArtistHint('真夜中',[row(1,'A','真夜中'),row(2,'B','真夜中'),row(3,'C','真夜中')]),undefined);
  assert.equal(creditedArtistHint('真夜中',[row(1,z),row(2,z),row(3,z),row(4,'真夜中別名'),row(5,'真夜中別名'),row(6,'真夜中別名')]),undefined);
});
