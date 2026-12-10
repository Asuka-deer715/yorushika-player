const P = require('./protocol.cjs');
const clean = (value, max = 160) => String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
function data(body) { return P.record(body?.data) ? body.data : body; }
function roomInfo(body) { const value = data(body); return value?.roomInfo || value?.room || {}; }
function roomId(body) {
  const value = roomInfo(body).roomId ?? data(body)?.roomId;
  const result = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  return /^[A-Za-z0-9_-]{1,128}$/.test(result) ? result : '';
}
function ended(body) {
  const value = data(body);
  return Number(body?.code) === 488 || Number(value?.code) === 488 || body?.code === 'NOT_IN_ROOM' || value?.code === 'NOT_IN_ROOM' || value?.inRoom === false;
}
function check(body) {
  if (ended(body)) { const error = Error('一起听房间已结束'); error.ended = true; throw error; }
  if ([301, 401].includes(Number(body?.code))) { const error = Error('网易云登录已过期，请重新登录'); error.ended = true; error.auth = true; throw error; }
  if (!body || (body.code !== undefined && Number(body.code) !== 200) || data(body)?.success === false) {
    throw Error(Number(body?.code) === 403 ? '网易云暂不允许此一起听操作' : '网易云一起听操作未成功，请稍后重试');
  }
  return body;
}
function avatar(value) {
  try { const url = new URL(value); if (/^p[1-4]\.music\.126\.net$/.test(url.hostname) && !url.username && !url.password && !url.port && ['http:', 'https:'].includes(url.protocol) && url.href.length <= 2048) { url.protocol = 'https:'; return url.href; } } catch {}
}
function members(body) {
  const info = roomInfo(body), users = info.roomUsers ?? data(body)?.roomUsers;
  if (!Array.isArray(users)) return undefined;
  return users.slice(0, 20).flatMap(item => {
    const user = item?.userInfo || item?.user || item;
    const id = String(user?.userId ?? '');
    // Official membership is not a promise that the peer has buffered its audio.
    return P.id(id) ? [{ id, name: clean(user.nickname || '网易云用户', 64), ready: false, ...(avatar(user.avatarUrl) ? { avatarUrl: avatar(user.avatarUrl) } : {}) }] : [];
  });
}
function track(song) {
  const songId = String(song?.id ?? song?.songId ?? '');
  if (!P.id(songId)) return null;
  return { songId, ids: { netease: songId }, title: clean(song.name || song.title || '网易云曲目'),
    artist: clean((song.ar || song.artists || []).slice(0, 10).map(item => item.name).join(' / ')),
    album: clean(song.al?.name || song.album?.name), durationMs: P.number(song.dt ?? song.duration, 0, 86400000) ? (song.dt ?? song.duration) : 0 };
}
function playlist(body) {
  const value = data(body)?.playlist;
  const items = value?.displayList?.result ?? value?.displayList;
  if (!Array.isArray(items)) return undefined;
  return items.slice(0, 200).map(item => String(item?.id ?? item)).filter(P.id);
}
function version(body, userId) {
  const value = data(body)?.playlist?.version;
  if (!Array.isArray(value)) return 0;
  const item = value.find(item => String(item.userId) === userId);
  return Number.isSafeInteger(item?.version) && item.version >= 0 ? item.version : 0;
}
function playback(body) {
  const value = data(body);
  const info = roomInfo(body);
  let state = value?.commandInfo ?? value?.playCommand?.commandInfo ?? value?.playCommand ?? value?.playbackInfo ?? value?.playback ?? value?.playingInfo ?? info.playback ?? info.playStatus ?? value?.playStatus ?? value;
  if (typeof state === 'string') { try { state = JSON.parse(state); } catch { state = value; } }
  const songId = String(state?.targetSongId ?? state?.songId ?? state?.trackId ?? '');
  const status = state?.playStatus ?? state?.status;
  const positionMs = state?.progress ?? state?.positionMs;
  if (!P.id(songId) || !['PLAY', 'PAUSE'].includes(status) || !P.number(positionMs, 0, 86400000)) return undefined;
  return { songId, playing: status === 'PLAY', positionMs };
}
// 仅提取命令容器，不把普通 playStatus 的进度字段包装成操作。
function operation(body){const value=data(body);let command=value?.commandInfo??value?.playCommand?.commandInfo??value?.playCommand;if(typeof command==='string'){try{command=JSON.parse(command);}catch{return null;}}return command;}
module.exports = { data, roomInfo, roomId, ended, check, avatar, members, track, playlist, version, playback, operation };
