import test from 'node:test';
import assert from 'node:assert/strict';
import {bookmarkMedia} from '../dist/browser/desktop/lyrics/bookmark-playback.js';
import {initialSeek} from '../dist/browser/desktop/playback/initial-seek.js';

test('未缓存的三平台书签按原平台构造在线音频，本地有效记录仍优先',()=>{
 for(const id of ['netease:12345','qq:003ABC','kugou:'+'a'.repeat(32)]){
  const bookmark={id,time:42,text:'一句',title:'歌手 - 歌曲'};
  const media=bookmarkMedia(bookmark,[]);
  assert.equal(media.url,'local-media://'+id.replace(':','/'));
  assert.equal(media.name,bookmark.title);assert.equal(media.kind,'audio');assert.equal(media.missing,false);
  const local={...media,url:'local-media://library/local'};
  assert.equal(bookmarkMedia(bookmark,[local]),local);
  assert.equal(bookmarkMedia(bookmark,[{...local,missing:true}]).url,media.url);
 }
 for(const id of ['missing-local','netease:../123','qq:a/b','kugou:short'])assert.equal(bookmarkMedia({id,title:'x'},[]),null);
});

class Media extends EventTarget {
 readyState=0;duration=120;currentTime=0;
 emit(name){this.dispatchEvent(new Event(name));}
}
test('冷流元数据定位被暂时重置为 0 时，在 canplay 补定位；定位完成后不重复拉回',()=>{
 const media=new Media();initialSeek(media,42);
 media.readyState=1;media.emit('loadedmetadata');assert.equal(media.currentTime,42);
 // 模拟 Chromium 在元数据到达、字节范围尚未就绪时撤销第一次定位。
 media.emit('durationchange');media.currentTime=0;media.emit('seeked');media.emit('canplay');
 assert.equal(media.currentTime,42);media.emit('seeked');media.currentTime=48;media.emit('canplay');assert.equal(media.currentTime,48);
});
test('未定长流仍接受书签时间；切歌撤销监听、超长时间夹到时长，非法时间忽略',()=>{
 const media=new Media();media.duration=Infinity;initialSeek(media,30);media.readyState=1;media.emit('loadedmetadata');assert.equal(media.currentTime,30);
 const next=new Media();const cancel=initialSeek(next,80);cancel();next.readyState=1;next.emit('loadedmetadata');assert.equal(next.currentTime,0);
 const short=new Media();short.readyState=1;short.duration=20;initialSeek(short,50);short.emit('loadedmetadata');assert.equal(short.currentTime,20);
 for(const invalid of [0,-1,NaN,Infinity]){const m=new Media();initialSeek(m,invalid);m.readyState=1;m.emit('loadedmetadata');assert.equal(m.currentTime,0);}
});
