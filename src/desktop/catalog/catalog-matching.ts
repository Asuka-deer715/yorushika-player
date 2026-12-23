import { localRecording } from '../../shared/media-name.js';
import type { CatalogAssignment } from '../../shared/collection.js';
import type { CatalogTags, MediaRecord } from '../../shared/library.js';
import { releases, type Release } from './catalog-data.js';
import { taggedTitle, albumKeys, artistSignature, exactTitleRank, matchedAlbumRank, preparedSourceTitle, preparedTrackTitle, prefixTitleRank, releaseArtist } from './catalog-match-keys.js';

export type TaggedTarget = { releaseId: string; track: string };
type MatchFailure = 'artist' | 'album' | 'title' | 'ambiguous';
type Resolution = { target: TaggedTarget } | { target: null; reason: MatchFailure };
const noMatch = (reason: MatchFailure): Resolution => ({target:null,reason});
type Entry = { advanceSingle: boolean; target: TaggedTarget; album: ReturnType<typeof albumKeys>; title: ReturnType<typeof preparedTrackTitle> };
type CatalogIndex = Map<string, Entry[]>;

export function createTaggedCatalogIndex(catalog: readonly Release[]): CatalogIndex {
 const artists = new Map<string, Entry[]>();
 for (const release of catalog) {
  const artist = artistSignature(releaseArtist(release));
  if (!artist) continue;
  const album = albumKeys(release);
  const group = artists.get(artist) ?? [];
  if (!artists.has(artist)) artists.set(artist, group);
  for (const track of new Set(release.tracks)) {
   group.push({advanceSingle:!!release.advanceSingleOf,target:{releaseId:release.id,track},album,title:preparedTrackTitle(track,release)});
  }
 }
 return artists;
}

const catalogCaches = new WeakMap<readonly Release[],{
 length:number; index:CatalogIndex; byRecord:WeakMap<MediaRecord,{identity:string; resolution:Resolution}>;
}>();
function cachedCatalog(catalog:readonly Release[]) {
 let cache=catalogCaches.get(catalog);
 // Remote releases can append a competing title.
 if (!cache || cache.length!==catalog.length) {
  cache={length:catalog.length,index:createTaggedCatalogIndex(catalog),byRecord:new WeakMap()};
  catalogCaches.set(catalog,cache);
 }
 return cache;
}

function strongestUnique(entries:readonly Entry[],rank:(entry:Entry)=>number) {
 let high=0;
 const best=new Map<string,TaggedTarget>();
 for (const entry of entries) {
  const score=rank(entry);
  if (!score || score<high) continue;
  if (score>high) {high=score;best.clear();}
  const item=entry.target;
  best.set(JSON.stringify([item.releaseId,item.track]),item);
 }
 return high===0 ? noMatch('title') : best.size===1 ? {target:best.values().next().value!} : noMatch('ambiguous');
}

function resolveTitle(entries:readonly Entry[],title:string):Resolution {
 const source=preparedSourceTitle(title);
 if (!source.exact.keys.length) return noMatch('title');
 const precise=strongestUnique(entries,entry=>exactTitleRank(entry.title,source));
 if (precise.target || precise.reason==='ambiguous' || !source.prefix) return precise;
 return strongestUnique(entries,entry=>prefixTitleRank(entry.title,source.prefix!));
}

function taggedResolution(tags:CatalogTags,index:CatalogIndex):Resolution {
 const entries=index.get(artistSignature(tags.artist)) ?? [];
 if (!entries.length) return noMatch('artist');
 const published=entries.map(entry=>({entry,rank:matchedAlbumRank(entry.album,tags.album)}));
 const strongest=published.some(item=>item.rank===2)?2:1;
 const edition=published.filter(item=>item.rank===strongest).map(item=>item.entry);
 // Do not let an apparent filename override a contradictory credited album.
 if (!edition.length) return noMatch('album');
 const inAlbum=resolveTitle(edition,taggedTitle(tags));
 if (inAlbum.target || inAlbum.reason!=='title') return inAlbum;
 const elsewhere=resolveTitle(entries,tags.title);
 return elsewhere.target || elsewhere.reason==='ambiguous' ? noMatch('album') : inAlbum;
}

export function taggedCatalogTarget(tags:CatalogTags,index=cachedCatalog(releases).index):TaggedTarget|null {
 return taggedResolution(tags,index).target;
}

/** Exact catalog title/edition only, not streaming identity or playback source resolution. */
export function catalogAudioResolution(record:MediaRecord,catalog:readonly Release[]=releases):Resolution {
 if (record.kind!=='audio') return noMatch('title');
 const cache=cachedCatalog(catalog);
 const tags=record.catalogTags;
 const identity=JSON.stringify([record.name,record.sourcePath,tags?.artist,tags?.album,tags?.title]);
 const known=cache.byRecord.get(record);
 if (known?.identity===identity) return known.resolution;
 let resolution:Resolution;
 if (tags) resolution=taggedResolution(tags,cache.index);
 else {
  const {artist,title}=localRecording(record);
  const entries=artist ? cache.index.get(artistSignature(artist)) : undefined;
  resolution=entries?.length ? resolveTitle(entries.filter(entry=>!entry.advanceSingle),title) : noMatch('artist');
 }
 cache.byRecord.set(record,{identity,resolution});
 return resolution;
}

export function resolveCatalogAudio(record:MediaRecord,catalog:readonly Release[]=releases):TaggedTarget|null {
 return catalogAudioResolution(record,catalog).target;
}

export function catalogMatches(record:MediaRecord,release:Release,track:string) {
 const catalog=releases.some(item=>item.id===release.id)?releases:[release];
 const target=resolveCatalogAudio(record,catalog);
 return target?.releaseId===release.id && target.track===track;
}

export function catalogMatchWithOverrides(record:MediaRecord,release:Release,track:string,assignment:CatalogAssignment|undefined,excluded:boolean) {
 if (excluded) return false;
 return assignment ? assignment.releaseId===release.id && assignment.track===track : catalogMatches(record,release,track);
}

export function unmatchedCatalogAudio(records:MediaRecord[],catalog:Release[]) {
 return records.filter(record=>record.kind==='audio'&&!resolveCatalogAudio(record,catalog));
}