// QQ 音乐 / 酷狗音乐多平台账号、缓存、会员探测与歌单曲目读取单元测试
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const Module = require('node:module');
const originalLoad = Module._load;

test('QQ 音乐扫码登录、加密隔离、缓存、会员探测与歌单曲目读取', async () => {
  const handlers = new Map();
  let statusCalls = 0;
  let playlistCalls = 0;
  let lastDetailQuery = '';
  let statusFailed = false;

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
  };

  const qqServerless = {
    handleRequest: async req => {
      const url = new URL(req.url);
      if (url.pathname === '/login/qr/key') {
        return new Response(JSON.stringify({ code: 200, data: { unikey: 'qq-key-1' } }));
      }
      if (url.pathname === '/login/qr/create') {
        return new Response(JSON.stringify({ code: 200, data: { qrimg: 'data:image/png;base64,QQ==' } }));
      }
      if (url.pathname === '/login/qr/check') {
        return new Response(JSON.stringify({ code: 803 }), {
          headers: { 'set-cookie': 'qqmusic_session=secret-qq-session; Path=/; HttpOnly' },
        });
      }
      if (url.pathname === '/login/status') {
        statusCalls++;
        assert.equal(req.headers.get('X-QQ-Session'), 'secret-qq-session');
        if(statusFailed)return new Response(JSON.stringify({code:502}));
        return new Response(JSON.stringify({ code: 200, data: { profile: { nick: 'QQ听众' } } }));
      }
      if (url.pathname === '/search') return new Response(JSON.stringify({code:200,items:url.searchParams.get('keyword').includes('雲を抜け')?[{mid:'001UsFL62ogT42',name:'雲を抜け風下へ私だけ',title:'雲を抜け風下へ私だけ (Beyond the Clouds, Only Me Downwind)',artists:['ヨルシカ'],album:'雲を抜け風下へ私だけ'}]:[{mid:'001abc',name:'春泥棒',singer:[{name:'ヨルシカ'}]}]}));
      if (url.pathname === '/user/vip') {
        return new Response(JSON.stringify({ code: 200, data: { vipLevel: 'green' } }));
      }
      if (url.pathname === '/user/playlist') {
        playlistCalls++;
        return new Response(
          JSON.stringify({
            code: 200,
            playlist: [
              { dirid: 201, tid: 0, diss_name: '我喜欢', song_cnt: 2 },
              { tid: 98765, diss_name: '夜鹿精选', song_cnt: 10 },
            ],
          })
        );
      }
      if (url.pathname === '/user/playlist-detail') {
        lastDetailQuery = url.search;
        return new Response(
          JSON.stringify({
            code: 200,
            songs: [
              { mid: '001abc', name: '春泥棒', singer: [{ name: 'ヨルシカ' }], album: { name: '創作' } },
            ],
          })
        );
      }
      if (url.pathname === '/logout') {
        return new Response(JSON.stringify({ code: 200 }));
      }
      return new Response(JSON.stringify({ code: 404 }), { status: 404 });
    },
  };

  const root = path.resolve('.runtime/platform-accounts-qq-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    if (request === '@yakult-green-tea/qq-music-api/serverless') return qqServerless;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    // 未登录前禁止拉取歌单与曲目
    await assert.rejects(handlers.get('platform:playlists')(event, 'qq'));
    await assert.rejects(handlers.get('platform:tracks')(event, 'qq', '98765'));

    // 扫码并轮询登录，确保不向渲染进程泄露凭证
    const qr = await handlers.get('platform:qr')(event, 'qq');
    assert.equal(qr, 'data:image/png;base64,QQ==');
    const code = await handlers.get('platform:poll')(event, 'qq');
    assert.equal(code, 803);
    assert.equal(handlers.get('platform:has-session')(event,'qq'),true);
    assert.throws(()=>handlers.get('platform:has-session')({senderFrame:{url:'https://evil'},sender:{mainFrame:frame}},'qq'));

    // 校验状态、会员探测与 30 秒缓存命中
    const st1 = await handlers.get('platform:status')(event, 'qq');
    const st2 = await handlers.get('platform:status')(event, 'qq');
    assert.deepEqual(st1, { loggedIn: true, name: 'QQ听众', member: 'yes' });
    assert.deepEqual(st2, st1);
    assert.equal(statusCalls, 1);
    assert.equal(JSON.stringify(st1).includes('secret-qq-session'), false);

    // 校验歌单缓存与强制刷新，同时保留 dir:201 标识
    const lists1 = await handlers.get('platform:playlists')(event, 'qq');
    const lists2 = await handlers.get('platform:playlists')(event, 'qq');
    assert.equal(playlistCalls, 1);
    assert.equal(lists1[0].id, 'dir:201');
    assert.equal(lists2[1].id, '98765');
    await Promise.all([handlers.get('platform:playlists')(event, 'qq', true),handlers.get('platform:playlists')(event, 'qq', true)]);
    assert.equal(playlistCalls, 2);

    const found=await handlers.get('platform:search')(event,'qq','春泥棒');
    assert.deepEqual(found,[{id:'001abc',title:'春泥棒',artist:'ヨルシカ'}]);
    await assert.rejects(handlers.get('platform:search')(event,'qq',' '));
    await assert.rejects(handlers.get('platform:search')(event,'qq','x'.repeat(61)));
    await Promise.all([handlers.get('platform:status')(event,'qq',true),handlers.get('platform:status')(event,'qq',true)]);
    assert.equal(statusCalls,2);
    statusFailed=true;
    const uncertain=await handlers.get('platform:status')(event,'qq',true);
    assert.equal(uncertain.loggedIn,true);assert.equal(uncertain.hasSession,true);assert.ok(uncertain.statusError);
    const cloud=await handlers.get('platform:search')(event,'qq','雲を抜け風下へ私だけ');
    assert.deepEqual(cloud,[{id:'001UsFL62ogT42',title:'雲を抜け風下へ私だけ',artist:'ヨルシカ',album:'雲を抜け風下へ私だけ'}]);
    statusFailed=false;
    assert.equal((await handlers.get('platform:status')(event,'qq',true)).loggedIn,true);
    // 校验「我喜欢」歌单（dir:201）曲目读取
    const tracks = await handlers.get('platform:tracks')(event, 'qq', 'dir:201');
    assert.match(lastDetailQuery, /dirid=201/);
    assert.deepEqual(tracks, [{ id: '001abc', title: '春泥棒', artist: 'ヨルシカ', album: '創作' }]);

    // 拒绝非法歌单编号与非法平台名
    await assert.rejects(handlers.get('platform:tracks')(event, 'qq', '../evil'));
    await assert.rejects(handlers.get('platform:status')(event, 'invalid'));

    // 登出后清理状态与缓存
    await handlers.get('platform:logout')(event, 'qq');
    assert.equal(handlers.get('platform:has-session')(event,'qq'),false);
    assert.deepEqual(await handlers.get('platform:status')(event, 'qq'), { loggedIn: false });
    await assert.rejects(handlers.get('platform:search')(event,'qq','春泥棒'));
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});

