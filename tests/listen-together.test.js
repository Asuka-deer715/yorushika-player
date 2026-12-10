import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
const require = createRequire(import.meta.url);
const P = require('../src/main/listen-together/protocol.cjs');
const N = require('../src/main/listen-together/netease-state.cjs');
const { TogetherRoom } = require('../src/main/listen-together/room.cjs');
const ok = data => ({ code: 200, data });
function fixture() {
  const listeners = new Set(), calls = [];
  const remote = { inRoom: false, id: 'room-1', inviterId: '22', ids: ['11', '12'], version: 10,
    playback: { songId: '11', playStatus: 'PAUSE', progress: 1000 } };
  let hook;
  const info = () => ({ roomId: remote.id, inviterId: remote.inviterId,
    roomUsers: [{ userId: 22, nickname: '自己', avatarUrl: 'http://p1.music.126.net/me.jpg' },
      { userId: 33, nickname: '同伴', avatarUrl: 'https://evil.test/me.jpg' }] });
  const session = { userId: '22', async call(name, args) {
    calls.push({ name, args });
    if (hook) { const value = await hook(name, args); if (value) return value; }
    switch (name) {
      case 'listentogether_status': return ok({ inRoom: remote.inRoom, ...(remote.inRoom ? { roomInfo: info(), playStatus: remote.playback } : {}) });
      case 'listentogether_room_create': remote.inRoom = true; return ok({ roomInfo: info() });
      case 'listentogether_room_check': return ok({ roomInfo: info(), playStatus: remote.playback });
      case 'listentogether_accept': remote.inRoom = true; remote.inviterId = args.inviterId; return ok({ success: true });
      case 'listentogether_sync_playlist_get': return ok({ playlist: { displayList: { result: remote.ids }, version: [{ userId: '22', version: remote.version }] } });
      case 'listentogether_sync_list_command': remote.ids = args.displayList ? args.displayList.split(',') : []; remote.version = args.version; return ok({ success: true });
      case 'listentogether_play_command': remote.playback = { songId: args.targetSongId, playStatus: args.playStatus, progress: args.progress }; return ok({ success: true });
      case 'listentogether_heatbeat': return ok({ playStatus: remote.playback });
      case 'listentogether_end': remote.inRoom = false; return ok({ success: true });
      case 'song_detail': return { code: 200, songs: args.ids.split(',').map(id => ({ id, name: `歌曲${id}`, ar: [{ name: '歌手' }], al: { name: '专辑' }, dt: 200000 })) };
      default: throw Error('unexpected ' + name);
    }
  } };
  const account = { openSession: async () => session, onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); } };
  const room = new TogetherRoom(account, { interval: 60000 });
  return { room, account, remote, calls, session, setHook: fn => hook = fn, change: () => { for (const fn of listeners) fn(); } };
}

test('网易云完整分享文案、三种官方域名、hash 与裸参数可解析，不接受旧 TCP 邀请', async () => {
  for (const host of ['st.music.163.com', 'y.music.163.com', 'music.163.com']) {
    assert.deepEqual(await P.parseInvite(`邀你一起听 https://${host}/listen-together/share/?roomId=room-1&inviterId=22&songId=11，`), { roomId: 'room-1', inviterId: '22' });
  }
  assert.deepEqual(await P.parseInvite('roomId=ab_C&inviterId=123'), { roomId: 'ab_C', inviterId: '123' });
  assert.deepEqual(await P.parseInvite('https://music.163.com/#/listen?roomId=r&inviterId=22'), { roomId: 'r', inviterId: '22' });
  assert.deepEqual(await P.parseInvite('https://y.music.163.com/a?params=roomId%3Dr%26inviterId%3D22'), { roomId: 'r', inviterId: '22' });
  for (const value of ['YLT1.oldcode', 'roomId=r', 'https://evil.test/?roomId=r&inviterId=22', 'https://st.music.163.com.evil.test/?roomId=r&inviterId=22', 'https://u:p@music.163.com/?roomId=r&inviterId=22', 'https://music.163.com:8443/?roomId=r&inviterId=22', 'x'.repeat(8193)]) {
    await assert.rejects(P.parseInvite(value));
  }
});

