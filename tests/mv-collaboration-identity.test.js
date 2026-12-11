import test from 'node:test';
import assert from 'node:assert/strict';
import {trackIdentity,recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {resolveOnlineMv} from '../dist/browser/desktop/online/resolve-online-mv.js';

test('多歌手署名正确拆分并兼容初音平台名称',()=>{
 const identity=trackIdentity('n-buna / 初音未来 - ウミユリ海底譚');
 assert.deepEqual(identity,{artist:'n-buna / 初音未来',title:'ウミユリ海底譚'});
 const rows=[{id:'1',title:identity.title,artist:'n-buna / 初音ミク'},{id:'2',title:identity.title,artist:'別人 / 初音ミク'}];
 assert.deepEqual(recoveryTrackCandidates(rows,identity.title,identity.artist).map(x=>x.id),['1']);
});
test('QQ 多歌手歌曲原曲 ID 可用于查找关联 MV',async()=>{
 globalThis.localStorage={getItem:()=>null};
 globalThis.window={netease:{hasSession:async()=>false},platformAccounts:{hasSession:async p=>p==='qq',songMv:async(_p,id)=>id==='SONG1'?'VIDEO1':null},collection:{}};
 assert.equal(await resolveOnlineMv({id:'qq:SONG1',name:'n-buna / 初音未来 - ウミユリ海底譚',kind:'audio',url:'',missing:false}),'local-media://qq-mv/VIDEO1');
});
