const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ipcMain, safeStorage, net } = require('electron');
const mediaFetch=process.versions?.electron?require('./media-fetch.cjs').createMediaFetch((url,opts)=>net.fetch(url,opts)):(url,opts)=>net.fetch(url,opts);

/** 仅对响应头等待施加超时，建连返回后立即清除定时器，防止慢网长音频/MV 在第 15 秒中断。 */
async function fetchWithHeaderTimeout(url, options, ms = 15000, fetchFn = mediaFetch) {
  const headerController = new AbortController();
  const timer = setTimeout(() => headerController.abort(new Error('header-timeout')), ms);
  const signal = options.signal
    ? AbortSignal.any([options.signal, headerController.signal])
    : headerController.signal;
  try {
    return await fetchFn(url, { ...options, signal });
  } finally {
    clearTimeout(timer);
  }
}

/** 安全释放未消费的响应体，避免同步抛错或未处理拒绝。 */
function safeCancelBody(response) {
  try {
    response?.body?.cancel?.().catch(() => {});
  } catch {
    // 已锁定或已关闭的流忽略即可
  }
}

function createNetease(root, entryUrl) {
  const cachedAudioFetch=require('./audio-file-cache.cjs').createAudioFileCache(mediaFetch,path.join(root,'audio-cache'));
  const tmp = path.join(root, 'netease-tmp');
  fs.mkdirSync(tmp, { recursive: true });
  process.env.TEMP = tmp;
  process.env.TMP = tmp;
  process.env.TMPDIR = tmp;
  // 按需单模块加载会绕开 main.js，须提前补齐 util/request.js 依赖的 anonymous_token 文件，防止干净目录 ENOENT
  for (const dir of new Set([tmp, os.tmpdir()])) {
    const tokenFile = path.join(dir, 'anonymous_token');
    try {
      if (!fs.existsSync(tokenFile)) fs.writeFileSync(tokenFile, '', 'utf8');
    } catch {
      // 某个临时目录只读时忽略，至少保证应用专属 tmp 已就绪
    }
  }

  // 按需单模块加载网易云接口，绕开入口 main.js 同步扫描 300+ 文件与 Express 服务器导致的主进程卡死
  let neteaseReq = null;
  let neteaseCookieToJson = null;
  const neteaseMods = new Map();
  function invokeNetease(name, data = {}) {
    if (process.versions?.electron) {
      const pkgPath = require.resolve('@neteasecloudmusicapienhanced/api');
      const directPath = path.join(path.dirname(pkgPath), 'module', `${name}.js`);
      if (!fs.existsSync(directPath)) {
        throw Error('网易云接口模块缺失，请检查应用安装完整性');
      }
      let fn = neteaseMods.get(name);
      if (!fn) {
        fn = require(directPath);
        neteaseMods.set(name, fn);
      }
      if (!neteaseCookieToJson) {
        neteaseCookieToJson = require(path.join(path.dirname(pkgPath), 'util', 'index.js')).cookieToJson;
      }
      const cookie = typeof data.cookie === 'string' ? neteaseCookieToJson(data.cookie) : (data.cookie || {});
      return fn({ ...data, cookie }, async (...args) => {
        if (!neteaseReq) neteaseReq = require(path.join(path.dirname(pkgPath), 'util', 'request.js'));
        return neteaseReq(...args);
      });
    }
    return require('@neteasecloudmusicapienhanced/api')[name](data);
  }

  const api = new Proxy({}, { get: (_target, name) => async params => invokeNetease(String(name), params) });
  const sessionFile = path.join(root, 'netease-session.enc');
  let cookie = '';
  let sessionUnreadable=false;
  let qrKey = '';
  let uid = '';
  let accountGeneration = 0;
  const accountListeners = new Set();
  try {
    if (safeStorage.isEncryptionAvailable() && fs.existsSync(sessionFile)) {
      cookie = safeStorage.decryptString(fs.readFileSync(sessionFile));
    }
  } catch {
    cookie = '';
    sessionUnreadable=true;
  }

  const { InFlightRequests } = require('./inflight-requests.cjs');
  const playlistRequests = new InFlightRequests();
  const streamRequests = new InFlightRequests();
  // 网易云音频直链短期内存缓存（5 分钟，登出/切号清空），避免 Range/拖动重复调用 song_url_v1
  const streamUrlCache = new Map();
  let statusCache = null;
  let statusPending = null;
  let playlistCache = null;
  const clearAccountCache = () => {
    accountGeneration++;
    for (const listener of accountListeners) listener();
    statusCache = null;
    statusPending = null;
    playlistCache = null;
    playlistRequests.clear('playlists');
    streamUrlCache.clear();
    uid = '';
  };
  const auth = e => {
    if (e.senderFrame !== e.sender.mainFrame || e.senderFrame.url !== entryUrl) throw Error('不允许的调用来源');
  };
  // 不暴露Cookie；有会话只表示可以尝试，正式流接口仍负责登录/权限校验。
  ipcMain.handle('netease:has-session',e=>{auth(e);if(!cookie&&sessionUnreadable)throw Error('网易云本机登录凭证无法读取，请重新登录');return Boolean(cookie);});
  const call = async (fn, params) => {
    try {
      return await fn(params);
    } catch {
      throw Error('网易云请求失败，请检查网络或稍后重试');
    }
  };
  const memberOf = profile =>
    typeof profile?.vipType === 'number' && Number.isSafeInteger(profile.vipType)
      ? profile.vipType > 0
        ? 'yes'
        : 'no'
      : 'unknown';
  const status = async () => {
    if (!cookie) return { loggedIn: false };
    if (statusCache && Date.now() < statusCache.until) return statusCache.value;
    if (statusPending) return statusPending;
    const current = cookie;
    const pending = (async () => {
      const r = await call(api.login_status, { cookie: current });
      if (cookie !== current) return { loggedIn: false };
      const profile = r.body?.data?.profile;
      uid = profile?.userId ? String(profile.userId) : '';
      const value = uid
        ? { loggedIn: true, name: String(profile.nickname ?? '网易云用户'), member: memberOf(profile) }
        : { loggedIn: false };
      statusCache = { value, until: Date.now() + 30000 };
      return value;
    })();
    statusPending = pending;
    try {
      return await pending;
    } finally {
      if (statusPending === pending) statusPending = null;
    }
  };

  ipcMain.handle('netease:status', e => {
    auth(e);
    return status();
  });
  ipcMain.handle('netease:qr', async e => {
    auth(e);
    const key = await call(api.login_qr_key, {});
    qrKey = String(key.body?.data?.unikey ?? '');
    if (!qrKey) throw Error('无法创建登录二维码');
    const qr = await call(api.login_qr_create, { key: qrKey, platform: 'web', qrimg: true });
    const image = qr.body?.data?.qrimg;
    if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,')) throw Error('无法创建登录二维码');
    return image;
  });
  ipcMain.handle('netease:poll', async e => {
    auth(e);
    if (!qrKey) throw Error('请重新生成二维码');
    const r = await call(api.login_qr_check, { key: qrKey });
    const code = Number(r.body?.code);
    if (code === 803) {
      const value = r.body?.cookie;
      if (typeof value !== 'string' || !value.includes('MUSIC_U=')) throw Error('登录状态无效，请重新扫码');
      if (!safeStorage.isEncryptionAvailable()) throw Error('系统加密不可用，无法安全保存登录状态');
      clearAccountCache();
      cookie = value;
      fs.writeFileSync(sessionFile, safeStorage.encryptString(cookie));
      qrKey = '';
      return { code, account: await status() };
    }
    if (![800, 801, 802].includes(code)) throw Error('登录状态读取失败，请重试');
    return { code };
  });
  const validPhone = phone => typeof phone === 'string' && /^1\d{10}$/.test(phone);
  let lastCaptcha = 0;
  ipcMain.handle('netease:send-captcha', async (e, phone) => {
    auth(e);
    if (!validPhone(phone)) throw Error('请输入中国大陆手机号码');
    if (Date.now() - lastCaptcha < 60000) throw Error('请稍等后再发送验证码');
    lastCaptcha = Date.now();
    const r = await call(api.captcha_sent, { phone });
    if (r.body?.code !== 200) throw Error('验证码发送失败，可能需要平台验证');
  });
  ipcMain.handle('netease:login-captcha', async (e, phone, captcha) => {
    auth(e);
    if (!validPhone(phone) || typeof captcha !== 'string' || !/^\d{4,8}$/.test(captcha)) {
      throw Error('请输入正确的手机号和验证码');
    }
    const r = await call(api.login_cellphone, { phone, captcha });
    const value = r.body?.cookie;
    if (r.body?.code !== 200 || typeof value !== 'string' || !value.includes('MUSIC_U=')) {
      throw Error('登录失败，验证码可能有误或需要平台验证');
    }
    if (!safeStorage.isEncryptionAvailable()) throw Error('系统加密不可用，无法安全保存登录状态');
    clearAccountCache();
    cookie = value;
    fs.writeFileSync(sessionFile, safeStorage.encryptString(cookie));
    qrKey = '';
    return status();
  });
  let webLoginPending = false;
  ipcMain.handle('netease:login-web', async e => {
    auth(e);
    if (webLoginPending) throw Error('登录窗口已打开');
    if (!safeStorage.isEncryptionAvailable()) throw Error('系统加密不可用，无法安全保存登录状态');
    webLoginPending = true;
    try {
      return await require('./netease-web-login.cjs').openNeteaseLogin(async (value, isOpen) => {
        const r = await call(api.login_status, { cookie: value });
        const profile = r.body?.data?.profile;
        if (!profile?.userId || !isOpen()) return null;
        fs.writeFileSync(sessionFile, safeStorage.encryptString(value));
        clearAccountCache();
        cookie = value;
        uid = String(profile.userId);
        qrKey = '';
        return { loggedIn: true, name: String(profile.nickname ?? '网易云用户'), member: memberOf(profile) };
      });
    } finally {
      webLoginPending = false;
    }
  });
  ipcMain.handle('netease:logout', e => {
    auth(e);
    clearAccountCache();
    cookie = '';
    sessionUnreadable=false;
    uid = '';
    qrKey = '';
    try {
      fs.unlinkSync(sessionFile);
    } catch {}
  });

  const lyricCacheDir = path.join(root, 'netease-lyrics');
  const lyricPending = new Map();
  ipcMain.handle('netease:lyrics', async (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) throw Error('无效的歌曲编号');
    if (lyricPending.has(id)) return lyricPending.get(id);
    const work = (async () => {
      const file = path.join(lyricCacheDir, id + '.json');
      try {
        const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (cached?.tracks && ['original', 'translation', 'romaji'].every(k => Array.isArray(cached.tracks[k]))) {
          return cached;
        }
      } catch {}
      const r = await call(api.lyric, { id, cookie });
      const parse = require('../../../dist/shared/collection.js').parseLyrics;
      const data = {
        offset: 0,
        tracks: {
          original: parse(r.body?.lrc?.lyric ?? ''),
          translation: parse(r.body?.tlyric?.lyric ?? ''),
          romaji: parse(r.body?.romalrc?.lyric ?? ''),
        },
      };
      if (Object.values(data.tracks).some(lines => lines.length)) {
        fs.mkdirSync(lyricCacheDir, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(data), 'utf8');
      }
      return data;
    })().finally(() => lyricPending.delete(id));
    lyricPending.set(id, work);
    return work;
  });

  ipcMain.handle('netease:playlists', async (e, force = false) => {
    auth(e);
    if (!cookie) throw Error('请先登录网易云音乐');
    if (!force && playlistCache && playlistCache.cookie === cookie && Date.now() < playlistCache.until) {
      return playlistCache.items;
    }
    const current = cookie;
    return playlistRequests.run('playlists', async () => {
      if (!uid) {
        const account = await status();
        if (!account.loggedIn) throw Error('请先登录网易云音乐');
      }
      if (cookie !== current) throw Error('账号已切换，请重新读取歌单');
      const r = await call(api.user_playlist, { uid, cookie: current, limit: 100 });
      if (cookie !== current) throw Error('账号已切换，请重新读取歌单');
      if (r.body?.code !== 200 || !Array.isArray(r.body.playlist)) throw Error('无法读取歌单');
      const items = r.body.playlist.map(p => ({ id: String(p.id), name: String(p.name), count: Number(p.trackCount) || 0 }));
      playlistCache = { cookie: current, items, until: Date.now() + 60000 };
      return items;
    });
  });

  ipcMain.handle('netease:tracks', async (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) throw Error('无效的歌单编号');
    if (!cookie) throw Error('请先登录网易云音乐');
    const r = await call(api.playlist_track_all, { id, cookie, limit: 1000 });
    if (r.body?.code !== 200 || !Array.isArray(r.body.songs)) throw Error('无法读取歌单歌曲');
    return r.body.songs.map(s => ({
      id: String(s.id),
      title: String(s.name),
      artist: (s.ar ?? []).map(a => a.name).join(' / '),
    }));
  });

  ipcMain.handle('netease:song-mv', async (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) throw Error('无效的歌曲编号');
    const r = await call(api.song_detail, { ids: id, cookie });
    const mv = r.body?.songs?.[0]?.mv;
    return Number.isSafeInteger(mv) && mv > 0 ? String(mv) : null;
  });

  const playbackErrors = new Map();
  const ensurePlaybackKey = require('./netease-playback-key.cjs').createPlaybackKeyInitializer(tmp);
  ipcMain.handle('netease:playback-error', (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^(?:mv:)?\d{1,20}$/.test(id)) throw Error('无效的歌曲编号');
    return playbackErrors.get(id) ?? '音频未能解码，请检查网络或该歌曲的播放权限。';
  });

  async function mvStream(id, request) {
    const key = 'mv:' + id;
    const fail = message => {
      playbackErrors.set(key, message);
      return new Response(null, { status: 502, headers: { 'Access-Control-Allow-Origin': '*' } });
    };
    playbackErrors.delete(key);
    let r;
    try {
      r = await call(api.mv_url, { id, cookie, r: 720, timeout: 12000 });
    } catch {
      return fail('网易云 MV 地址请求失败，请检查网络或登录状态。');
    }
    const raw = r.body?.data?.url;
    if (typeof raw !== 'string') return fail('网易云没有返回可播放的 MV 地址，可能受版权或账号权限限制。');
    let url;
    try {
      url = new URL(raw);
      if (
        !['https:', 'http:'].includes(url.protocol) ||
        !/(^|\.)(music\.126\.net|music\.163\.com|vod\.126\.net)$/i.test(url.hostname) ||
        url.username ||
        url.password
      ) {
        throw Error();
      }
      url.protocol = 'https:';
    } catch {
      return fail('网易云返回的 MV 地址未通过校验。');
    }
    const headers = {};
    const range = request.headers.get('range');
    if (range) headers.Range = range;
    let response;
    try {
      response = await fetchWithHeaderTimeout(
        url.href,
        { method: request.method, headers, redirect: 'manual', signal: request.signal },
        15000
      );
    } catch {
      return fail('网易云 MV 服务器连接失败或超时。');
    }
    if (response.status >= 300 && response.status < 400) {
      safeCancelBody(response);
      return fail('网易云 MV 地址发生了重定向，暂时无法播放。');
    }
    if (!response.ok) {
      safeCancelBody(response);
      return fail(`网易云 MV 服务器返回 HTTP ${response.status}。`);
    }
    if (request.method === 'HEAD') safeCancelBody(response);
    const out = new Headers(response.headers);
    out.set('Access-Control-Allow-Origin', '*');
    out.set('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Range,Content-Length');
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers: out });
  }

  async function resolveStreamUrl(id, currentCookie) {
    let crypto;
    try {
      await ensurePlaybackKey();
    } catch {
      crypto = 'weapi';
    }
    let r;
    try {
      r = await call(api.song_url_v1, {
        id,
        cookie: currentCookie,
        level: 'standard',
        unblock: 'false',
        ...(crypto ? { crypto } : {}),
        timeout: 12000,
      });
    } catch {
      const err = Error('网易云音源接口请求失败，请检查网络后重试。');
      err.httpStatus = 502;
      throw err;
    }
    const song = r.body?.data?.[0];
    if (!song?.url) {
      const err = Error('网易云没有返回可播放音源，请检查歌曲权限或登录状态。');
      err.httpStatus = 403;
      throw err;
    }
    if (song.freeTrialInfo) {
      const err = Error('网易云只返回了试听片段，目前播放器不播放试听片段。');
      err.httpStatus = 403;
      throw err;
    }
    let url;
    try {
      url = new URL(song.url);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        !/(^|\.)music\.126\.net$/i.test(url.hostname) ||
        url.username ||
        url.password
      ) {
        throw Error();
      }
      url.protocol = 'https:';
    } catch {
      const err = Error('网易云返回的音源地址未通过播放器的地址校验。');
      err.httpStatus = 403;
      throw err;
    }
    return url.href;
  }

  async function stream(id, request) {
    const fail = (statusCode, message) => {
      playbackErrors.set(id, message);
      return new Response(null, { status: statusCode, headers: { 'Access-Control-Allow-Origin': '*' } });
    };
    playbackErrors.delete(id);
    if (!/^\d{1,20}$/.test(id)) return fail(400, '无效的歌曲编号。');
    if (!['GET', 'HEAD'].includes(request.method)) return fail(405, '不支持的音频请求方式。');
    const currentCookie = cookie;
    if (!currentCookie) return fail(401, '网易云登录状态不可用，请重新登录。');

    const headers = {};
    const range = request.headers.get('range');
    if (range) headers.Range = range;

    if (range && (!/^bytes=\d*-\d*$/.test(range) || range === 'bytes=-')) return fail(416, '无效的音频范围请求。');

    // 首次 GET/HEAD 与后续 Range 共用会话直链；避免从书签定位时重复取链。
    const cacheKey = `${id}:${currentCookie}`;
    const cached = streamUrlCache.get(cacheKey);
    let href = cached && Date.now() < cached.until ? cached.url : '';
    let fromCache = Boolean(href);

    if (!href) {
      try {
        href = await streamRequests.run(cacheKey, () => resolveStreamUrl(id, currentCookie));
      } catch (error) {
        return fail(error.httpStatus || 502, error.message);
      }
      if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
      streamUrlCache.delete(cacheKey);
      streamUrlCache.set(cacheKey, { url: href, until: Date.now() + 5 * 60 * 1000 });
      if (streamUrlCache.size > 100) streamUrlCache.delete(streamUrlCache.keys().next().value);
    }

    let response;
    try {
      response = await fetchWithHeaderTimeout(
        href,
        { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: cacheKey },
        15000, cachedAudioFetch
      );
      if (fromCache && (response.status === 403 || response.status === 410)) {
        safeCancelBody(response);
        streamUrlCache.delete(cacheKey);
        if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
        try {
          href = await streamRequests.run(cacheKey, () => resolveStreamUrl(id, currentCookie));
        } catch (error) {
          return fail(error.httpStatus || 502, error.message);
        }
        streamUrlCache.set(cacheKey, { url: href, until: Date.now() + 5 * 60 * 1000 });
        response = await fetchWithHeaderTimeout(
          href,
          { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: cacheKey },
          15000, cachedAudioFetch
        );
      }
    } catch {
      return fail(502, '音源服务器连接失败或超时，请检查网络后重试。');
    }
    if (cookie !== currentCookie) {
      safeCancelBody(response);
      streamUrlCache.delete(cacheKey);
      return fail(401, '账号已切换，请重新播放。');
    }
    if (response.status >= 300 && response.status < 400) {
      safeCancelBody(response);
      return fail(502, '音源服务器返回了重定向，播放器暂时无法使用该地址。');
    }
    // 416 是有效的范围协商结果，不得改写成 502，否则 Chromium 无法判断文件边界。
    if (response.status === 416) {
      safeCancelBody(response);
      const out = new Headers({'Access-Control-Allow-Origin':'*','Accept-Ranges':'bytes','Access-Control-Expose-Headers':'Content-Range,Accept-Ranges'});
      if(response.headers.has('content-range'))out.set('Content-Range',response.headers.get('content-range'));
      return new Response(null,{status:416,headers:out});
    }
    if (!response.ok) {
      safeCancelBody(response);
      if (response.status === 403 || response.status === 410) streamUrlCache.delete(cacheKey);
      return fail(502, `音源服务器返回 HTTP ${response.status}，请稍后重试。`);
    }
    if (request.method === 'HEAD') safeCancelBody(response);
    // 仅透传媒体头，不把 CDN 的 Cookie 等无关响应头带回渲染进程。
    const headersOut = new Headers();
    for(const name of ['Content-Type','Content-Length','Content-Range','Accept-Ranges','ETag','Last-Modified']){
      if(response.headers.has(name))headersOut.set(name,response.headers.get(name));
    }
    // 206 本身已经证明支持字节定位；200 保持原样，不能伪造分段响应。
    if(response.status===206)headersOut.set('Accept-Ranges','bytes');
    headersOut.set('Access-Control-Allow-Origin', '*');
    headersOut.set('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Range,Content-Length');
    return new Response(request.method === 'HEAD' ? null : response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: headersOut,
    });
  }

  // Main-process-only capability: retain the old session solely for end-on-logout.
  // Never expose this object through IPC or allow renderer-selected API module names.
  const togetherModules = new Set([
    'listentogether_status', 'listentogether_room_create', 'listentogether_room_check',
    'listentogether_accept', 'listentogether_sync_list_command', 'listentogether_sync_playlist_get',
    'listentogether_play_command', 'listentogether_heatbeat', 'listentogether_end', 'song_detail',
  ]);
  async function openTogetherSession() {
    const generation = accountGeneration;
    if (!cookie || !(await status()).loggedIn || generation !== accountGeneration || !uid) {
      throw Error('请先登录网易云音乐账号');
    }
    const sessionCookie = cookie;
    return {
      userId: uid,
      async call(name, params = {}) {
        if (!togetherModules.has(name)) throw Error('不允许的一起听接口');
        if (name !== 'listentogether_end' && generation !== accountGeneration) throw Error('网易云账号已切换');
        let timer;
        try {
          const request = Promise.resolve().then(() => invokeNetease(name, {
            ...params, cookie: sessionCookie, timeout: 7000, timestamp: Date.now(),
          }));
          const result = await Promise.race([request, new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 8000);
          })]);
          // A late create/accept response must reach the room manager so it can
          // compensate with end() after logout instead of orphaning a remote room.
          if (!['listentogether_end', 'listentogether_room_create', 'listentogether_accept'].includes(name) && generation !== accountGeneration) throw Error('session-changed');
          return result.body;
        } catch (error) {
          // Axios rejections may contain the entire request (including its cookie).
          const rawCode = error?.body?.code ?? error?.response?.data?.code;
          if (rawCode === 'NOT_IN_ROOM') return { code: 'NOT_IN_ROOM' };
          const code = Number(rawCode);
          if ([301, 401, 403, 488].includes(code)) return { code };
          throw Error(generation !== accountGeneration ? '网易云账号已切换' : '网易云一起听请求失败，请检查网络后重试');
        } finally { clearTimeout(timer); }
      },
    };
  }
  const togetherAccount = {
    openSession: openTogetherSession,
    onChange(listener) { accountListeners.add(listener); return () => accountListeners.delete(listener); },
  };
  return { stream, mvStream, togetherAccount };
}

module.exports = { createNetease };
