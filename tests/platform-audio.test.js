import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createPlatformAudio, checkedAudioUrl } = require('../src/main/online/platform-audio.cjs');
const hash = 'a'.repeat(32);

function setup() {
  let session = 'session';
  let qqItem = { url: 'http://isure.stream.qqmusic.qq.com/song.mp3', source: { kind: 'full' } };
  let kgBody = { status: 1, is_free_part: 0, url: ['https://fs.w.kugou.com/song.mp3'] };
  let upstreamStatus = 206;
  let lookup = 0;
  let fetchCalls = [];
  let qqResponse = null;
  let qqHandler = null;
  let fetchHandler = null;
  const service = createPlatformAudio({
    sessionKey: () => session,
    getKugouSession: () => ({ token: 'private' }),
    qq: async (route, params, token) => {
      lookup++;
      assert.equal(route, '/getMusicPlay');
      assert.ok(['320', '128'].includes(params.quality));
      assert.equal(params.preview, '0');
      assert.equal(token, session);
      if (qqHandler) return qqHandler(params, token);
      return qqResponse ?? { json: { data: { playUrl: { [params.songmid]: qqItem } } } };
    },
    kugouCall: async (method, params) => {
      lookup++;
      assert.equal(method, 'song_url');
      assert.equal(params.free_part, false);
      assert.equal(params.cookie.token, 'private');
      return { body: kgBody };
    },
    fetch: async (url, options) => {
      fetchCalls.push({ url, options });
      if (fetchHandler) return fetchHandler(url, options);
      return new Response(options.method === 'HEAD' ? null : upstreamStatus === 416 ? null : 'bytes', {
        status: upstreamStatus,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Range': upstreamStatus === 416 ? 'bytes */100' : 'bytes 0-4/100',
          'Accept-Ranges': 'bytes',
          'Set-Cookie': 'must-not-leak',
        },
      });
    },
  });
  return {
    service,
    setSession: v => (session = v),
    setQq: v => (qqItem = v),
    setQqResponse: v => (qqResponse = v),
    setQqHandler: v => (qqHandler = v),
    setFetchHandler: v => (fetchHandler = v),
    setKg: v => (kgBody = v),
    setStatus: v => (upstreamStatus = v),
    calls: () => fetchCalls,
    lookups: () => lookup,
  };
}

test('QQ高档位仅试听时继续验证同账号128完整音源，两档试听仍拒绝',async()=>{
 const x=setup(),qualities=[];
 x.setQqHandler(params=>{qualities.push(params.quality);return {json:{data:{playUrl:{[params.songmid]:params.quality==='320'?{preview:true,source:{kind:'preview'}}:{url:'https://isure.stream.qqmusic.qq.com/song.mp3',source:{kind:'full'}}}}}};});
 assert.equal((await x.service.stream('qq','abc',new Request('local-media://qq/abc'))).status,206);
 assert.deepEqual(qualities,['320','128']);assert.equal(x.calls().length,1);
 const denied=setup();denied.setQq({preview:true,source:{kind:'preview'}});
 assert.equal((await denied.service.stream('qq','abc',new Request('local-media://qq/abc'))).status,403);assert.equal(denied.calls().length,0);
});

test('两平台仅代理已授权完整音源，透传 Range/HEAD、命中短期直链缓存且不透传上游 Cookie', async () => {
  for (const [p, id] of [['qq', 'abc'], ['kugou', hash]]) {
    const x = setup();
    const response = await x.service.stream(p, id, new Request(`local-media://${p}/${id}`, { headers: { Range: 'bytes=0-4' } }));
    assert.equal(response.status, 206);
    assert.equal(await response.text(), 'bytes');
    assert.equal(response.headers.get('content-range'), 'bytes 0-4/100');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(x.calls()[0].options.headers.Range, 'bytes=0-4');
    assert.equal(x.calls()[0].options.redirect, 'manual');
    assert.match(x.calls()[0].url, /^https:/);
    const head = await x.service.stream(p, id, new Request(`local-media://${p}/${id}`, { method: 'HEAD' }));
    assert.equal(await head.text(), '');
    assert.equal(x.calls()[1].options.method, 'HEAD');
    x.setStatus(416);
    const range = await x.service.stream(p, id, new Request(`local-media://${p}/${id}`, { headers: { Range: 'bytes=200-' } }));
    assert.equal(range.status, 416);
    assert.equal(range.headers.get('content-range'), 'bytes */100');
    // 同一会话连续 3 次请求只做 1 次上游取链，后续直接命中短期内存直链缓存
    assert.equal(x.lookups(), 1);
  }
});

