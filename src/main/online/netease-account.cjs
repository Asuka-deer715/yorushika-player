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

// 部分接口将错误响应作为 Buffer/JSON 字符串拒绝；只读取数字业务码。
function phoneErrorCode(error) {
  let body = error?.body ?? error?.response?.body;
  if ((typeof body === 'string' || Buffer.isBuffer(body)) && body.length <= 65536) {
    try { body = JSON.parse(String(body)); } catch { return null; }
  }
  const code = Number(body?.code);
  return Number.isSafeInteger(code) && code > 0 && code <= 999999 ? code : null;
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
  const isMac = process.platform === 'darwin';
  let uid = '';
  let accountGeneration = 0;
  // 本地排障仅保留白名单字段；上游异常可能包含手机号、验证码或凭证，绝不能写入原文。
  const phoneTraceFile = path.join(root, 'netease-phone-diagnostics.jsonl');
  const tracePhone = (stage, outcome, value) => {
    try {
      const status = Number(value?.status ?? value?.response?.status);
      const body = value?.body ?? value?.response?.body;
      let parsed = body;
      if (typeof body === 'string' || Buffer.isBuffer(body)) {
        try { parsed = JSON.parse(String(body)); } catch { parsed = null; }
      }
      const code = Number(parsed?.code);
      const raw = [value?.code, value?.cause?.code, value?.message, parsed?.msg, parsed?.message].filter(x => typeof x === 'string').join(' ');
      const reason = /频繁|频率|次数|限流|rate.?limit|too many/i.test(raw) ? 'rate-limit'
        : /风控|安全验证|行为验证|risk|security|captcha.?required/i.test(raw) ? 'security-check'
        : /验证码|captcha|verification.?code/i.test(raw) ? 'verification-code'
        : /手机号|手机号码|phone|mobile/i.test(raw) ? 'phone'
        : /ETIMEDOUT|ECONNABORTED|timeout|超时/i.test(raw) ? 'timeout'
        : /ECONNRESET|socket hang up/i.test(raw) ? 'connection-reset'
        : /ECONNREFUSED/i.test(raw) ? 'connection-refused'
        : /ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(raw) ? 'dns'
        : /certificate|CERT_|SSL|TLS/i.test(raw) ? 'tls'
        : /network|fetch failed/i.test(raw) ? 'network' : 'other';
      const bodyType = Buffer.isBuffer(body) ? 'buffer' : body === null ? 'null' : typeof body;
      const record = { time: new Date().toISOString(), stage, outcome, status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : null, code: Number.isInteger(code) && code > 0 && code <= 999999 ? code : null, reason, bodyType };
      fs.mkdirSync(root, { recursive: true });
      if (fs.existsSync(phoneTraceFile) && fs.statSync(phoneTraceFile).size > 65536) fs.writeFileSync(phoneTraceFile, '', 'utf8');
      fs.appendFileSync(phoneTraceFile, JSON.stringify(record) + '\n', 'utf8');
    } catch { /* 排障记录失败不能阻断登录。 */ }
  };
  const accountListeners = new Set();
  function restoreSession() {
    let bytes;
    if (isMac) {
      try {
        bytes = fs.readFileSync(sessionFile);
      } catch (error) {
        return error.code === 'ENOENT' ? 'ready' : 'blocked';
      }
    }
    try {
      if (!isMac && !fs.existsSync(sessionFile)) return 'ready';
      if (!safeStorage.isEncryptionAvailable()) return isMac ? 'blocked' : 'ready';
      cookie = safeStorage.decryptString(bytes ?? fs.readFileSync(sessionFile));
      return isMac && !cookie ? 'blocked' : 'ready';
    } catch {
      return 'blocked';
    }
  }

  // Public lyrics and MV metadata can use an already open session, but must never unlock one.
  let sessionState = isMac ? 'pending' : restoreSession();
  const storageError = '无法读取已保存的音乐账号，请检查系统加密存储权限后重试';
  function requireReadableSession(retry = false) {
    if (!isMac) return;
    if (sessionState === 'pending' || (sessionState === 'blocked' && retry)) {
      sessionState = restoreSession();
    }
    // A denied prompt may be followed by several IPC calls. Only an explicit refresh may retry.
    if (sessionState === 'blocked') throw Error(storageError);
  }

  const { InFlightRequests } = require('./inflight-requests.cjs');
  const playlistRequests = new InFlightRequests();
  const streamRequests = new InFlightRequests();
  // 网易云音频直链短期内存缓存（5 分钟，登出/切号清空），避免 Range/拖动重复调用 song_url_v1
  const streamUrlCache = new Map();
  // 网易云 MV 直链短期内存缓存（5 分钟，登出/切号清空）：旧实现每个 Range/拖动请求都会重新调一次 mv_url，
  // 既拖慢起播（首帧多等一次接口往返），也让每次跳转进度都变成一次长卡顿。
  const mvStreamUrlCache = new Map();
  const mvStreamRequests = new InFlightRequests();
  // 歌曲 → MV 编号短期缓存，避免每次进入窗边模式都重复 song_detail / search。
  const songMvCache = new Map();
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
    mvStreamUrlCache.clear();
    songMvCache.clear();
    uid = '';
  };
  const auth = e => {
    if (e.senderFrame !== e.sender.mainFrame || e.senderFrame.url !== entryUrl) throw Error('不允许的调用来源');
  };
  let artistCatalog;
  const catalog=()=>artistCatalog??=require('./netease-artist-catalog.cjs').createNeteaseArtistCatalog(invokeNetease);
  ipcMain.handle('netease:artist-releases',(e,query,offset=0,selectedId)=>{auth(e);return catalog().releases(query,offset,selectedId);});
  ipcMain.handle('netease:release-tracks',(e,id)=>{auth(e);return catalog().tracks(id);});
  // 不暴露Cookie；有会话只表示可以尝试，正式流接口仍负责登录/权限校验。
  ipcMain.handle('netease:has-session', (e, intent) => {
    auth(e);
    if (intent !== undefined && intent !== 'background') throw Error('无效请求');
    if (isMac && intent === 'background' && sessionState !== 'ready') return false;
    requireReadableSession();
    if (!cookie && sessionState === 'blocked') throw Error('网易云本机登录凭证无法读取，请重新登录');
    return Boolean(cookie);
  });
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
  const status = async (retry = false) => {
    requireReadableSession(retry);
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

  ipcMain.handle('netease:status', (e, retry) => {
    auth(e);
    return status(retry === true);
  });
  const validPhone = phone => typeof phone === 'string' && /^1\d{10}$/.test(phone);
  let lastCaptcha = 0;
  ipcMain.handle('netease:send-captcha', async (e, phone) => {
    auth(e);
    if (!validPhone(phone)) throw Error('请输入中国大陆手机号码');
    if (Date.now() - lastCaptcha < 60000) throw Error('请稍等后再发送验证码');
    lastCaptcha = Date.now();
    let r;
    try { r = await api.captcha_sent({ phone }); tracePhone('send', 'response', r); } catch (error) {
      tracePhone('send', 'error', error);
      const code = phoneErrorCode(error);
      if (code === 8821) throw Error('NE_PHONE_SECURITY');
      if (Number.isSafeInteger(code) && code > 0 && code <= 999999) throw Error(`NE_PHONE_PLATFORM_${code}`);
      const networkCode = error?.code ?? error?.cause?.code;
      if (['ETIMEDOUT', 'ECONNABORTED', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(networkCode)) throw Error(`NE_PHONE_NETWORK_${networkCode}`);
      throw Error('NE_PHONE_NETWORK');
    }
    if (Number(r.body?.code) !== 200) {
      const code = Number(r.body?.code);
      throw Error(Number.isSafeInteger(code) && code > 0 && code <= 999999 ? `NE_PHONE_PLATFORM_${code}` : 'NE_PHONE_PLATFORM');
    }
  });
  ipcMain.handle('netease:login-captcha', async (e, phone, captcha) => {
    auth(e);
    if (!validPhone(phone) || typeof captcha !== 'string' || !/^\d{4,8}$/.test(captcha)) {
      throw Error('请输入正确的手机号和验证码');
    }
    requireReadableSession();
    let r;
    // 上游以异常返回风控信息；仅提取固定数值，绝不输出手机号、验证码或响应正文。
    try { r = await api.login_cellphone({ phone, captcha }); tracePhone('login', 'response', r); } catch (error) {
      tracePhone('login', 'error', error);
      const code = phoneErrorCode(error);
      if (code === 8821) throw Error('NE_PHONE_SECURITY');
      if (Number.isSafeInteger(code) && code > 0 && code <= 999999) throw Error(`NE_PHONE_PLATFORM_${code}`);
      // 只保留固定的网络错误类别，不传播可能包含请求参数的异常正文。
      const networkCode = error?.code ?? error?.cause?.code;
      if (['ETIMEDOUT', 'ECONNABORTED', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(networkCode)) throw Error(`NE_PHONE_NETWORK_${networkCode}`);
      throw Error('NE_PHONE_NETWORK');
    }
    const value = r.body?.cookie;
    if (Number(r.body?.code) === 8821) throw Error('NE_PHONE_SECURITY');
    if (Number(r.body?.code) !== 200) {
      const code = Number(r.body?.code);
      if (Number.isSafeInteger(code) && code > 0 && code <= 999999) throw Error(`NE_PHONE_PLATFORM_${code}`);
      // 上游没有业务错误码时，只传递响应类型和 HTTP 状态，避免输出敏感正文。
      const http = Number(r?.status);
      const kind = r?.body === null ? 'NULL' : typeof r?.body === 'string' ? 'TEXT' : typeof r?.body === 'object' ? 'OBJECT' : 'EMPTY';
      throw Error(`NE_PHONE_RESPONSE_${kind}_${Number.isInteger(http) && http >= 100 && http <= 599 ? http : 0}`);
    }
    if (typeof value !== 'string' || !value.includes('MUSIC_U=')) throw Error('NE_PHONE_NO_SESSION');
    if (!safeStorage.isEncryptionAvailable()) throw Error('NE_PHONE_ENCRYPTION');
    try { fs.writeFileSync(sessionFile, safeStorage.encryptString(value)); } catch { throw Error('NE_PHONE_SAVE'); }
    clearAccountCache();
    cookie = value;
    try { return await status(); } catch { throw Error('NE_PHONE_STATUS'); }
  });
  let webLoginPending = false;
  ipcMain.handle('netease:login-web', async e => {
    auth(e);
    if (webLoginPending) throw Error('登录窗口已打开');
    requireReadableSession();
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
        return { loggedIn: true, name: String(profile.nickname ?? '网易云用户'), member: memberOf(profile) };
      });
    } finally {
      webLoginPending = false;
    }
  });
  ipcMain.handle('netease:logout', e => {
    auth(e);
    requireReadableSession();
    clearAccountCache();
    cookie = '';
    sessionState = 'ready';
    uid = '';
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
        if (
          cached?.tracks &&
          ['original', 'translation', 'romaji'].every(k => Array.isArray(cached.tracks[k])) &&
          (cached.yrcChecked || cached.tracks.original.some(line => line?.words?.length))
        ) {
          return cached;
        }
      } catch {}
      const r = await call(api.lyric_new || api.lyric, { id, cookie });
      const parse = require('../../../dist/shared/collection.js').parseLyrics;
      const yrcOriginal = parse(r.body?.yrc?.lyric ?? '');
      const lrcOriginal = parse(r.body?.lrc?.lyric ?? '');
      const data = {
        offset: 0,
        yrcChecked: true,
        tracks: {
          original: yrcOriginal.some(line => line.words?.length) ? yrcOriginal : lrcOriginal,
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
    requireReadableSession();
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
      const rank = { liked: 0, created: 1, collected: 2 };
      const items = r.body.playlist
        .map(p => {
          const isLiked = Number(p.specialType) === 5;
          const isOwned = !p.subscribed && (p.userId === undefined || String(p.userId) === String(uid));
          const category = isLiked ? 'liked' : isOwned ? 'created' : 'collected';
          return { id: String(p.id), name: String(p.name), count: Number(p.trackCount) || 0, category };
        })
        .sort((a, b) => rank[a.category] - rank[b.category]);
      playlistCache = { cookie: current, items, until: Date.now() + 60000 };
      return items;
    });
  });

  ipcMain.handle('netease:tracks', async (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) throw Error('无效的歌单编号');
    requireReadableSession();
    if (!cookie) throw Error('请先登录网易云音乐');
    const r = await call(api.playlist_track_all, { id, cookie, limit: 1000 });
    if (r.body?.code !== 200 || !Array.isArray(r.body.songs)) throw Error('无法读取歌单歌曲');
    return r.body.songs.map(s => {
      const artists = [s.ar, s.artists].find(list => Array.isArray(list) && list.length) ?? [];
      const album = [s.al?.name, s.album?.name].find(name => typeof name === 'string' && name.trim());
      return {
        id: String(s.id),
        title: String(s.name),
        artist: artists.map(a => a?.name).filter(Boolean).join(' / '),
        ...(album ? { album: album.trim() } : {}),
      };
    });
  });

  ipcMain.handle('netease:song-mv', async (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) throw Error('无效的歌曲编号');
    const current = cookie;
    const cacheKey = `${id}:${current}`;
    const cached = songMvCache.get(cacheKey);
    if (cached && Date.now() < cached.until) return cached.value;
    const r = await call(api.song_detail, { ids: id, cookie: current });
    const song = r.body?.songs?.find(s => String(s.id) === id);
    const mv = song?.mv;
    if (cookie !== current) throw Error('账号已切换');
    let result = null;
    if (Number.isSafeInteger(mv) && mv > 0) {
      result = String(mv);
    } else {
      const title = typeof song?.name === 'string' ? song.name.trim() : '';
      const artists = (Array.isArray(song?.ar) ? song.ar : song?.artists ?? []).map(a => String(a?.name ?? '').trim()).filter(Boolean);
      if (title && title.length <= 100 && artists.length) {
        // 未挂载 MV 时仅搜索平台视频，确保歌手和完整版本都一致。
        const found = await call(api.search, { keywords: `${title} ${artists.join(' ')}`, type: 1004, limit: 30, cookie: current });
        if (cookie !== current) throw Error('账号已切换');
        const rows = Array.isArray(found?.body?.result?.mvs) ? found.body.result.mvs : [];
        const candidates = rows.filter(x => Number.isSafeInteger(x?.id) && x.id > 0).map(x => ({id:String(x.id),title:x.name,artists:Array.isArray(x.artists)?x.artists.map(a=>a.name):[x.artistName]}));
        result = require('./mv-identity.cjs').uniqueMatchingMv({title,artists},candidates);
      }
    }
    if (cookie !== current) throw Error('账号已切换');
    if (songMvCache.size > 100) songMvCache.delete(songMvCache.keys().next().value);
    songMvCache.set(cacheKey, { value: result, until: Date.now() + (result ? 30 * 60 * 1000 : 2 * 60 * 1000) });
    return result;
  });

  const playbackErrors = new Map();
  const ensurePlaybackKey = require('./netease-playback-key.cjs').createPlaybackKeyInitializer(tmp);
  ipcMain.handle('netease:playback-error', (e, id) => {
    auth(e);
    if (typeof id !== 'string' || !/^(?:mv:)?\d{1,20}$/.test(id)) throw Error('无效的歌曲编号');
    return playbackErrors.get(id) ?? '音频未能解码，请检查网络或该歌曲的播放权限。';
  });

  async function resolveMvUrl(id, currentCookie) {
    let r;
    try {
      r = await call(api.mv_url, { id, cookie: currentCookie, r: 720, timeout: 12000 });
    } catch {
      const err = Error('网易云 MV 地址请求失败，请检查网络或登录状态。');
      err.httpStatus = 502;
      throw err;
    }
    const raw = r.body?.data?.url;
    if (typeof raw !== 'string' || !raw) {
      const err = Error('网易云没有返回可播放的 MV 地址，可能受版权或账号权限限制。');
      err.httpStatus = 403;
      throw err;
    }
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
      const err = Error('网易云返回的 MV 地址未通过校验。');
      err.httpStatus = 502;
      throw err;
    }
    return url.href;
  }

  const MV_HOST = /(^|\.)(music\.126\.net|music\.163\.com|vod\.126\.net)$/i;

  // 只对"等待响应头"计时：拿到响应头后立即清除，长视频流不受影响。
  const timedFetch = async (send, url, options, ms) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('header-timeout')), ms);
    let signal = controller.signal;
    if (options.signal) {
      try { signal = AbortSignal.any([options.signal, controller.signal]); } catch { /* 保留自有超时信号 */ }
    }
    try {
      return await send(url, { ...options, signal });
    } finally {
      clearTimeout(timer);
    }
  };

  // Node(undici) 直连优先：Chromium 网络栈在连续切换 Range 时会复用/占满到同一 CDN 的连接，
  // 后续跳转的 Range 请求会长时间收不到响应头，视频就永远停在 seeking（窗边 MV 卡死的实测主因）。
  // Chromium 仅作为回退，保留需要系统代理才能访问网易云的环境。
  const mvFetchUpstream = async (href, options = {}) => {
    const headers = options.headers || {};
    const attempt = async send => {
      let target = href;
      for (let hop = 0; hop < 3; hop++) {
        const response = await send(target, { method: options.method || 'GET', headers, redirect: 'follow', signal: options.signal });
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          safeCancelBody(response);
          if (!location) throw Error('redirect-without-location');
          const next = new URL(location, target);
          if (!['https:', 'http:'].includes(next.protocol) || !MV_HOST.test(next.hostname) || next.username || next.password) throw Error('redirect-host-rejected');
          target = next.href;
          continue;
        }
        if (response.url) {
          let finalHost = '';
          try { finalHost = new URL(response.url).hostname; } catch { finalHost = ''; }
          if (finalHost && !MV_HOST.test(finalHost)) {
            safeCancelBody(response);
            throw Error('redirect-host-rejected');
          }
        }
        return response;
      }
      throw Error('too-many-redirects');
    };
    try {
      return await attempt((url, init) => timedFetch(globalThis.fetch.bind(globalThis), url, { ...init, credentials: 'omit' }, 10000));
    } catch (error) {
      if (options.signal?.aborted) throw error;
      return await attempt((url, init) => timedFetch((u, o) => net.fetch(u, o), url, init, 10000));
    }
  };

  async function mvStream(id, request) {
    const key = 'mv:' + id;
    const fail = (status, message) => {
      playbackErrors.set(key, message);
      return new Response(null, { status, headers: { 'Access-Control-Allow-Origin': '*' } });
    };
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id)) return fail(400, '无效的 MV 编号。');
    if (!['GET', 'HEAD'].includes(request.method)) return fail(405, '不支持的 MV 请求方式。');
    const range = request.headers.get('range');
    if (range && (!/^bytes=\d*-\d*$/.test(range) || range === 'bytes=-')) return fail(416, '无效的范围请求。');
    playbackErrors.delete(key);
    try { requireReadableSession(); } catch { return fail(401, storageError); }
    const currentCookie = cookie;
    const headers = {};
    if (range) headers.Range = range;
    // 与音频直链一致：首次 GET 与后续 Range/拖动共用 5 分钟内的会话直链，避免每次都要先等 mv_url 接口
    const cacheKey = `${id}:${currentCookie}`;
    const cached = mvStreamUrlCache.get(cacheKey);
    let href = cached && Date.now() < cached.until ? cached.url : '';
    const fromCache = Boolean(href);
    if (!href) {
      try {
        href = await mvStreamRequests.run(cacheKey, () => resolveMvUrl(id, currentCookie));
      } catch (error) {
        return fail(error.httpStatus || 502, error.message);
      }
      if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
      mvStreamUrlCache.delete(cacheKey);
      mvStreamUrlCache.set(cacheKey, { url: href, until: Date.now() + 5 * 60 * 1000 });
      if (mvStreamUrlCache.size > 60) mvStreamUrlCache.delete(mvStreamUrlCache.keys().next().value);
    }

    // 渲染进程关闭/跳转该响应流时，必须立刻中止上游请求，释放连接，否则旧流会堆积并拖死后续 Range 请求
    const clientAbort = new AbortController();
    let requestSignal = clientAbort.signal;
    if (request.signal) {
      try { requestSignal = AbortSignal.any([request.signal, clientAbort.signal]); } catch { /* 保留自有取消控制 */ }
    }
    let response;
    try {
      response = await mvFetchUpstream(href, { method: request.method, headers, signal: requestSignal });
      // 缓存直链过期时网易云 CDN 会返回 403/404/410：丢弃缓存并只用一次新直链重试
      if (fromCache && [401, 403, 404, 410].includes(response.status)) {
        safeCancelBody(response);
        mvStreamUrlCache.delete(cacheKey);
        if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
        try {
          href = await mvStreamRequests.run(cacheKey, () => resolveMvUrl(id, currentCookie));
        } catch (error) {
          return fail(error.httpStatus || 502, error.message);
        }
        mvStreamUrlCache.set(cacheKey, { url: href, until: Date.now() + 5 * 60 * 1000 });
        response = await mvFetchUpstream(href, { method: request.method, headers, signal: requestSignal });
      }
    } catch (error) {
      if (request.signal?.aborted || clientAbort.signal.aborted) return new Response(null, { status: 499 });
      return fail(502, '网易云 MV 服务器连接失败或超时。');
    }
    if (cookie !== currentCookie) {
      safeCancelBody(response);
      mvStreamUrlCache.delete(cacheKey);
      return fail(401, '账号已切换，请重新播放。');
    }
    if (!response.ok && response.status !== 416) {
      safeCancelBody(response);
      if ([401, 403, 404, 410].includes(response.status)) mvStreamUrlCache.delete(cacheKey);
      return fail(502, `网易云 MV 服务器返回 HTTP ${response.status}。`);
    }

    // 仅透传媒体头，不带回 CDN 的其它响应头
    const out = new Headers();
    for (const name of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']) {
      if (response.headers.has(name)) out.set(name, response.headers.get(name));
    }
    if (response.status === 206) out.set('Accept-Ranges', 'bytes');
    out.set('Access-Control-Allow-Origin', '*');
    out.set('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Range,Content-Length');

    if (request.method === 'HEAD' || response.status === 416) {
      safeCancelBody(response);
      return new Response(null, { status: response.status, headers: out });
    }

    // 手动透传响应体：客户端取消（跳转/暂停切花火）时取消上游流并 abort 请求，杜绝连接泄漏
    const reader = response.body ? response.body.getReader() : null;
    let bodyOut = null;
    if (reader) {
      bodyOut = new ReadableStream({
        async pull(controller) {
          try {
            const chunk = await reader.read();
            if (chunk.done) controller.close();
            else controller.enqueue(chunk.value);
          } catch (error) {
            clientAbort.abort();
            try { controller.error(error); } catch { /* 已关闭 */ }
          }
        },
        async cancel(reason) {
          clientAbort.abort();
          try { await reader.cancel(reason); } catch { /* 已关闭 */ }
        },
      }, { highWaterMark: 2 });
    }
    return new Response(bodyOut, { status: response.status, headers: out });
  }

  async function resolveStreamUrl(id, currentCookie, level) {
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
        level,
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
    if (!song?.url || (song.id!=null && String(song.id)!==id)) {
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
    return {url:url.href,delivery:neteaseDelivered(song)};
  }
  const {readQuality,levels,neteaseDelivered,qualityProbe}=require('./audio-quality.cjs');
  async function resolveAudio(id,key,mode){let last;for(const level of levels[mode]){try{return await resolveStreamUrl(id,key,level);}catch(error){if(error.httpStatus!==403)throw error;last=error;}}throw last;}

  async function stream(id, request) {
    const fail = (statusCode, message) => {
      playbackErrors.set(id, message);
      return new Response(null, { status: statusCode, headers: { 'Access-Control-Allow-Origin': '*' } });
    };
    playbackErrors.delete(id);
    if (!/^\d{1,20}$/.test(id)) return fail(400, '无效的歌曲编号。');
    if (!['GET', 'HEAD'].includes(request.method)) return fail(405, '不支持的音频请求方式。');
    try { requireReadableSession(); } catch { return fail(401, storageError); }
    const currentCookie = cookie;
    if (!currentCookie) return fail(401, '网易云登录状态不可用，请重新登录。');

    const headers = {};
    const range = request.headers.get('range');
    if (range) headers.Range = range;

    if (range && (!/^bytes=\d*-\d*$/.test(range) || range === 'bytes=-')) return fail(416, '无效的音频范围请求。');

    // 首次 GET/HEAD 与后续 Range 共用会话直链；避免从书签定位时重复取链。
    const mode=readQuality(request);const cacheKey = `${id}:${currentCookie}:${mode}`;
    const cached = streamUrlCache.get(cacheKey);
    const hit=cached&&Date.now()<cached.until?cached:null;
    const probe=qualityProbe(request,hit?.delivery);if(probe)return probe;
    let href=hit?.url??'';let delivery=hit?.delivery;
    let fromCache = Boolean(href);

    if (!href) {
      try {
        ({url:href,delivery}=await streamRequests.run(cacheKey, () => resolveAudio(id,currentCookie,mode)));
      } catch (error) {
        return fail(error.httpStatus || 502, error.message);
      }
      if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
      streamUrlCache.delete(cacheKey);
      streamUrlCache.set(cacheKey, { url: href, delivery, until: Date.now() + 5 * 60 * 1000 });
      if (streamUrlCache.size > 100) streamUrlCache.delete(streamUrlCache.keys().next().value);
    }

    let response;
    try {
      response = await fetchWithHeaderTimeout(
        href,
        { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: mode === 'default' ? cacheKey : [cacheKey,delivery,new URL(href).pathname].join(':') },
        15000, cachedAudioFetch
      );
      if (fromCache && (response.status === 403 || response.status === 410)) {
        safeCancelBody(response);
        streamUrlCache.delete(cacheKey);
        if (cookie !== currentCookie) return fail(401, '账号已切换，请重新播放。');
        try {
          ({url:href,delivery}=await streamRequests.run(cacheKey, () => resolveAudio(id,currentCookie,mode)));
        } catch (error) {
          return fail(error.httpStatus || 502, error.message);
        }
        streamUrlCache.set(cacheKey, { url: href, delivery, until: Date.now() + 5 * 60 * 1000 });
        response = await fetchWithHeaderTimeout(
          href,
          { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: mode === 'default' ? cacheKey : [cacheKey,delivery,new URL(href).pathname].join(':') },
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
    if (!(await status()).loggedIn || generation !== accountGeneration || !uid) {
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