test('163cn.tv 只发一次有超时的无凭证 HEAD、不跟随重定向、不读取正文', async () => {
  let count = 0, cancelled = 0;
  const fetcher = async (url, options) => {
    count++;
    assert.equal(url, 'https://163cn.tv/test');
    assert.equal(options.method, 'HEAD'); assert.equal(options.redirect, 'manual');
    assert.ok(options.signal); assert.equal(options.headers, undefined);
    return { status: 302, headers: new Headers({ location: 'https://st.music.163.com/listen-together/share/?roomId=r&inviterId=22' }),
      body: { cancel: async () => cancelled++ }, text: () => assert.fail('body must not be read') };
  };
  assert.deepEqual(await P.parseInvite('分享 https://163cn.tv/test', fetcher), { roomId: 'r', inviterId: '22' });
  assert.equal(count, 1); assert.equal(cancelled, 1);
  for (const location of ['https://127.0.0.1/?roomId=r&inviterId=22', 'http://163cn.tv/second', 'file:///test', 'https://evil.test/']) {
    await assert.rejects(P.parseInvite('https://163cn.tv/test', async () => ({ status: 302, headers: new Headers({ location }) })));
  }
  await assert.rejects(P.parseInvite('https://163cn.tv/test', async () => ({ status: 200 })));
});

test('创建与加入参数严格验证，不接受 URL、Cookie、自定义模块或非网易云曲目控制', () => {
  for (const value of [{ cookie: 'secret' }, { songId: 'https://test' }, { songIds: Array(201).fill('1') }]) assert.throws(() => P.options(value));
  for (const value of [{ commandType: 'PLAY', songId: '1', positionMs: NaN, playing: true },
    { commandType: 'GOTO', songId: 'qq:x', positionMs: 0, playing: true },
    { commandType: 'PLAY', songId: '1', positionMs: 0, playing: true, cookie: 'secret' }]) assert.throws(() => P.command(value));
  assert.deepEqual(P.songIds(['1', '1', '2']), ['1', '2']);
});

test('创建官方房间并初始化歌单与播放，返回标准链接与经过白名单过滤的成员', async () => {
  const f = fixture();
  try {
    const state = await f.room.create({ songId: '11', songIds: ['12'] });
    assert.equal(state.provider, 'netease'); assert.equal(state.status, 'connected'); assert.equal(state.canControl, true);
    assert.equal(state.roomId, 'room-1'); assert.equal(state.members[0].avatarUrl, 'https://p1.music.126.net/me.jpg');
    assert.equal(state.members[1].avatarUrl, undefined);
    const link = new URL(state.invite); assert.equal(link.hostname, 'st.music.163.com');
    assert.equal(link.searchParams.get('inviterId'), '22'); assert.equal(link.searchParams.get('songId'), '11');
    assert.equal(state.playback.track.title, '歌曲11'); assert.equal(state.playback.playing, true);
    const list = f.calls.find(x => x.name === 'listentogether_sync_list_command').args;
    assert.equal(list.displayList, '11,12'); assert.equal(list.randomList, '11,12'); assert.ok(list.version > 10);
    assert.equal(JSON.stringify(state).includes('cookie'), false);
  } finally { await f.room.leave(); }
});

test('接受邀请后读取房间状态，房客可双向控播与更新列表，序号及版本递增', async () => {
  const f = fixture();
  try {
    const state = await f.room.join('roomId=room-1&inviterId=33');
    assert.equal(state.role, 'guest'); assert.equal(state.canControl, true);
    assert.deepEqual(state.songIds, ['11', '12']);
    const cmd = { songId: '12', positionMs: 2345, playing: true, commandType: 'PLAY' };
    await f.room.reportCommand(cmd);
    await f.room.reportCommand({ ...cmd, commandType: 'SEEK', positionMs: 8000 });
    await f.room.syncPlaylist(['12']); await f.room.syncPlaylist(['11', '12']);
    const commands = f.calls.filter(x => x.name === 'listentogether_play_command').map(x => x.args);
    assert.ok(commands[1].clientSeq > commands[0].clientSeq); assert.equal(commands[1].commandType, 'seek');
    const versions = f.calls.filter(x => x.name === 'listentogether_sync_list_command').map(x => x.args.version);
    assert.ok(versions[1] > versions[0]);
    await assert.rejects(f.room.join('roomId=room-1&inviterId=33'), /先退出/);
    assert.throws(() => f.room.reaction(), /不支持/);
  } finally { await f.room.leave(); }
});

