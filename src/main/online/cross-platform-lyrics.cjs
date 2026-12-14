// 跨平台在线歌词辅助模块：在主平台无歌词、无时间轴或缺少翻译/罗马音时，按严格歌名+歌手匹配安全补全并缓存

const normalize = value =>
  String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');

const artistKey = value => {
  const n = normalize(value);
  return ['yorushika', '夜鹿', 'ヨルシカ'].includes(n) ? 'ヨルシカ' : n;
};

const splitArtists = value =>
  String(value || '')
    .split(/\s*[\/／、&,，×]\s*/u)
    .map(artistKey)
    .filter(Boolean);

/** 去除标题里的 feat./ft. 合作歌手后缀，便于与将合作歌手写在歌手栏的平台做精准匹配。 */
function baseTitleOf(title) {
  return String(title || '')
    .replace(/\s*[\(\[（]?(?:feat\.?|ft\.?)\s+[^)\）\]]+[\)\]）]?$/i, '')
    .trim();
}

/** 统计带有效时间轴的歌词行数。 */
function timedCount(lines) {
  return Array.isArray(lines) ? lines.filter(line => line && line.time !== null).length : 0;
}

/** 判断两组时间轴是否基本对齐（至少 30% 的备选时间点能在主时间轴 0.8 秒误差内找到对应行）。 */
function timestampsAligned(primaryOriginal, fallbackTrack) {
  const pTimes = (primaryOriginal || []).map(l => l.time).filter(t => t !== null);
  const fTimes = (fallbackTrack || []).map(l => l.time).filter(t => t !== null);
  if (!pTimes.length || !fTimes.length) return false;
  let matched = 0;
  for (const t of fTimes) {
    if (pTimes.some(pt => Math.abs(pt - t) <= 0.8)) matched++;
  }
  return matched / fTimes.length >= 0.3;
}

/**
 * 合并主平台与备选平台的歌词轨道：
 * - 主平台无歌词、仅有 1–2 行作词作曲信息或缺少时间轴时，若备选平台有完整时间轴歌词则直接采用备选；
 * - 主平台已有完整时间轴时，保留主平台原文，仅在时间轴对齐的前提下补齐缺失的中文翻译或罗马音。
 */
function mergeLyricTracks(primary, fallback) {
  const p = primary || { original: [], translation: [], romaji: [] };
  const f = fallback || { original: [], translation: [], romaji: [] };
  const pTimed = timedCount(p.original);
  const fTimed = timedCount(f.original);

  if (pTimed < 3 && fTimed >= 3) {
    return {
      original: f.original,
      translation: f.translation.length ? f.translation : p.translation,
      romaji: f.romaji.length ? f.romaji : p.romaji,
    };
  }
  if (!p.original.length && f.original.length) return f;

  return {
    original: p.original,
    translation:
      p.translation.length || !f.translation.length
        ? p.translation
        : timestampsAligned(p.original, f.translation)
          ? f.translation
          : [],
    romaji:
      p.romaji.length || !f.romaji.length
        ? p.romaji
        : timestampsAligned(p.original, f.romaji)
          ? f.romaji
          : [],
  };
}

/** 严格校验候选曲目与目标歌名、歌手是否同曲同歌手（拒绝翻唱或无关歌手）。 */
function matchesCandidate(candidateTitle, candidateArtists, wantedTitle, wantedArtist) {
  const wTitle = normalize(wantedTitle);
  const wBase = normalize(baseTitleOf(wantedTitle));
  const cTitle = normalize(candidateTitle);
  const cBase = normalize(baseTitleOf(candidateTitle));
  if (!wTitle || (cTitle !== wTitle && cTitle !== wBase && cBase !== wBase)) return false;

  const wantedCredits = splitArtists(wantedArtist);
  if (!wantedCredits.length) return false;
  const candCredits = Array.isArray(candidateArtists)
    ? candidateArtists.flatMap(splitArtists)
    : splitArtists(candidateArtists);
  return wantedCredits.some(a => candCredits.includes(a));
}

/** 通过网易云公开目录检索同曲同歌手的完整双语/罗马音歌词（仅用于主平台无词或无时间轴时的安全补全）。 */
async function fetchNeteasePublicLyrics({ fetchFn, parseLyrics, title, artist }) {
  const empty = { original: [], translation: [], romaji: [] };
  if (!title || !artist) return empty;
  const keyword = [baseTitleOf(title) || title, artist.split(/\s*[\/／、&,，×]\s*/u)[0]].filter(Boolean).join(' ');
  try {
    const searchUrl =
      'https://music.163.com/api/cloudsearch/pc?' +
      new URLSearchParams({ s: keyword, type: '1', limit: '8', offset: '0' }).toString();
    const sRes = await fetchFn(searchUrl, {
      headers: { Referer: 'https://music.163.com/' },
      signal: AbortSignal.timeout(8000),
    });
    if (!sRes.ok) return empty;
    const sJson = await sRes.json();
    const songs = Array.isArray(sJson?.result?.songs) ? sJson.result.songs : [];
    const hit = songs.find(song => {
      const id = String(song?.id ?? '');
      if (!/^\d{1,20}$/.test(id)) return false;
      const ar = Array.isArray(song.ar) ? song.ar.map(a => a?.name || '') : [];
      return matchesCandidate(song.name, ar, title, artist);
    });
    if (!hit) return empty;

    const lRes = await fetchFn(`https://music.163.com/api/song/lyric?id=${hit.id}&lv=-1&tv=-1&rv=-1&yv=-1`, {
      headers: { Referer: 'https://music.163.com/' },
      signal: AbortSignal.timeout(8000),
    });
    if (!lRes.ok) return empty;
    const lJson = await lRes.json();
    const yrcOriginal = parseLyrics(String(lJson?.yrc?.lyric ?? ''));
    const lrcOriginal = parseLyrics(String(lJson?.lrc?.lyric ?? ''));
    return {
      original: yrcOriginal.some(line => line.words?.length) ? yrcOriginal : lrcOriginal,
      translation: parseLyrics(String(lJson?.tlyric?.lyric ?? '')),
      romaji: parseLyrics(String(lJson?.romalrc?.lyric ?? '')),
    };
  } catch {
    return empty;
  }
}

module.exports = {
  mergeLyricTracks,
  matchesCandidate,
  timedCount,
  fetchNeteasePublicLyrics,
};
