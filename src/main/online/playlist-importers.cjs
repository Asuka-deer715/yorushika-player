/**
 * 多平台歌单一键导入引擎（插件式 Provider 注册架构）：
 * 内置网易云音乐、QQ 音乐、酷狗音乐、YouTube Music、Spotify、Apple Music 六大平台公开歌单解析，
 * 零 OAuth JSON / 零 API Key 即可解析公开分享链接；后续插件广场可通过 registerProvider 动态注册更多平台。
 */
const { ipcMain, shell, net } = require('electron');
const { withinDeadline } = require('./inflight-requests.cjs');

// 严格白名单：仅允许访问受信任的音乐平台域名，防止任意内网 SSRF
const ALLOWED_HOSTS = new Set([
  'music.163.com',
  'y.music.163.com',
  '163cn.tv',
  'y.qq.com',
  'i.y.qq.com',
  'c6.y.qq.com',
  'www.kugou.com',
  'kugou.com',
  'm.kugou.com',
  't1.kugou.com',
  'music.youtube.com',
  'www.youtube.com',
  'youtube.com',
  'youtu.be',
  'open.spotify.com',
  'spotify.link',
  'music.apple.com',
]);

const SHORT_HOSTS = new Set(['163cn.tv', 'c6.y.qq.com', 't1.kugou.com', 'spotify.link', 'youtu.be']);

const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** 从整段中文分享文案或纯链接中提取首个合法 https/http URL。 */
function extractUrl(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/https?:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+/i);
  if (!match) return null;
  // 去掉末尾可能顺带粘连的英文标点
  const cleaned = match[0].replace(/[.,;!?)}\]]+$/, '');
  try {
    const parsed = new URL(cleaned);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** 安全校验外部跳转链接（仅允许 https 且在受信任音乐平台域名内）。 */
function isAllowedExternalUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && ALLOWED_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** 所有平台页面跳转均在发出下一跳请求前校验目标。 */
async function fetchTrusted(url, options, fetchFn) {
  let current = new URL(url);
  for (let hop = 0; hop < 8; hop++) {
    if (!['http:', 'https:'].includes(current.protocol) || !ALLOWED_HOSTS.has(current.hostname.toLowerCase()) || current.username || current.password || current.port) throw new Error('短链跳转目标不在受信任音乐平台范围内');
    const res = await fetchFn(current.href, {...options, redirect: 'manual'});
    const target = res?.headers?.get?.('location');
    if (!target || !(res.status >= 300 && res.status < 400)) return {res, url:current};
    void res?.body?.cancel?.().catch(() => {});
    current = new URL(target, current);
  }
  throw new Error('页面跳转次数过多');
}

/** 解析受信任短链的最终目标。 */
async function resolveShortUrl(parsedUrl, fetchFn = globalThis.fetch) {
  if (!SHORT_HOSTS.has(parsedUrl.hostname.toLowerCase())) return parsedUrl;
  const {res, url} = await fetchTrusted(parsedUrl, {headers:{'User-Agent':DESKTOP_UA},signal:AbortSignal.timeout(12000)}, fetchFn);
  void res?.body?.cancel?.().catch(() => {});
  return url;
}

/** 限流拉取公开页面文本（上限 4 MiB）。 */
async function fetchHtml(url, fetchFn = globalThis.fetch) {
  const {res} = await fetchTrusted(url, {
    headers: { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8,ja;q=0.7' },
    signal: AbortSignal.timeout(20000),
  }, fetchFn);
  if (!res.ok) throw new Error(`平台页面读取失败（HTTP ${res.status}）`);
  return readLimitedText(res);
}

async function readLimitedText(res) {
  const limit = 4 * 1024 * 1024;
  if (!res.body?.getReader) {
    const text = await res.text();
    if (new TextEncoder().encode(text).length > limit) throw new Error('页面内容过大');
    return text;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('页面内容过大');
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

/** 从文本中按括号平衡提取 JSON 对象（用于解析页面内嵌 ytInitialData 等大对象）。 */
function extractBalancedJson(text, marker) {
  const idx = text.indexOf(marker);
  if (idx < 0) return null;
  const start = text.indexOf('{', idx + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** 过滤各平台在未登录或本地化页面下返回的泛称占位歌单名，确保优先沿用真实原名。 */
function isGenericPlaylistTitle(title) {
  const clean = String(title || '').trim();
  if (!clean) return true;
  return /^(?:歌单|歌單|播放列表|默认歌单|我的歌单|playlist|spotify|spotify playlist|youtube|youtube music|apple music)$/i.test(
    clean,
  );
}

/** 解码 HTML 常见实体字符（供从 <title> / og:title 还原歌单原名）。 */
function decodeHtmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    });
}

/** 从 HTML 的 og:title / twitter:title / <title> 中提取真实歌单名并剥离平台后缀。 */
function extractHtmlPageTitle(html, suffixPattern) {
  const candidates = [
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1],
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1],
    html.match(/<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i)?.[1],
    html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1],
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    let cleaned = decodeHtmlEntities(raw).trim();
    if (suffixPattern) cleaned = cleaned.replace(suffixPattern, '').trim();
    if (!isGenericPlaylistTitle(cleaned)) return cleaned;
  }
  return '';
}

