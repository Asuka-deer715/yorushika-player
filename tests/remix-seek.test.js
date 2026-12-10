import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {releases} from '../dist/browser/desktop/catalog/catalog-data.js';
import {recoveryTrackCandidates} from '../dist/browser/desktop/online/track-identity.js';
import {recoverySearchQuery} from '../dist/browser/desktop/online/track-editions.js';
import {recoverSource} from '../dist/browser/desktop/online/source-recovery.js';
import {watchOnlineSeek} from '../dist/browser/desktop/playback/online-seek.js';

const title='unravel (n-buna from ヨルシカ Remix Exhibition edit)';
const artist='TK from 凛として時雨';
test('ASH保留QQ title的Remix信息，兼容单曲省略feat且不选原版',()=>{
 const code=readFileSync(new URL('../src/main/online/platform-accounts.cjs',import.meta.url),'utf8');
 const start=code.indexOf('function mapQqTrack(');
 const map=vm.runInNewContext('('+code.slice(start,code.indexOf('/** 从酷狗单曲对象',start))+')');
 assert.equal(map({mid:'ASH',name:'ASH',title:'ASH (n-buna from ヨルシカ Remix)',singer:[{name:'Nulbarich'}]}).title,'ASH (n-buna from ヨルシカ Remix)');
 const wanted='ASH feat. Vaundy (n-buna from ヨルシカ Remix)';
 const tracks=[{id:'original',title:'ASH',artist:'Nulbarich / Vaundy',album:'ASH feat. Vaundy'},{id:'remix',title:'ASH (n-buna from ヨルシカ Remix)',artist:'Nulbarich / Vaundy',album:'ASH feat. Vaundy'}];
 assert.deepEqual(recoveryTrackCandidates(tracks,wanted,'Nulbarich').map(r=>r.id),['remix']);
 assert.equal(recoverySearchQuery(wanted,'Nulbarich'),'ASH Nulbarich');
});
// 2026-12-10 QQ公开目录真实返回的目标与同名干扰项，仅保存公开元信息。
const rows=[
 {id:'004AtxRi3Y18JM',title:'unravel',artist:'TK from 凛冽时雨',album:'yesworld'},
 {id:'002bVNGU2lQfZj',title:'unravel',artist:'TK from 凛冽时雨',album:'egomaniac feedback'},
 {id:'0022oL9a1vtCCp',title:'unravel',artist:'雫凛',album:'雫凛的歌！'},
 {id:'000ZoJqQ2XIk96',title:'unravel',artist:'TK from 凛冽时雨',album:'unravel (n-buna from ヨルシカ Remix) - Exhibition edit'},
];
test('unravel真实目录字段：版本在album/歌手中文别名，排除同名原曲与翻唱',()=>{
 const release=releases.find(r=>r.id==='collab-n-unravel');assert.equal(release.artist,artist);
 assert.equal(recoverySearchQuery(title,artist),'unravel n-buna');
 assert.deepEqual(recoveryTrackCandidates(rows,title,release.artist).map(r=>r.id),['000ZoJqQ2XIk96']);
 assert.deepEqual(recoveryTrackCandidates(rows.slice(0,3),title,artist),[]);
 assert.deepEqual(recoveryTrackCandidates(rows,title,''),[]);
 for(const album of ['unravel (other Remix Exhibition edit)','unravel (n-buna Remix)','unravel (n-buna from ヨルシカ Remix) - Radio edit']){
  assert.deepEqual(recoveryTrackCandidates([{...rows[3],album}],title,artist),[]);
 }
 for(const wrong of ['n-buna','TK','其他歌手'])assert.deepEqual(recoveryTrackCandidates([{...rows[3],artist:wrong}],title,artist),[]);
 assert.deepEqual(recoveryTrackCandidates([{...rows[3],title:title+' Live'}],title,artist),[]);
 assert.deepEqual(recoveryTrackCandidates([{...rows[3],title:'unravel (other Remix)'}],title,artist),[]);
});
test('unravel按QQ优先恢复，拒绝同名旧缓存；完整标题形式亦接受，原版不串Remix',async()=>{
 const item={id:'catalog',name:artist+' - '+title,routing:{title,artist},missing:true,kind:'audio',url:''};
 const calls=[];const deps={records:()=>[{...item,id:'cached-original',missing:false}],order:()=>['qq','netease'],connected:async()=>true,search:async p=>{calls.push(p);return rows},mv:async()=>null,prefetch:()=>{}};
 assert.equal((await recoverSource(item,deps)).id,'qq:000ZoJqQ2XIk96');assert.deepEqual(calls,['qq']);
 assert.equal(recoveryTrackCandidates([{...rows[3],title,artist,album:'unravel'}],title,artist).length,1);
 assert.ok(!recoveryTrackCandidates(rows,'unravel',artist).some(r=>r.id===rows[3].id));
});

