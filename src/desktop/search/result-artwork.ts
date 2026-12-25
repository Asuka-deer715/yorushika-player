import { advanceSingleCovers } from '../catalog/advance-singles.js';
import { verifiedReleaseCovers } from '../catalog/verified-release-covers.js';
import type { UnifiedOnlineTrack } from '../shell/unified-search.js';

const neteaseArt = new Set([
  'p1.music.126.net', 'p2.music.126.net', 'p3.music.126.net', 'p4.music.126.net',
]);

/** Use album data only; a generic track image may also be a performer portrait. */
export function onlineAlbumArtwork(track: Pick<UnifiedOnlineTrack, 'platform' | 'cover'>): string {
  if (!track.cover) return '';
  try {
    const url = new URL(track.cover);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    if (track.platform === 'qq') {
      if (url.hostname !== 'y.gtimg.cn' || !/^\/music\/photo_new\/T002R\d+x\d+M000[A-Za-z0-9]{1,80}\.jpg$/.test(url.pathname)) return '';
    } else if (track.platform !== 'netease' || !neteaseArt.has(url.hostname)) {
      // KuGou's generic search image is not always sourced from album metadata.
      return '';
    }
    url.protocol = 'https:';
    return url.href;
  } catch {
    return '';
  }
}

/** Known catalog jacket only, never an additional song or image search. */
export async function catalogAlbumArtwork(id: string): Promise<string> {
  const verified = advanceSingleCovers[id] ?? verifiedReleaseCovers[id];
  if (!verified) return '';
  try {
    return (await window.catalogCoverCache.get(id)) || (await window.catalogCoverCache.save(id, verified));
  } catch {
    return '';
  }
}