/** 从多个候选标题中选取首个非泛称的真实歌单原名。 */
function pickPlaylistTitle(candidates, fallback) {
  for (const raw of candidates) {
    const clean = String(raw || '').trim();
    if (!isGenericPlaylistTitle(clean)) return clean;
  }
  return fallback;
}

/** 解析 YouTube / YouTube Music 公开歌单页面 HTML 中的 ytInitialData。 */
function parseYouTubeHtml(html, playlistId) {
  const data =
    extractBalancedJson(html, 'var ytInitialData =') ||
    extractBalancedJson(html, 'window["ytInitialData"] =') ||
    extractBalancedJson(html, 'ytInitialData =');
  if (!data) throw new Error('无法解析 YouTube 公开歌单数据（可能为私密歌单或受地区限制）');

  const title = pickPlaylistTitle(
    [
      data?.metadata?.playlistMetadataRenderer?.title,
      data?.header?.playlistHeaderRenderer?.title?.simpleText,
      data?.header?.pageHeaderRenderer?.pageTitle,
      extractHtmlPageTitle(html, /\s*-\s*YouTube(?:\s+Music)?$/i),
    ],
    `YouTube 歌单 ${playlistId}`,
  );

  const tracks = [];
  const seen = new Set();
  const walk = node => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    // 1) 兼容旧版 YouTube playlistVideoRenderer
    const r = node.playlistVideoRenderer;
    if (r && typeof r === 'object') {
      const vid = String(r.videoId || '').trim();
      const name = String(r.title?.runs?.[0]?.text || r.title?.simpleText || '').trim();
      const artist = String(
        r.shortBylineText?.runs?.[0]?.text || r.longBylineText?.runs?.[0]?.text || '',
      )
        .replace(/\s*-\s*Topic$/i, '')
        .trim();
      if (/^[A-Za-z0-9_-]{11}$/.test(vid) && name && !seen.has(vid)) {
        seen.add(vid);
        tracks.push({
          title: name.slice(0, 300),
          artist: artist.slice(0, 200),
          externalUrl: `https://music.youtube.com/watch?v=${vid}`,
        });
      }
      return;
    }
    // 2) 兼容 2026 新版 YouTube lockupViewModel 结构
    const lv = node.lockupViewModel;
    if (lv && typeof lv === 'object') {
      const vid = String(lv.contentId || '').trim();
      const meta = lv.metadata?.lockupMetadataViewModel;
      const name = String(meta?.title?.content || '').trim();
      const artist = String(
        meta?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content || '',
      )
        .replace(/\s*-\s*Topic$/i, '')
        .trim();
      if (/^[A-Za-z0-9_-]{11}$/.test(vid) && name && !seen.has(vid)) {
        seen.add(vid);
        tracks.push({
          title: name.slice(0, 300),
          artist: artist.slice(0, 200),
          externalUrl: `https://music.youtube.com/watch?v=${vid}`,
        });
      }
      return;
    }
    for (const val of Object.values(node)) walk(val);
  };
  walk(data);
  return {
    platform: 'youtube',
    platformName: 'YouTube Music',
    playlistId,
    title: title.slice(0, 200),
    sourceUrl: `https://music.youtube.com/playlist?list=${playlistId}`,
    tracks,
  };
}

