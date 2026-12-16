import test from 'node:test';import assert from 'node:assert/strict';
import {sessionRecord,restoreSessionRecord} from '../dist/browser/desktop/playback/playback-session.js';
test('在线曲目按固定协议恢复，包含专辑待解析队列且保留本地条目',()=>{
 const local={id:'local-1',name:'本地',kind:'audio',url:'local-media://media/local-1',missing:false};
 const online={id:'qq:ABC123',name:'n-buna - ルラ',kind:'audio',url:'https://untrusted.example/private?token=x',missing:false,routing:{title:'ルラ',artist:'n-buna',album:'月を歩いている'}};
 const pending={id:'catalog-audio:9:2',name:'n-buna - 三月と狼少年',kind:'audio',url:'',missing:true,routing:{title:'三月と狼少年',artist:'n-buna',album:'月を歩いている'}};
 const serialized=JSON.stringify([local,online,pending].map(sessionRecord));assert.doesNotMatch(serialized,/token|untrusted/);
 const rows=JSON.parse(serialized).map(x=>restoreSessionRecord(x,[local]));assert.equal(rows[0],local);assert.equal(rows[1].url,'local-media://qq/ABC123');assert.equal(rows[2].missing,true);assert.equal(rows[2].routing.title,'三月と狼少年');
 assert.equal(restoreSessionRecord({id:'qq:../bad',name:'x'},[]),null);assert.equal(restoreSessionRecord('missing',[]),null);
});
import {buildAlbumQueue} from '../dist/browser/desktop/catalog/album-queue.js';
test('专辑按原曲序混合唯一有效本地与按需在线曲目，不选歧义本地',()=>{
 const local={id:'local',name:'A',kind:'audio',url:'local-media://media/local',missing:false};const dup={...local,id:'other'};
 const queue=buildAlbumQueue('9','月を歩いている','n-buna',['A','B','C'],title=>title==='A'?[local]:title==='C'?[local,dup]:[]);
 assert.equal(queue.length,3);assert.equal(queue[0],local);assert.equal(queue[1].routing.title,'B');assert.equal(queue[1].routing.album,'月を歩いている');assert.equal(queue[2].missing,true);assert.notEqual(queue[1].id,queue[2].id);
});

test('a unique exact tagged album edition wins over a filename duplicate, never an alternate version',()=>{
 const plain={id:'mp3',name:'強盗と花束',kind:'audio',url:'local-media://library/mp3',missing:false};
 const tagged={...plain,id:'flac',catalogTags:{artist:'Yorushika',album:'Creation',title:'Robber And Bouquet'}};
 const alternate={...tagged,id:'instrumental',catalogTags:{...tagged.catalogTags,title:'Robber And Bouquet (Instrumental)'}};
 const run=items=>buildAlbumQueue('18','創作','ヨルシカ',['強盗と花束'],()=>items)[0];
 assert.equal(run([plain,tagged]),tagged);
 assert.equal(run([plain,alternate]).missing,true);
 assert.equal(run([plain,tagged,{...tagged,id:'another'}]).missing,true);
});
