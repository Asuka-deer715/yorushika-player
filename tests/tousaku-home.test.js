import assert from 'node:assert/strict';
import test from 'node:test';
import { currentExhibit, exhibitFor, exhibitReleases, requestedExhibit, visibleAlbumTracks } from '../dist/browser/desktop/home/tousaku-collection.js';
import { homeInstrumentalLyrics, homeLyricIndex } from '../dist/browser/desktop/home/tousaku-home-lyrics.js';

const record = {
  id:'test', kind:'audio', missing:false, url:'test.wav', name:'エルマ',
  catalogTags:{artist:'ヨルシカ',album:'だから僕は音楽を辞めた',title:'エルマ'}
};
const moduleState=new Map();
globalThis.localStorage={getItem:key=>moduleState.get(key)??null};

test('the shelf contains only eight originals; the general album fallback survives',()=>{
  assert.deepEqual(exhibitReleases().map(release=>[release.id,exhibitFor(release.id)]),[
    ['8','natsukusa'],['7','makeinu'],['6','dakara'],['2','elma'],
    ['15','tousaku'],['18','sousaku'],['30','gentou'],['70','nininsyou'],
  ]);
  const custom={id:'extra',tracks:['First','Second']};
  assert.deepEqual(exhibitReleases([custom]),[]);
  assert.equal(exhibitFor('9'),'tsuki');
  assert.equal(exhibitFor('10'),'hanamizu');
  assert.equal(exhibitFor('11'),'sleeve');
  assert.equal(exhibitFor(undefined),'sleeve');
  assert.equal(exhibitFor('__proto__'),'sleeve');
});

test('album preview uses true release order and does not drop its active track',()=>{
  const tracks=['a','b','c','d','e','f','g'];
  assert.deepEqual(visibleAlbumTracks(tracks).map(r=>r.track),['a','b','c','d']);
  assert.deepEqual(visibleAlbumTracks(tracks,'e').map(r=>r.track),['d','e','f','g']);
  assert.deepEqual(visibleAlbumTracks(tracks,'g').map(r=>r.index),[3,4,5,6]);
  assert.deepEqual(visibleAlbumTracks(['a'],'a'),[{track:'a',index:0}]);
});

test('home lyric selection uses the real playback time and millisecond offset',()=>{
  const rows=[{time:4},{time:7},{time:10}];
  assert.equal(homeLyricIndex(rows,5.19,1200),-1);
  assert.equal(homeLyricIndex(rows,5.2,1200),0);
  assert.equal(homeLyricIndex(rows,9.5,1200),1);
  assert.equal(homeLyricIndex(rows,9.5,-500),2);
  assert.equal(homeLyricIndex(rows,Number.NaN,0),-1);
  assert.equal(homeLyricIndex([],15,0),-1);
});

test('standalone platform instrumental notices are not displayed as lyrics',()=>{
  const line=text=>({time:0,text});
  assert.equal(homeInstrumentalLyrics([line('此歌曲为没有填词的纯音乐，请您欣赏')]),true);
  assert.equal(homeInstrumentalLyrics([line('純音楽、お楽しみください')]),true);
  assert.equal(homeInstrumentalLyrics([line('私には理由がある')]),false);
  assert.equal(homeInstrumentalLyrics([line('此歌曲为没有填词的纯音乐，请您欣赏'),line('私には理由がある')]),false);
});

test('actual encoding and overrides resolve to the correct album, not the same-titled album name',()=>{
  assert.deepEqual(currentExhibit(record),{releaseId:'6',track:'エルマ'});
  assert.deepEqual(currentExhibit(record,{mediaId:'test',releaseId:'15',track:'逃亡'}),{releaseId:'15',track:'逃亡'});
  assert.deepEqual(currentExhibit({...record, actualTrack:{artist:'n-buna',album:'月を歩いている',title:'花降らし'}}),{releaseId:'9',track:'花降らし'});
  assert.equal(currentExhibit({...record, actualTrack:{artist:'ヨルシカ',album:'duplicate unrelated album',title:'逃亡'}}),null);
  assert.equal(currentExhibit({...record,kind:'mv'}),null);
});

test('an excluded exact match does not put a misleading album object on the deck',()=>{
  moduleState.set('catalog-excluded-matches',JSON.stringify([JSON.stringify(['test','6','エルマ'])]));
  try {assert.equal(currentExhibit(record),null);}
  finally {moduleState.clear();}
});

test('album request remains visible when strict playback resolves to the official single',()=>{
 const item={...record,id:'qq:official',name:'ヨルシカ - ブレーメン',
  routing:{artist:'ヨルシカ',album:'幻燈',title:'ブレーメン'},
  actualTrack:{artist:'ヨルシカ',album:'ブレーメン',title:'ブレーメン'}};
 assert.deepEqual(requestedExhibit(item),{releaseId:'30',track:'ブレーメン'});
 assert.deepEqual(currentExhibit(item),{releaseId:'band-advance-23',track:'ブレーメン'},'actual verified single is not reported as the requested album');
 for(const actualTrack of [{...item.actualTrack,artist:'Piano Echoes'},{...item.actualTrack,album:'Piano Instrumental'},{...item.actualTrack,title:'ブレーメン (Live)'}]){
  assert.equal(requestedExhibit({...item,actualTrack}),null);
 }
});