test('checkStatus 不自动建房，attachCurrentRoom 接管手机已加入的房间而不发送 accept', async () => {
  const f = fixture();
  try {
    assert.equal((await f.room.checkStatus()).inRoom, false);
    assert.equal(f.room.snapshot().status, 'idle');
    f.remote.inRoom = true; f.remote.inviterId = '33';
    assert.equal((await f.room.checkStatus()).roomId, 'room-1');
    const attached = await f.room.attachCurrentRoom();
    assert.equal(attached.role, 'guest'); assert.equal(attached.playback.track.ids.netease, '11');
    assert.equal(f.calls.filter(x => /create|accept/.test(x.name)).length, 0);
  } finally { await f.room.leave(); }
});

test('已有官方房间时 create 复用房间，不重复创建或覆盖手机歌单', async () => {
  const f = fixture(); f.remote.inRoom = true;
  try {
    await f.room.create({ songId: '99' });
    assert.equal(f.calls.some(x => x.name === 'listentogether_room_create'), false);
    assert.equal(f.calls.some(x => x.name === 'listentogether_sync_list_command'), false);
  } finally { await f.room.leave(); }
});

test('心跳合并在途请求并取得远端切歌、暂停、进度；结束码平顺退出', async () => {
  const f = fixture();
  try {
    await f.room.create(); f.remote.playback = { songId: '12', playStatus: 'PAUSE', progress: 9000 };
    let release, entered;
    const started = new Promise(resolve => entered = resolve);
    f.setHook(async name => { if (name === 'listentogether_heatbeat') { entered(); await new Promise(resolve => release = resolve); } });
    const first = f.room.poll(), second = f.room.poll(); assert.equal(first, second);
    await started; release(); await first;
    assert.equal(f.calls.filter(x => x.name === 'listentogether_heatbeat').length, 1);
    assert.equal(f.room.snapshot().playback.positionMs, 9000); assert.equal(f.room.snapshot().playback.track.ids.netease, '12');
    f.setHook(async name => name === 'listentogether_heatbeat' ? { code: 488 } : undefined);
    await f.room.poll(); assert.equal(f.room.snapshot().status, 'idle'); assert.equal(f.room.session, null);
  } finally { await f.room.leave(); }
});

test('网络故障保留房间并等待重连；恢复后刷新，NOT_IN_ROOM 和状态 inRoom=false 自动清理', async () => {
  const f = fixture();
  try {
    await f.room.create();
    f.setHook(async name => { if (name === 'listentogether_heatbeat') throw Error('测试网络中断'); });
    await f.room.poll(); assert.equal(f.room.snapshot().status, 'reconnecting'); assert.equal(f.room.advice(0, true).action, 'wait');
    f.setHook(null); await f.room.poll(); assert.equal(f.room.snapshot().status, 'connected');
    f.remote.inRoom = false; await f.room.poll(); assert.equal(f.room.snapshot().status, 'idle');
    f.setHook(async name => name === 'listentogether_status' ? { code: 'NOT_IN_ROOM' } : undefined);
    assert.equal((await f.room.checkStatus()).inRoom, false);
  } finally { await f.room.leave(); }
});

test('退出/切号立即清定时器与本机状态，不能由迟到的创建响应复活房间', async () => {
  const f = fixture(); let release, entered;
  const started = new Promise(resolve => entered = resolve);
  f.setHook(async name => {
    if (name === 'listentogether_room_create') { entered(); await new Promise(resolve => release = resolve); return ok({ roomInfo: { roomId: 'late-room' } }); }
  });
  const creating = f.room.create(); const rejected = assert.rejects(creating, /取消/);
  await started; const leaving = f.room.leave(); release(); await rejected; await leaving;
  assert.equal(f.room.snapshot().status, 'idle');
  assert.equal(f.calls.some(x => x.name === 'listentogether_end' && x.args.roomId === 'late-room'), true);
  f.setHook(null); await f.room.create();
  f.change(); assert.equal(f.room.snapshot().status, 'idle'); await f.room.tail;
  assert.equal(f.room.session, null); assert.equal(f.room.snapshot().playback, undefined);
});

