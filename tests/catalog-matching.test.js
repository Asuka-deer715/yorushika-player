import test from 'node:test';
import assert from 'node:assert/strict';
import { releases } from '../dist/browser/desktop/catalog/catalog-data.js';
import { catalogRemainder } from '../dist/browser/desktop/catalog/catalog-rematch.js';
import { catalogAudioResolution, catalogMatchWithOverrides, catalogMatches, resolveCatalogAudio, taggedCatalogTarget, unmatchedCatalogAudio } from '../dist/browser/desktop/catalog/catalog-matching.js';

const release=(id,name,tracks,extra={})=>({id,name,date:'2020-07-29',category:'band',tracks,source:'',...extra});
const mock=release('album','盗作',['逃亡','強盗と花束']);
const song=(name,extra={})=>({id:name,name,kind:'audio',url:'',missing:false,...extra});

test('matches filename punctuation and aliases without accepting unrelated artists or versions',()=>{
 assert.equal(catalogMatches(song('ヨルシカ - 逃亡_EG'),mock,'逃亡'),true);
 assert.equal(catalogMatches(song('ヨルシカ - 強盗と花束 (强盗与花束)'),mock,'強盗と花束'),true);
 assert.equal(catalogMatches(song('Other - 逃亡'),mock,'逃亡'),false);
 assert.equal(catalogMatches(song('ヨルシカ - 逃亡 (Live)'),mock,'逃亡'),false);
 assert.equal(catalogMatches(song('ヨルシカ - 逃亡 (Re-Recording)'),mock,'逃亡'),false);
 assert.deepEqual(unmatchedCatalogAudio([song('ヨルシカ - 逃亡_EG'),song('Other - 逃亡')],[mock]).map(x=>x.name),['Other - 逃亡']);
});

test('matches verified Japanese, Simplified/Traditional Chinese and English titles',()=>{
 for(const name of ['ヨルシカ - Liar','夜鹿：Ｌｉａｒ','Yorushika - 嘘月','ヨルシカ - 噓月']){
  assert.deepEqual(resolveCatalogAudio(song(name)),{releaseId:'18',track:'嘘月'},name);
 }
 for(const name of ['夜鹿 - 强盗与花束','夜鹿 - 強盜與花束','Yorushika - Robber and Bouquet']){
  assert.deepEqual(resolveCatalogAudio(song(name)),{releaseId:'18',track:'強盗と花束'},name);
 }
 assert.equal(resolveCatalogAudio(song('ヨルシカ - Liar',{sourcePath:'G:/fixture/Liar.flac'})),null);
 assert.equal(resolveCatalogAudio(song('Other - Liar')),null);
});

test('known translations and three-digit track numbers work without accepting unknown editions',()=>{
 const example=release('plagiarism-test','盗作',['音楽泥棒の自白','春ひさぎ']);
 assert.equal(catalogMatches(song('ヨルシカ - 001-音楽泥棒の自白'),example,'音楽泥棒の自白'),true);
 for(const suffix of ['Inst.','Instrumental','TVサイズ','弦楽版','Unlisted Version','Live']){
  assert.equal(catalogMatches(song('ヨルシカ - 春ひさぎ ('+suffix+')'),example,'春ひさぎ'),false,suffix);
  assert.equal(taggedCatalogTarget({artist:'ヨルシカ',album:'盗作',title:'春ひさぎ ('+suffix+')'}),null,suffix);
 }
 for(const [track,file] of [['エイミー','エイミー (Eimy)'],['夕凪、某、花惑い','夕凪、某、花惑い (傍晚风平浪静、某处、烟火)'],['海底、月明かり','海底、月明かり (海底，月光)']]){
  assert.deepEqual(resolveCatalogAudio(song('ヨルシカ - '+file)),{releaseId:'2',track},file);
 }
});

test('trusted album tags allow known translations and short titles but reject conflicting editions',()=>{
 assert.deepEqual(taggedCatalogTarget({artist:'Yorushika',album:'Creation - EP',title:'Liar'}),{releaseId:'18',track:'嘘月'});
 assert.deepEqual(taggedCatalogTarget({artist:'夜鹿',album:'所以我放弃了音乐',title:'八月、某'}),{releaseId:'6',track:'八月、某、月明かり'});
 assert.equal(taggedCatalogTarget({artist:'Yorushika',album:'Plagiarism',title:'Liar'}),null);
 assert.equal(taggedCatalogTarget({artist:'Yorushika',album:'Creation (Live)',title:'Liar'}),null);
 assert.equal(resolveCatalogAudio(song('ヨルシカ - Liar',{catalogTags:{artist:'Other',album:'創作',title:'Liar'}})),null);
});

