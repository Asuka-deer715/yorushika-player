
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {artistKeywordRank}=createRequire(import.meta.url)('../src/main/online/artist-query-match.cjs');
test('keyword discovery handles mid-name CJK phrases, full names, and spaced forms without guessing one-character hints',()=>{
  assert.equal(artistKeywordRank('ずっと真夜中でいいのに。','真夜中'),1);
  assert.equal(artistKeywordRank('周杰倫','周杰'),2);
  assert.equal(artistKeywordRank('David Tao','davidtao'),4);
  assert.equal(artistKeywordRank('ずっと真夜中でいいのに。','夜'),0);
  assert.equal(artistKeywordRank('真夜中','真夜中'),4);
  assert.equal(artistKeywordRank('ヨルシカ','真夜中'),0);
});