test('酷狗音乐扫码登录、保守会员状态、歌单与曲目读取', async () => {
  const handlers = new Map();
  let lastTrackId = '';

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
  };

  const kugouApi = {
    register_dev: async () => ({body:{status:1,data:{dfid:'test-device-id'}}}),
    search: async params => ({body:{status:1,data:{lists:[{Hash:(params.page===2?'b':'a').repeat(32),SongName:'春泥棒',SingerName:'ヨルシカ',AlbumName:'創作'}]}}}),
    login_qr_key: async params => { assert.match(params.cookie.KUGOU_API_MID,/^\d+$/); assert.match(params.cookie.KUGOU_API_DEV,/^[A-F0-9]{32}$/); return {body:{data:{qrcode:'kg-key'}}}; },
    login_qr_create: async params => { assert.equal(params.key,'kg-key'); assert.equal(params.qrimg,true); return {body:{data:{base64:'data:image/png;base64,KG=='}}}; },
    login_qr_check: async () => ({ body: { data: { status: '4', token: 'kg-secret-token', userid: '10086' } } }),
    user_detail: async () => ({ body: { data: { nickname: '酷狗听众' } } }),
    // 不含明确会员字段时应保守返回 unknown
    user_vip_detail: async () => ({ body: { data: {} } }),
    user_playlist: async () => ({
      body: { data: { info: [{ global_collection_id: 'collection_123', name: '夜鹿收藏', count: 1 }] } },
    }),
    playlist_track_all: async params => {
      lastTrackId = params.id;
      return {
        body: {
          data: {
            songs: [{ hash: 'HASH001', name: 'ヨルシカ - だから僕は音楽を辞めた', albuminfo: { name: 'だから僕は音楽を辞めた' } }],
          },
        },
      };
    },
  };

  const root = path.resolve('.runtime/platform-accounts-kg-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    if (request === 'kugoumusicapi') return kugouApi;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    assert.equal(await handlers.get('platform:qr')(event, 'kugou'), 'data:image/png;base64,KG==');
    assert.equal(await handlers.get('platform:poll')(event, 'kugou'), 803);

    const status = await handlers.get('platform:status')(event, 'kugou');
    assert.deepEqual(status, { loggedIn: true, name: '酷狗听众', member: 'unknown' });
    assert.equal(JSON.stringify(status).includes('kg-secret-token'), false);

    const lists = await handlers.get('platform:playlists')(event, 'kugou');
    assert.equal(lists[0].id, 'collection_123');

    assert.deepEqual(await handlers.get('platform:search')(event,'kugou','春泥棒'),[{id:'a'.repeat(32),title:'春泥棒',artist:'ヨルシカ',album:'創作'}]);
    assert.equal((await handlers.get('platform:search')(event,'kugou','春泥棒',undefined,2))[0].id,'b'.repeat(32));
    const tracks = await handlers.get('platform:tracks')(event, 'kugou', 'collection_123');
    assert.equal(lastTrackId, 'collection_123');
    assert.deepEqual(tracks, [
      { id: 'HASH001', title: 'だから僕は音楽を辞めた', artist: 'ヨルシカ', album: 'だから僕は音楽を辞めた' },
    ]);
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});