class Media extends EventTarget {
 currentTime=150;duration=210;readyState=1;seeking=true;paused=false;loads=0;plays=0;
 load(){this.loads++;this.currentTime=0;this.readyState=0;}
 async play(){this.plays++;this.paused=false;}
}
function fixture(){
 const media=new Media(),timers=new Map(),errors=[];let seq=0;
 const cleanup=watchOnlineSeek(media,e=>errors.push(e),{setTimer:fn=>{timers.set(++seq,fn);return seq},clearTimer:id=>timers.delete(id)});
 const tick=()=>{const [id,fn]=[...timers][0];timers.delete(id);fn()};
 return {media,timers,errors,cleanup,tick};
}
test('远跳无seeked/error：超时只重载同源一次、元数据恢复目标，成功后停止重试',()=>{
 const f=fixture();f.media.dispatchEvent(new Event('seeking'));f.tick();assert.equal(f.media.loads,1);assert.equal(f.media.plays,1);
 f.media.readyState=1;f.media.dispatchEvent(new Event('loadedmetadata'));assert.equal(f.media.currentTime,150);
 f.media.dispatchEvent(new Event('seeking'));f.media.seeking=false;f.media.readyState=3;f.media.dispatchEvent(new Event('seeked'));
 assert.equal(f.timers.size,0);assert.deepEqual(f.errors,[]);f.cleanup();
});
test('二次超时给恢复链一次失败，暂停不强行续播、连续拖动取最新目标、切歌取消旧任务',()=>{
 const f=fixture();f.media.dispatchEvent(new Event('seeking'));f.media.currentTime=90;f.media.dispatchEvent(new Event('seeking'));
 assert.equal(f.timers.size,1);f.tick();f.media.readyState=1;f.media.dispatchEvent(new Event('loadedmetadata'));assert.equal(f.media.currentTime,90);
 f.tick();assert.equal(f.media.loads,1);assert.equal(f.errors.length,1);assert.equal(f.timers.size,0);f.cleanup();
 const p=fixture();p.media.dispatchEvent(new Event('seeking'));p.media.paused=true;p.tick();assert.equal(p.media.loads,0);p.cleanup();
 const c=fixture();c.media.dispatchEvent(new Event('seeking'));c.cleanup();assert.equal(c.timers.size,0);c.media.dispatchEvent(new Event('seeking'));assert.equal(c.timers.size,0);
});

test('实际进度条连续input只预览，change一次提交最终时间，B站仍走自己的控制接口',()=>{
 const source=readFileSync(new URL('../src/desktop/app.ts',import.meta.url),'utf8');
 const snippet=source.slice(source.indexOf('let seekAdjusting=false;'),source.indexOf("for(const media of [player.audio,player.video])media.addEventListener('play'"));
 const ts=createRequire(import.meta.url)('typescript');
 const calls=[],bili=[],slider={value:'0',style:{setProperty(){}},addEventListener(){}};
 const context={element:()=>slider,player:{addEventListener(){},seek:value=>calls.push(value)},bilibiliState:null,window:{sources:{bilibiliVideoControl:async(...args)=>bili.push(args)}}};
 vm.runInNewContext(ts.transpileModule(snippet,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
 for(const value of ['100','300','700']){slider.value=value;slider.oninput({target:slider});}
 assert.deepEqual(calls,[]);slider.onchange({target:slider});assert.deepEqual(calls,[.7]);
 context.bilibiliState={active:true,duration:200};slider.value='500';slider.onchange({target:slider});assert.deepEqual(calls,[.7]);assert.equal(bili[0][1],100);
});
