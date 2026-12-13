import type { MediaRecord, VideoCategory } from '../../shared/library.js';
import { displayMediaName, removeTrackNumber } from '../../shared/media-name.js';
import { songKey, titleAliases } from '../../shared/song-aliases.js';
import { canonicalArtist } from '../online/track-editions.js';
import { trackIdentity } from '../online/track-identity.js';
import { isLocalVideoRecord } from '../playback/window-train-mv.js';

export interface SongFilm {
  record: MediaRecord;
  source: 'linked' | 'catalog' | 'matched';
  category: VideoCategory;
  year: string;
  performance: string;
}

// 未知括号内容保留在曲名中，不能把翻唱、混音或其他版本清洗成原曲。
const differentEdition = /(?<![a-z])(?:cover|remix|mashup|medley|piano|instrumental|karaoke|acoustic|off[\s_-]*vocal)(?![a-z])|翻唱|カヴァー|カバー|混音|串烧|メドレー|リミックス|串燒|拼接|钢琴|鋼琴|ピアノ|伴奏|歌ってみた/iu;
const quality = /[\s_\[(【-]*(?:\d{3,4}p|[48]k|\d+fps|hdr|高清)[\])】]?$/iu;
const official = /[\s_\[(【-]+official\s*(?:music\s*video|video|mv)(?:\s+((?:19|20)\d{2}))?[\])】]?$/iu;
const live = /[\s_\[(【-]+(?:(?:19|20)\d{2}\s+)?(?:live(?![a-z])|ライブ|现场|現場)([^)\]】]*)[)\]】]?$/iu;

function describe(record: MediaRecord) {
  const name = record.name.normalize('NFKC').replace(/\.(?:mp4|mkv|mov|webm)$/i, '').trim();
  const stem = name.replace(quality, '').trim();
  const show = live.exec(stem);
  const mv = official.exec(stem);
  const category: VideoCategory = record.videoCategory && record.videoCategory !== 'unclassified'
    ? record.videoCategory : show ? 'live' : mv ? 'official' : 'unclassified';
  const caption = show?.[1].replace(quality, '').trim() ?? '';
  const year = show?.[0].match(/(?<!\d)(?:19|20)\d{2}(?!\d)/u)?.[0] ?? mv?.[1] ?? '';
  const performance = caption.replace(year, '').replace(/^[\s·:–—-]+|[\s·:–—-]+$/gu, '').replace(/^at\s+/i, '');
  const title = stem.replace(live, '').replace(official, '').replace(/[\s_\[(【-]*(?:music video|mv|pv)[\])】]?$/i, '');
  return { title: removeTrackNumber(displayMediaName(title)), category, year, performance };
}

// 文件名既可能按“歌手 - 歌名”排列，也可能反向排列；调用方必须核对两边。
export function creditPair(name: string) {
  const clean = removeTrackNumber(displayMediaName(name));
  return clean.match(/^(.+?)\s+[-–—:：]\s+(.+)$/u) ?? clean.match(/^(n-buna|.+?)\s*[-–—:：]\s*(.+)$/iu);
}

// 只对当前歌曲构建一次别名集合，避免按视频逐个扫描完整目录。
function matcher(audio: MediaRecord, records: MediaRecord[]) {
  const audioName = removeTrackNumber(displayMediaName(audio.name));
  const identity = audio.routing ?? trackIdentity(audioName);
  if (!identity || !songKey(identity.artist) || !songKey(identity.title)
    || differentEdition.test(identity.title) || differentEdition.test(audio.routing?.album ?? '')) return () => false;
  const artist = canonicalArtist(identity.artist);
  const titles = new Set(titleAliases(identity.title).map(songKey).filter(Boolean));
  const namedArtist = (name: string) => {
    const pair = creditPair(name);
    if (!pair) return '';
    if (titles.has(songKey(pair[2]))) return canonicalArtist(pair[1]);
    if (titles.has(songKey(pair[1]))) return canonicalArtist(pair[2]);
    return '';
  };
  // 只有目录能唯一确定歌手且曲库无同名异人时，才接纳没有署名的视频。
  const catalog = trackIdentity(identity.title);
  const allowBare = !!catalog && canonicalArtist(catalog.artist) === artist && !records.some(row => {
    if (row.kind !== 'audio' || row.id === audio.id) return false;
    const credit = row.routing && titles.has(songKey(row.routing.title))
      ? canonicalArtist(row.routing.artist) : namedArtist(row.name);
    return credit && credit !== artist;
  });
  if (!audio.routing && titles.has(songKey(audioName)) && !allowBare) return () => false;
  return (name: string) => titles.has(songKey(name)) ? allowBare : namedArtist(name) === artist;
}

/** 仅提供候选，不写入关联、切换音源或修改播放队列。显式关联不受文件改名影响。 */
export function songFilms(
  audio: MediaRecord, records: MediaRecord[], linkedIds: readonly string[], catalogIds: readonly string[] = [],
): SongFilm[] {
  if (audio.kind !== 'audio') return [];
  const videos = new Map(records.filter(record => record.kind === 'mv').map(record => [record.id, record]));
  if (!videos.size) return [];
  const matches = matcher(audio, records);
  const films: SongFilm[] = [];
  const urls = new Set<string>();
  function add(id: string, source: SongFilm['source']) {
    const record = videos.get(id);
    if (!record || (record.url && urls.has(record.url))) return;
    videos.delete(id);
    if (record.missing ? source === 'matched' : !isLocalVideoRecord(record)) return;
    const { title, category, year, performance } = describe(record);
    if (source === 'matched' && (differentEdition.test(record.name.normalize('NFKC')) || /[+＋×]/u.test(performance) || !matches(title))) return;
    films.push({ record, source, category, year, performance });
    if (record.url) urls.add(record.url);
  }
  for (const id of linkedIds) add(id, 'linked');
  for (const id of catalogIds) add(id, 'catalog');
  for (const id of videos.keys()) add(id, 'matched');
  return films;
}
