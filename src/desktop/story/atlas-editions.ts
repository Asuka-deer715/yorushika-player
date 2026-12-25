import { releases, type Release } from '../catalog/catalog-data.js';
import { catalogTitleKey, titleAliases, songKey } from '../../shared/song-aliases.js';
import { canonicalArtist, editionTitleMatches } from '../online/track-editions.js';
import type { CatalogTags, MediaRecord } from '../../shared/library.js';
import { taggedTitle, albumKeys, artistSignature, exactTitleRank, matchedAlbumRank, preparedSourceTitle, preparedTrackTitle } from '../catalog/catalog-match-keys.js';
import { localRecording, recordingName } from '../../shared/media-name.js';
import { entry } from './atlas-evidence.js';
import { chapterForTrack } from './story-volumes.js';

export { recordingName };

export function isOnlineAudio(item: MediaRecord) {
  return Boolean(item.actualTrack) || /^(?:netease|qq|kugou):/.test(item.id);
}

// Older online entries may only have a display name. Routing describes a
// request, which can differ from the album the service ultimately supplied.
export function recordingCredit(item: MediaRecord) {
  if (isOnlineAudio(item)) return item.actualTrack ?? recordingName(item.name);
  if (item.sourcePath) return item.catalogTags ?? localRecording(item);
  return item.routing ?? recordingName(item.name);
}

// The CHUNITHM AIR credit documents a month, not the arcade launch day.
export function atlasDate(album: Release) {
  const date = album.id === 'collab-n-gunjou' ? album.date.slice(0, 7) : album.date;
  return date.replaceAll('-', '.');
}

export function atlasArtist(album: Release) {
  return album.artist ?? ({ band: 'ヨルシカ', nbuna: 'n-buna', suis: 'suis',
    'collab-n': 'n-buna', 'collab-s': 'suis' })[album.category];
}

const extraAliases: Record<string, string[]> = {
  '藍二乗': ['蓝二乘', '藍二乘', '蓝二乗'],
};

function pagesFor(album: Release) {
  const artist = canonicalArtist(atlasArtist(album));
  return album.tracks.map((track, index) => ({
    album, track, index, artist,
    aliases: [...new Set([...titleAliases(track), ...(extraAliases[track] ?? [])].map(songKey))],
    chapterKey: chapterForTrack(album.id, index + 1),
  }));
}
export type AtlasPage = ReturnType<typeof pagesFor>[number];

// Remote releases are appended after startup. Keep existing page objects stable
// for an open timeline, and index new editions even when they have no notes.
const catalog: AtlasPage[] = [];
const pages: AtlasPage[] = [];
const lookup = new Map<string, AtlasPage[]>();
let indexed = 0;
export function catalogPages() {
  while (indexed < releases.length) {
    for (const page of pagesFor(releases[indexed])) {
      catalog.push(page);
      if (entry(page.album.id, page.index)) pages.push(page);
      if(page.album.advanceSingleOf) continue;
      for (const alias of page.aliases) {
        if (!alias) continue;
        const matches = lookup.get(alias) ?? [];
        matches.push(page);
        lookup.set(alias, matches);
      }
    }
    indexed++;
  }
  return catalog;
}

export function exhibition() {
  catalogPages();
  return pages;
}

export function findPage(releaseId: string, track: string) {
  const key = catalogTitleKey(track);
  const editions = exhibition().filter(page => page.album.id === releaseId);
  // Some catalogue rows already store the display spelling (e.g. #時をめくる指).
  return editions.find(page => page.track === track) ??
    editions.find(page => catalogTitleKey(page.track) === key);
}

// Never use catalogue order to settle a tie between recordings.
export function uniqueEdition(credit: { artist?: string; title: string; album?: string }, releaseId?: string) {
  const all = catalogPages();
  const matches = lookup.get(songKey(credit.title)) ?? (credit.album
    ? all.filter(p => !p.album.advanceSingleOf && editionTitleMatches(credit.title, credit.album, p.track)) : []);
  const artist = credit.artist && canonicalArtist(credit.artist);
  const candidates = matches.filter(p => (!releaseId || p.album.id === releaseId) &&
    (!artist || p.artist === artist) && (!credit.album || credit.album === (p.album.album ?? p.album.name) ||
      isNightJourneySingle(p, credit, artist)));
  if (candidates.length === 1 && pages.includes(candidates[0])) return candidates[0];
  // Complete actual-track credits may use a verified translated album/title or
  // an exact release-scoped rerecording label. No fuzzy or bare-title fallback.
  if (credit.artist && credit.album) return localTaggedEdition({artist:credit.artist,album:credit.album,title:credit.title},releaseId);
}

// Embedded local tags are recording evidence even when a filename has no artist.
// Match all three fields by exact/known aliases; not the catalog's fuzzy prefix
// search. The published album outranks a translated alias; ties stay locked.
export function localTaggedEdition(tags: CatalogTags, releaseId?: string) {
  const artist = artistSignature(tags.artist);
  if (!artist || !songKey(tags.title) || !songKey(tags.album)) return;
  const title = preparedSourceTitle(taggedTitle(tags));
  const candidates = catalogPages().filter(page => !page.album.advanceSingleOf &&
    (!releaseId || page.album.id === releaseId) && artistSignature(atlasArtist(page.album)) === artist)
    .map(page => ({page, albumRank: matchedAlbumRank(albumKeys(page.album), tags.album),
      titleRank: exactTitleRank(preparedTrackTitle(page.track, page.album), title)}))
    .filter(row => row.albumRank > 0 && row.titleRank > 0);
  const rank = Math.max(0, ...candidates.map(row => row.albumRank * 10 + row.titleRank));
  const best = candidates.filter(row => row.albumRank * 10 + row.titleRank === rank);
  if (best.length === 1 && pages.includes(best[0].page)) return best[0].page;
}

// The official digital single later appears as track 13 on 盗作.
// https://yorushika.com/news/detail/11005
// https://sp.universal-music.co.jp/yorushika/tousaku/
// Do not accept arbitrary compilations, live takes, or backing tracks here.
function isNightJourneySingle(page: AtlasPage, credit: { title: string; album?: string }, artist?: string) {
  return page.album.id === '15' && page.index === 12 && artist === page.artist &&
    songKey(credit.title) === songKey('夜行') &&
    (credit.album === '夜行' || credit.album === '夜行 - Single');
}

// A search hit alone is not a recording credit. Only a confirmed catalogue
// placement can supply the missing artist for an otherwise matching file.
export function listeningEdition(credit: Parameters<typeof uniqueEdition>[0], releaseId?: string) {
  if (!songKey(credit.title) || (!releaseId && !songKey(credit.artist ?? ''))) return;
  return uniqueEdition(credit, releaseId);
}
