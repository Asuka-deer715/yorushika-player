// Validation and projection only. No peer sockets, credentials or audio transport.
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => record(value) && Object.keys(value).every(key => keys.includes(key));
const number = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const id = value => typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value);
const text = (value, max) => typeof value === 'string' && value.length <= max && !/[\u0000-\u001f]/.test(value);
function songIds(value) {
  if (!Array.isArray(value) || value.length > 200 || !value.every(id)) throw Error('歌单需为最多 200 个网易云曲目 ID');
  return [...new Set(value)];
}
function command(value) {
  if (!exact(value, ['commandType', 'songId', 'positionMs', 'playing']) ||
      !['PLAY', 'PAUSE', 'GOTO', 'SEEK'].includes(value.commandType) || !id(value.songId) ||
      !number(value.positionMs, 0, 86400000) || typeof value.playing !== 'boolean') throw Error('一起听播放指令无效');
  if ((value.commandType === 'PLAY' && !value.playing) || (value.commandType === 'PAUSE' && value.playing)) throw Error('播放指令与播放状态不一致');
  return value;
}
function options(value) {
  // Compatibility with old UI nickname argument; identity now comes from the NetEase account.
  if (typeof value === 'string' && text(value, 32)) return {};
  if (value === undefined) return {};
  if (!exact(value, ['songId', 'songIds']) || (value.songId !== undefined && !id(value.songId))) throw Error('创建房间参数无效');
  const ids = value.songIds === undefined ? undefined : songIds(value.songIds);
  if (ids && value.songId && !ids.includes(value.songId) && ids.length === 200) throw Error('初始曲目与歌单合计不能超过 200 首');
  return { ...value, ...(ids === undefined ? {} : { songIds: ids }) };
}
const SHARE_HOSTS = new Set(['st.music.163.com', 'y.music.163.com', 'music.163.com']);
function allowedUrl(raw, short = false) {
  let url;
  try { url = new URL(raw); } catch { throw Error('网易云邀请链接无效'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port ||
      !(SHARE_HOSTS.has(url.hostname) || (short && url.hostname === '163cn.tv'))) throw Error('仅支持网易云官方邀请链接');
  return url;
}
function parameters(value) {
  let input = value;
  for (let i = 0; i < 2; i++) { try { const decoded = decodeURIComponent(input); if (decoded === input) break; input = decoded; } catch { break; } }
  const roomId = input.match(/(?:^|[=?&#\s])roomId\s*=\s*([A-Za-z0-9_-]{1,128})(?=$|[&#\s])/i)?.[1];
  const inviterId = input.match(/(?:^|[=?&#\s])inviterId\s*=\s*([1-9]\d{0,19})(?=$|[&#\s])/i)?.[1];
  if (!roomId || !inviterId) throw Error('邀请中缺少 roomId 或 inviterId，请复制完整网易云分享链接');
  return { roomId, inviterId };
}
async function parseInvite(input, fetcher = globalThis.fetch) {
  if (typeof input !== 'string' || input.length > 8192 || /[\u0000-\u0008]/.test(input)) throw Error('网易云邀请内容无效');
  const match = input.match(/https?:\/\/[^\s<>"“”]+/i);
  if (!match) return parameters(input);
  const url = allowedUrl(match[0].replace(/[，。；！）)]+$/, ''), true);
  if (url.hostname !== '163cn.tv') return parameters(url.href);
  // One allowlisted HEAD hop, no credentials, never follow Location or read the body.
  const response = await fetcher(url.href, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
  try {
    if (response.status < 300 || response.status >= 400) throw Error('网易云短链未返回有效邀请，请复制完整分享链接');
    const location = response.headers.get('location');
    if (!location) throw Error('网易云短链缺少邀请地址');
    return parameters(allowedUrl(new URL(location, url).href).href);
  } finally { try { await response.body?.cancel(); } catch {} }
}
function share(roomId, inviterId, songId) {
  const url = new URL('https://st.music.163.com/listen-together/share/');
  url.searchParams.set('roomId', roomId);
  url.searchParams.set('inviterId', inviterId);
  if (id(songId)) url.searchParams.set('songId', songId);
  return url.href;
}
function advice(playback, position, ready, offset = 0, now = Date.now()) {
  if (!playback || !ready) return { positionMs: playback?.positionMs || 0, action: 'wait', playbackRate: 1, driftMs: 0 };
  const target = Math.max(0, Math.min(playback.track.durationMs || 86400000,
    playback.positionMs + (playback.playing ? Math.max(0, now + offset - playback.atMs) * playback.playbackRate : 0)));
  const drift = target - position, magnitude = Math.abs(drift);
  return { positionMs: target, action: magnitude > 350 ? 'seek' : playback.playing && magnitude > 80 ? 'rate' : 'none',
    playbackRate: playback.playing && magnitude > 80 && magnitude <= 350 ? playback.playbackRate * (drift > 0 ? 1.02 : .98) : playback.playbackRate, driftMs: drift };
}
module.exports = { record, exact, number, id, text, songIds, command, options, parseInvite, share, advice };
