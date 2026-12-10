import test from 'node:test';
import assert from 'node:assert/strict';
import {recoveryTrackCandidates,matchRecoveryTrack,trackIdentity} from '../dist/browser/desktop/online/track-identity.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
import {resolveBookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';

const row=(id,title,album,artist='ヨルシカ')=>({id,title,album,artist});
test('热门歌曲单曲/正式专辑并存不判无源，正式发行优先且ID全部保留',()=>{
 for(const [title,album] of [['春泥棒','創作'],['雨とカプチーノ','エルマ'],['ただ君に晴れ','負け犬にアンコールはいらない'],['雲と幽霊','夏草が邪魔をする'],['晴る','二人称']]){
  const tracks=[row('single',title,title),row('album',title,album),row('best',title,'BEST SELECTION')];
  assert.equal(matchRecoveryTrack(tracks,title,'夜鹿').id,'album');
  assert.deepEqual(recoveryTrackCandidates(tracks,title,'ヨルシカ').map(t=>t.id),['album','single','best']);
  assert.equal(matchRecoveryTrack(tracks,title,'ヨルシカ',title).id,'single');
  assert.equal(recoveryTrackCandidates([...tracks,tracks[0]],title,'ヨルシカ').length,3);
 }
});

test('录音室发行放宽不会接纳错歌手或LIVE/Remix/Acoustic/伴奏/翻唱/重录',()=>{
 for(const album of ['LIVE 2026','Remix','Acoustic','Instrumental','Off Vocal','カバー','翻唱','Remastered','Re-recorded','Radio Edit']){
  assert.equal(matchRecoveryTrack([row('bad','春泥棒',album)],'春泥棒','ヨルシカ'),null,album);
 }
 assert.equal(matchRecoveryTrack([row('wrong','春泥棒','創作','其他歌手')],'春泥棒','ヨルシカ'),null);
 assert.equal(matchRecoveryTrack([row('live','春泥棒 (Live)','LIVE')],'春泥棒','ヨルシカ'),null);
 const tracks=[row('a','春泥棒','发行甲'),row('b','春泥棒','发行乙')];
 assert.deepEqual(recoveryTrackCandidates(tracks,'春泥棒','ヨルシカ').map(t=>t.id),['a','b']);
 assert.equal(tracks[0].id,'a'); // 不就地改写接口数组或用户所选源。
});

function sources(){
 const searches=[],prefetched=[];
 return {searches,prefetched,deps:{records:()=>[],order:()=>['qq','kugou','netease'],connected:async p=>p!=='kugou',search:async(p,title)=>{searches.push(p);return p==='qq'?[row('SINGLE',title,title),row('ALBUM',title,'創作')]:[row('11',title,'創作'),row('12',title,title)]},mv:async()=>null,prefetch:(p,t)=>prefetched.push(p+':'+t.id)}};
}
test('失败ID逐个排除，先尝试同平台剩余发行，再跨已登录平台，耗尽才返回null',async()=>{
 const {deps,searches,prefetched}=sources();const item={id:'missing-local',name:'ヨルシカ - 春泥棒',kind:'audio',url:'',missing:true};
 deps.records=()=>[{...item,id:'old-cache',missing:false,url:'local-media://old'}];
 const excluded=new Set(),found=[];
 for(let i=0;i<4;i++){const media=await recoverSource(item,deps,excluded);assert.ok(media);found.push(media.id);excluded.add(media.id);}
 assert.deepEqual(found,['qq:ALBUM','qq:SINGLE','netease:11','netease:12']);assert.equal(await recoverSource(item,deps,excluded),null);
 assert.deepEqual(prefetched,found);assert.ok(!searches.includes('kugou'));assert.ok(!found.includes('old-cache'));
});

test('原直连在线源保持原样；只有真实失败后才切换同平台其他发行',async()=>{
 const {deps,searches}=sources();const selected={id:'qq:ALBUM',name:'ヨルシカ - 春泥棒',kind:'audio',url:'local-media://qq/ALBUM',missing:false};
 assert.equal(await recoverSource(selected,deps),selected);assert.deepEqual(searches,[]);
 assert.equal((await recoverSource(selected,deps,new Set([selected.id]))).id,'qq:SINGLE');
});

test('书名号/已知中日别名规范为目录曲名，未知同名曲不推断歌手',()=>{
 for(const name of ['《雨与卡布奇诺》','夜鹿 -「雨与卡布奇诺」','雨与卡布奇诺 - ヨルシカ'])assert.deepEqual(trackIdentity(name),{title:'雨とカプチーノ',artist:name.startsWith('夜鹿')?'夜鹿':'ヨルシカ'});
 assert.equal(trackIdentity('《不认识的歌》'),null);
 assert.equal(matchRecoveryTrack([row('cn','雨与卡布奇诺','エルマ')],'雨とカプチーノ','ヨルシカ').id,'cn');
 assert.equal(matchRecoveryTrack([row('wrong','雨与卡布奇诺','エルマ','别的歌手')],'雨とカプチーノ','ヨルシカ'),null);
});

test('书签找回跳过无效平台ID，单曲/正式专辑同时存在仍可找到合法完整源入口',async()=>{
 const {deps}=sources();deps.search=async()=>[row('bad/id','春泥棒','創作'),row('VALID','春泥棒','春泥棒')];
 const media=await resolveBookmarkMedia({id:'deleted',title:'《春泥棒》',time:42},[],{order:['qq'],connected:deps.connected,search:deps.search,linkedAudio:async()=>null});
 assert.equal(media.id,'qq:VALID');assert.equal(media.url,'local-media://qq/VALID');
});

test('同平台多个发行的MV也逐个尝试；MV耗尽回退合法音频而不是卡死',async()=>{
 const {deps}=sources();deps.order=()=>['netease'];deps.mv=async(_p,track)=>track.id==='11'?'100':'200';
 const item={id:'missing-mv',name:'ヨルシカ - 春泥棒',kind:'mv',url:'',missing:true};
 assert.equal((await recoverSource(item,deps,new Set(['netease-mv:100']))).id,'netease-mv:200');
 assert.equal((await recoverSource(item,deps,new Set(['netease-mv:100','netease-mv:200']))).id,'netease:11');
});
