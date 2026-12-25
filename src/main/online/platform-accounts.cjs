// 多平台在线账号服务（QQ 音乐 / 酷狗音乐）：加密保存会话、状态与歌单缓存、保守会员探测、搜索与合法直连音频流
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ipcMain, safeStorage, net } = require('electron');
const mediaFetch=process.versions?.electron?require('./media-fetch.cjs').createMediaFetch((url,opts)=>net.fetch(url,opts)):(url,opts)=>net.fetch(url,opts);
const { InFlightRequests, withinDeadline } = require('./inflight-requests.cjs');
const { createPlatformAudio, validTrackId } = require('./platform-audio.cjs');
const { mergeLyricTracks, timedCount, fetchNeteasePublicLyrics } = require('./cross-platform-lyrics.cjs');
const {parseWechatPoll,wechatQr}=require('./wechat-login.cjs');

const STATUS_TTL_MS = 30000;
const PLAYLIST_TTL_MS = 60000;

/** 仅允许安全、可预期的歌单编号字符，防止异常参数透传。 */
function isValidPlaylistId(id) {
  return typeof id === 'string' && /^(?:dir:\d{1,20}|[A-Za-z0-9_-]{1,80})$/.test(id);
}

/** 校验二维码数据格式，只接受 data:image 图像或 https 链接。 */
function isValidQrImage(value) {
  return typeof value === 'string' && (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(value) || /^https:\/\//i.test(value));
}

/** 从酷狗单曲对象提取歌手名列表。 */
function extractKugouArtist(song) {
  if (Array.isArray(song?.singerinfo) && song.singerinfo.length) {
    return song.singerinfo.map(s => String(s?.name || '').trim()).filter(Boolean).join(' / ');
  }
  if (typeof song?.author_name === 'string' && song.author_name.trim()) return song.author_name.trim();
  if (typeof song?.singername === 'string' && song.singername.trim()) return song.singername.trim();
  const full = typeof song?.name === 'string' ? song.name : (typeof song?.filename === 'string' ? song.filename : '');
  const parts = full.split(/\s*-\s*/);
  return parts.length > 1 ? parts[0].trim() : '';
}

/** 从酷狗单曲对象提取纯歌名（若为“歌手 - 歌名”格式则拆出后半段）。 */
function extractKugouTitle(song) {
  if (typeof song?.songname === 'string' && song.songname.trim()) return song.songname.trim();
  const raw = String(song?.name || song?.filename || '').trim();
  const parts = raw.split(/\s*-\s*/);
  return parts.length > 1 ? parts.slice(1).join(' - ').trim() : raw;
}

/** 从 QQ 音乐单曲对象提取规范化的曲目信息。 */
function mapQqTrack(song, options) {
  const id = String(song?.mid ?? song?.songmid ?? song?.id ?? song?.songid ?? '').trim();
  // title 保留版本标签；QQ 的 name 可能丢掉伴奏（如 #時をめくる指 (Inst.)）。
  const title = String(/remix|live|acoustic|instrumental|\binst\.?\b|karaoke|伴奏|纯音乐|純音楽|remaster|edit|piano|ピアノ|钢琴|鋼琴|(?:game|tv)\s*(?:ver|version|size)|游戏版/i.test(song?.title??'') ? song.title : (song?.name ?? song?.title ?? song?.songname ?? '')).trim();
  const singers = Array.isArray(song?.singer) ? song.singer : Array.isArray(song?.artists) ? song.artists : [];
  const artist = singers.map(s => typeof s==='string'?s.trim():String(s?.name || s?.title || '').trim()).filter(Boolean).join(' / ') || String(song?.artist ?? song?.singername ?? song?.singer_name ?? '').trim();
  const album = String(song?.album?.name ?? song?.album?.title ?? song?.albumname ?? (typeof song?.album==='string'?song.album:'')).trim();
  const albumMid = String(song?.album?.mid ?? song?.albummid ?? '');
  const cover = /^[A-Za-z0-9]{1,80}$/.test(albumMid) ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumMid}.jpg` : '';
  return (id || options?.allowMissingId) && title ? { id, title, artist, ...(album ? { album } : {}), ...(cover ? { cover } : {}) } : null;
}

/** 从酷狗单曲对象提取规范化的曲目信息。 */
function mapKugouTrack(song) {
  // Android v2搜索使用FileHash；MixSongID是数字资料ID，不能当音频hash请求。
  const id = String(song?.hash ?? song?.Hash ?? song?.FileHash ?? song?.audio_info?.hash ?? song?.audio_id ?? song?.mixsongid ?? song?.id ?? '').trim();
  const title = song?.SongName || extractKugouTitle(song);
  const artist = song?.SingerName || extractKugouArtist(song);
  const album = String(song?.AlbumName ?? song?.albuminfo?.name ?? song?.album_info?.album_name ?? song?.album_name ?? song?.remark ?? '').trim();
  let cover='';
  try{const u=new URL(String(song?.Image??song?.image??song?.album_sizable_cover??song?.sizable_cover??song?.imgurl??'').replace(/\{size\}/g,'500'));if(['http:','https:'].includes(u.protocol)&&/(^|\.)kugou\.com$/i.test(u.hostname)&&!u.username&&!u.password&&!u.port){u.protocol='https:';cover=u.href;}}catch{}
  return id && title ? { id, title, artist, ...(album ? { album } : {}),...(cover?{cover}:{}) } : null;
}

/** 保守解析酷狗会员状态：仅在明确读到数值/布尔旗标时返回 yes/no，否则一律 unknown。 */
function parseKugouMember(body) {
  const data = body?.data ?? body;
  if (!data || typeof data !== 'object') return 'unknown';
  const flag = data.is_vip ?? data.vip_type ?? data.busi_vip?.[0]?.is_vip;
  if (typeof flag === 'boolean') return flag ? 'yes' : 'no';
  if (typeof flag === 'number' && Number.isSafeInteger(flag)) return flag > 0 ? 'yes' : 'no';
  return 'unknown';
}

function registerAccounts(root, entry) {
  const file = path.join(root, 'platform-accounts.enc');
  let state = { secret: crypto.randomBytes(32).toString('hex'), qq: '', kugou: null };
  const keys = { qq: '', kugou: '' };
  const qrMode = {qq:'default',kugou:'default'};
  const qrGeneration = {qq:0,kugou:0};
  const qrPollPending = {qq:null,kugou:null};
  const statusCache = { qq: null, kugou: null };
  const statusPending = { qq: null, kugou: null };
  const playlistCache = { qq: null, kugou: null };
  const playlistRequests = new InFlightRequests();
  const deviceRequests = new InFlightRequests();
  const lyricRequests = new InFlightRequests();
  const searchCache = new Map();
  let qqAnonSearchUntil = 0;
  let qqAnonSearchKey = '';
  const lyricCacheDir = path.join(root, 'platform-lyrics');

  /** 解码 QQ 歌词字段：兼容 Base64 与纯文本 LRC，并还原 HTML 实体。 */
  function decodeQqLyricText(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return '';
    const trimmed = raw.trim();
    let text = trimmed;
    if (!trimmed.startsWith('[') && /^[A-Za-z0-9+/=\r\n]+$/.test(trimmed)) {
      try {
        const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
        if (decoded.includes('[') || decoded.includes('\n')) text = decoded;
      } catch {
        text = trimmed;
      }
    }
    return text
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  /** 过滤 QQ 翻译歌词中的 `//` 占位行，避免界面显示无意义斜杠。 */
  function cleanTranslationLines(lines) {
    return lines.filter(line => line.text.trim() !== '//');
  }

  // QQ and Kugou share one encrypted file. An unreadable file is not an empty account list.
  function restoreSessions() {
    let bytes;
    try {
      bytes = fs.readFileSync(file);
    } catch (error) {
      return error.code === 'ENOENT';
    }
    try {
      if (!safeStorage.isEncryptionAvailable()) return false;
      const saved = JSON.parse(safeStorage.decryptString(bytes));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false;
      if (saved.qq != null && typeof saved.qq !== 'string') return false;
      if (saved.kugou != null && (typeof saved.kugou !== 'object' || Array.isArray(saved.kugou))) return false;
      state = {
        secret: typeof saved.secret === 'string' && saved.secret ? saved.secret : state.secret,
        qq: typeof saved.qq === 'string' ? saved.qq : '',
        kugou: saved.kugou && typeof saved.kugou === 'object' ? saved.kugou : null,
      };
      return true;
    } catch {
      return false;
    }
  }

  const lazy = process.platform === 'darwin';
  let sessions = lazy ? 'deferred' : (restoreSessions() ? 'ready' : 'locked');
  const storageError = '无法读取已保存的音乐账号，请检查系统加密存储权限后重试';
  function recoverSessions() {
    if (sessions === 'ready') return;
    sessions = restoreSessions() ? 'ready' : 'locked';
    if (sessions === 'locked') throw Error(storageError);
  }

  function saveSession(platform, value) {
    recoverSessions();
    if (!safeStorage.isEncryptionAvailable()) throw Error('系统加密不可用，无法安全保存登录状态');
    const next = { ...state, [platform]: value };
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(file, safeStorage.encryptString(JSON.stringify(next)));
    state = next;
  }

  function clearCache(p) {
    statusCache[p] = null;
    statusPending[p] = null;
    playlistCache[p] = null;
    playlistRequests.clear(p);
    deviceRequests.clear(p);
    for (const k of searchCache.keys()) {
      if (k.startsWith(p + ':')) searchCache.delete(k);
    }
    if (p === 'qq') {
      qqAnonSearchUntil = 0;
      qqAnonSearchKey = '';
    }
  }

  function sessionKey(p) {
    // A profile refresh checks both services several times. Only a new login or logout may retry a denied read.
    if (sessions === 'deferred') recoverSessions();
    if (lazy && sessions === 'locked') throw Error(storageError);
    if (p === 'qq') return state.qq || '';
    return state.kugou ? `${state.kugou.userid}:${state.kugou.token}` : '';
  }

  function auth(e, p) {
    if (e.senderFrame !== e.sender.mainFrame || e.senderFrame.url !== entry || !['qq', 'kugou'].includes(p)) {
      throw Error('无效请求');
    }
  }

  async function qq(route, query = {}, token = state.qq) {
    try {
      const { handleRequest } = require('@yakult-green-tea/qq-music-api/serverless');
      const u = new URL('http://localhost' + route);
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
      }
      const h = new Headers();
      if (token) h.set('X-QQ-Session', token);
      // 允许同一已登录 QQ 账号走官方 web-session-vkey 策略；音频流仍由 platform-audio.cjs 严格校验完整与非加密
      // 首次取码可能需要设备注册；慢网络或 WSL 下 12 秒不足以完成。
      const timeout = route === '/login/qr/key' || route === '/login/qr/create' || (route === '/login/qr/check' && qrMode.qq === 'wechat') ? 30000 : 12000;
      const res = await withinDeadline(handleRequest(new Request(u, { headers: h }), { QQ_SESSION_SECRET: state.secret }), timeout);
      const json = await res.json();
      return { json, cookie: res.headers.get('set-cookie') };
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (/超时|timeout/i.test(msg)) throw Error('QQ 音乐接口请求超时，请检查网络或稍后重试');
      throw Error('QQ 音乐接口请求失败，请检查网络或稍后重试');
    }
  }

  // Electron 真实运行按需单文件加载酷狗模块，彻底避开 kugoumusicapi/main.js 同步加载 200+ 文件导致主进程卡死 9 秒
  let kugouCreateRequest = null;
  let kugouCookieToJson = null;
  const kugouMods = new Map();

  async function kugouCall(method, params = {}) {
    try {
      const guid = crypto.createHash('md5').update(state.secret + ':kugou-device').digest('hex');
      const device = { KUGOU_API_GUID: guid, KUGOU_API_MID: BigInt('0x' + crypto.createHash('md5').update(guid).digest('hex')).toString(), KUGOU_API_DEV: guid.toUpperCase(), KUGOU_API_MAC: '02:00:00:00:00:00', KUGOU_API_WEBGL: crypto.createHash('md5').update(guid + ':webgl').digest('hex') };
      params = { ...params, cookie: { ...device, ...(params.cookie || {}) } };
      if (process.versions?.electron) {
        const pkgPath = require.resolve('kugoumusicapi');
        const modPath = path.join(path.dirname(pkgPath), 'module', `${method}.js`);
        if (!fs.existsSync(modPath)) {
          throw Error('酷狗接口模块缺失，请检查应用安装完整性');
        }
        let fn = kugouMods.get(method);
        if (!fn) {
          fn = require(modPath);
          kugouMods.set(method, fn);
        }
        if (!kugouCreateRequest) kugouCreateRequest = require(path.join(path.dirname(pkgPath), 'util', 'request.js')).createRequest;
        if (!kugouCookieToJson) kugouCookieToJson = require(path.join(path.dirname(pkgPath), 'util', 'index.js')).cookieToJson;
        const cookie = typeof params.cookie === 'string' ? kugouCookieToJson(params.cookie) : (params.cookie || {});
        return await withinDeadline(fn({ ...params, cookie }, kugouCreateRequest), method === 'login_wx_check' ? 45000 : method === 'login_wx_create' ? 30000 : 12000);
      }
      const api = require('kugoumusicapi');
      if (typeof api[method] !== 'function') throw Error('接口不可用');
      return await withinDeadline(api[method](params), method === 'login_wx_check' ? 45000 : method === 'login_wx_create' ? 30000 : 12000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('接口模块缺失')) throw error;
      if (/超时|timeout/i.test(msg)) throw Error('酷狗音乐接口请求超时，请检查网络或稍后重试');
      throw Error('酷狗音乐接口请求失败，请检查网络或稍后重试');
    }
  }

  async function ensureKugouSession() {
    const key = sessionKey('kugou');
    if (!key) throw Error('请先登录酷狗音乐');
    if (state.kugou.dfid) return state.kugou;
    return deviceRequests.run('kugou', async () => {
      const cookie = { ...state.kugou };
      const r = await kugouCall('register_dev', { cookie });
      const dfid = r?.body?.data?.dfid;
      if (r?.body?.status !== 1 || typeof dfid !== 'string' || !dfid) throw Error('酷狗设备验证未完成，请重新登录或稍后重试');
      if (sessionKey('kugou') !== key) throw Error('账号已切换，请重试');
      saveSession('kugou', { ...cookie, dfid });
      return state.kugou;
    });
  }

  /** 探测 QQ 音乐真实会员状态，失败或缺失字段一律回退 unknown。 */
  async function probeQqMember(token) {
    try {
      const r = await qq('/user/vip', {}, token);
      const level = r.json?.data?.vipLevel ?? r.json?.vipLevel;
      if (level === 'super' || level === 'green') return 'yes';
      if (level === 'free') return 'no';
      return 'unknown';
    } catch {
      return 'unknown';
    }
  }

  /** 探测酷狗音乐真实会员状态，失败或缺失字段一律回退 unknown。 */
  async function probeKugouMember(cookie) {
    try {
      const r = await kugouCall('user_vip_detail', { cookie });
      return parseKugouMember(r?.body);
    } catch {
      return 'unknown';
    }
  }

  async function readStatus(p, force = false) {
    const currentKey = sessionKey(p);
    if (!currentKey) return { loggedIn: false };
    if (!force && statusCache[p] && statusCache[p].key === currentKey && Date.now() < statusCache[p].until) {
      return statusCache[p].value;
    }
    if (statusPending[p]) return statusPending[p];

    const work = (async () => {
      let value = { loggedIn: false };
      if (p === 'kugou') {
        const cookie = state.kugou;
        const [r, member] = await Promise.all([kugouCall('user_detail', { cookie }), probeKugouMember(cookie)]);
        if (sessionKey(p) !== currentKey) return { loggedIn: false };
        const d = r?.body?.data;
        if (d) {
          if (sessionKey(p) !== currentKey) return { loggedIn: false };
          value = { loggedIn: true, name: String(d.nickname || d.nick_name || '酷狗用户'), member };
        }
      } else {
        const token = state.qq;
        const [r, member] = await Promise.all([qq('/login/status', {}, token), probeQqMember(token)]);
        if (sessionKey(p) !== currentKey) return { loggedIn: false };
        if(r.json?.code!==200)throw Error('QQ 音乐状态接口暂不可用');
        const profile = r.json?.data?.profile;
        if (profile) {
          if (sessionKey(p) !== currentKey) return { loggedIn: false };
          value = { loggedIn: true, name: String(profile.nick || profile.nickname || 'QQ 音乐用户'), member };
        }
      }
      if (sessionKey(p) === currentKey) {
        statusCache[p] = { key: currentKey, value, until: Date.now() + STATUS_TTL_MS };
      }
      return value;
    })();

    statusPending[p] = work;
    try {
      return await work;
    } catch {
      // 只暴露会话是否仍在本机，不把网络失败缓存为退出；取流仍需服务端确认完整权限。
      if(sessionKey(p)!==currentKey)return {loggedIn:false};
      const previous=statusCache[p]?.key===currentKey?statusCache[p].value:null;
      return {...(previous?.loggedIn?previous:{loggedIn:false}),hasSession:true,statusError:'账号状态暂无法确认'};
    } finally {
      if (statusPending[p] === work) statusPending[p] = null;
    }
  }

  ipcMain.handle('platform:qr', async (e, p, mode = 'default') => {
    auth(e, p);
    if (!['default','wechat'].includes(mode)) throw Error('不支持的登录方式');
    if (!safeStorage.isEncryptionAvailable()) throw Error('系统加密不可用，无法安全保存登录状态');
    // Restore the original signing secret before obtaining a new QR challenge.
    recoverSessions();
    const generation = ++qrGeneration[p]; keys[p] = ''; qrMode[p] = mode;
    let image, key;
    if (p === 'kugou' && mode === 'wechat') {
      const data = wechatQr((await kugouCall('login_wx_create', {}))?.body);
      image = data.image; key = data.uuid;
    } else if (p === 'kugou') {
      const r = await kugouCall('login_qr_key', {});
      key = r?.body?.data?.qrcode;
      if (typeof key !== 'string' || !key || key.length > 1024) throw Error('无法获取酷狗二维码，请稍后重试');
      image = (await kugouCall('login_qr_create', { key, qrimg: true }))?.body?.data?.base64;
    } else {
      const k = await qq('/login/qr/key', { channel: mode === 'wechat' ? 'wechat' : 'qq' }, '');
      key = k.json?.data?.unikey;
      if (typeof key !== 'string' || !key || key.length > 4096) throw Error('无法获取 QQ 音乐二维码');
      image = (await qq('/login/qr/create', { key }, '')).json?.data?.qrimg;
    }
    if (!isValidQrImage(image)) throw Error('无法生成二维码，请刷新重试');
    if (qrGeneration[p] !== generation) throw Error('二维码已取消或刷新');
    keys[p] = key;
    return image;
  });

  ipcMain.handle('platform:cancel-qr', (e,p) => {
    auth(e,p); ++qrGeneration[p]; keys[p]='';
  });

  ipcMain.handle('platform:poll', async (e, p) => {
    auth(e, p);
    if (!keys[p]) throw Error('请重新获取二维码');
    const checkingKey = keys[p], generation = qrGeneration[p], mode = qrMode[p];
    if (qrPollPending[p]?.generation === generation) return qrPollPending[p].work;
    const valid = () => keys[p] === checkingKey && qrGeneration[p] === generation;
    const work = (async () => {
      if (p === 'kugou' && mode === 'wechat') {
        const result = parseWechatPoll((await kugouCall('login_wx_check', {uuid:checkingKey,timestamp:Date.now()}))?.body);
        if (!valid()) throw Error('二维码已取消或刷新');
        if (result.status === 408) return 801;
        if (result.status === 404) return 802;
        if (result.status === 402 || result.status === 403) { keys[p]=''; return result.status === 403 ? 804 : 800; }
        if (result.status !== 405 || !result.code) throw Error('微信扫码状态异常，请重新获取二维码');
        const response = await kugouCall('login_openplat', {code:result.code});
        if (!valid()) throw Error('二维码已取消或刷新');
        const data = response?.body?.data;
        if (Number(response?.body?.status)!==1 || !data?.token || !/^\d{1,20}$/.test(String(data.userid))) throw Error('酷狗微信授权未完成，请重试');
        saveSession(p, {token:String(data.token),userid:String(data.userid)}); clearCache(p); keys[p]=''; return 803;
      }
      if (p === 'kugou') {
        const r = await kugouCall('login_qr_check', {key:checkingKey});
        if (!valid()) throw Error('二维码已取消或刷新');
        const d = r?.body?.data || {}, code = Number(d.status);
        if (![0,1,2,4].includes(code)) throw Error('酷狗二维码状态读取失败，请刷新重试');
        if (code === 4 && d.token && /^\d{1,20}$/.test(String(d.userid))) {
          saveSession(p, {token:String(d.token),userid:String(d.userid)}); clearCache(p); keys[p]=''; return 803;
        }
        if (code === 4) throw Error('酷狗未返回有效登录凭证，请重新扫码');
        if (code === 0) {keys[p]='';return 800;}
        return code === 2 ? 802 : 801;
      }
      const r = await qq('/login/qr/check', {key:checkingKey}, '');
      if (!valid()) throw Error('二维码已取消或刷新');
      const code = Number(r.json?.code) || 800;
      if (code === 803) {
        const match = r.cookie?.match(/qqmusic_session=([^;]+)/);
        if (!match) throw Error('QQ 登录未返回会话');
        saveSession(p, match[1]); clearCache(p); keys[p]='';
      } else if (code === 800) keys[p]='';
      return code;
    })();
    qrPollPending[p] = {generation,work};
    try { return await work; } finally { if (qrPollPending[p]?.work === work) qrPollPending[p]=null; }
  });

  // 起播只读取本机会话存在性，不依赖可能超时/过期缓存的个人资料接口。
  ipcMain.handle('platform:has-session', (e, p, intent) => {
    auth(e, p);
    if (intent !== undefined && intent !== 'background') throw Error('无效请求');
    if (lazy && intent === 'background' && sessions !== 'ready') return false;
    if (sessions === 'locked') throw Error(storageError);
    return Boolean(sessionKey(p));
  });
  ipcMain.handle('platform:status', async (e, p, force = false) => {
    auth(e, p);
    return readStatus(p, Boolean(force));
  });

  ipcMain.handle('platform:logout', async (e, p) => {
    auth(e, p);
    ++qrGeneration[p];
    recoverSessions();
    const token = state.qq;
    if (sessionKey(p)) saveSession(p, p === 'qq' ? '' : null);
    clearCache(p);
    keys[p] = '';
    if (p === 'qq' && token) void qq('/logout', {}, token).catch(() => {});
  });

  async function readPlaylists(p, currentKey) {
    const rank = { liked: 0, created: 1, collected: 2 };
    let items = [];
    if (p === 'qq') {
      // 并行读取 QQ 音乐内置「我喜欢」总数与用户自建/收藏歌单列表，避免遗漏账户默认我喜欢
      const [r, likedRes] = await Promise.all([
        qq('/user/playlist', {}, state.qq),
        qq('/user/liked-songs', { offset: 0, limit: 1 }, state.qq).catch(() => null),
      ]);
      if (r.json?.code !== 200 || !Array.isArray(r.json.playlist)) throw Error('读取 QQ 歌单失败');
      const seen = new Set();
      if (likedRes?.json?.code === 200) {
        const likedTotal = Number(likedRes.json.total) || (Array.isArray(likedRes.json.songs) ? likedRes.json.songs.length : 0);
        items.push({ id: 'liked', name: '我喜欢', count: likedTotal, category: 'liked' });
        seen.add('liked');
      }
      for (const x of r.json.playlist) {
        const dirNum = x.dirid !== undefined ? Number(x.dirid) : 0;
        const tid = x.tid && Number(x.tid) > 0 ? String(x.tid) : '';
        const dirid = dirNum > 0 ? `dir:${dirNum}` : '';
        const id = tid || dirid || String(x.id ?? '');
        const name = String(x.diss_name ?? x.dissname ?? x.name ?? x.title ?? '').trim();
        const count = Number(x.song_cnt ?? x.songnum ?? x.song_count ?? x.count ?? 0) || 0;
        if (!id || !name || seen.has(id)) continue;
        // dirid=201 是 QQ 音乐“我喜欢”目录；若已由 /user/liked-songs 置顶则避免重复显示
        const isLikedRow = dirNum === 201 || name === '我喜欢';
        if (isLikedRow && seen.has('liked')) continue;
        const isCreated = !isLikedRow && (x.is_created === true || x.owned === true || dirNum > 0);
        const category = isLikedRow ? 'liked' : isCreated ? 'created' : 'collected';
        seen.add(id);
        items.push({ id, name, count, category });
      }
      items.sort((a, b) => rank[a.category] - rank[b.category]);
    } else {
      const r = await kugouCall('user_playlist', { cookie: state.kugou, pagesize: 100 });
      const data = r?.body?.data;
      const rows = Array.isArray(data) ? data : (data?.info ?? data?.list ?? data?.listinfo ?? data?.lists);
      if (!Array.isArray(rows)) throw Error('读取酷狗歌单失败');
      const myUid = String(state.kugou?.userid ?? '');
      items = rows
        .map(x => {
          // 优先使用 global_collection_id，确保可直接传入 playlist_track_all
          const id = String(x.global_collection_id ?? x.listid ?? x.id ?? '').trim();
          const name = String(x.name ?? x.list_name ?? x.title ?? '').trim();
          const count = Number(x.count ?? x.song_count ?? x.songnum ?? 0) || 0;
          const isLiked = Number(x.listid) === 2 || Number(x.type) === 1 || name === '我喜欢';
          const creatorId = String(x.list_create_userid ?? x.userid ?? '');
          const isCreated = !isLiked && (Number(x.source) === 1 || (myUid && creatorId === myUid) || x.is_create === 1);
          const category = isLiked ? 'liked' : isCreated ? 'created' : 'collected';
          return { id, name, count, category };
        })
        .filter(x => x.id && x.name)
        .sort((a, b) => rank[a.category] - rank[b.category]);
    }

    if (sessionKey(p) !== currentKey) throw Error('账号已切换，请重新读取歌单');
    playlistCache[p] = { key: currentKey, items, until: Date.now() + PLAYLIST_TTL_MS };
    return items;
  }

  ipcMain.handle('platform:playlists', async (e, p, force = false) => {
    auth(e, p);
    const currentKey = sessionKey(p);
    if (!currentKey) throw Error(p === 'qq' ? '请先登录 QQ 音乐' : '请先登录酷狗音乐');
    if (!force && playlistCache[p] && playlistCache[p].key === currentKey && Date.now() < playlistCache[p].until) {
      return playlistCache[p].items;
    }
    return playlistRequests.run(p, () => readPlaylists(p, currentKey));
  });

  ipcMain.handle('platform:tracks', async (e, p, id) => {
    auth(e, p);
    if (!isValidPlaylistId(id)) throw Error('无效的歌单编号');
    if (!sessionKey(p)) throw Error(p === 'qq' ? '请先登录 QQ 音乐' : '请先登录酷狗音乐');

    if (p === 'qq') {
      if (id === 'liked') {
        // 分页读取 QQ 音乐内置「我喜欢」曲目（最多 5 页 / 500 首）
        const collected = [];
        let offset = 0;
        for (let page = 0; page < 5; page++) {
          const r = await qq('/user/liked-songs', { offset, limit: 100 }, state.qq);
          if (r.json?.code !== 200 || !Array.isArray(r.json.songs)) {
            if (page === 0) throw Error('无法读取 QQ 我喜欢歌曲');
            break;
          }
          collected.push(...r.json.songs.map(mapQqTrack).filter(Boolean));
          if (!r.json.more || r.json.songs.length === 0) break;
          offset += r.json.songs.length;
        }
        return collected;
      }
      const query = id.startsWith('dir:')
        ? { dirid: id.slice(4), offset: 0, limit: 100 }
        : { tid: id, offset: 0, limit: 100 };
      const r = await qq('/user/playlist-detail', query, state.qq);
      if (r.json?.code !== 200 || !Array.isArray(r.json.songs)) throw Error('无法读取 QQ 歌单歌曲');
      return r.json.songs.map(mapQqTrack).filter(Boolean);
    }

    const r = await kugouCall('playlist_track_all', { id, cookie: state.kugou, page: 1, pagesize: 100 });
    const data = r?.body?.data;
    const rows = Array.isArray(data) ? data : (data?.songs ?? data?.info ?? data?.list);
    if (!Array.isArray(rows)) throw Error('无法读取酷狗歌单歌曲');
    return rows.map(mapKugouTrack).filter(Boolean);
  });

  const audio = createPlatformAudio({
    qq,
    kugouCall,
    sessionKey,
    getKugouSession: ensureKugouSession,
    qqDigitalAlbum: require('./qq-digital-album.cjs').createQqDigitalAlbumCheck((url,opts)=>net.fetch(url,opts)),
    fetch: require('./audio-file-cache.cjs').createAudioFileCache(mediaFetch,path.join(root,'audio-cache')),
  });
  ipcMain.handle('platform:playback-error', (e, p, id) => {
    auth(e, p);
    if (!validTrackId(p, id)) throw Error('无效的歌曲编号');
    return audio.playbackError(p, id);
  });
  const catalog=require('./qq-artist-catalog.cjs').createQqArtistCatalog(async(route,args)=>(await qq(route,args,'')).json,mapQqTrack);
  ipcMain.handle('platform:qq-artist-releases',(e,query,offset=0,selectedId)=>{auth(e,'qq');return catalog.releases(query,offset,selectedId);});
  ipcMain.handle('platform:qq-release-tracks',(e,id)=>{auth(e,'qq');return catalog.tracks(id);});
  let kugouArtistCatalog;
  const kugouCatalog=()=>kugouArtistCatalog??=require('./kugou-artist-catalog.cjs').createKugouArtistCatalog(kugouCall);
  ipcMain.handle('platform:kugou-artist-releases',(e,query,offset=0,selectedId)=>{auth(e,'kugou');return kugouCatalog().releases(query,offset,selectedId);});
  ipcMain.handle('platform:kugou-release-tracks',(e,id)=>{auth(e,'kugou');return kugouCatalog().tracks(id);});
  const searches = new InFlightRequests();
  ipcMain.handle('platform:search', async (e, p, query, intent, page = 1) => {
    auth(e, p);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw Error('无效的搜索页码');
    if (typeof query !== 'string' || !query.trim() || query.trim().length > 60) throw Error('请输入 1–60 字的搜索词');
    if (intent !== undefined && intent !== 'background') throw Error('无效请求');
    if (lazy && intent === 'background' && sessions !== 'ready') return [];
    const keyword = query.trim();
    const key = sessionKey(p);
    if (!key) throw Error(p === 'qq' ? '请先登录 QQ 音乐' : '请先登录酷狗音乐');
    const cacheKey = `${p}:${key}:${page}:${keyword}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() < cached.until) return cached.items;

    return searches.run(cacheKey, async () => {
      let rows;
      if (p === 'qq') {
        const parseQqValid = res =>
          res && res.json?.code === 200 && Array.isArray(res.json.items)
            ? res.json.items.map(mapQqTrack).filter(item => item && validTrackId('qq', item.id))
            : null;
        let r = null;
        let validRows = null;
        const skipSessionSearch = qqAnonSearchKey === key && Date.now() < qqAnonSearchUntil;
        if (!skipSessionSearch) {
          try {
            r = await qq('/search', { keyword, type: 'song', page, limit: 20 }, key);
          } catch {
            r = null;
          }
          validRows = parseQqValid(r);
          // 带会话搜歌若遭上游拒绝（如 2001）或返回空列表，立即改用匿名公开目录检索（search_type=7）
          if (!validRows || (page === 1 && validRows.length === 0)) {
            const anon = await qq('/search', { keyword, type: 'song', page, limit: 20 }, '');
            const anonValid = parseQqValid(anon);
            if (!anonValid) throw Error('QQ 音乐搜索失败');
            // 若匿名搜到结果而带会话为空/报错，则本会话 10 分钟内直接走匿名搜索，既更快又不丢结果
            if (!validRows || anonValid.length > 0) {
              qqAnonSearchKey = key;
              qqAnonSearchUntil = Date.now() + 10 * 60 * 1000;
            }
            rows = anonValid;
          } else {
            rows = validRows;
          }
        } else {
          r = await qq('/search', { keyword, type: 'song', page, limit: 20 }, '');
          validRows = parseQqValid(r);
          if (!validRows) throw Error('QQ 音乐搜索失败');
          rows = validRows;
        }
      } else {
        const cookie = await ensureKugouSession();
        const r = await kugouCall('search', { keywords: keyword, type: 'song', page, pagesize: 20, cookie });
        const data = r?.body?.data;
        const list = data?.lists ?? data?.info;
        if (r?.body?.status !== 1 || !Array.isArray(list)) throw Error('酷狗音乐搜索失败');
        rows = list.map(mapKugouTrack);
      }
      if (sessionKey(p) !== key) throw Error('账号已切换，请重新搜索');
      const items = rows.filter(item => item && validTrackId(p, item.id)).slice(0, 20);
      searchCache.delete(cacheKey);
      searchCache.set(cacheKey, { items, until: Date.now() + 3 * 60 * 1000 });
      if (searchCache.size > 60) searchCache.delete(searchCache.keys().next().value);
      return items;
    });
  });

  // 多平台在线歌词：带本地 JSON 磁盘轻缓存与并发合并，QQ 一次拉取日文原文 + 中文翻译，酷狗按需单模块拉取 LRC
  ipcMain.handle('platform:lyrics', async (e, p, id, title = '', artist = '') => {
    auth(e, p);
    if (!validTrackId(p, id)) throw Error('无效的歌曲编号');
    const safeTitle = typeof title === 'string' ? title.trim().slice(0, 200) : '';
    const safeArtist = typeof artist === 'string' ? artist.trim().slice(0, 200) : '';

    return lyricRequests.run(`${p}:${id}`, async () => {
      const file = path.join(lyricCacheDir, `${p}-${id}.json`);
      try {
        const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (cached?.tracks && ['original', 'translation', 'romaji'].every(k => Array.isArray(cached.tracks[k]))) {
          return cached;
        }
      } catch {
        // 缓存未命中或损坏时回源获取
      }

      const parse = require('../../../dist/shared/collection.js').parseLyrics;
      const empty = { offset: 0, tracks: { original: [], translation: [], romaji: [] } };
      let tracks = empty.tracks;
      // Electron 44 的 net.fetch 携带 Referer/Origin POST QQ 歌词接口会触发 net::ERR_BLOCKED_BY_CLIENT；
      // 真实 Electron 运行时改用主进程内置 Node fetch，单元测试环境仍尊重 mock 的 net.fetch
      const httpFetch = process.versions?.electron
        ? (url, opts) => globalThis.fetch(url, opts)
        : (url, opts) => (net?.fetch ? net.fetch(url, opts) : globalThis.fetch(url, opts));

      if (p === 'qq') {
        try {
          const response = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
            method: 'POST',
            signal: AbortSignal.timeout(10000),
            headers: {
              'Content-Type': 'application/json',
              Referer: 'https://y.qq.com/portal/player.html',
              Origin: 'https://y.qq.com',
            },
            body: JSON.stringify({
              req_0: {
                module: 'music.musichallSong.PlayLyricInfo',
                method: 'GetPlayLyricInfo',
                param: {
                  songMID: id,
                  songID: 0,
                  trans: 1,
                  roma: 0,
                  trans_t: 0,
                  roma_t: 0,
                  qrc_t: 0,
                  crypt: 0,
                  lrc_t: 0,
                  interval: 0,
                },
              },
              comm: { ct: 24, cv: 0, format: 'json', uin: 0 },
            }),
          });
          if (response.ok) {
            const payload = await response.json();
            const data = payload?.req_0?.data;
            const original = parse(decodeQqLyricText(data?.lyric));
            const translation = cleanTranslationLines(parse(decodeQqLyricText(data?.trans)));
            tracks = { original, translation, romaji: [] };
          }
        } catch {
          // 保留 empty，继续走下方跨平台歌词补全逻辑
        }
      } else {
        try {
          const cookie = state.kugou || {};
          const searchRes = await kugouCall('search_lyric', {
            hash: id,
            keywords: [safeArtist, safeTitle].filter(Boolean).join(' - '),
            cookie,
          });
          const candidates = searchRes?.body?.candidates;
          const first = Array.isArray(candidates) ? candidates[0] : null;
          if (first?.id && first?.accesskey) {
            const dl = await kugouCall('lyric', {
              id: first.id,
              accesskey: first.accesskey,
              fmt: 'lrc',
              decode: true,
              cookie,
            });
            const raw =
              dl?.body?.decodeContent ||
              (typeof dl?.body?.content === 'string' ? Buffer.from(dl.body.content, 'base64').toString('utf8') : '');
            tracks = { original: parse(raw), translation: [], romaji: [] };
          }
        } catch {
          // 保留 empty，继续走下方跨平台歌词补全逻辑
        }
      }

      // 跨平台歌词安全补全：仅在主平台无歌词、无时间轴（如纯文本）或缺少翻译时，按严格匹配向网易云公开接口补全并统一落盘缓存
      const needsCompletion = timedCount(tracks.original) < 3 || !tracks.translation.length;
      if (needsCompletion && safeTitle && safeArtist) {
        const fallback = await fetchNeteasePublicLyrics({
          fetchFn: httpFetch,
          parseLyrics: parse,
          title: safeTitle,
          artist: safeArtist,
        });
        tracks = mergeLyricTracks(tracks, fallback);
      }

      const result = { offset: 0, tracks };
      if (Object.values(tracks).some(lines => lines.length)) {
        try {
          fs.mkdirSync(lyricCacheDir, { recursive: true });
          fs.writeFileSync(file, JSON.stringify(result), 'utf8');
        } catch {
          // 缓存写入失败不影响本次歌词显示
        }
      }
      return result;
    });
  });
  const video=require('./platform-video.cjs').createPlatformVideo({qq,kugouCall,sessionKey,getKugouSession:ensureKugouSession,fetch:mediaFetch,searchFetch:process.versions?.electron?globalThis.fetch:mediaFetch});
  ipcMain.handle('platform:mv',async(e,p,id,query)=>{auth(e,p);return video.songMv(p,id,query);});
  ipcMain.handle('platform:mv-error',(e,p,id)=>{auth(e,p);if(!require('./platform-video.cjs').validMv(p,id))throw Error('无效MV编号');return video.playbackError(p,id);});
  return {...audio,mvStream:video.stream};
}

module.exports = { registerAccounts, mapQqTrack };
