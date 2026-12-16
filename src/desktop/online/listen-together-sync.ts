import type { MediaRecord } from '../../shared/library.js';
import type { TogetherTrack } from '../../shared/listen-together.js';
import { songKey } from '../../shared/song-aliases.js';
import { localRecording } from '../../shared/media-name.js';
import { recoveryTrackCandidates } from './track-identity.js';

/** 清理控制字符并限制最大长度，满足主进程 protocol.cjs 的严格字段白名单校验。 */
export function sanitizeTogetherText(value: string, maxLength = 160): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/** 校验是否为合法的网易云音乐曲目正整数 ID（与 protocol.cjs /^[1-9]\d{0,19}$/ 对齐）。 */
export function isValidNeteaseSongId(value: string | undefined | null): value is string {
  return typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value);
}

/** 从播放器 MediaRecord.id 直接提取网易云曲目 ID（若本身来自网易云音源）。 */
export function extractNeteaseSongId(mediaId: string): string | undefined {
  const raw = String(mediaId ?? '');
  if (!raw.startsWith('netease:')) return undefined;
  const id = raw.slice(8);
  return isValidNeteaseSongId(id) ? id : undefined;
}

/** 从播放器媒体显示名（通常为「歌手 - 歌名」）拆分歌手与标准曲名。 */
export function parseArtistAndTitle(rawName: string): { artist: string; title: string } {
  const cleaned = sanitizeTogetherText(
    String(rawName ?? '').replace(/\.(flac|mp3|wav|m4a|ogg|aac|mp4|mkv|webm)$/i, ''),
    220
  );
  if (!cleaned) return { artist: '', title: '未知曲目' };
  const sepIndex = cleaned.indexOf(' - ');
  if (sepIndex > 0) {
    const artist = sanitizeTogetherText(cleaned.slice(0, sepIndex), 160);
    const title = sanitizeTogetherText(cleaned.slice(sepIndex + 3), 160) || cleaned.slice(0, 160);
    return { artist, title };
  }
  return { artist: '', title: sanitizeTogetherText(cleaned, 160) || '未知曲目' };
}

/**
 * 将播放器当前 MediaRecord 转换为符合主进程网易云一起听 schema 的 TogetherTrack 结构：
 * - 若已知网易云 songId，填入 songId 与 ids.netease；
 * - 绝不包含本地路径、音频 URL、QQ/酷狗 hash 或 undefined 键。
 */
export function toTogetherTrack(
  item: MediaRecord,
  durationSeconds = 0,
  albumHint = '',
  resolvedNeteaseId?: string
): TogetherTrack {
  const { artist, title } = parseArtistAndTitle(item.name);
  const safeDurationMs =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.min(86_400_000, Math.max(0, Math.round(durationSeconds * 1000)))
      : 0;
  const songId = isValidNeteaseSongId(resolvedNeteaseId)
    ? resolvedNeteaseId
    : extractNeteaseSongId(item.id);

  const track: TogetherTrack = {
    title: title || '未知曲目',
    artist,
    album: sanitizeTogetherText(albumHint, 160),
    durationMs: safeDurationMs,
  };
  if (songId) {
    track.songId = songId;
    track.ids = { netease: songId };
  }
  return track;
}

/** 提取房间曲目的标准网易云 songId。 */
export function getTrackNeteaseId(track: TogetherTrack | undefined | null): string | undefined {
  if (!track) return undefined;
  if (isValidNeteaseSongId(track.songId)) return track.songId;
  if (isValidNeteaseSongId(track.ids?.netease)) return track.ids.netease;
  return undefined;
}

/** 生成用于判断房间曲目是否切换的稳定标识键。 */
export function togetherTrackKey(track: TogetherTrack): string {
  const neteaseId = getTrackNeteaseId(track);
  if (neteaseId) return `netease:${neteaseId}`;
  return [
    songKey(track.title) || track.title.trim().toLowerCase(),
    track.artist.trim().toLowerCase(),
  ].join('::');
}

