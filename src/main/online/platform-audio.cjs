const { InFlightRequests } = require('./inflight-requests.cjs');

const NAMES = { qq: 'QQ 音乐', kugou: '酷狗音乐' };
const URL_CACHE_TTL_MS = 5 * 60 * 1000;
const URL_CACHE_MAX = 100;

const validTrackId = (platform, id) =>
  typeof id === 'string' &&
  (platform === 'qq' ? /^[A-Za-z0-9]{1,80}$/.test(id) : platform === 'kugou' && /^[a-f0-9]{32}$/i.test(id));

/** 严格校验音频流 CDN 地址：仅允许官方音频域名、HTTPS、非试听/非加密文件。 */
function checkedAudioUrl(platform, raw) {
  const url = new URL(raw);
  const allowed =
    platform === 'qq'
      ? /(^|\.)stream\.qqmusic\.qq\.com$/i.test(url.hostname) || url.hostname === 'aqqmusic.tc.qq.com'
      : /(^|\.)kugou\.com$/i.test(url.hostname);
  if (
    !allowed ||
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443') ||
    /\/p_\d/i.test(url.pathname) ||
    /(?:preview|trial|\.(?:mgg|mflac|qmc\w*))(?:[/.?]|$)/i.test(url.pathname + url.search)
  ) {
    throw Error('音源地址未通过校验，或为试听/加密文件。');
  }
  url.protocol = 'https:';
  return url.href;
}