test('无登录、过期登录、初始同步失败都有可读错误且不残留房间', async () => {
  const f = fixture();
  f.account.openSession = async () => { throw Error('请先登录网易云音乐账号'); };
  await assert.rejects(f.room.create(), /请先登录/);
  f.account.openSession = async () => f.session;
  f.setHook(async name => name === 'listentogether_status' ? { code: 401 } : undefined);
  await assert.rejects(f.room.create(), /登录已过期/);
  assert.equal(f.calls.some(x => x.name === 'listentogether_room_create'), false);
  f.setHook(async name => name === 'listentogether_sync_playlist_get' ? { code: 500 } : undefined);
  await assert.rejects(f.room.create(), /未成功/);
  assert.equal(f.room.snapshot().status, 'idle'); assert.equal(f.calls.at(-1).name, 'listentogether_end');
});

test('同步建议按毫秒推算，缓冲等待、小差倍速、大差 seek；纯本地曲目不能上报官方房间', async () => {
  const f = fixture();
  try {
    await f.room.create();
    await f.room.sync({ track: { ids: { netease: '11' } }, playing: false, positionMs: 1000, playbackRate: 1, queue: [] });
    assert.equal(f.room.advice(0, false).action, 'wait');
    assert.equal(f.room.advice(0, true).action, 'seek');
    const p = { track: { durationMs: 10000 }, positionMs: 1000, atMs: 1000, playing: true, playbackRate: 1 };
    assert.equal(P.advice(p, 1900, true, 0, 2000).action, 'rate');
    assert.equal(P.advice(p, 0, true, 0, 2000).action, 'seek');
    assert.throws(() => f.room.sync({ track: { title: '本地' }, playing: true, positionMs: 0, playbackRate: 1, queue: [] }), /指令无效/);
    assert.throws(() => f.room.advice(NaN, true));
  } finally { await f.room.leave(); }
});

test('上游标准列表和命令结构归一化，不透传未知字段或平台凭证', () => {
  assert.deepEqual(N.playlist(ok({ playlist: { displayList: { result: ['11', 'bad', 12] } } })), ['11', '12']);
  assert.deepEqual(N.playback(ok({ commandInfo: JSON.stringify({ targetSongId: '11', playStatus: 'PLAY', progress: 10 }) })), { songId: '11', playing: true, positionMs: 10 });
  assert.equal(N.playback(ok({ playStatus: 'PAUSE' })), undefined);
  assert.equal(N.avatar('https://p1.music.126.net.evil.test/img'), undefined);
});

test('IPC 限定主窗口、房间 owner；窗口销毁和退出应用调用官方 end', async () => {
  const f = fixture(), handlers = new Map(), app = new EventEmitter(); let quits = 0;
  app.quit = () => quits++;
  const Module = require('node:module'), load = Module._load;
  Module._load = function(name, ...args) { return name === 'electron' ? { ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, app } : load.call(this, name, ...args); };
  let room;
  try { room = require('../src/main/listen-together/ipc.cjs').registerListenTogether('file:///app', f.account); }
  finally { Module._load = load; }
  const frame = { url: 'file:///app' }, sender = new EventEmitter();
  sender.mainFrame = frame; sender.send = () => {}; sender.isDestroyed = () => false;
  const event = { sender, senderFrame: frame }, call = (name, ...args) => handlers.get('listen-together:' + name)(event, ...args);
  try {
    assert.throws(() => handlers.get('listen-together:create')({ sender, senderFrame: { url: 'file:///app' } }), /来源/);
    await call('create', { songId: '11' });
    const other = { ...sender, mainFrame: frame }; assert.throws(() => handlers.get('listen-together:state')({ sender: other, senderFrame: frame }), /其他窗口/);
    sender.emit('destroyed'); await room.tail; assert.equal(room.snapshot().status, 'idle');
    await call('attach'); // no room now
    await call('create');
    let prevented = false;
    app.emit('before-quit', { preventDefault: () => prevented = true });
    await room.tail; await new Promise(resolve => setImmediate(resolve));
    assert.equal(prevented, true); assert.equal(quits, 1);
    assert.ok(f.calls.filter(x => x.name === 'listentogether_end').length >= 2);
  } finally { await room.leave(); await f.room.leave(); }
});