test('拒绝无登录、非法编号、试听、未知完整性、加密和越界域名，保存可读错误', async () => {
  const x = setup();
  x.setSession('');
  assert.equal((await x.service.stream('qq', 'abc', new Request('local-media://qq/abc'))).status, 401);
  assert.equal(x.lookups(), 0);
  assert.match(x.service.playbackError('qq', 'abc'), /登录/);
  x.setSession('session');
  for (const item of [
    { url: 'https://isure.stream.qqmusic.qq.com/s.mp3', preview: true, source: { kind: 'full' } },
    { url: 'https://isure.stream.qqmusic.qq.com/s.mp3', source: { kind: 'unknown' } },
    { url: 'https://evil.example/s.mp3', source: { kind: 'full' } },
    { url: 'https://isure.stream.qqmusic.qq.com/s.mp3', restriction: { key: 'membership_required' }, source: { kind: 'full' } },
  ]) {
    x.setQq(item);
    assert.equal((await x.service.stream('qq', 'abc', new Request('local-media://qq/abc'))).status, 403);
  }
  for (const body of [
    { status: 1, url: ['https://fs.w.kugou.com/s.mp3'] },
    { status: 1, is_free_part: 1, url: ['https://fs.w.kugou.com/s.mp3'] },
    { status: 1, is_free_part: 0, url: ['https://fs.w.kugou.com/yp/p_0_100/s.mp3'] },
    { status: 1, is_free_part: 0, url: ['https://fs.w.kugou.com/s.mgg'] },
    { status: 0, is_free_part: 0, url: ['https://fs.w.kugou.com/s.mp3'] },
  ]) {
    x.setKg(body);
    assert.equal((await x.service.stream('kugou', hash, new Request(`local-media://kugou/${hash}`))).status, 403);
  }
  assert.equal(x.calls().length, 0);
  assert.equal((await x.service.stream('kugou', '../x', new Request('local-media://kugou/x'))).status, 400);
  for (const raw of [
    'https://kugou.com.evil.example/a',
    'https://user:pw@fs.w.kugou.com/a',
    'https://fs.w.kugou.com:8888/a',
    'file:///audio',
  ]) {
    assert.throws(() => checkedAudioUrl('kugou', raw));
  }
});

test('不跟随重定向，服务器拒绝时向播放器保留可读错误', async () => {
  const x = setup();
  for (const code of [302, 403, 500]) {
    x.setStatus(code);
    const response = await x.service.stream('qq', 'abc', new Request('local-media://qq/abc'));
    assert.equal(response.status, code === 403 ? 403 : 502);
    assert.match(x.service.playbackError('qq', 'abc'), new RegExp(String(code)));
  }
});

test('合并并发取链，账号切换后不转发旧会话音源', async () => {
  let release;
  let session = 'first';
  let lookups = 0;
  let fetches = 0;
  const pending = new Promise(resolve => (release = resolve));
  const service = createPlatformAudio({
    sessionKey: () => session,
    getKugouSession: () => null,
    qq: async () => {
      lookups++;
      await pending;
      return { json: { data: { playUrl: { abc: { url: 'https://isure.stream.qqmusic.qq.com/a.mp3', source: { kind: 'full' } } } } } };
    },
    kugouCall: async () => {},
    fetch: async () => {
      fetches++;
      return new Response('audio');
    },
  });
  const a = service.stream('qq', 'abc', new Request('local-media://qq/abc'));
  const b = service.stream('qq', 'abc', new Request('local-media://qq/abc'));
  await Promise.resolve();
  assert.equal(lookups, 1);
  session = 'second';
  release();
  assert.deepEqual((await Promise.all([a, b])).map(r => r.status), [401, 401]);
  assert.equal(fetches, 0);
});

