import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
import {routingReason} from '../dist/browser/desktop/online/routing-status.js';

const title='퇴사할게여 (Narr. 기안84)', short='퇴사할게여', artist='田小娟 (SOYEON) / 기안84', album='끝내주는 인생 (What a Wonderful Life)';
const kg={id:'a'.repeat(32),title:short,artist:'田小娟、기안84',album};
const ne={id:'123',title,artist:'田小娟',album:'끝내주는 인생'};
test('three platforms can encode the same recording with different narrator and bilingual credits',()=>{
 assert.deepEqual(recoveryTrackCandidates([kg,ne],title,artist,album),[kg,ne]);
 for(const modified of [
   {...kg,album:'现场精选'}, {...kg,album:undefined}, {...kg,artist:'田小娟'},
   {...ne,artist:'其他歌手'}, {...ne,title:short+' (Narr. 另一位)'}, {...ne,title:title+' (Inst.)'},
   {...ne,title:title+' (Live)'}, {...ne,title:title+' (Cover)'}, {...ne,title:title+' (Short ver.)'},
   {...ne,artist:'田小娟 (AnotherSinger)'},
 ])assert.deepEqual(recoveryTrackCandidates([modified],title,artist,album),[],JSON.stringify(modified));
 assert.deepEqual(recoveryTrackCandidates([kg],title,artist),[]);
 assert.deepEqual(recoveryTrackCandidates([ne],'别的歌 (Narr. 기안84)',artist,album),[]);
});
test('a failed QQ recording requests short title only to find candidates and recovers via verified platform IDs',async()=>{
 const item={id:'qq:000cWPCT1EMQUP',name:artist+' - '+title,actualTrack:{title,artist,album},kind:'audio',url:'local-media://qq/000cWPCT1EMQUP',missing:false};
 const asked=[];
 const reasons=[];
 const deps={records:()=>[],order:()=>['qq','kugou','netease'],connected:async()=>true,
 search:async(p,t,a)=>{asked.push([p,t,a]);return p==='kugou'&&t===short?[kg]:p==='netease'&&t===title?[ne]:[];},
 mv:async()=>null,prefetch:()=>{},onExhausted:m=>reasons.push(m)};
 const tried=new Set([item.id]);
 assert.equal((await recoverSource(item,deps,tried)).id,'kugou:'+kg.id);
 assert.deepEqual(asked.at(-1),['kugou',short,'']);
 tried.add('kugou:'+kg.id);
 assert.equal((await recoverSource(item,deps,tried)).id,'netease:'+ne.id);
 tried.add('netease:'+ne.id);
 assert.equal(await recoverSource(item,deps,tried),null);
 assert.equal(reasons.length,1);
 assert.match(reasons[0],/酷狗音乐.*网易云音乐/);
});
test('playback diagnostics preserve failure category without showing raw details',()=>{
 assert.equal(routingReason('QQ 音乐音源服务器返回 HTTP 403，请检查权限或网络。'),'音源服务器拒绝访问');
 assert.equal(routingReason('QQ 音乐：QQ 音乐接口播放能力暂不可用。'),'接口暂不支持取流');
 assert.equal(routingReason('该歌曲音源已加密，播放器暂不支持解密播放。'),'音源格式受限，无法播放完整歌曲');
 assert.equal(routingReason('QQ 音乐音源连接失败或超时，请稍后重试。'),'音源连接失败或超时');
 assert.equal(routingReason('未取得完整歌曲播放权限。'),'完整音源权限不足');
});
