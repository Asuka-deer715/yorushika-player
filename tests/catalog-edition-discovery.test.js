import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadExistingIndex, knownEdition, tributeTracks } from '../scripts/check-new-releases.mjs';

const rows = [{
  wrapperType:'track',kind:'song',artistId:1250709916,artistName:'ヨルシカ',
  collectionName:'Tribute to Khaos',collectionArtistName:'Various Artists',
  collectionId:6850084964,trackId:6850084967,trackName:'unravel',
  releaseDate:'2026-12-23T08:00:00Z',
}];
const files = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('existing official tribute IDs and single date remain deduplicated', () => {
  const index=loadExistingIndex(files('src/desktop/catalog/catalog-data.ts'),files('src/desktop/catalog/release-description.ts'),JSON.parse(files('catalog-updates.json')));
  assert.deepEqual(tributeTracks(rows,index.knownTitles,index.knownEditions,index.knownTrackIds),[]);
  assert.equal(knownEdition('unravel - Single','2026-12-23',index.knownTitles,index.knownEditions),true);
  assert.equal(knownEdition('unravel - Single','2026-12-24',index.knownTitles,index.knownEditions),false);
  assert.deepEqual(tributeTracks([{...rows[0],releaseDate:'2026-12-24T08:00:00Z'}],index.knownTitles,index.knownEditions,index.knownTrackIds),[]);
});
test('same-name tracks on different dates retained, same date and ID suppressed', () => {
  const index=loadExistingIndex("", "", {releases:[],appleMusicUrls:{}});
  const different={...rows[0],trackId:1234567,collectionId:1234566,releaseDate:'2026-12-24T08:00:00Z'};
  const sameDay={...rows[0],trackId:1234568};
  const sameId={...rows[0],releaseDate:'2026-12-25T08:00:00Z'};
  assert.deepEqual(tributeTracks([...rows,sameDay,different,sameId],index.knownTitles,index.knownEditions,index.knownTrackIds).map(r=>r.id),['remote-apple-track-6850084967','remote-apple-track-1234567']);
  assert.equal(knownEdition('unknown','2026-12-24',new Set(['unknown']),new Map()),true);
});
