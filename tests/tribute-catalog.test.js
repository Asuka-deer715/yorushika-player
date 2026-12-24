import test from 'node:test';
import assert from 'node:assert/strict';
import { localTaggedEdition, uniqueEdition } from '../dist/browser/desktop/story/atlas-editions.js';
import { searchCatalog } from '../dist/browser/desktop/search/catalog-index.js';
import { recoveryTrackCandidates } from '../dist/browser/desktop/online/track-identity.js';

test('翻唱按实际歌手归入乐队，搜索保留 Remix，单曲与群星版共用图录', () => {
  const ids = query => searchCatalog(query).map(hit => hit.page.album.id);
  assert.deepEqual(ids('make up shadow'), ['collab-band-shadow']);
  assert.deepEqual(ids('Tribute to Khaos'), ['collab-band-unravel']);
  assert.deepEqual(ids('unravel').sort(), ['collab-band-unravel','collab-n-unravel']);
  for (const album of ['unravel', 'unravel - Single', 'Tribute to Khaos']) {
    const tags = {title:'unravel',artist:'Yorushika',album};
    const page = localTaggedEdition(tags);
    assert.equal(page?.album.category,'band');
    assert.equal(uniqueEdition(tags)?.album.id,'collab-band-unravel');
    assert.equal(uniqueEdition({...tags,artist:'TK from 凛として時雨'}),undefined);
  }
  assert.equal(uniqueEdition({title:'Make up Shadow',artist:'ヨルシカ',album:'井上陽水トリビュート'})?.album.id,'collab-band-shadow');
});

test('QQ 把 Remix 标在专辑时仍能识别原有图录，不串到乐队翻唱', () => {
  const remix={id:'old',title:'unravel',artist:'TK from 凛冽时雨',album:'unravel (n-buna from ヨルシカ Remix) - Exhibition edit'};
  const cover={id:'new',title:'unravel',artist:'ヨルシカ',album:'Tribute to Khaos'};
  assert.equal(uniqueEdition(remix)?.album.id,'collab-n-unravel');
  assert.deepEqual(recoveryTrackCandidates([remix,cover],'unravel','ヨルシカ').map(t=>t.id),['new']);
});

test('巡检按单曲署名筛选群星专辑，补历史遗漏，同日单曲去重，保留不同版本', async () => {
  const { tributeTracks } = await import('../scripts/check-new-releases.mjs');
  const song = {wrapperType:'track',kind:'song',artistId:1250709916,artistName:'ヨルシカ',
    collectionName:'Tribute to Khaos',collectionArtistName:'Various Artists',
    collectionId:6850084964,trackId:6850084967,trackName:'unravel',releaseDate:'2026-12-23T08:00:00Z'};
  const old = {...song,trackName:'Make-up Shadow',collectionName:'井上陽水トリビュート',
    trackId:1488299770,collectionId:1488299767,releaseDate:'2019-11-27T12:00:00Z'};
  const rows = [old,song,song,{...song,artistId:123,trackName:'Other'},
    {...song,artistName:'suis from ヨルシカ',trackName:'Guest'},
    {...song,trackName:'unravel (Instrumental)'},{...song,collectionArtistName:undefined,collectionName:'unravel - Single'}];
  const found = tributeTracks(rows,new Set(['unravelnbunafromヨルシカremixexhibitionedit']));
  assert.deepEqual(found.map(x=>x.name),['Make-up Shadow','unravel']);
  assert.equal(found[1].album,'Tribute to Khaos');
  assert.equal(found[1].category,'band');
  assert.deepEqual(tributeTracks(rows,new Set(['makeupshadow','unravel'])),[]);
});

test('本地标签只在专辑和歌手均吻合时接受缩写曲名', async () => {
  const {taggedCatalogTarget} = await import('../dist/browser/desktop/catalog/catalog-matching.js');
  for (const [title,artist,album,id] of [
    ['unravel','TK from 凛冽时雨','unravel (n-buna from ヨルシカ Remix) - Exhibition edit','collab-n-unravel'],
    ['少年時代','suis from ヨルシカ','あの夏のルカ (オリジナル・サウンドトラック)','suis-少年時代 (あの夏のルカ ver.)'],
    ['unravel','ヨルシカ','unravel - Single','collab-band-unravel'],
    ['Make-up Shadow','ヨルシカ','井上陽水トリビュート','collab-band-shadow'],
  ]) {
    assert.equal(taggedCatalogTarget({title,artist,album})?.releaseId,id);
    assert.equal(localTaggedEdition({title,artist,album})?.album.id,id);
    assert.equal(taggedCatalogTarget({title,artist,album:album+' (Live)'}),null);
    assert.equal(taggedCatalogTarget({title,artist:'Various Artists',album}),null);
  }
});

test('旧版目录更新与离线曲库使用相同 ID，升级后不重复收录', async () => {
  const {readFileSync} = await import('node:fs');
  const {releases,applyRemoteReleases} = await import('../dist/browser/desktop/catalog/catalog-data.js');
  const {releaseAppleMusicUrl} = await import('../dist/browser/desktop/catalog/release-description.js');
  const data = JSON.parse(readFileSync(new URL('../catalog-updates.json',import.meta.url),'utf8'));
  const synced = data.releases.filter(row=>['collab-band-shadow','collab-band-unravel'].includes(row.id));
  assert.equal(synced.length,2);
  for (const row of synced) {
    assert.deepEqual(row,releases.find(r=>r.id===row.id));
    assert.equal(data.appleMusicUrls[row.id],releaseAppleMusicUrl(row));
  }
  assert.equal(applyRemoteReleases(synced),0);
});
