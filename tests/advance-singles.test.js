import assert from 'node:assert/strict';
import test from 'node:test';
import {releases} from '../dist/browser/desktop/catalog/catalog-data.js';
import {advanceSingles, advanceSingleCovers} from '../dist/browser/desktop/catalog/advance-singles.js';
import {resolveCatalogAudio, taggedCatalogTarget} from '../dist/browser/desktop/catalog/catalog-matching.js';
import {catalogPages, exhibition, uniqueEdition} from '../dist/browser/desktop/story/atlas-editions.js';
import {matchRecoveryTrack} from '../dist/browser/desktop/online/track-identity.js';
import {exhibitReleases} from '../dist/browser/desktop/home/tousaku-collection.js';

const artist='ヨルシカ';
const choose=name=>advanceSingles.find(row=>row.name===name);
const tagged=(title, album)=>taggedCatalogTarget({title,album,artist});
test('29 verified advance publications exist without replacing album tracks, IDs, or home exhibits',()=>{
 assert.equal(advanceSingles.length,29);
 assert.equal(Object.keys(advanceSingleCovers).length,26);
 assert.equal(new Set(releases.map(release=>release.id)).size,releases.length);
 for(const single of advanceSingles) {
  const parent=releases.find(row=>row.id===single.advanceSingleOf);
  assert.ok(parent.tracks.includes(single.name),single.name);
  assert.ok(single.date<parent.date,single.name);
  assert.equal(single.tracks.length,1);
  assert.match(single.source,/^https:\/\/(?:yorushika\.com|www\.universal-music\.co\.jp)\//);
 }
 assert.deepEqual(exhibitReleases().map(row=>row.id),['8','7','6','2','15','18','30','70']);
});
test('filename, album tag, and verified single tag remain distinct',()=>{
 const items=[['藍二乗','6'],['心に穴が空いた','2'],['夜行','15'],['又三郎','30'],['盗作','15']];
 for(const [title,id] of items) {
  const album=releases.find(row=>row.id===id);
  const single=choose(title);
  assert.deepEqual(tagged(title,album.name),{releaseId:id,track:title});
  assert.deepEqual(tagged(title,single.album),{releaseId:single.id,track:title});
  assert.deepEqual(resolveCatalogAudio({kind:'audio',name:artist+' - '+title+'.flac'}),{releaseId:id,track:title});
 }
 const matches=title=>releases.filter(row=>row.tracks.includes(title));
 assert.ok(matches('ヒッチコック').find(row=>row.id==='70'));
 assert.ok(matches('ヒッチコック').find(row=>row.id==='7'));
 assert.equal(choose('ヒッチコック'),undefined);
 assert.equal(resolveCatalogAudio({kind:'audio',name:artist+' - ヒッチコック.flac'}),null);
});
test('unqualified story and prior recognized Night Journey single keep their existing pages',()=>{
 assert.equal(catalogPages().filter(page=>page.album.advanceSingleOf).length,29);
 assert.equal(exhibition().filter(page=>page.album.advanceSingleOf).length,0);
 assert.equal(uniqueEdition({artist,title:'藍二乗'})?.album.id,'6');
 assert.equal(uniqueEdition({artist,title:'夜行',album:'夜行 - Single'})?.album.id,'15');
 assert.equal(uniqueEdition({artist,title:'夜行',album:'夜行 - Single'},choose('夜行').id),undefined);
});
test('exact requested online single rejects an album substitute without changing ordinary lookup',()=>{
 const studio={id:'original',title:'夜行',artist,album:'盗作'};
 const single={id:'single',title:'夜行',artist,album:'夜行'};
 assert.equal(matchRecoveryTrack([studio],studio.title,artist,choose('夜行').album),null);
 assert.equal(matchRecoveryTrack([studio,single],studio.title,artist,choose('夜行').album)?.id,'single');
 assert.equal(matchRecoveryTrack([single,studio],studio.title,artist,studio.album)?.id,'original');
 assert.equal(matchRecoveryTrack([studio],studio.title,artist)?.id,'original');
 assert.equal(matchRecoveryTrack([{...studio,title:'盗作'}],'盗作',artist,choose('盗作').album),null);
});