test('shared prefix needs three actual effective CJK characters or a meaningful English truncation',()=>{
 const target={releaseId:'6',track:'八月、某、月明かり'};
 for(const name of ['ヨルシカ - 八月、某','夜鹿 - 八月 、 某 、 月光','Yorushika - August, A Certain Place']){
  assert.deepEqual(resolveCatalogAudio(song(name)),target,name);
 }
 for(const name of ['ヨルシカ - 八月','ヨルシカ - 八月、某、天空','ヨルシカ - 八月、某（现场）','ヨルシカ - 八月、某 (Live)','Yorushika - the','Yorushika - August','Yorushika - The First Take']){
  assert.equal(resolveCatalogAudio(song(name)),null,name);
 }
});

test('higher-ranked prefix or complete title wins; equal scores or editions remain unresolved',()=>{
 const family=[
  release('r1','第一个',['八月某月明']),
  release('r2','第二个',['八月某星河']),
  release('r3','第三个',['八月某月霧']),
 ];
 assert.deepEqual(resolveCatalogAudio(song('夜鹿 - 八月某月明一瞬'),family),{releaseId:'r1',track:'八月某月明'});
 assert.equal(resolveCatalogAudio(song('夜鹿 - 八月某月海'),family),null);
 assert.equal(resolveCatalogAudio(song('夜鹿 - 八月某'),family),null);
 assert.deepEqual(resolveCatalogAudio(song('夜鹿 - 八月某月明'),family),{releaseId:'r1',track:'八月某月明'});
 const canonical=[release('lp','Creation',['嘘月']),release('new','译名碰撞',['Liar'])];
 assert.deepEqual(resolveCatalogAudio(song('ヨルシカ - Liar'),canonical),{releaseId:'new',track:'Liar'});
 const same=[release('one','唱片一',['八月某月夜']),release('two','唱片二',['八月某月夜'])];
 assert.equal(resolveCatalogAudio(song('夜鹿 - 八月某月夜'),same),null);
 assert.deepEqual(resolveCatalogAudio(song('夜鹿 - 八月某月夜',{catalogTags:{artist:'夜鹿',album:'唱片一',title:'八月某月夜'}}),same),{releaseId:'one',track:'八月某月夜'});
 const changing=[release('one','唱片一',['八月某月夜'])],item=song('夜鹿 - 八月某');
 assert.equal(resolveCatalogAudio(item,changing)?.releaseId,'one');
 changing.push(release('two','唱片二',['八月某星空']));
 assert.equal(resolveCatalogAudio(item,changing),null);
});

test('manual assignment and exclusions still win; collaboration uses actual credited performers',()=>{
 const creation=releases.find(item=>item.id==='18');
 const item=song('夜鹿 - Liar');
 assert.equal(catalogMatchWithOverrides(item,creation,'嘘月',{releaseId:'15',track:'夜行'},false),false);
 assert.equal(catalogMatchWithOverrides(item,creation,'嘘月',undefined,true),false);
 const other=song('未知音轨');
 assert.equal(catalogMatchWithOverrides(other,creation,'嘘月',{releaseId:'18',track:'嘘月'},false),true);
 const guest=release('work','合作发布',['青に水底'],{category:'collab-n',artist:'三月のパンタシア'});
 assert.equal(catalogMatches(song('三月のパンタシア - 青に水底'),guest,'青に水底'),true);
 assert.equal(catalogMatches(song('n-buna - 青に水底'),guest,'青に水底'),false);
 const duet=release('duet','合作发布',['初恋'],{category:'collab-n',artist:'神はサイコロを振らない × アユニ・D'});
 assert.equal(catalogMatches(song('アユニ・D / 神はサイコロを振らない - 初恋'),duet,'初恋'),true);
 assert.equal(catalogMatches(song('神はサイコロを振らない - 初恋'),duet,'初恋'),false);
});

test('confirmed releases continue to include multi-track works and both roles on B∀LK',()=>{
 assert.ok(releases.some(item=>item.category==='collab-n'&&item.tracks.includes('ASH feat. Vaundy (n-buna from ヨルシカ Remix)')));
 assert.deepEqual(releases.find(item=>item.id==='collab-s-tomoshiboshi').tracks,['灯星','スターライト','この夏の光']);
 assert.deepEqual(releases.filter(item=>item.tracks.includes('B∀LK')).map(item=>item.category).sort(),['collab-n','collab-s']);
});