test('QQ 已登录但带会话搜索遭上游 2001 拒绝时，自动回退匿名目录搜索', async () => {
  const handlers = new Map();
  const seenSessions = [];
  const seenPages = [];

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
  };

  const qqServerless = {
    handleRequest: async req => {
      const url = new URL(req.url);
      if (url.pathname === '/login/qr/key') return new Response(JSON.stringify({ code: 200, data: { unikey: 'k' } }));
      if (url.pathname === '/login/qr/create') return new Response(JSON.stringify({ code: 200, data: { qrimg: 'data:image/png;base64,AA==' } }));
      if (url.pathname === '/login/qr/check') {
        return new Response(JSON.stringify({ code: 803 }), { headers: { 'set-cookie': 'qqmusic_session=s1; Path=/' } });
      }
      if (url.pathname === '/search') {
        const session = req.headers.get('X-QQ-Session') || '';
        seenSessions.push(session);
        seenPages.push(url.searchParams.get('page'));
        // 模拟真实场景：带会话搜索返回 502 upstreamCode 2001，匿名搜索返回 200
        if (session) return new Response(JSON.stringify({ code: 502, upstreamCode: 2001 }), { status: 502 });
        return new Response(JSON.stringify({ code: 200, items: [{ mid: '003TQ3mA06OqmM', name: '春泥棒', singer: [{ name: 'ヨルシカ' }] }] }));
      }
      return new Response(JSON.stringify({ code: 404 }), { status: 404 });
    },
  };

  const root = path.resolve('.runtime/platform-accounts-qq-fallback-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    if (request === '@yakult-green-tea/qq-music-api/serverless') return qqServerless;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    await handlers.get('platform:qr')(event, 'qq');
    await handlers.get('platform:poll')(event, 'qq');
    const items = await handlers.get('platform:search')(event, 'qq', '春泥棒');
    assert.deepEqual(seenSessions, ['s1', '']);
    assert.deepEqual(items, [{ id: '003TQ3mA06OqmM', title: '春泥棒', artist: 'ヨルシカ' }]);
    // 同会话再次搜索不同关键词时直接跳过带会话请求，省去再次撞 2001 的耗时
    await handlers.get('platform:search')(event, 'qq', '花に亡霊');
    assert.deepEqual(seenSessions, ['s1', '', '']);
    // 相同关键词直接命中内存搜索缓存，不重复发请求
    await handlers.get('platform:search')(event, 'qq', '春泥棒');
    assert.deepEqual(seenSessions, ['s1', '', '']);
    const search = handlers.get('platform:search');
    await search(event, 'qq', '春泥棒', undefined, 2);
    await search(event, 'qq', '春泥棒', undefined, 2);
    for (const invalid of [-1, 0, 1.5, '2', 10001]) {
      await assert.rejects(search(event, 'qq', '春泥棒', undefined, invalid), /页码/);
    }
    assert.deepEqual(seenPages, ['1', '1', '1', '2']);
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});

