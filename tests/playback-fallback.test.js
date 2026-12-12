import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),ts=require('typescript');
const exports={};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/desktop/online/playback-fallback.ts',import.meta.url),'utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
  {exports,require:name=>name.includes('track-identity')?require('../dist/browser/desktop/online/track-identity.js'):name.includes('track-editions')?require('../dist/browser/desktop/online/track-editions.js'):name.includes('i18n')?require('../dist/browser/desktop/localization/i18n.js'):({loadSourceOrder:()=>['qq','kugou','netease']})});
const {OnlinePlaybackFallback,matchOnlineTrack}=exports;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
class FakePlayer extends EventTarget{
  current={id:'qq:abc',name:'ヨルシカ - 春泥棒',kind:'audio',url:'local-media://qq/abc',missing:false};
  queue=[this.current];played=[];
  async play(item,queue){this.current=item;this.queue=queue;this.played.push(item.id);this.dispatchEvent(new Event('play-session'));}
}
test('拒绝错歌手、现场版本及歧义，只匹配唯一同曲同歌手；支持自动排除 LIVE 专辑与按专辑名消歧',()=>{
  const track={id:'a',title:'春泥棒',artist:'ヨルシカ'};
  assert.equal(matchOnlineTrack([{...track,artist:'Other'}],'春泥棒','ヨルシカ'),null);
  assert.equal(matchOnlineTrack([{...track,title:'春泥棒 (Live)'}],'春泥棒','ヨルシカ'),null);
  assert.equal(matchOnlineTrack([track,{...track,id:'b'}],'春泥棒','ヨルシカ'),null);
  assert.equal(matchOnlineTrack([track],'春泥棒','Yorushika').id,'a');
  // QQ 搜索同名歌曲同时返回录音室专辑与 LIVE「月光」专辑时，自动保留录音室版
  assert.equal(
    matchOnlineTrack(
      [
        {id:'studio-1',title:'だから僕は音楽を辞めた',artist:'ヨルシカ',album:'だから僕は音楽を辞めた'},
        {id:'live-1',title:'だから僕は音楽を辞めた',artist:'ヨルシカ',album:'ヨルシカ LIVE「月光」'},
      ],
      'だから僕は音楽を辞めた',
      'ヨルシカ'
    ).id,
    'studio-1'
  );
  // 存在单曲版与专辑版两个录音室条目时，通过专辑提示精确消歧
  assert.equal(
    matchOnlineTrack(
      [
        {id:'single-1',title:'花に亡霊',artist:'ヨルシカ',album:'花に亡霊'},
        {id:'album-1',title:'花に亡霊',artist:'ヨルシカ',album:'盗作'},
      ],
      '花に亡霊',
      'ヨルシカ',
      '盗作'
    ).id,
    'album-1'
  );
  // 兼容目录标题含 feat. 合作歌手而平台将合作歌手放入歌手栏的情况，仍拒绝无关歌手
  assert.equal(
    matchOnlineTrack(
      [
        {id:'wrong-1',title:'Silence',artist:'Delerium / Sarah McLachlan'},
        {id:'right-1',title:'Silence',artist:'n-buna / Sarah Furukawa'},
      ],
      'Silence feat. Sarah Furukawa',
      'n-buna'
    ).id,
    'right-1'
  );
});
test('试听失败后按用户顺序尝试酷狗再网易云，不循环重试，保留队列位置',async()=>{
  const player=new FakePlayer(),calls=[],messages=[];
  const fallback=new OnlinePlaybackFallback(player,async p=>{calls.push(p);return [{id:p==='kugou'?'a'.repeat(32):'123',title:'春泥棒',artist:'ヨルシカ'}];},m=>messages.push(m),()=>['qq','kugou','netease']);
  fallback.handleFailure('QQ 仅有试听');await tick();assert.equal(player.current.id,'kugou:'+'a'.repeat(32));
  fallback.handleFailure('酷狗无权限');await tick();assert.equal(player.current.id,'netease:123');
  fallback.handleFailure('网易云无权限');await tick();assert.equal(calls.join(','),'kugou,netease');
  assert.equal(player.queue[0].id,'netease:123');assert.match(messages.at(-1),/没有可播放的完整音源/);
});
test('用户切歌后旧搜索不得抢回播放；同一失败不重复启动搜索',async()=>{
  const player=new FakePlayer();let release,calls=0;
  const pending=new Promise(resolve=>release=resolve);
  const fallback=new OnlinePlaybackFallback(player,async()=>{calls++;return pending;},()=>{},()=>['qq','kugou','netease']);
  fallback.handleFailure('拒绝');fallback.handleFailure('重复事件');assert.equal(calls,1);
  await player.play({...player.current,id:'local-song'},[]);
  release([{id:'a'.repeat(32),title:'春泥棒',artist:'ヨルシカ'}]);await tick();
  assert.equal(player.current.id,'local-song');assert.equal(player.played.length,1);
});
test('网易云失败时优先回退排第一的 QQ 音乐，并安静跳过未登录的酷狗',async()=>{
  const player=new FakePlayer();
  player.current={id:'netease:123',name:'ヨルシカ - 春泥棒',kind:'audio',url:'local-media://netease/123',missing:false};
  player.queue=[player.current];
  const calls=[],messages=[];
  const fallback=new OnlinePlaybackFallback(
    player,
    async p=>{calls.push(p);if(p==='qq')return [{id:'003TQ3mA06OqmM',title:'春泥棒',artist:'ヨルシカ'}];throw Error('请先登录酷狗音乐');},
    m=>messages.push(m),
    ()=>['qq','netease','kugou'],
    async p=>p!=='kugou'
  );
  fallback.handleFailure('网易云仅有试听');await tick();
  assert.equal(player.current.id,'qq:003TQ3mA06OqmM');
  assert.deepEqual(calls,['qq']);
  fallback.handleFailure('QQ 无权限');await tick();
  // 未登录的酷狗已被安静跳过，不应出现在报错里
  assert.equal(calls.includes('kugou'),false);
  assert.equal(messages.at(-1).includes('酷狗'),false);
});