/** 仅对响应头等待阶段施加超时，响应头返回后立即清除计时器，避免慢网长音频在 15 秒时被中途掐断。 */
async function fetchWithHeaderTimeout(fetchFn, url, options, ms = 15000) {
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

/** 提取 QQ 单曲取链被拒时的可读脱敏原因。 */
function describeQqRejection(item) {
  if (item?.preview || item?.source?.trial || item?.source?.kind === 'preview') {
    return '该歌曲仅返回试听片段，目前播放器不播放试听片段。';
  }
  if (item?.source?.protocol === 'encrypted-evkey') {
    return '该歌曲音源已加密，播放器暂不支持解密播放。';
  }
  const hint = typeof item?.restriction?.hint?.message === 'string' ? item.restriction.hint.message.trim() : '';
  return hint || '平台未返回完整音源。';
}

/** 校验 QQ 单曲返回项是否为完整、未加密、无限制的合法音源。 */
function isValidQqFullItem(item) {
  return Boolean(
    item?.url &&
      !item.error &&
      !item.restriction &&
      !item.preview &&
      item.source?.kind === 'full' &&
      !item.source?.trial &&
      item.source?.protocol !== 'encrypted-evkey'
  );
}

/** 仅消费当前已登录会话合法授权的完整音频文件；支持会话隔离的短期直链缓存与智能音质起手，绝不请求试听或绕权接口。 */
const {readQuality,qqLevels,qqDelivered,kugouLevels,kugouDelivered,qualityProbe}=require('./audio-quality.cjs');
function createPlatformAudio({ qq, kugouCall, sessionKey, getKugouSession, fetch, qqDigitalAlbum }) {
  const errors = new Map();
  const requests = new InFlightRequests();
  // 短期直链缓存（5 分钟，绑定 sessionKey）：Chromium 连续发 Range/拖动时 0ms 命中，遇 403/410 自动失效重取
  const urlCache = new Map();
  // 记录每个 QQ 会话的有效起手音质（默认 320，若确认账号受会员档位限制仅可播 128 则本会话直接 128 起手，省去每首多撞 1 次请求）
  const qqPreferredQuality = new Map();

  const errorKey = (p, id) => `${p}:${id}`;
  const playbackError = (p, id) => errors.get(errorKey(p, id)) || `${NAMES[p]}播放失败，请检查登录状态、歌曲权限或网络。`;

  function cacheSet(cacheKey, result) {
    urlCache.delete(cacheKey);
    urlCache.set(cacheKey, { ...result, until: Date.now() + URL_CACHE_TTL_MS });
    if (urlCache.size > URL_CACHE_MAX) urlCache.delete(urlCache.keys().next().value);
  }

  function cacheGet(cacheKey) {
    const hit = urlCache.get(cacheKey);
    if (!hit) return null;
    if (Date.now() >= hit.until) {
      urlCache.delete(cacheKey);
      return null;
    }
    return hit;
  }

  function fail(p, id, status, message) {
    const key = errorKey(p, id);
    errors.delete(key);
    errors.set(key, message);
    if (errors.size > 200) errors.delete(errors.keys().next().value);
    return new Response(null, { status, headers: { 'Access-Control-Allow-Origin': '*' } });
  }

  async function resolve(p, id, key, mode) {
    if (p === 'qq') {
      // 直接从会话有效档位起手（默认 320，失败再降 128），避开 quality='best' 每首都先查详情再试探必败 flac 的多轮耗时
      const start = qqPreferredQuality.get(key) || '320';
      const qualities = qqLevels(mode,start);
      let lastItem = null;
      let firstRestrictionKey = '';

      for (const quality of qualities) {
        const r = await qq('/getMusicPlay', { songmid: id, quality, preview: '0' }, key);
        if (r.json?.code === 401) {
          throw Error('登录状态已失效，请在「我的主页」重新扫码登录。');
        }
        const code = Number(r.json?.code);
        // SDK service failures are not evidence of a song's rights or membership tier.
        if (code === 501) throw Error('QQ 音乐接口播放能力暂不可用。');
        if (code === 429) throw Error('QQ 音乐接口请求频率受限，请稍后重试。');
        if (code >= 500 && code <= 599) throw Error('QQ 音乐接口请求失败，请稍后重试。');
        const item = r.json?.data?.playUrl?.[id];
        if (isValidQqFullItem(item)) {
          // 若 320 因会员档位受限但 128 拿到完整音源，本会话后续直接以 128 起手，实现 1 次请求直出
          if (mode==='default' && quality === '128' && /member|vip/i.test(firstRestrictionKey)) {
            qqPreferredQuality.set(key, '128');
          }
          return {url:checkedAudioUrl(p,item.url),delivery:qqDelivered(item.source)};
        }
        lastItem = item;
        if (quality === '320') {
          firstRestrictionKey = String(item?.restriction?.key || '');
          // 高档位试听/加密不代表低档位也无权限；同账号128仍独立校验完整性。
          // 绝不播放上述片段或解密，若128仍受限则照常拒绝。
        }
      }
      if (lastItem?.restriction?.key === 'purchase_required') {
        throw Error('平台提示需要购买此曲或所属专辑，请在 QQ 音乐核对播放权益。');
      }
      const restriction = lastItem?.restriction?.key;
      if (lastItem && !lastItem.url && (!restriction || restriction === 'url_unavailable') &&
          !lastItem.preview && lastItem.source?.kind !== 'preview' &&
          !lastItem.source?.trial && lastItem.source?.protocol !== 'encrypted-evkey' && qqDigitalAlbum) {
        const paid = await qqDigitalAlbum(id).catch(() => false);
        if (paid) throw Error('此曲属于付费数字专辑，平台未返回完整音源，请在 QQ 音乐核对播放权益。');
      }
      throw Error(describeQqRejection(lastItem));
    }

    const cookie = await getKugouSession();
    let lastError;
    for (const quality of kugouLevels(mode)) { try {
    const r = await kugouCall('song_url', { hash: id, cookie, quality, free_part: false });
    const body = r?.body;
    const data = body?.data && !Array.isArray(body.data) ? body.data : body;
    const raw = Array.isArray(data?.url) ? data.url[0] : data?.url;
    // Only the same requested recording can be selected. If the provider exposes
    // the originating resource hash, it must agree; alternate requested encodings
    // may have a distinct file hash, so an explicit origin hash is authoritative.
    const origin=data?.origin_hash??data?.original_hash??data?.resource_hash??data?.hash;
    if(origin!=null && (typeof origin!=='string'||origin.toLowerCase()!==id.toLowerCase()))throw Error('音源歌曲标识不一致，已停止播放');
    if(data?.priv_status===0)throw Error('当前酷狗账号未获该曲完整播放权限，请检查账号或切换音源。');
    if (
      body?.status !== 1 ||
      (body.error_code !== undefined && body.error_code !== 0) ||
      !raw ||
      (data.priv_status !== undefined && data.priv_status !== 1) ||
      data.freeTrialInfo ||
      data.preview ||
      ![undefined, false, 0, '0'].includes(data.is_free_part) ||
      ![undefined, false, 0, '0'].includes(data.free_part)
    ) {
      throw Error('未取得完整歌曲播放权限；试听片段不会播放。');
    }
    // 仅有 URL 不足以证明完整文件，缺少完整证据一律按失败封闭处理
    const full =
      [false, 0, '0'].includes(data.is_free_part) ||
      [false, 0, '0'].includes(data.free_part) ||
      data.tracker_type === 'full' ||
      /\/full\//i.test(new URL(raw).pathname);
    if (!full) throw Error('无法确认音源为完整歌曲，已停止播放并尝试其他音源。');
    return {url:checkedAudioUrl(p,raw),delivery:kugouDelivered(data)};
    } catch(error) { lastError=error; } }
    throw lastError;
  }

  async function resolveWithCache(p, id, key, mode, bypassCache = false) {
    const cacheKey = `${p}:${id}:${key}:${mode}`;
    if (!bypassCache) {
      const cached = cacheGet(cacheKey);
      if (cached) return { ...cached, fromCache: true };
    }
    const result = await requests.run(cacheKey, () => resolve(p, id, key, mode));
    if (key === sessionKey(p)) cacheSet(cacheKey, result);
    return { ...result, fromCache: false };
  }

  async function stream(p, id, request) {
    if (!validTrackId(p, id)) return fail(p, id, 400, '无效的歌曲编号。');
    if (!['GET', 'HEAD'].includes(request.method)) return fail(p, id, 405, '不支持的音频请求方式。');
    let key;
    try { key = sessionKey(p); }
    catch { return fail(p, id, 401, '无法读取已保存的音乐账号，请检查系统加密存储权限后重试'); }
    if (!key) return fail(p, id, 401, `${NAMES[p]}尚未登录，请先连接账号。`);
    const mode=readQuality(request);
    const probe=qualityProbe(request,cacheGet(`${p}:${id}:${key}:${mode}`)?.delivery);if(probe)return probe;
    errors.delete(errorKey(p, id));

    const headers = {};
    const range = request.headers.get('range');
    if (range) {
      if (!/^bytes=\d*-\d*$/.test(range) || range === 'bytes=-') return fail(p, id, 416, '无效的音频范围请求。');
      headers.Range = range;
    }

    const cacheKey = `${p}:${id}:${key}:${mode}`;
    let resolved;
    try {
      resolved = await resolveWithCache(p, id, key, mode, false);
    } catch (error) {
      return fail(p, id, 403, `${NAMES[p]}：${error.message}`);
    }
    if (key !== sessionKey(p)) {
      urlCache.delete(cacheKey);
      return fail(p, id, 401, '账号已切换，请重新播放。');
    }

    let response;
    try {
      response = await fetchWithHeaderTimeout(
        fetch,
        resolved.url,
        { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: mode === 'default' ? cacheKey : [cacheKey,resolved.delivery,new URL(resolved.url).pathname].join(':') },
        15000
      );
      // 命中的缓存直链若已被 CDN 提前失效（403/410），自动清缓存重取一次再转发
      if (resolved.fromCache && (response.status === 403 || response.status === 410)) {
        response.body?.cancel().catch(() => {});
        urlCache.delete(cacheKey);
        if (key !== sessionKey(p)) return fail(p, id, 401, '账号已切换，请重新播放。');
        try {
          resolved = await resolveWithCache(p, id, key, mode, true);
        } catch (error) {
          return fail(p, id, 403, `${NAMES[p]}：${error.message}`);
        }
        response = await fetchWithHeaderTimeout(
          fetch,
          resolved.url,
          { method: request.method, headers, redirect: 'manual', signal: request.signal, audioCacheKey: mode === 'default' ? cacheKey : [cacheKey,resolved.delivery,new URL(resolved.url).pathname].join(':') },
          15000
        );
      }
    } catch {
      return fail(p, id, 502, `${NAMES[p]}音源连接失败或超时，请稍后重试。`);
    }

    if (key !== sessionKey(p)) {
      response.body?.cancel().catch(() => {});
      urlCache.delete(cacheKey);
      return fail(p, id, 401, '账号已切换，请重新播放。');
    }
    if (response.status === 416) {
      const out = new Headers({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'Content-Range',
      });
      if (response.headers.has('content-range')) out.set('Content-Range', response.headers.get('content-range'));
      response.body?.cancel().catch(() => {});
      return new Response(null, { status: 416, headers: out });
    }
    if (![200, 206].includes(response.status)) {
      response.body?.cancel().catch(() => {});
      if (response.status === 403 || response.status === 410) urlCache.delete(cacheKey);
      return fail(
        p,
        id,
        response.status === 403 ? 403 : 502,
        `${NAMES[p]}音源服务器返回 HTTP ${response.status}，请检查权限或网络。`
      );
    }
    const out = new Headers({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Accept-Ranges,Content-Range,Content-Length',
    });
    for (const name of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag', 'Last-Modified']) {
      if (response.headers.has(name)) out.set(name, response.headers.get(name));
    }
    // 206 已确认支持字节范围；不将忽略 Range 的 200 响应伪装成 206。
    if (response.status === 206) out.set('Accept-Ranges', 'bytes');
    if (request.method === 'HEAD') response.body?.cancel().catch(() => {});
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers: out });
  }
  return { stream, playbackError };
}

module.exports = { createPlatformAudio, validTrackId, checkedAudioUrl };
