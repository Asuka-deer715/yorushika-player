import test from 'node:test';import assert from 'node:assert/strict';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';import {releases} from '../dist/browser/desktop/catalog/catalog-data.js';
test('suis署名规范化，仅接受本人而非同名其他歌手',()=>{for(const title of ['サンサーラ','若者のすべて','猫日','紙ひこうき']){const rows=[{id:'wrong',title,artist:'別の歌手',album:title},{id:'right',title,artist:'suis from ヨルシカ',album:title}];assert.deepEqual(recoveryTrackCandidates(rows,title,'suis').map(x=>x.id),['right']);}});
test('致敬歌曲分别收录演唱者，保留独立编曲作品',()=>{for(const title of ['憂、燦々','DARMA GRAND PRIX'])assert.ok(releases.some(r=>r.artist==='ヨルシカ'&&r.tracks.includes(title)));assert.ok(releases.some(r=>r.tracks.includes('ex ダーリン')&&r.artist==='クリープハイプ'));});