/** 解析 Spotify Embed 页面中的 __NEXT_DATA__ 曲目列表。 */
function parseSpotifyEmbedHtml(html, playlistId) {
  const match = html.match(/<script\s+id="__NEXT_DATA__"\s+type="application\/json"[^>]*>([\s\S]*?)<\/script>/i);
  if (!match) throw new Error('无法解析 Spotify 公开歌单（请确认歌单已设为公开）');
  let payload;
  try {
    payload = JSON.parse(match[1]);
  } catch {
    throw new Error('Spotify 歌单数据格式无效');
  }
  const entity = payload?.props?.pageProps?.state?.data?.entity;
  if (!entity || !Array.isArray(entity.trackList)) {
    throw new Error('未在 Spotify 公开页面中找到曲目列表');
  }
  const title = pickPlaylistTitle(
    [
      entity.name,
      entity.title,
      extractHtmlPageTitle(html, /\s*(?:-|\|)\s*(?:playlist by .*?\|)?\s*Spotify(?:\s*\|\s*Spotify)?$/i),
    ],
    `Spotify 歌单 ${playlistId}`,
  );
  const tracks = entity.trackList
    .map(item => {
      const name = String(item.title || item.name || '').trim();
      const artist = String(item.subtitle || '').replace(/\u00a0/g, ' ').trim();
      const uriMatch = String(item.uri || '').match(/^spotify:track:([A-Za-z0-9]+)$/);
      const externalUrl = uriMatch ? `https://open.spotify.com/track/${uriMatch[1]}` : `https://open.spotify.com/playlist/${playlistId}`;
      return name ? { title: name.slice(0, 300), artist: artist.slice(0, 200), externalUrl } : null;
    })
    .filter(Boolean);
  return {
    platform: 'spotify',
    platformName: 'Spotify',
    playlistId,
    title: title.slice(0, 200),
    sourceUrl: `https://open.spotify.com/playlist/${playlistId}`,
    tracks,
  };
}

