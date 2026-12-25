import test from 'node:test';
import assert from 'node:assert/strict';
import qqAlbum from '../src/main/online/qq-digital-album.cjs';
import play from '../src/main/online/platform-audio.cjs';
import {routingReason} from '../dist/browser/desktop/online/routing-status.js';

const id='000cWPCT1EMQUP';
const paid={payplay:1,payalbumprice:2200};
const page=(mid=id,pay=paid)=>'<script>window.__INITIAL_DATA__ = {"detail":{"title":"undefined","optional":undefined},"songList":[{"mid":"'+mid+'","title_hilight":undefined,"pay":'+JSON.stringify(pay)+'}]}</script>';

test('仅接受 QQ 官方页面中相同 ID 的数字专辑付费标记，不执行页面脚本',()=>{
 assert.equal(qqAlbum.hasQqDigitalAlbumPayFlag(page(),id),true);
 assert.equal(qqAlbum.hasQqDigitalAlbumPayFlag(page('unrelated'),id),false);
 assert.equal(qqAlbum.hasQqDigitalAlbumPayFlag(page(id,{payplay:0,payalbumprice:2200}),id),false);
 assert.equal(qqAlbum.hasQqDigitalAlbumPayFlag(page(id,{payplay:1,payalbumprice:0}),id),false);
 assert.equal(qqAlbum.hasQqDigitalAlbumPayFlag('window.__INITIAL_DATA__={bad:fetch("https://invalid")}</script>',id),false);
});

test('公开曲目页不带登录信息，不跟随重定向，付费标记有限缓存',async()=>{
 let calls=0;const check=qqAlbum.createQqDigitalAlbumCheck(async(url,opts)=>{
  calls++;assert.equal(url,'https://y.qq.com/n/ryqq_v2/songDetail/'+id);
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  return new Response(page());
 });
 assert.equal(await check('../other'),false);
 assert.equal(await check(id),true);
 assert.equal(await check(id),true);
 assert.equal(calls,1);
});

function fixture(item,{paid=false,code}={}){
 let checks=0,cdn=0;
 const service=play.createPlatformAudio({
  qq:async()=>({json:{code,data:{playUrl:{[id]:item}}}}),
  qqDigitalAlbum:async()=>{checks++;return paid;},
  sessionKey:()=> 'fixture',
  fetch:async()=>{cdn++;return new Response('audio',{status:206});}
 });
 return {run:()=>service.stream('qq',id,new Request('https://local.invalid/'+id+'?quality=standard')),error:()=>service.playbackError('qq',id),checks:()=>checks,cdn:()=>cdn};
}

test('取流失败后区分付费专辑、未知、限流和明确购专；付费但有完整音源照播',async()=>{
 const absent={url:'',source:{kind:'full'},restriction:{key:'url_unavailable',hint:{message:'暂无播放链接'}}};
 const cases=[
  [fixture(absent,{paid:true}),403,/付费数字专辑/,1,0],
  [fixture(absent),403,/未返回完整音源/,1,0],
  [fixture(absent,{paid:true,code:429}),403,/请求过于频繁/,0,0],
  [fixture({url:'',restriction:{key:'purchase_required'}}),403,/提示需要购买/,0,0],
  [fixture({source:{kind:'full'},url:'https://isure.stream.qqmusic.qq.com/audio.mp3'},{paid:true}),206,null,0,1],
 ];
 for(const [f,status,label,checks,cdn] of cases){
  assert.equal((await f.run()).status,status);
  if(label)assert.match(routingReason(f.error()),label);
  assert.equal(f.checks(),checks);assert.equal(f.cdn(),cdn);
 }
});
