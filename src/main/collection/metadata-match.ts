import type { PlatformCandidate } from '../../shared/collection';
import { sameSongTitle } from '../../shared/song-aliases';

// 归一化字符串，去除空白、标点与符号，用于歌手与别名比对
const key = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');

function artistKey(value: string) {
  const k = key(value);
  return ['yorushika', '夜鹿', 'ヨルシカ'].includes(k) ? 'ヨルシカ' : k;
}

/** 提取标题中的演出/改编版本标签，防止原版与现场、伴奏、钢琴版或 TV Size 混淆。 */
function version(value: string) {
  const v = value.normalize('NFKC').toLowerCase();
  const tags = new Set<string>(
    ['live', 'acoustic', 'instrumental', 'karaoke', 'remix', 'demo', 'cover', 'piano', 'orchestra'].filter(tag =>
      new RegExp(`\\b${tag}\\b`, 'i').test(v)
    )
  );
  if (/现场|現場|ライブ/.test(v)) tags.add('live');
  if (/翻唱|カバー/.test(v)) tags.add('cover');
  if (/伴奏|纯音乐|純音楽|カラオケ|インスト|\boff\s*vocal\b|\binst\.?\b/i.test(v)) tags.add('instrumental');
  if (/不插电|アコースティック/.test(v)) tags.add('acoustic');
  if (/钢琴|鋼琴|ピアノ/.test(v)) tags.add('piano');
  if (/八音盒|オルゴール|\bmusic\s*box\b/i.test(v)) tags.add('musicbox');
  if (/\btv\s*(?:size|ver\.?|edit)\b|电视版|動畫版/i.test(v)) tags.add('tvsize');
  return [...tags].sort().join(',');
}

/** 自动写入远端元数据前，必须具备明确的歌手证据，且歌名与演出版本一致。 */
export function eligibleMetadataCandidates(query: { title: string; artist: string }, candidates: PlatformCandidate[]) {
  if (!query.artist.trim() || !query.title.trim()) return [];
  const required = artistKey(query.artist);
  return candidates.filter(candidate => {
    const artists = candidate.artist.split(/\s*(?:\/|、|,|，|&| feat\.? | featuring )\s*/i).map(artistKey);
    if (!artists.includes(required)) return false;
    return [candidate.title, ...(candidate.aliases ?? [])].some(
      title => sameSongTitle(query.title, title) && version(query.title) === version(title)
    );
  });
}
