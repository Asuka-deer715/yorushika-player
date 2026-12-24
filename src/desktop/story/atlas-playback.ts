import type { MediaRecord } from '../../shared/library.js';
import { catalogExcluded } from '../catalog/catalog-exclusions.js';
import { recoverSource, type RecoverySources } from '../online/source-recovery.js';
import { atlasArtist, listeningEdition, type AtlasPage } from './atlas-editions.js';

// Some providers put the backing-track label in a subtitle rather than in the title.
const backing = /伴奏|纯音乐|純音樂|カラオケ|インスト(?:ゥルメンタル)?|オフボーカル|\b(?:inst(?:rumental)?|karaoke|off[\s-]?vocal|backing track|without vocals?)\b/i;
function alternate(track: { title: string; album?: string; aliases?: string[] }) {
  return [track.title, track.album, ...(Array.isArray(track.aliases) ? track.aliases : [])]
    .some(label => typeof label === 'string' && backing.test(label.normalize('NFKC')));
}

const editions=new WeakMap<MediaRecord,AtlasPage>();
export function atlasSourcePage(item:MediaRecord){return editions.get(item);}
const remember=(item:MediaRecord,page:AtlasPage)=>{editions.set(item,page);return item;};
type Probe = (item: MediaRecord, signal: AbortSignal) => Promise<boolean>;

// Resolve only after a click. Check the local-media protocol without playing a
// second stream or changing the active media element, session or queue.
export function probeAtlasAudio(item: MediaRecord, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted || !item.url.startsWith('local-media://')) return Promise.resolve(false);
  return new Promise(resolve => {
    const probe = new Audio();
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 6500);
    function finish(ok: boolean) {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      probe.oncanplay = probe.onerror = null;
      probe.removeAttribute('src');
      probe.load();
      resolve(ok);
    }
    signal.addEventListener('abort', cancel, { once: true });
    probe.preload = 'auto';
    probe.crossOrigin = 'anonymous';
    probe.oncanplay = () => finish(true);
    probe.onerror = cancel;
    probe.src = item.url;
  });
}

// Atlas pages name a release, not just a song. Never invent a missing album
// from the search request, or accept another take under the same title.
export async function resolveAtlasAudio(page: AtlasPage, local: MediaRecord | null | undefined,
  sources: RecoverySources, signal: AbortSignal, probe: Probe = probeAtlasAudio, excluded = new Set<string>()): Promise<MediaRecord | null> {
  if (signal.aborted) return null;
  if (local && !excluded.has(local.id) && !local.missing && local.kind === 'audio' && local.url === 'local-media://library/' + local.id &&
      await probe(local, signal)) return signal.aborted ? null : remember(local,page);
  if (signal.aborted) return null;
  const routing = { title: page.track, artist: atlasArtist(page.album), album: page.album.album ?? page.album.name };
  const request: MediaRecord = {
    id: 'atlas:' + page.album.id + ':' + page.index, kind: 'audio', missing: true, url: '',
    name: routing.artist + ' - ' + routing.title, routing,
  };
  for (const platform of new Set(sources.order())) {
    if (signal.aborted) break;
    const item = await recoverSource(request, {
      ...sources,
      records: () => [], relatedIds: undefined, onFallback: undefined,
      order: () => [platform],
      connected: p => signal.aborted ? Promise.resolve(false) : sources.connected(p),
      search: async (p, title, artist) => {
        if (signal.aborted) return [];
        const rows = await sources.search(p, title, artist);
        return rows.filter(track => !alternate(track) && track.album === routing.album && listeningEdition(track) === page);
      },
      prefetch() { /* Don't fetch lyrics for an unplayable or rejected candidate. */ },
    }, excluded);
    if (signal.aborted) break;
    if (!item?.actualTrack || alternate(item.actualTrack) || item.actualTrack.album !== routing.album ||
        listeningEdition(item.actualTrack) !== page || catalogExcluded(item.id, page.album.id, page.track)) continue;
    if (!await probe(item, signal)) continue;
    if (signal.aborted) break;
    try { sources.prefetch(platform, { ...item.actualTrack, id: item.id.slice(platform.length + 1) }); }
    catch { /* Lyrics are optional. */ }
    return remember(item,page);
  }
  return null;
}
