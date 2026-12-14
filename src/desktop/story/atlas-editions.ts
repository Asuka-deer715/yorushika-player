import { releases, type Release } from '../catalog/catalog-data.js';
import { catalogTitleKey, titleAliases, songKey } from '../../shared/song-aliases.js';
import { canonicalArtist, editionTitleMatches } from '../online/track-editions.js';
import type { MediaRecord } from '../../shared/library.js';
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
  if (item.sourcePath) return localRecording(item);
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
  return exhibition().find(page => page.album.id === releaseId && page.track === key);
}

// Never use catalogue order to settle a tie between recordings.
export function uniqueEdition(credit: { artist?: string; title: string; album?: string }, releaseId?: string) {
  const all = catalogPages();
  const matches = lookup.get(songKey(credit.title)) ?? (credit.album
    ? all.filter(p => editionTitleMatches(credit.title, credit.album, p.track)) : []);
  const artist = credit.artist && canonicalArtist(credit.artist);
  const candidates = matches.filter(p => (!releaseId || p.album.id === releaseId) &&
    (!artist || p.artist === artist) && (!credit.album || credit.album === (p.album.album ?? p.album.name)));
  if (candidates.length === 1 && pages.includes(candidates[0])) return candidates[0];
}

// A search hit alone is not a recording credit. Only a confirmed catalogue
// placement can supply the missing artist for an otherwise matching file.
export function listeningEdition(credit: Parameters<typeof uniqueEdition>[0], releaseId?: string) {
  if (!songKey(credit.title) || (!releaseId && !songKey(credit.artist ?? ''))) return;
  return uniqueEdition(credit, releaseId);
}
