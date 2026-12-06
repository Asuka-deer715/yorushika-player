import type {Lyrics} from './collection.js';
/** A saved zero is a real override, not a request to restore the platform offset. */
export function lyricOffset(local: Lyrics, remote: Lyrics): number {
  return local.offsetSet || local.offset !== 0 ? local.offset : remote.offset;
}