test('QQ 在线歌词支持 Base64 解码原文与中文翻译、过滤占位行并命中本地磁盘缓存', async () => {
  const handlers = new Map();
  let fetchCalls = 0;

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
    net: {
      fetch: async () => {
        fetchCalls++;
        const lyric = Buffer.from('[00:15.78]高架橋を抜けたら\n[00:19.69]雲の隙間から青が覗いた\n[00:23.51]最近やけに暑いから', 'utf8').toString('base64');
        const trans = Buffer.from('[00:00.00]//\n[00:15.78]穿过高架桥\n[00:19.69]窥见云缝中的蓝天\n[00:23.51]最近天气炎热', 'utf8').toString('base64');
        return new Response(JSON.stringify({ req_0: { code: 0, data: { lyric, trans } } }));
      },
    },
  };

  const root = path.resolve('.runtime/platform-accounts-qq-lyrics-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    const first = await handlers.get('platform:lyrics')(event, 'qq', '003TQ3mA06OqmM', '春泥棒', 'ヨルシカ');
    assert.equal(fetchCalls, 1);
    assert.equal(first.tracks.original.length, 3);
    assert.equal(first.tracks.original[0].text, '高架橋を抜けたら');
    // 过滤掉 // 占位行，只保留真正的中文翻译
    assert.equal(first.tracks.translation.length, 3);
    assert.equal(first.tracks.translation[0].text, '穿过高架桥');

    // 第二次读取直接命中本地 JSON 磁盘缓存，不再发起网络请求
    const second = await handlers.get('platform:lyrics')(event, 'qq', '003TQ3mA06OqmM', '春泥棒', 'ヨルシカ');
    assert.equal(fetchCalls, 1);
    assert.deepEqual(second, first);
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});

test('QQ 带会话搜索返回 200 空列表时自动回退匿名公开目录搜索（search_type=7）', async () => {
  const handlers = new Map();
  const seenSessions = [];

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
  };

  const qqServerless = {
    handleRequest: async req => {
      const url = new URL(req.url);
      if (url.pathname === '/login/qr/key') return new Response(JSON.stringify({ code: 200, data: { unikey: 'k2' } }));
      if (url.pathname === '/login/qr/create') return new Response(JSON.stringify({ code: 200, data: { qrimg: 'data:image/png;base64,AA==' } }));
      if (url.pathname === '/login/qr/check') {
        return new Response(JSON.stringify({ code: 803 }), { headers: { 'set-cookie': 'qqmusic_session=s2; Path=/' } });
      }
      if (url.pathname === '/search') {
        const session = req.headers.get('X-QQ-Session') || '';
        seenSessions.push(session);
        // 模拟真实情况：带会话搜歌返回 200 但 items 为空数组，匿名搜歌返回真实曲目
        if (session) return new Response(JSON.stringify({ code: 200, items: [] }));
        return new Response(
          JSON.stringify({
            code: 200,
            items: [{ mid: '0047ogNG4bKurb', name: 'Silence', singer: [{ name: 'n-buna' }, { name: 'Sarah Furukawa' }] }],
          })
        );
      }
      return new Response(JSON.stringify({ code: 404 }), { status: 404 });
    },
  };

  const root = path.resolve('.runtime/platform-accounts-qq-empty-fallback-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    if (request === '@yakult-green-tea/qq-music-api/serverless') return qqServerless;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    await handlers.get('platform:qr')(event, 'qq');
    await handlers.get('platform:poll')(event, 'qq');
    const items = await handlers.get('platform:search')(event, 'qq', 'Silence feat. Sarah Furukawa n-buna');
    assert.deepEqual(seenSessions, ['s2', '']);
    assert.deepEqual(items, [{ id: '0047ogNG4bKurb', title: 'Silence', artist: 'n-buna / Sarah Furukawa' }]);
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});