/** 从新版 Apple Music 页面的 serialized-server-data 中提取歌单详情。 */
function parseAppleServerData(html, playlistId, sourceUrl) {
  const match = html.match(/<script[^>]*id=["']serialized-server-data["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return null;
  let parsed;
  try {
    parsed = JSON.parse(match[1].trim());
  } catch {
    return null;
  }
  const entries = (Array.isArray(parsed?.data) ? parsed.data : [parsed]).filter(entry => {
    const kind = String(entry?.intent?.$kind || '');
    const adamId = String(entry?.intent?.contentDescriptor?.identifiers?.storeAdamID || '');
    if (/PlaylistDetail/i.test(kind) || (adamId && adamId === playlistId)) return true;
    const sections = Array.isArray(entry?.data?.sections) ? entry.data.sections : [];
    return sections.some(s => s?.itemKind === 'containerDetailHeaderLockup' || /playlist-detail-header/i.test(String(s?.id || '')));
  });

  let headerTitle = '';
  const tracks = [];
  for (const entry of entries) {
    for (const section of entry?.data?.sections || []) {
      const items = Array.isArray(section?.items) ? section.items : [];
      if (!headerTitle && (section?.itemKind === 'containerDetailHeaderLockup' || /playlist-detail-header/i.test(String(section?.id || '')))) {
        headerTitle = String(items[0]?.title || '').trim();
      }
      if (section?.itemKind !== 'trackLockup') continue;
      for (const item of items) {
        const name = String(item?.title || '').trim();
        if (!name) continue;
        const artist = String(
          item?.artistName ||
            (Array.isArray(item?.subtitleLinks) ? item.subtitleLinks.map(l => l?.title).filter(Boolean).join(' / ') : '') ||
            item?.subtitle ||
            '',
        ).trim();
        const rawUrl = item?.contentDescriptor?.url || item?.url || '';
        const url = typeof rawUrl === 'string' && isAllowedExternalUrl(rawUrl) ? rawUrl : sourceUrl;
        tracks.push({ title: name.slice(0, 300), artist: artist.slice(0, 200), externalUrl: url });
      }
    }
  }
  if (!tracks.length) return null;
  const title = pickPlaylistTitle(
    [headerTitle, extractHtmlPageTitle(html, /\s*(?:-|—|–|\|)\s*Apple Music$/i)],
    `Apple Music 歌单 ${playlistId}`,
  );
  return { platform: 'apple', platformName: 'Apple Music', playlistId, title: title.slice(0, 200), sourceUrl, tracks };
}

/** 从旧版 Apple Music 页面的 JSON-LD（MusicPlaylist）中提取歌单详情。 */
function parseAppleJsonLd(html, playlistId, sourceUrl) {
  const scripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [, rawJson] of scripts) {
    let parsed;
    try {
      parsed = JSON.parse(rawJson.trim());
    } catch {
      continue;
    }
    for (const obj of Array.isArray(parsed) ? parsed : [parsed]) {
      if (!obj || typeof obj !== 'object' || !/MusicPlaylist/i.test(String(obj['@type'] || ''))) continue;
      const title = pickPlaylistTitle(
        [obj.name, extractHtmlPageTitle(html, /\s*(?:-|—|–|\|)\s*Apple Music$/i)],
        `Apple Music 歌单 ${playlistId}`,
      );
      const tracks = (Array.isArray(obj.track) ? obj.track : [])
        .map(row => {
          const name = String(row?.name || '').trim();
          const by = Array.isArray(row?.byArtist)
            ? row.byArtist.map(a => a?.name).filter(Boolean).join(' / ')
            : String(row?.byArtist?.name || row?.byArtist || '').trim();
          const url = typeof row?.url === 'string' && isAllowedExternalUrl(row.url) ? row.url : sourceUrl;
          return name ? { title: name.slice(0, 300), artist: by.slice(0, 200), externalUrl: url } : null;
        })
        .filter(Boolean);
      return { platform: 'apple', platformName: 'Apple Music', playlistId, title: title.slice(0, 200), sourceUrl, tracks };
    }
  }
  return null;
}

/** 解析 Apple Music 公开歌单页面：先读新版 serialized-server-data，再兼容旧版 JSON-LD。 */
function parseAppleMusicHtml(html, playlistId, sourceUrl) {
  const result = parseAppleServerData(html, playlistId, sourceUrl) || parseAppleJsonLd(html, playlistId, sourceUrl);
  if (!result) throw new Error('无法解析 Apple Music 公开歌单（请确认链接有效且歌单已公开）');
  return result;
}

/** 识别 Apple Music 跨区跳转后的实际 storefront（仅当原请求未落在歌单详情页且地区发生变化时返回）。 */
function detectAppleRedirectRegion(res, html, origRegion) {
  const redirected =
    (res && res.status >= 300 && res.status < 400 ? res.headers?.get?.('location') || '' : '') ||
    (res?.url && !/\/playlist\//i.test(String(res.url)) ? String(res.url) : '');
  const fromUrl = redirected.match(/^(?:https?:\/\/music\.apple\.com)?\/([a-z]{2})(?:\/|$)/i)?.[1]?.toLowerCase();
  if (fromUrl && fromUrl !== origRegion) return fromUrl;
  // 若页面本身已包含歌单详情 intent，则无需切换地区
  if (/PlaylistDetail|containerDetailHeaderLockup|MusicPlaylist/i.test(html)) return '';
  const fromHtml = html.match(/"storefront"\s*:\s*"([a-z]{2})"/i)?.[1]?.toLowerCase();
  return fromHtml && fromHtml !== origRegion ? fromHtml : '';
}

/** 创建可扩展的插件式歌单导入注册表（支持后续插件广场注册新平台）。 */
function createPlaylistImporterRegistry(deps = {}) {
  // Electron 运行时优先使用 Chromium 网络栈 net.fetch（自动走 Windows/Linux 系统代理），单测环境回退 globalThis.fetch
  const fetchFn =
    deps.fetch ||
    (process.versions?.electron && net?.fetch ? (url, opts) => net.fetch(url, opts) : globalThis.fetch);
  const providers = [];

  const registerProvider = provider => {
    if (!provider || typeof provider.id !== 'string' || typeof provider.match !== 'function' || typeof provider.importPlaylist !== 'function') {
      throw new Error('无效的歌单导入 Provider');
    }
    const index = providers.findIndex(item => item.id === provider.id);
    if (index >= 0) providers[index] = provider;
    else providers.push(provider);
  };

  // 1. 网易云音乐
  registerProvider({
    id: 'netease',
    name: '网易云音乐',
    match(url) {
      const host = url.hostname.toLowerCase();
      if (!['music.163.com', 'y.music.163.com'].includes(host)) return null;
      const hashQuery = url.hash.includes('?') ? new URLSearchParams(url.hash.split('?')[1]) : null;
      const id = url.searchParams.get('id') || hashQuery?.get('id') || url.pathname.match(/\/playlist\/(\d{4,20})/)?.[1];
      return id && /^\d{4,20}$/.test(id) ? id : null;
    },
    async importPlaylist(url, id) {
      const api = deps.neteaseApi || require('@neteasecloudmusicapienhanced/api');
      const [detailRes, trackRes] = await Promise.all([
        api.playlist_detail({ id }).catch(() => null),
        api.playlist_track_all({ id, limit: 300 }),
      ]);
      const firstSongs = trackRes?.body?.songs;
      if (!Array.isArray(firstSongs)) throw new Error('无法读取网易云歌单曲目（请确认歌单已公开）');
      const songs = [...firstSongs];
      const total = Number(detailRes?.body?.playlist?.trackCount);
      while (Number.isFinite(total) && total > 0 ? songs.length < total : songs.length > 0 && songs.length % 300 === 0) {
        if (songs.length >= 10000) throw new Error('歌单超过 10000 首，无法完整导入');
        const next = (await api.playlist_track_all({ id, limit: 300, offset: songs.length }))?.body?.songs;
        if (!Array.isArray(next)) throw new Error('无法完整读取网易云歌单，请重试');
        if (!next.length) { if (total > songs.length) throw new Error('无法完整读取网易云歌单，请重试'); break; }
        if (next[0]?.id && songs.some(song => song.id === next[0].id)) throw new Error('歌单分页重复，请重试');
        songs.push(...next);
        if (next.length < 300 && !(total > songs.length)) break;
      }
      const title = String(detailRes?.body?.playlist?.name || `网易云歌单 ${id}`).trim();
      return {
        platform: 'netease',
        platformName: '网易云音乐',
        playlistId: id,
        title: title.slice(0, 200),
        sourceUrl: `https://music.163.com/playlist?id=${id}`,
        tracks: songs
          .filter(s => s && typeof s === 'object')
          .map(s => ({
            title: String(s.name || '').trim(),
            artist: (Array.isArray(s.ar) ? s.ar : []).map(a => a?.name).filter(Boolean).join(' / '),
            mediaId: s.id ? `netease:${s.id}` : undefined,
            externalUrl: s.id ? `https://music.163.com/song?id=${s.id}` : undefined,
          }))
          .filter(t => t.title),
      };
    },
  });

  // 2. QQ 音乐
  registerProvider({
    id: 'qq',
    name: 'QQ 音乐',
    match(url) {
      const host = url.hostname.toLowerCase();
      if (!['y.qq.com', 'i.y.qq.com'].includes(host)) return null;
      const id =
        url.pathname.match(/\/playlist\/(\d{4,20})/)?.[1] ||
        url.searchParams.get('id') ||
        url.searchParams.get('tid') ||
        url.searchParams.get('disstid');
      return id && /^\d{4,20}$/.test(id) ? id : null;
    },
    async importPlaylist(url, id) {
      let json;
      if (deps.qqSongListDetail) {
        json = await deps.qqSongListDetail(id);
      } else {
        // Use the bundled API's anonymous catalog route. Never pass a player login to a shared URL.
        const { handleRequest } = require('@yakult-green-tea/qq-music-api/serverless');
        const request = new Request(`http://localhost/getSongListDetail/${id}`);
        try {
          const response = await withinDeadline(handleRequest(request), 15000);
          if (!response.ok) throw Error('playlist request failed');
          json = await response.json();
        } catch {
          throw Error('QQ 音乐歌单请求失败，请检查网络或稍后重试');
        }
      }
      const cd = json?.response?.cdlist?.[0] || json?.cdlist?.[0] || json?.data || json;
      const rawSongs = cd?.songlist || cd?.songs;
      const { mapQqTrack } = require('./platform-accounts.cjs');
      if (!Array.isArray(rawSongs)) throw new Error('无法读取 QQ 音乐歌单（请确认歌单已公开）');
      const title = String(cd?.dissname || cd?.title || cd?.name || `QQ 音乐歌单 ${id}`).trim();
      return {
        platform: 'qq',
        platformName: 'QQ 音乐',
        playlistId: id,
        title: title.slice(0, 200),
        sourceUrl: `https://y.qq.com/n/ryqq/playlist/${id}`,
        tracks: rawSongs
          .filter(s => s && typeof s === 'object')
          .map(s => {
            const track = mapQqTrack(s, { allowMissingId: true });
            if (!track) return null;
            const mid = String(s.mid ?? s.songmid ?? '').trim();
            return {
              title: track.title,
              artist: track.artist,
              ...(track.album ? { album: track.album } : {}),
              mediaId: mid ? `qq:${mid}` : undefined,
              externalUrl: mid ? `https://y.qq.com/n/ryqq/songDetail/${mid}` : undefined,
            };
          })
          .filter(Boolean),
      };
    },
  });

  // 3. 酷狗音乐
  registerProvider({
    id: 'kugou',
    name: '酷狗音乐',
    match(url) {
      const host = url.hostname.toLowerCase();
      if (!['www.kugou.com', 'kugou.com', 'm.kugou.com'].includes(host)) return null;
      const id =
        url.searchParams.get('global_collection_id') ||
        url.searchParams.get('id') ||
        url.pathname.match(/\/single\/(\d{4,20})/)?.[1] ||
        url.pathname.match(/\/collection\/([A-Za-z0-9_-]{6,80})/)?.[1];
      return id || null;
    },
    async importPlaylist(url, id) {
      const kugou = deps.kugouApi || require('kugoumusicapi');
      const res = await kugou.playlist_track_all({ id, page: 1, pagesize: 200 });
      const data = res?.body?.data;
      const firstRows = Array.isArray(data) ? data : (data?.songs ?? data?.info ?? data?.list);
      if (!Array.isArray(firstRows)) throw new Error('无法读取酷狗歌单（请确认链接有效且歌单已公开）');
      const rows = [...firstRows];
      const total = Number(data?.total ?? data?.count ?? data?.total_count);
      for (let page = 2; rows.length && (Number.isFinite(total) && total > 0 ? rows.length < total : rows.length % 200 === 0); page++) {
        if (rows.length >= 10000) throw new Error('歌单超过 10000 首，无法完整导入');
        const nextData = (await kugou.playlist_track_all({ id, page, pagesize: 200 }))?.body?.data;
        const next = Array.isArray(nextData) ? nextData : (nextData?.songs ?? nextData?.info ?? nextData?.list);
        if (!Array.isArray(next)) throw new Error('无法完整读取酷狗歌单，请重试');
        if (!next.length) { if (total > rows.length) throw new Error('无法完整读取酷狗歌单，请重试'); break; }
        const firstHash = next[0]?.hash ?? next[0]?.Hash ?? next[0]?.FileHash;
        if (firstHash && rows.some(song => (song.hash ?? song.Hash ?? song.FileHash) === firstHash)) throw new Error('歌单分页重复，请重试');
        rows.push(...next);
        if (next.length < 200 && !(total > rows.length)) break;
      }
      const title = String(data?.name || data?.list_name || `酷狗歌单 ${id}`).trim();
      return {
        platform: 'kugou',
        platformName: '酷狗音乐',
        playlistId: id,
        title: title.slice(0, 200),
        sourceUrl: url.href,
        tracks: rows
          .filter(s => s && typeof s === 'object')
          .map(s => {
            const hash = String(s.hash ?? s.Hash ?? s.FileHash ?? '').trim();
            const rawName = String(s.name ?? s.filename ?? s.songname ?? '').trim();
            const parts = rawName.includes(' - ') ? rawName.split(' - ') : null;
            const artist = String(s.singername ?? (parts ? parts[0] : '')).trim();
            const name = String(s.songname ?? (parts ? parts.slice(1).join(' - ') : rawName)).trim();
            return name ? { title: name, artist, mediaId: hash ? `kugou:${hash}` : undefined } : null;
          })
          .filter(Boolean),
      };
    },
  });

  // 4. YouTube Music / YouTube（免 OAuth JSON、免 API Key 直接解析公开歌单页）
  registerProvider({
    id: 'youtube',
    name: 'YouTube Music',
    match(url) {
      const host = url.hostname.toLowerCase();
      if (!['music.youtube.com', 'www.youtube.com', 'youtube.com'].includes(host)) return null;
      const list = url.searchParams.get('list');
      return list && /^[A-Za-z0-9_-]{10,80}$/.test(list) ? list : null;
    },
    async importPlaylist(_url, id) {
      const html = await fetchHtml(`https://www.youtube.com/playlist?list=${encodeURIComponent(id)}&hl=en`, fetchFn);
      return parseYouTubeHtml(html, id);
    },
  });

  // 5. Spotify（免登录直接解析公开 Embed 页面）
  registerProvider({
    id: 'spotify',
    name: 'Spotify',
    match(url) {
      if (url.hostname.toLowerCase() !== 'open.spotify.com') return null;
      return url.pathname.match(/\/playlist\/([A-Za-z0-9]{10,40})/)?.[1] || null;
    },
    async importPlaylist(_url, id) {
      const html = await fetchHtml(`https://open.spotify.com/embed/playlist/${encodeURIComponent(id)}`, fetchFn);
      const parsed = parseSpotifyEmbedHtml(html, id);
      // 若 Embed 页面受本地化/风控影响仅返回泛称或回退占位名，则通过公开 oEmbed 接口补回真实歌单原名
      if (parsed.title === `Spotify 歌单 ${id}` || isGenericPlaylistTitle(parsed.title)) {
        try {
          const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/playlist/${id}`)}`;
          const {res} = await fetchTrusted(oembedUrl, {
            headers: { 'User-Agent': DESKTOP_UA, Accept: 'application/json' },
            signal: AbortSignal.timeout(20000),
          }, fetchFn);
          if (res?.ok) {
            const meta = JSON.parse(await readLimitedText(res));
            const oembedTitle = pickPlaylistTitle([meta?.title], '');
            if (oembedTitle) parsed.title = oembedTitle.slice(0, 200);
          }
        } catch {
          /* oEmbed 回退失败时保留原结果 */
        }
      }
      return parsed;
    },
  });

  // 6. Apple Music（拉取公开歌单页，若被跨区跳转到目标地区首页则按目标 storefront 请求一次）
  registerProvider({
    id: 'apple',
    name: 'Apple Music',
    match(url) {
      if (url.hostname.toLowerCase() !== 'music.apple.com') return null;
      return url.pathname.match(/\/playlist\/[^/]+\/(pl\.[A-Za-z0-9._-]+)/)?.[1] || null;
    },
    async importPlaylist(url, id) {
      const cleanUrl = `https://music.apple.com${url.pathname}`;
      const {res, url:finalUrl} = await fetchTrusted(cleanUrl, {
        headers: { 'User-Agent': DESKTOP_UA, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' },
        signal: AbortSignal.timeout(20000),
      }, fetchFn);
      const html = res?.ok ? await readLimitedText(res) : '';
      const origRegion = url.pathname.match(/^\/([a-z]{2})(?=\/playlist\/)/i)?.[1]?.toLowerCase() || '';
      const targetRegion = detectAppleRedirectRegion({status:res?.status,url:finalUrl.href,headers:res?.headers}, html, origRegion);
      if (targetRegion) {
        const rewrittenUrl = `https://music.apple.com${url.pathname.replace(/^\/[a-z]{2}(?=\/playlist\/)/i, `/${targetRegion}`)}`;
        return parseAppleMusicHtml(await fetchHtml(rewrittenUrl, fetchFn), id, rewrittenUrl);
      }
      if (!res?.ok) throw new Error(`页面请求失败（HTTP ${res?.status ?? 'network'}）`);
      return parseAppleMusicHtml(html, id, cleanUrl);
    },
  });

  async function parse(rawInput) {
    const initial = extractUrl(rawInput);
    if (!initial) {
      throw new Error('未识别到受支持的歌单链接。目前支持网易云、QQ 音乐、酷狗、YouTube Music、Spotify、Apple Music。');
    }
    const resolved = await resolveShortUrl(initial, fetchFn);
    for (const provider of providers) {
      const playlistId = provider.match(resolved);
      if (playlistId) {
        const result = await provider.importPlaylist(resolved, playlistId);
        if (!result.tracks.length) {
          throw new Error(`已识别为 ${provider.name} 歌单，但未读取到公开曲目（请确认歌单未设为私密）。`);
        }
        return result;
      }
    }
    throw new Error('链接域名受支持，但未能提取到歌单编号，请确认粘贴的是“歌单分享链接”而非单曲链接。');
  }

  return {
    registerProvider,
    supportedPlatforms: () => providers.map(p => ({ id: p.id, name: p.name })),
    parse,
  };
}

/** 注册多平台歌单导入主进程 IPC。 */
function registerPlaylistImporters(entryUrl) {
  const registry = createPlaylistImporterRegistry();
  const auth = event => {
    if (event.sender.isDestroyed() || event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  };
  ipcMain.handle('playlist-import:platforms', event => {
    auth(event);
    return registry.supportedPlatforms();
  });
  ipcMain.handle('playlist-import:parse', async (event, input) => {
    auth(event);
    if (typeof input !== 'string' || input.trim().length > 2000) throw new Error('请输入有效的歌单分享链接');
    return registry.parse(input.trim());
  });
  ipcMain.handle('playlist-import:open-external', async (event, url) => {
    auth(event);
    if (typeof url !== 'string' || !isAllowedExternalUrl(url)) throw new Error('不支持打开该外部链接');
    await shell.openExternal(url);
  });
  return registry;
}

module.exports = {
  extractUrl,
  isAllowedExternalUrl,
  parseYouTubeHtml,
  parseSpotifyEmbedHtml,
  parseAppleMusicHtml,
  createPlaylistImporterRegistry,
  registerPlaylistImporters,
};
