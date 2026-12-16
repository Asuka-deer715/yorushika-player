import type { CatalogAssignment } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { releases, type Release } from '../catalog/catalog-data.js';
import { matchRecoveryTrack } from '../online/track-identity.js';
import { catalogExcluded } from '../catalog/catalog-exclusions.js';
import { resolveCatalogAudio, taggedCatalogTarget, type TaggedTarget } from '../catalog/catalog-matching.js';

// IDs belong to the actual releases. Track names (notably エルマ, 創作, 逃亡)
// are not reliable album IDs. All artwork names are a closed, local set.
const exhibits = new Map<string, string>([
  ['8', 'natsukusa'], ['7', 'makeinu'], ['6', 'dakara'], ['2', 'elma'],
  ['15', 'tousaku'], ['18', 'sousaku'], ['30', 'gentou'], ['70', 'nininsyou'],
  ['9', 'tsuki'], ['10', 'hanamizu'],
]);

export function exhibitFor(id?: string): string {
  return (id && exhibits.get(id)) || 'sleeve';
}

/** Curated home shelf only. The catalog and fallback vinyl still support any release. */
export function exhibitReleases(catalog: readonly Release[] = releases): Release[] {
  const byId = new Map(catalog.map(item => [item.id, item]));
  return ['8', '7', '6', '2', '15', '18', '30', '70'].map(id => byId.get(id)).filter((r): r is Release => Boolean(r));
}

export function visibleAlbumTracks(tracks: readonly string[], active?: string): { track: string; index: number }[] {
  const count = 4;
  const index = active === undefined ? -1 : tracks.indexOf(active);
  const start = Math.max(0, Math.min(index - 1, tracks.length - count));
  return tracks.slice(start, start + count).map((track, i) => ({track, index: start + i}));
}

/** Explicit overrides for local files; verified actual edition before online routing.
 * Never fall through a conflicting album to a same-titled song on another release. */
export function currentExhibit(
  record: MediaRecord | null | undefined,
  assignment?: CatalogAssignment,
): TaggedTarget | null {
  if (!record || record.kind !== 'audio') return null;
  if (assignment?.mediaId === record.id) {
    return catalogExcluded(record.id, assignment.releaseId, assignment.track) ? null
      : { releaseId: assignment.releaseId, track: assignment.track };
  }
  const tags = record.actualTrack ?? record.routing;
  const target = tags?.album
    ? taggedCatalogTarget({ ...tags, album: tags.album })
    : tags
      ? resolveCatalogAudio({ ...record, catalogTags: undefined, name: tags.artist + ' - ' + tags.title })
      : resolveCatalogAudio(record);
  return target && !catalogExcluded(record.id, target.releaseId, target.track) ? target : null;
}

/** Only describe the explicit album request, not the actual platform release.
 * Require the existing strict recording identity before showing an active row. */
export function requestedExhibit(record: MediaRecord | null | undefined): TaggedTarget | null {
 const routing=record?.routing, actual=record?.actualTrack;
 if(record?.kind!=='audio'||!routing?.album||!actual)return null;
 const target=taggedCatalogTarget({...routing,album:routing.album});
 if(!target||catalogExcluded(record.id,target.releaseId,target.track))return null;
 return matchRecoveryTrack([{...actual,id:record.id}],routing.title,routing.artist,routing.album)?target:null;
}