test('QQ 原生歌词无时间轴或无翻译时，自动跨源补全同曲同歌手带时间轴双语歌词并持久化缓存', async () => {
  const handlers = new Map();
  let calls = 0;

  const electron = {
    ipcMain: { handle: (name, fn) => handlers.set(name, fn) },
    safeStorage: {
      isEncryptionAvailable: () => true,
      encryptString: s => Buffer.from('enc:' + s),
      decryptString: b => b.toString().replace(/^enc:/, ''),
    },
    net: {
      fetch: async url => {
        calls++;
        const href = String(url);
        if (href.includes('u.y.qq.com')) {
          // 模拟 QQ 仅返回无时间轴纯文本歌词
          const plain = Buffer.from('She lied down in the silence\nShe grabbed my hand', 'utf8').toString('base64');
          return new Response(JSON.stringify({ req_0: { code: 0, data: { lyric: plain, trans: '' } } }));
        }
        if (href.includes('cloudsearch')) {
          return new Response(
            JSON.stringify({
              result: {
                songs: [
                  { id: 999, name: 'Silence', ar: [{ name: 'Delerium' }] },
                  { id: 1407222212, name: 'Silence', ar: [{ name: 'n-buna' }, { name: 'Furukawa Sarah' }] },
                ],
              },
            })
          );
        }
        if (href.includes('song/lyric?id=1407222212')) {
          return new Response(
            JSON.stringify({
              lrc: { lyric: '[00:06.25]She lied down in the silence\n[00:15.40]She grabbed my hand\n[00:18.00]and asked me' },
              tlyric: { lyric: '[00:06.25]她静静依偎在我身侧\n[00:15.40]不经意间却十指相扣' },
            })
          );
        }
        return new Response('{}', { status: 404 });
      },
    },
  };

  const root = path.resolve('.runtime/platform-accounts-cross-lyrics-test');
  mkdirSync(root, { recursive: true });
  const frame = { url: 'file:///app' };
  const event = { senderFrame: frame, sender: { mainFrame: frame } };

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return electron;
    return originalLoad.apply(this, arguments);
  };

  try {
    delete require.cache[require.resolve('../src/main/online/platform-accounts.cjs')];
    const { registerAccounts } = require('../src/main/online/platform-accounts.cjs');
    registerAccounts(root, 'file:///app');

    const first = await handlers.get('platform:lyrics')(event, 'qq', '0047ogNG4bKurb', 'Silence', 'n-buna / Sarah Furukawa');
    assert.equal(first.tracks.original.length, 3);
    assert.equal(first.tracks.original[0].time, 6.25);
    assert.equal(first.tracks.translation[0].text, '她静静依偎在我身侧');
    const callsAfterFirst = calls;
    // 第二次读取直接命中磁盘缓存，零网络请求
    const second = await handlers.get('platform:lyrics')(event, 'qq', '0047ogNG4bKurb', 'Silence', 'n-buna / Sarah Furukawa');
    assert.equal(calls, callsAfterFirst);
    assert.deepEqual(second, first);
  } finally {
    Module._load = originalLoad;
    rmSync(root, { recursive: true, force: true });
  }
});