test('reproduces the desktop Other rows with bilingual tags, provider dates and Chinese annotations',()=>{
 const album='だから僕は音楽を辞めた',artist='ヨルシカ (Yorushika)';
 const titles=[
  ['4I10','4/10',true],['5I6','5/6',true],['8I31','8/31',false],['藍二乗','藍二乗',true],
  ['六月は雨上がりの街を書く (六月写下雨后的街道)','六月は雨上がりの街を書く',true],
  ['诗书きとコーヒー (作诗和饮咖啡)','詩書きとコーヒー',true],
  ['五月は花緑青の窓辺から (五月始于花绿青的窗边)','五月は花緑青の窓辺から',true],
  ['踊ろうぜ (来一起跳舞吧)','踊ろうぜ',true],
  ['パレード (盛装游行)','パレード',true],
  ['エルマ (Elma)','エルマ',true],
 ];
 for(const [title,track,flac] of titles){
  const name='ヨルシカ - '+title;
  const result=resolveCatalogAudio(song(name,{sourcePath:'F:/fixtures/'+name+(flac?'.flac':'.ogg'),
   ...(flac?{catalogTags:{artist,album,title}}:{})}));
  assert.deepEqual(result,{releaseId:'6',track},title);
 }
 assert.equal(taggedCatalogTarget({artist:'Other (Yorushika)',album,title:'藍二乗'}),null);
 assert.equal(taggedCatalogTarget({artist:'ヨルシカ (suis)',album,title:'藍二乗'}),null);
 assert.equal(taggedCatalogTarget({artist,album:'創作',title:'藍二乗'}),null);
 for(const title of ['831','8I13','4x10','藍二乗 (Live)','六月は雨上がりの街を書く (其他歌曲)']){
  assert.equal(resolveCatalogAudio(song('ヨルシカ - '+title)),null,title);
 }
});

test('explicit Bomber re-recording selects 2020 only, plain filename is ambiguous',()=>{
 const rerecord='爆弾魔 (Re-Recording)';
 assert.deepEqual(resolveCatalogAudio(song('ヨルシカ - '+rerecord)),{releaseId:'15',track:'爆弾魔'});
 assert.deepEqual(resolveCatalogAudio(song('Yorushika - Bomber (Re-Recording)')),{releaseId:'15',track:'爆弾魔'});
 assert.deepEqual(taggedCatalogTarget({artist:'Yorushika',album:'Plagiarism',title:rerecord}),{releaseId:'15',track:'爆弾魔'});
 assert.equal(taggedCatalogTarget({artist:'Yorushika',album:'負け犬にアンコールはいらない',title:rerecord}),null);
 assert.deepEqual(taggedCatalogTarget({artist:'Yorushika',album:'負け犬にアンコールはいらない',title:'爆弾魔'}),{releaseId:'7',track:'爆弾魔'});
 assert.deepEqual(catalogAudioResolution(song('ヨルシカ - 爆弾魔')),{target:null,reason:'ambiguous'});
});

test('Other list explains artist, release, version and exclusions without replacing manual assignments',()=>{
 globalThis.localStorage={getItem(key){return key==='catalog-excluded-matches' ? JSON.stringify([JSON.stringify(['excluded','18','嘘月'])]) : null;}};
 try {
  const items=[
   song('Other - Liar',{id:'wrong-artist'}),
   song('ヨルシカ - 藍二乗',{id:'wrong-album',catalogTags:{artist:'ヨルシカ (Yorushika)',album:'創作',title:'藍二乗'}}),
   song('ヨルシカ - 爆弾魔',{id:'ambiguous'}),
   song('ヨルシカ - Liar',{id:'excluded'}),
   song('ヨルシカ - Liar',{id:'manual'}),
   song('ヨルシカ - Ghost Track',{id:'missing',missing:true}),
  ];
  const result=catalogRemainder(items,[{mediaId:'manual',releaseId:'15',track:'夜行'}]);
  assert.deepEqual([...result.matched],['manual']);
  assert.deepEqual(result.pending.map(item=>[item.record.id,item.reason]),[
   ['wrong-artist','artist'],['wrong-album','album'],['ambiguous','ambiguous'],['excluded','excluded'],['missing','missing'],
  ]);
 } finally {delete globalThis.localStorage;}
});
