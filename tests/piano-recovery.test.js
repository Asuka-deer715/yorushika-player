import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {createRequire} from 'node:module';
const {mapQqTrack}=createRequire(import.meta.url)('../src/main/online/platform-accounts.cjs');

test('同歌手同名钢琴专辑不能冒充原曲，保留正确版本',()=>{
 const tracks=[{id:'piano',title:'ウミユリ海底譚',artist:'n-buna',album:'ピアノ演奏集'},{id:'original',title:'ウミユリ海底譚',artist:'n-buna',album:'花と水飴、最終電車'}];
 assert.deepEqual(recoveryTrackCandidates(tracks,'ウミユリ海底譚','n-buna').map(x=>x.id),['original']);
});

test('真实 QQ 返回的原曲、钢琴版和游戏版保留版本并正确筛选',()=>{
 const name='ウミユリ海底譚';
 const rows=[
  {mid:'003IXL7C45HH92',name,title:name+' (海百合海底谭)',album:{name:'EXIT TUNES PRESENTS Vocalofantasy'},singer:[{name:'n-buna'},{name:'初音未来'}]},
  {mid:'000mJM2722QgRU',name,title:name+' (Piano ver.)',album:{name:'カーテンコールが止む前に'},singer:[{name:'n-buna'}]},
  {mid:'00117cSE3sET9p',name,title:name,album:{name:'Vocalo Piano ～marasy vocaloid songs cover on piano～'},singer:[{name:'n-buna'},{name:'触手猴'}]},
  {mid:'002x9oMS1xGdZE',name,title:name+' (海百合海底谭) (Game Version)',album:{name:'Project DIVA'},singer:[{name:'n-buna'},{name:'初音未来'}]},
 ].map(mapQqTrack);
 assert.match(rows[1].title,/Piano/);assert.match(rows[3].title,/Game Version/);
 assert.deepEqual(recoveryTrackCandidates(rows,name,'n-buna').map(x=>x.id),['003IXL7C45HH92']);
});
