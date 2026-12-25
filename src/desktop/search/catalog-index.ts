import type { MediaRecord } from '../../shared/library.js';
import { catalogTitleKey, displayCatalogTitle, songKey } from '../../shared/song-aliases.js';
import { releases } from '../catalog/catalog-data.js';
import { toTraditional } from '../localization/i18n.js';
import { canonicalArtist } from '../online/track-editions.js';
import { atlasArtist, atlasDate, catalogPages, recordingCredit, type AtlasPage } from '../story/atlas-editions.js';
import { tieIns } from '../story/tie-ins.js';
import { albumTerms, artistTerms, collections, trackTerms } from './catalog-terms.js';
import { catalogLocalVariant } from '../catalog/catalog-local-variants.js';
import { titleAliases } from '../../shared/song-aliases.js';

const artists = [
  { key: 'band', name: 'ヨルシカ', alias: 'Yorushika' },
  { key: 'nbuna', name: 'n-buna', alias: 'ナブナ' },
  { key: 'suis', name: 'suis', alias: 'suis from ヨルシカ' },
] as const;

// Only an exact name or registered alias opens an artist result. Track title,
// partial artist and collaboration searches keep the regular result layout.
export function searchArtist(query: string) {
  const key = songKey(query);
  return artists.find(artist => [artist.name, ...artistTerms[artist.name]].some(name => songKey(name) === key));
}

export function artistReleases(artist: typeof artists[number]) {
  const own = releases.filter(release => release.category === artist.key)
    .sort((a, b) => b.date.localeCompare(a.date));
  const albums = own.filter(release => release.tracks.length > 1);
  return albums.length ? albums : own;
}

// These are search terms only. Never treat a work name as
// evidence for matching a local or streaming recording.
const workAliases: Record<string, string[]> = {
  '葬送のフリーレン': ['葬送的芙莉莲', 'Frieren'],
  '小市民シリーズ': ['小市民系列', 'Shoshimin'],
  'チ。―地球の運動について―': ['地。关于地球的运动', 'Orb On the Movements of the Earth'],
  '泣きたい私は猫をかぶる': ['想哭的我戴上了猫的面具', 'A Whisker Away'],
  '大雪海のカイナ': ['大雪海的凯纳', '大雪海的卡纳', 'Kaina of the Great Snow Sea'],
  '僕の心のヤバイやつ': ['我心里危险的东西', '我心危'],
  '薬屋のひとりごと': ['药屋少女的呢喃', '药师少女的独语'],
  'とんがり帽子のアトリエ': ['尖帽子的魔法工房', 'Witch Hat Atelier'],
  '狼と香辛料': ['狼与香辛料'],
  '七つの大罪': ['七大罪'],
  'ソードアート・オンライン': ['刀剑神域', 'SAO'],
  '猫と竜': ['猫与龙'],
  'あの夏のルカ': ['夏日友晴天', 'Luca'],
  'LIAR GAME': ['欺诈游戏'],
  'この夏の星を見る': ['仰望这个夏天的星空', '看这个夏天的星星', '这个夏天的星'],
  'カイリューとゆうびんやさん': ['宝可梦', '快龙与邮递员', '快龙与邮差'],
  '冬のおくりもの': ['冬之礼物', '冬天的礼物', '冬日的礼物'],
  'SNOW MIKU': ['雪初音', '雪未来'],
  'ワンス・アポン・ア・塊魂': ['从前从前有个块魂', '块魂'],
  '白夜極光': ['白夜极光'],
  'ガーナ': ['加纳巧克力'],
  'ライザのアトリエ': ['莱莎的炼金工房'],
  '東京喰種': ['东京喰种', '东京食尸鬼'],
};

export function tieInSearchKeys(id: string, index: number) {
  const entry = tieIns[id + ':' + (index + 1)];
  if (!entry) return [];
  const [zh, ja, en] = entry;
  const aliases = Object.entries(workAliases).flatMap(([original, words]) =>
    zh.includes(original) || ja.includes(original) ? words : []);
  return [zh, ja, en, ...aliases, ...[zh, ...aliases].map(toTraditional)].map(songKey);
}

function terms(values: string[]) {
  const names = values.flatMap(name => /\p{Script=Han}/u.test(name) ? [name, toTraditional(name)] : [name]);
  return [...new Set(names.map(songKey).filter(Boolean))];
}

export function searchWords(raw: string) {
  return raw.trim().split(/\s+/).map(songKey).filter(Boolean);
}

export function matchesWords(words: string[], keys: string[]) {
  // “V” and “i” are album names. “Eve” is a credited singer, not “Seven”.
  return words.every(word => word === 'eve' || word === 'v' || words.length === 1 && word === 'i'
    ? keys.includes(word) : keys.some(key => key.includes(word)));
}