/**
 * 为本机无损/其他来源曲目查找对应的同曲网易云 songId，以便向网易云一起听房间同步指令：
 * - 若本身就是 `netease:<id>`，零请求直接返回；
 * - 若内存缓存已命中，零请求直接返回；
 * - 否则检索网易云目录并执行严格同曲同歌手匹配（不把错误歌手或翻唱版发进房间）。
 */
export async function resolveRecordNeteaseId(
  item: MediaRecord,
  searchNetease: (title: string, artist: string) => Promise<Array<{ id: string; title: string; artist: string; album?: string }>>,
  cache: Map<string, string>
): Promise<string | null> {
  const direct = extractNeteaseSongId(item.id);
  if (direct) {
    cache.set(item.id, direct);
    return direct;
  }
  const cachedById = cache.get(item.id);
  if (isValidNeteaseSongId(cachedById)) return cachedById;

  const identity = roomRecording(item);
  if (!identity.title || !identity.artist) return null;
  const { artist, title, album } = identity;

  const titleCacheKey = 'meta:v2:' + JSON.stringify([title.normalize('NFKC').toLowerCase(), artist.normalize('NFKC').toLowerCase(), albumKey(album)]);
  const cachedByMeta = cache.get(titleCacheKey);
  if (isValidNeteaseSongId(cachedByMeta)) {
    cache.set(item.id, cachedByMeta);
    return cachedByMeta;
  }

  try {
    const candidates = await searchNetease(title, artist);
    const normalized = candidates
      .filter(c => isValidNeteaseSongId(String(c.id)))
      .map(c => ({
        id: String(c.id),
        title: c.title,
        artist: c.artist,
        album: c.album ?? '',
        cover: '',
      }));
    const verified = recoveryTrackCandidates(normalized, title, artist, album);
    const edition = album ? verified.filter(track => albumKey(track.album) === albumKey(album)) : [];
    const strictHit = edition.length === 1 ? edition[0] : verified.length === 1 ? verified[0] : undefined;
    if (strictHit && isValidNeteaseSongId(strictHit.id)) {
      cache.set(item.id, strictHit.id);
      cache.set(titleCacheKey, strictHit.id);
      return strictHit.id;
    }
  } catch {
    // 网络失败时安全返回 null，由调用方提示仅本机播放
  }
  return null;
}

/**
 * 收到网易云一起听房间的曲目后，严格遵循「本地无损优先」原则在曲库中查找可播文件；
 * 命中本地音频（或本地 MV）时零流媒体消耗直接播放本机收藏。
 */
export function matchLocalTogetherRecord(track: TogetherTrack, records: MediaRecord[]): MediaRecord | null {
  const title = track.title.trim(), artist = track.artist.trim(), album = track.album?.trim();
  if (!title || title === '网易云曲目' || !artist) return null;
  const local = records.filter(record =>
    !record.missing && record.url && !/^(?:netease|qq|kugou|online):/.test(record.id)
  );
  for (const kind of ['audio', 'mv'] as const) {
    const candidates = local.filter(record => record.kind === kind).flatMap(record => {
      const identity = roomRecording(record);
      if (!identity.title || !identity.artist) return [];
      if (album && identity.album && albumKey(identity.album) !== albumKey(album)) return [];
      return [{ id: record.id, title: identity.title, artist: identity.artist, album: identity.album, record }];
    });
    const verified = recoveryTrackCandidates(candidates, title, artist, album);
    if (verified.length > 1) return null;
    if (verified.length === 1) return local.find(record => record.id === verified[0].id) ?? null;
  }
  return null;
}

const albumKey = (album?: string) => (album ?? '').normalize('NFKC').trim().toLowerCase();

function roomRecording(item: MediaRecord): {title:string;artist:string;album?:string} {
  const verified = item.catalogTags ?? item.actualTrack ?? item.routing;
  if (verified) return verified;
  const removeVideoExtension = (value:string) => value.replace(/\.(mp4|mkv|webm|mov)$/i, '');
  const identity = localRecording({
    name: removeVideoExtension(item.name),
    sourcePath: item.sourcePath ? removeVideoExtension(item.sourcePath) : undefined,
  });
  return { ...identity, artist: identity.artist ?? '' };
}
