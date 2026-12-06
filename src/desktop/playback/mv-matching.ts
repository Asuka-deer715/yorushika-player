import { displayMediaName, removeTrackNumber } from '../../shared/media-name.js';
import { sameSongTitle, songKey, titleAliases } from '../../shared/song-aliases.js';
import { releases, normalize } from '../catalog/catalog-data.js';

// 从作品目录提取全部已知曲目标题，按长度降序排列，避免较短后缀抢先命中较长曲名
const known = [...new Set(releases.flatMap(r => r.tracks).map(normalize).filter(name => name.length >= 2))]
  .sort((a, b) => b.length - a.length);

/**
 * 提取干净的曲目名称（保留原始字符以便中英日别名查表）：
 * - 移除方括号/圆括号内的附加信息（如 [1080P]、【ヨルシカ】、(Official Music Video)）；
 * - 去除书名号/引号字符但保留其中的曲名（如「第一夜」→ 第一夜）；
 * - 移除常见视频标识词（Official Music Video / Music Video / MV / PV / 4K / 1080P 等）；
 * - 移除开头或结尾的歌手名（ヨルシカ / Yorushika / 夜鹿 / n-buna / suis）与曲目序号。
 */
function cleanTitleText(value: string): string {
  const withoutTags = displayMediaName(value)
    .replace(/\[[^\]]*\]|【[^】]*】|\([^)]*\)|（[^）]*）/g, ' ')
    .replace(/[「」『』《》]/g, ' ')
    .replace(/\b(?:official\s+music\s+video|official\s+video|music\s+video|official\s+mv|live\s+video|4k|2160p|1080p|720p|60fps|hdr|hd|hq|mv|pv)\b/gi, ' ')
    .replace(/^(?:ヨルシカ|yorushika|夜鹿|n-buna|suis)\s*[-–—:：/\s]+/i, '')
    .replace(/\s*[-–—:：/]\s*(?:ヨルシカ|yorushika|夜鹿|n-buna|suis)\s*$/i, '')
    .trim();
  return removeTrackNumber(withoutTags).trim();
}

/** 将曲名归一化为可比对的标准键，兼容已知目录曲名与中英日别名（如 Spring Thief ↔ 春泥棒）。 */
function canonicalKey(value: string): string {
  const cleaned = cleanTitleText(value);
  // 若清洗后的文本命中别名词典，优先转为规范日文曲名再归一化
  const aliases = titleAliases(cleaned);
  if (aliases.length > 1) {
    const canonical = normalize(aliases[0]);
    if (canonical.length >= 2) return canonical;
  }
  const key = normalize(cleaned);
  // 按最长匹配优先从目录已知曲目中提取核心曲名
  const exact = known.find(name => key === name);
  if (exact) return exact;
  const suffix = known.find(name => key.endsWith(name));
  if (suffix) return suffix;
  return key;
}

/** 从本地视频列表中匹配与当前歌曲同名的候选 MV（支持中英日别名与常见文件名格式）。 */
export function matchingVideos<T extends { name: string; id: string }>(audioName: string, videos: T[]): T[] {
  const audioClean = cleanTitleText(audioName);
  const audioKey = canonicalKey(audioName);
  if (audioKey.length < 2) return [];
  return videos.filter(video => {
    const videoClean = cleanTitleText(video.name);
    const videoKey = canonicalKey(video.name);
    if (videoKey === audioKey) return true;
    // 兜底检查别名等价（如在线列表的英文/中文标题与本地日文 MV）
    if (audioClean.length >= 2 && videoClean.length >= 2) {
      if (songKey(audioClean) === songKey(videoClean)) return true;
      if (sameSongTitle(audioClean, videoClean)) return true;
    }
    return false;
  });
}

/** 若命中多个本地同名 MV（例如同时存了 1080P 和 4K 版本），优先选取标题最精确且干净的本地文件。 */
export function pickBestLocalVideo<T extends { name: string; id: string }>(audioName: string, matches: T[]): T | null {
  if (!matches.length) return null;
  if (matches.length === 1) return matches[0];
  const target = canonicalKey(audioName);
  const ranked = [...matches].sort((a, b) => {
    const aExact = canonicalKey(a.name) === target ? 0 : 1;
    const bExact = canonicalKey(b.name) === target ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    // 优先非 live/翻唱类命名，其次文件名更简洁者
    const aLive = /\blive\b|现场|翻唱|cover/i.test(a.name) ? 1 : 0;
    const bLive = /\blive\b|现场|翻唱|cover/i.test(b.name) ? 1 : 0;
    if (aLive !== bLive) return aLive - bLive;
    return a.name.length - b.name.length;
  });
  return ranked[0];
}
