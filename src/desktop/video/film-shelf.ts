import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { songKey, titleAliases } from '../../shared/song-aliases.js';
import { releases } from '../catalog/catalog-data.js';
import { catalogExcluded } from '../catalog/catalog-exclusions.js';
import { canonicalArtist } from '../online/track-editions.js';
import { creditPair, songFilms } from './song-films.js';

export type AlbumTrack = { releaseId: string; track: string };

const credits = { band: 'ヨルシカ', nbuna: 'n-buna', suis: 'suis', 'collab-n': '', 'collab-s': '' };
const key = (artist: string, title: string) => JSON.stringify([canonicalArtist(artist), songKey(title)]);

// 发行目录为静态数据。别名只索引一次，避免在曲库循环中反复扫描目录和翻译表。
function indexReleases() {
  const index = new Map<string, (AlbumTrack & { album: string })[]>();
  for (const release of releases) {
    const artist = release.artist ?? credits[release.category];
    if (!artist) continue;
    for (const track of release.tracks) {
      const keys = new Set(titleAliases(track).map(alias => key(artist, alias)));
      for (const id of keys) {
        const entries = index.get(id) ?? [];
        entries.push({ releaseId: release.id, track, album: release.album ?? release.name });
        index.set(id, entries);
      }
    }
  }
  return index;
}

let index: ReturnType<typeof indexReleases> | undefined;

export function albumForSong(audio: MediaRecord): AlbumTrack | undefined {
  if (audio.kind !== 'audio') return;
  const catalog = index ??= indexReleases();
  const route = audio.routing;
  const keys: string[] = [];
  if (route) {
    keys.push(key(route.artist, route.title));
  } else {
    // 仅凭裸曲名可以提示用户手动匹配，但不可继承其他音频或专辑的私人关联。
    const pair = creditPair(audio.name);
    if (!pair) return;
    keys.push(key(pair[1], pair[2]), key(pair[2], pair[1]));
  }
  const matches = keys.flatMap(id => catalog.get(id) ?? [])
    .filter(entry => !route?.album || route.album === entry.album);
  if (matches.length !== 1) return;
  return { releaseId: matches[0].releaseId, track: matches[0].track };
}

export async function filmShelf(
  api: Pick<CollectionApi, 'catalogAssignments'|'catalogVideos'|'videos'>,
  audio: MediaRecord, records: MediaRecord[], album?: AlbumTrack,
) {
  const local = records.find(row => row.kind === 'audio' && row.id === audio.id);
  const [assignments, videos] = await Promise.all([api.catalogAssignments(), api.catalogVideos()]);
  const assigned = new Map(assignments.map(row => [row.mediaId, row]));
  const assignment = assigned.get(audio.id);
  const target = assignment ?? album ?? albumForSong(audio);
  const track = local && target && catalogExcluded(local.id, target.releaseId, target.track) ? undefined : target;
  const belongs = (row: AlbumTrack) => track && row.releaseId === track.releaseId && row.track === track.track;
  const ids = videos.filter(belongs).map(row => row.videoId);
  // 没有唯一的本地曲目时，保留专辑和手动关联的边界。
  const sources = local ? [local] : !track ? [] : records.filter(row => {
    if (row.kind !== 'audio' || row.missing) return false;
    const found = assigned.get(row.id) ?? albumForSong(row);
    return found && belongs(found) && !catalogExcluded(row.id, track.releaseId, track.track);
  });
  const linked = sources.length === 1 ? await api.videos(sources[0].id) : [];
  // 已归入其他曲目的视频不能又借文件名自动命中本曲，用户明确关联仍优先。
  const catalogIds = new Set(videos.map(row => row.videoId));
  const inferred = assignment && albumForSong(audio);
  const trustName = !assignment || (inferred && belongs(inferred));
  const films = songFilms(audio, records, linked, ids)
    .filter(film => film.source !== 'matched' || (trustName && !catalogIds.has(film.record.id)));
  // 目录或手动归类的身份优先，不能按改名前的本地文件名继续查在线 MV。
  let onlineTarget: MediaRecord | undefined = audio;
  if (assignment || album) {
    const release = releases.find(item => item.id === track?.releaseId);
    const artist = release && (release.artist ?? credits[release.category]);
    onlineTarget = track && artist && release?.tracks.includes(track.track) ? {
      ...audio, id:'catalog-audio:' + release.id + ':' + track.track,
      name:artist + ' - ' + track.track,
      routing: { title:track.track, artist, album:release.album ?? release.name },
    } : undefined;
  }
  return { films, local, track, onlineTarget };
}

// 预览只借用播放器的暂停与恢复，不替换歌曲、队列、歌词或正在使用的媒体地址。
export function previewSession(player: EventTarget & { readonly media: HTMLMediaElement }, end: () => void) {
  const origin = player.media;
  const signals = new AbortController();
  let resume = false;
  function changed() {
    resume = false;
    end();
  }
  player.addEventListener('play-request', changed, {signal:signals.signal});
  player.addEventListener('play-session', changed, {signal:signals.signal});
  origin.addEventListener('play', changed, {signal:signals.signal});
  return {
    interrupt: changed,
    begin() {
      if (!origin.paused) {
        resume = true;
        origin.pause();
      }
    },
    close() {
      if (signals.signal.aborted) return;
      signals.abort();
      if (resume && player.media === origin && origin.paused && !origin.ended) {
        void origin.play().catch(() => { /* 由系统或用户暂停后允许手动恢复。 */ });
      }
    },
  };
}