test('元数据暂不可读不退房；控播返回结束码立即回到 idle',async()=>{
 const f=fixture();
 f.setHook(async name=>{if(name==='song_detail')throw Error('网络故障');});
 try{
  const state=await f.room.create();assert.equal(state.status,'connected');assert.equal(state.playback.track.ids.netease,'11');
  f.setHook(async name=>name==='listentogether_play_command'?{code:488}:undefined);
  await assert.rejects(f.room.reportCommand({commandType:'PLAY',songId:'11',positionMs:0,playing:true}),/已结束/);
  assert.equal(f.room.snapshot().status,'idle');
 }finally{await f.room.leave();}
});

test('退房丢弃队列中的旧账号检查，不被积压请求拖延',async()=>{
 const f=fixture();let release,entered;
 const started=new Promise(resolve=>entered=resolve);
 f.setHook(async name=>{if(name==='listentogether_status'){entered();await new Promise(resolve=>release=resolve);return ok({inRoom:false});}});
 const pending=Array.from({length:8},()=>f.room.checkStatus());const results=Promise.allSettled(pending);
 await started;const leaving=f.room.leave();release();await leaving;
 assert.equal(f.calls.filter(x=>x.name==='listentogether_status').length,1);
 assert.ok((await results).slice(1).every(x=>x.status==='rejected'));
});
test('普通心跳进度即使反复倒退也不刷新同曲播放基准或操作修订号',async()=>{
 const f=fixture();try{await f.room.create();const before=f.room.snapshot().playback;
 for(const progress of [90000,0,100,20000,5]){f.remote.playback={songId:'11',playStatus:'PAUSE',progress};await f.room.poll();const pb=f.room.snapshot().playback;assert.equal(pb.positionMs,before.positionMs);assert.equal(pb.revision,before.revision);}
 }finally{await f.room.leave();}
});
test('远端明确SEEK只消费一次，重复/乱序命令和后续旧进度不覆盖已执行位置',async()=>{
 const f=fixture();try{await f.room.create();let seq=10;
 f.setHook(async name=>name==='listentogether_heatbeat'?ok({commandInfo:{targetSongId:'11',playStatus:'PAUSE',progress:9000,commandType:'seek',userId:'33',serverSeq:seq}}):undefined);
 await f.room.poll();const pb=f.room.snapshot().playback;assert.equal(pb.positionMs,9000);assert.equal(pb.operation.type,'SEEK');assert.equal(pb.operation.origin,'remote');
 await f.room.poll();assert.equal(f.room.snapshot().playback.revision,pb.revision);seq=9;await f.room.poll();assert.equal(f.room.snapshot().playback.revision,pb.revision);
 f.setHook(undefined);await f.room.poll();assert.equal(f.room.snapshot().playback.positionMs,9000);
 }finally{await f.room.leave();}
});
test('本机采样只供官方心跳，不发送控播或改写房间操作；非法输入拒绝',async()=>{
 const f=fixture();try{await f.room.create();const before=f.room.snapshot().playback;
 f.room.sample({songId:'11',positionMs:54321,playing:false});await f.room.poll();const heartbeat=f.calls.filter(x=>x.name==='listentogether_heatbeat').at(-1);
 assert.equal(heartbeat.args.progress,54321);assert.equal(f.room.snapshot().playback.revision,before.revision);assert.equal(f.calls.filter(x=>x.name==='listentogether_play_command').length,0);
 assert.throws(()=>f.room.sample({songId:'11',positionMs:NaN,playing:true}));assert.throws(()=>f.room.sample({songId:'11',positionMs:1,playing:true,cookie:'no'}));
 }finally{await f.room.leave();}
});
test('本机主动拖动后的普通迟到快照不能回滚，操作标记保留本机来源',async()=>{
 const f=fixture();try{await f.room.create();await f.room.reportCommand({commandType:'SEEK',songId:'11',positionMs:45000,playing:false});
 f.remote.playback={songId:'11',playStatus:'PAUSE',progress:1000};await f.room.poll();const pb=f.room.snapshot().playback;assert.equal(pb.positionMs,45000);assert.equal(pb.operation.origin,'local');
 }finally{await f.room.leave();}
});
test('前端决策：入房/换歌对齐一次，普通进度不seek，明确拖动一次，启停不覆盖位置',async()=>{
 const {togetherOperationAction}=await import('../dist/browser/desktop/online/together-operation.js');
 const pb={track:{songId:'11'},playing:true,positionMs:10000},seen=new Set();
 assert.equal(togetherOperationAction(pb,'netease:11','',seen),'align');
 for(const positionMs of [0,80000,10])assert.equal(togetherOperationAction({...pb,positionMs},'netease:11','netease:11',seen),'none');
 const seek={...pb,operation:{id:'remote-1',type:'SEEK',origin:'remote'}};assert.equal(togetherOperationAction(seek,'netease:11','netease:11',seen),'seek');seen.add('remote-1');assert.equal(togetherOperationAction(seek,'netease:11','netease:11',seen),'none');
 for(const type of ['PLAY','PAUSE'])assert.equal(togetherOperationAction({...pb,operation:{id:type,type,origin:'remote'}},'netease:11','netease:11',seen),'state');
 assert.equal(togetherOperationAction({...seek,operation:{...seek.operation,id:'local',origin:'local'}},'netease:11','netease:11',seen),'none');
});
test('已识别的远端暂停/继续不被后续无标识旧状态覆盖；自身SEEK回声不重新执行',async()=>{
 const f=fixture();try{await f.room.create();await f.room.reportCommand({commandType:'SEEK',songId:'11',positionMs:10000,playing:false});const revision=f.room.snapshot().playback.revision;
 f.setHook(async name=>name==='listentogether_heatbeat'?ok({commandInfo:{targetSongId:'11',playStatus:'PAUSE',progress:10000,commandType:'SEEK',commandId:'self-echo',userId:'22',clientSeq:1}}):undefined);await f.room.poll();assert.equal(f.room.snapshot().playback.revision,revision);
 f.setHook(async name=>name==='listentogether_heatbeat'?ok({commandInfo:{targetSongId:'11',playStatus:'PLAY',progress:12000,commandType:'PLAY',commandId:'peer-play',userId:'33',serverSeq:20}}):undefined);await f.room.poll();assert.equal(f.room.snapshot().playback.playing,true);assert.equal(f.room.snapshot().playback.operation.id,'33:peer-play');
 }finally{await f.room.leave();}
});
test('远端seek在长时间缓冲后才触发seeked也不回发，真正用户拖到别处仍可同步',async()=>{
 const {TogetherSeekEcho}=await import('../dist/browser/desktop/online/together-operation.js');const echo=new TogetherSeekEcho();echo.expect('netease:11',45000);assert.equal(echo.consume('netease:11',45020),true);assert.equal(echo.consume('netease:11',45020),false);
 echo.expect('netease:11',45000);assert.equal(echo.consume('netease:11',10000),false);echo.expect('netease:11',45000);assert.equal(echo.consume('netease:12',45000),false);
});
test('没有顺序信息的进度/随机ID不猜测拖动；有顺序的操作可一次消费',()=>{
 const {OperationGate}=require('../src/main/listen-together/operation-gate.cjs');const gate=new OperationGate();
 assert.equal(gate.accept({progress:30000}),null);assert.equal(gate.accept({commandType:'SEEK',commandId:'random-id'}),null);
 assert.equal(gate.accept({commandType:'SEEK',commandId:'new',userId:33,serverSeq:2}).type,'SEEK');assert.equal(gate.accept({commandType:'SEEK',commandId:'old',userId:33,serverSeq:1}),null);
});