test('QQ 会话失效返回 401 时给出重新扫码提示，且带限制说明时透传脱敏原因', async () => {
  const x = setup();
  x.setQqResponse({ json: { code: 401, message: 'Login required' } });
  assert.equal((await x.service.stream('qq', 'abc', new Request('local-media://qq/abc'))).status, 403);
  assert.match(x.service.playbackError('qq', 'abc'), /登录状态已失效/);
  x.setQqResponse(null);
  x.setQq({ url: '', restriction: { key: 'membership_required', hint: { message: '该歌曲需要绿钻会员播放' } } });
  assert.equal((await x.service.stream('qq', 'abc', new Request('local-media://qq/abc'))).status, 403);
  assert.match(x.service.playbackError('qq', 'abc'), /绿钻会员/);
});

test('QQ 320 因会员档位受限而 128 可播时自动降级并记住本会话档位；缓存直链遇 CDN 403 自动刷新重取', async () => {
  const x = setup();
  const seenQualities = [];
  let version = 1;
  x.setQqHandler(params => {
    seenQualities.push(`${params.songmid}:${params.quality}`);
    if (params.quality === '320') {
      return { json: { data: { playUrl: { [params.songmid]: { url: '', restriction: { key: 'membership_required' } } } } } };
    }
    return {
      json: {
        data: {
          playUrl: {
            [params.songmid]: { url: `https://isure.stream.qqmusic.qq.com/${params.songmid}-v${version}.mp3`, source: { kind: 'full' } },
          },
        },
      },
    };
  });
  // 第 1 首先试 320 失败后自动降到 128 拿到完整音源
  assert.equal((await x.service.stream('qq', 'song1', new Request('local-media://qq/song1'))).status, 206);
  // 第 2 首直接以 128 起手，1 次请求直出
  assert.equal((await x.service.stream('qq', 'song2', new Request('local-media://qq/song2'))).status, 206);
  assert.deepEqual(seenQualities, ['song1:320', 'song1:128', 'song2:128']);

  // 模拟已缓存的 v1 直链在 CDN 侧返回 403 过期：自动清缓存重取 v2 并成功播放
  version = 2;
  x.setFetchHandler(url => {
    if (url.includes('-v1.mp3')) return new Response(null, { status: 403 });
    return new Response('fresh-bytes', { status: 200 });
  });
  const retried = await x.service.stream('qq', 'song1', new Request('local-media://qq/song1'));
  assert.equal(retried.status, 200);
  assert.equal(await retried.text(), 'fresh-bytes');
});


test('QQ/酷狗未缓存首次定位：并发元数据和非零 Range 独立响应但仅取链一次',async()=>{
 for(const [platform,id] of [['qq','bookmark'],['kugou',hash]]){
  const x=setup();
  x.setFetchHandler(async(url,options)=>{
   const range=options.headers.Range;
   return new Response(range?'56789':'0123456789',{status:range?206:200,headers:{'Content-Length':range?'5':'10',...(range?{'Content-Range':'bytes 5-9/10'}:{})}});
  });
  const request=range=>new Request(`local-media://${platform}/${id}`,{headers:range?{Range:range}:{}});
  const [whole,part]=await Promise.all([x.service.stream(platform,id,request()),x.service.stream(platform,id,request('bytes=5-'))]);
  assert.equal(whole.status,200);assert.equal(part.status,206);assert.equal(await part.text(),'56789');assert.equal(part.headers.get('content-range'),'bytes 5-9/10');assert.equal(part.headers.get('accept-ranges'),'bytes');assert.equal(part.headers.get('content-length'),'5');assert.equal(x.lookups(),1);
  assert.equal(x.calls()[1].options.headers.Range,'bytes=5-');
 }
});

test('QQ capability, throttling and service errors are not reported as missing purchase rights',async()=>{
 for(const [code,category] of [[501,/播放能力/],[429,/请求频率/],[503,/接口请求失败/]]){
  const x=setup();x.setQqResponse({json:{code,message:'untrusted diagnostic'}});
  assert.equal((await x.service.stream('qq','abc',new Request('local-media://qq/abc'))).status,403);
  assert.match(x.service.playbackError('qq','abc'),category);
  assert.doesNotMatch(x.service.playbackError('qq','abc'),/untrusted|完整歌曲播放权限/);
  assert.equal(x.calls().length,0);
 }
});