function makeEntry(page: AtlasPage) {
  const { album, track, index } = page;
  const title = displayCatalogTitle(track);
  const artist = atlasArtist(album);
  const role = album.category === 'collab-n' ? 'n-buna' : album.category === 'collab-s' ? 'suis' : '';
  const collection = collections[album.id] ?? album.album ?? displayCatalogTitle(album.name);
  const editionNames = catalogLocalVariant(album,track)?.editionNames ?? [];
  const titles = terms([title, ...page.aliases, ...editionNames, ...(trackTerms[track] ?? trackTerms[catalogTitleKey(track)] ?? [])]);
  const albums = terms([collection, album.name, ...(albumTerms[album.id] ?? []), ...(album.tracks.length===1&&(!album.album||album.album===album.name)?titleAliases(album.name).flatMap(name=>[name,name+' - Single']):[])]);
  const creditedArtists = role ? artist.split(/\s*[×＆&、]\s*/u) : [];
  const artists = terms([artist, ...creditedArtists, ...(artistTerms[artist] ?? []), role, ...(artistTerms[role] ?? []),
    album.credit ?? '', ...(role ? ['合作作品', '合作曲', 'Collaboration', 'コラボ'] : [])]);
  const keys = [...titles, ...albums, ...artists, songKey(atlasDate(album)), ...tieInSearchKeys(album.id, index)];
  const credit = [artist, role !== artist ? role : ''].filter(Boolean).join(' · ');
  const byline = [credit, collection !== title ? collection : ''].filter(Boolean).join(' · ');
  return { page, title, collection, titles, albums, artists, keys, credit, byline };
}

type Entry = ReturnType<typeof makeEntry>;
const entries = new WeakMap<AtlasPage, Entry>();
export function catalogEntry(page: AtlasPage) {
  let entry = entries.get(page);
  if (!entry) {
    entry = makeEntry(page);
    entries.set(page, entry);
  }
  return entry;
}

const rows: Entry[] = [];
const titled = new Map<string, Entry[]>();
function catalogRows() {
  const pages = catalogPages();
  while (rows.length < pages.length) {
    const row = catalogEntry(pages[rows.length]);
    rows.push(row);
    // Exact edition aliases help find a local English-tagged file, but are not added to the global song aliases.
    const {album,track}=row.page;
    for (const key of new Set([...row.page.aliases,...(catalogLocalVariant(album,track)?.editionNames??[]).map(songKey)])) {
      if (!titled.has(key)) titled.set(key, []);
      titled.get(key)!.push(row);
    }
  }
  return rows;
}

// A single result opens one release. Separate roles and editions retain
// their own release IDs. No search result is ever used as a playback cue.
export function searchCatalog(query: string) {
  const words = searchWords(query);
  if (!words.length) return [];
  const exact = songKey(query);
  const artist = searchArtist(query);
  const best = new Map<string, { row: Entry; rank: number }>();
  for (const row of catalogRows()) {
    if (!matchesWords(words, row.keys)) continue;
    const rank = row.page.album.category === artist?.key ? (row.page.album.tracks.length > 1 ? -2 : -1)
      : row.titles.includes(exact) ? 0 : row.albums.includes(exact) ? 1
      : row.titles.some(key => key.includes(exact)) ? 2 : 3;
    const id = row.page.album.id;
    if ((best.get(id)?.rank ?? Infinity) > rank) best.set(id, { row, rank });
  }
  return [...best.values()].sort((a, b) => a.rank - b.rank).map(({ row }) => {
    const { page, collection, title, byline, credit, albums, artists } = row;
    const albumHit = page.album.tracks.length > 1 && matchesWords(words, [...albums, ...artists]);
    return { page, heading: albumHit ? collection : title, detail: albumHit ? credit : byline };
  });
}

function entriesByTitle(title: string) {
  catalogRows();
  return titled.get(songKey(title)) ?? [];
}

export function searchLocalSongs(records: MediaRecord[], query: string) {
  const term = query.normalize('NFKC').toLocaleLowerCase();
  const words = searchWords(query);
  const requestedArtist = searchArtist(query);
  return records.filter(item => {
    if (item.kind !== 'audio') return false;
    if (item.name.normalize('NFKC').toLocaleLowerCase().includes(term)) return true;
    if (!words.length) return false;
    const credit = recordingCredit(item);
    const artistName = item.catalogTags?.artist || credit.artist;
    if (requestedArtist && artistName && searchArtist(artistName) === requestedArtist) return true;
    const keys = [item.name, credit.title, credit.artist ?? '', credit.album ?? ''].map(songKey);
    if (matchesWords(words, keys)) return true;
    const artist = credit.artist && canonicalArtist(credit.artist);
    const candidates = entriesByTitle(credit.title);
    return candidates.some(row => {
      // A bare file name can match a translation, never an inferred artist or album.
      if (artist && artist !== row.page.artist) return false;
      if (!artist || !credit.album && candidates.length > 1) return matchesWords(words, [...keys, ...row.titles]);
      if (credit.album && !row.albums.includes(songKey(credit.album))) return false;
      return matchesWords(words, [...keys, ...row.keys]);
    });
  });
}
