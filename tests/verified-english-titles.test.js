import test from 'node:test';
import assert from 'node:assert/strict';
import { releases } from '../dist/browser/desktop/catalog/catalog-data.js';
import { localTaggedEdition, uniqueEdition } from '../dist/browser/desktop/story/atlas-editions.js';
import { playingAtlas } from '../dist/browser/desktop/story/song-atlas.js';
import { searchCatalog,searchLocalSongs } from '../dist/browser/desktop/search/catalog-index.js';
import { catalogAudioResolution, taggedCatalogTarget } from '../dist/browser/desktop/catalog/catalog-matching.js';
import { titleAliases,sameSongTitle,canonicalYorushikaTitle } from '../dist/browser/shared/song-aliases.js';
import { verifiedEnglishAlbums,verifiedEnglishSingles,verifiedEnglishRecordingNames } from '../dist/browser/shared/verified-english-titles.js';
function storage(context){const prior=globalThis.localStorage;globalThis.localStorage={getItem(){return null;},setItem(){},removeItem(){}};context.after(()=>{if(prior)globalThis.localStorage=prior;else delete globalThis.localStorage;});}
const record=(tags)=>({id:'fixture',kind:'audio',name:'Library track',sourcePath:'G:/fixture/english-title.flac',url:'local-media://library/fixture',missing:false,catalogTags:tags});

test('all 154 source-ordered original album placements match real verified English title and album pairs',context=>{
 storage(context);let count=0;
 for(const [id,data] of Object.entries(verifiedEnglishAlbums)){
   const album=releases.find(r=>r.id===id);assert.ok(album,id);
   assert.deepEqual(data.tracks.map(row=>row[0]),album.tracks,`source track order ${id}`);
   const artist=album.category==='band'?'Yorushika':'n-buna';
   for(const [track,...titles] of data.tracks){
     for(const english of titles){for(const alias of data.album){
       const tags={artist,album:alias,title:english}; const local=record(tags);
       assert.deepEqual(taggedCatalogTarget(tags),{releaseId:id,track},`catalog target ${id} ${english}`);
       assert.equal(localTaggedEdition(tags)?.album.id,id,`atlas album ${id} ${english}`);
       assert.equal(localTaggedEdition(tags)?.track,track,`atlas track ${id} ${english}`);
       assert.equal(playingAtlas(local,[])?.track,track,`playing atlas ${id} ${english}`);
       assert.equal(uniqueEdition(tags)?.album.id,id,`actual-track credit ${id} ${english}`);
       assert.ok(searchCatalog(english).some(hit=>hit.page.album.id===id),`catalog search ${id} ${english}`);
       assert.ok(searchLocalSongs([local],track).includes(local),`local search ${id} ${english}`);
     }} count++;
   }
 } assert.equal(count,154);
});

test('verified title/album aliases never erase different recording suffixes or restore unrelated artists',context=>{
 storage(context);
 for(const [id,editions] of Object.entries(verifiedEnglishRecordingNames)){
  const right=verifiedEnglishAlbums[id].album[0];
  const original=id==='70'?7:id==='30'?8:7;
  for(const [canonical,names] of Object.entries(editions))for(const name of names){
   assert.equal(sameSongTitle(canonical,name),false,`no global rerecord alias ${name}`);
   assert.equal(playingAtlas(record({artist:'Yorushika',album:right,title:name}),[])?.album.id,id);
   assert.equal(playingAtlas(record({artist:'Yorushika',album:verifiedEnglishAlbums[original].album[0],title:name}),[]),undefined);
   assert.equal(localTaggedEdition({artist:'Other Artist',album:right,title:name}),undefined);
  }
 }
 for(const title of ['Hitchcock (LIVE)','Hitchcock (Piano Version)','Fireworks of shoes (Cover)','Robber and Bouquet (LIVE)'])assert.equal(localTaggedEdition({artist:'Yorushika',album:'Second Person',title}),undefined);
 assert.equal(playingAtlas(record({artist:'Another Artist',album:'Creation',title:'Robber And Bouquet'}),[]),undefined);
 assert.equal(playingAtlas(record({artist:'Yorushika',album:'Compilation',title:'Robber And Bouquet'}),[]),undefined);
 assert.equal(playingAtlas({id:'bare',kind:'audio',name:'Hitchcock'},[]),undefined);
});

test('verified solo and collaboration titles are searchable without treating unrelated artists as equivalent',()=>{
 for(const [track,...aliases] of verifiedEnglishSingles)for(const alias of aliases){
  assert.ok(titleAliases(track).some(value=>value===alias),`${track} ${alias}`);
  assert.ok(searchCatalog(alias).some(hit=>hit.page.track===track),`catalog search ${track} ${alias}`);
 }
 assert.equal(canonicalYorushikaTitle('Only Sorrow','Yorushika'),'憂一乗');
 assert.equal(canonicalYorushikaTitle('Only Sorrow','Other Artist'),'Only Sorrow');
 for(const [title,track] of [['Catdays','猫日'],['Around The Stars','星めぐる詩'],['Wakamonono Subete','若者のすべて'],['Sansaara','サンサーラ']]){
  const tags={artist:'suis from Yorushika',album:title+' - Single',title};
  assert.equal(localTaggedEdition(tags)?.track,track);
 }
});
