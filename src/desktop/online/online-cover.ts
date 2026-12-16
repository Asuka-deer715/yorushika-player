import type { CollectionApi } from '../../shared/collection.js';
import type { NeteaseTrack } from '../../shared/netease.js';
import type { MediaRecord } from '../../shared/library.js';
import { recordingName, uniqueEdition } from '../story/atlas-editions.js';
import { canonicalArtist } from './track-editions.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import {trackIdentity} from './track-identity.js';

const known = new Map<string, NeteaseTrack>();
const pending = new Map<string, Promise<string>>();

/** 书签的旧本地 ID 不一定能找到媒体文件；只对明确属于夜鹿的目录曲目查专辑封面。 */
export async function catalogCoverForName(api: CollectionApi, name: string): Promise<string> {
  const identity = trackIdentity(name);
  if (!identity || canonicalArtist(identity.artist) !== 'ヨルシカ') return '';
  const release = uniqueEdition(identity)?.album;
  return release ? releaseCover(api, release) : '';
}

/** 记住当前在线队列中的曲目元信息（含专辑名），供播放页与封面匹配即时复用。 */
export function rememberOnlineTracks(tracks: NeteaseTrack[], platform: 'netease' | 'qq' | 'kugou' = 'netease') {
  for (const track of tracks) known.set(`${platform}:${track.id}`, track);
  while (known.size > 400) known.delete(known.keys().next().value!);
}

/** 获取在线曲目封面：网易云优先读缓存/单曲封面，QQ/酷狗与兜底路径自动匹配本地夜鹿专辑封面。 */
export function onlineCover(
  api: CollectionApi,
  id: string,
  name: string,
  platform: 'netease' | 'qq' | 'kugou' = 'netease',
  actualTrack?: MediaRecord['actualTrack'],
): Promise<string> {
  const trackKey = `${platform}:${id}`;
  const pendingKey = JSON.stringify([trackKey, actualTrack]);
  const existing = pending.get(pendingKey);
  if (existing) return existing;
  const task = (async () => {
    const key = `${platform}-track-${id}`;
    const saved = await window.catalogCoverCache.get(key).catch(() => '');
    if (saved) return saved;
    const parts = name.split(' - ');
    // 老书签可能只有曲名；使用已核对的目录识别歌手，避免把曲名误当歌手。
    const identity = actualTrack ?? trackIdentity(name);
    const cached = known.get(trackKey);
    let track = cached ?? (identity ? {id,...identity} : { id, artist: parts.length > 1 ? parts.shift()! : '', title: parts.join(' - ') });
    let credit = actualTrack ?? cached;
    {
      if (!track.cover) {
        const results = await (platform === 'netease' ? api.searchPlatformLyrics('netease', track.title, track.artist) : window.platformAccounts.search(platform, [track.title, track.artist].filter(Boolean).join(' '), 'background')).catch(() => []);
        const exact = results.find(item => item.id === id);
        if (exact) {
          track = exact;
          credit = actualTrack ?? exact;
        }
      }
      if (track.cover) {
        try {
          const url = new URL(track.cover);
          if (['p1.music.126.net', 'p2.music.126.net', 'p3.music.126.net', 'p4.music.126.net', 'y.gtimg.cn'].includes(url.hostname)) {
            url.protocol = 'https:';
            return await window.catalogCoverCache.save(key, url.href);
          }
        } catch {
          // 回落至内置专辑封面匹配
        }
      }
    }
    // 平台无图时与图录共用发行判定。只有同名、缺歌手或现场版均不能借用原版封面。
    const recording = credit ?? recordingName(name);
    if (!recording.artist || !canonicalArtist(recording.artist)) return '';
    const release = uniqueEdition(recording)?.album;
    return release ? releaseCover(api, release) : '';
  })().catch(() => '');
  pending.set(pendingKey, task);
  void task.then(() => pending.delete(pendingKey));
  return task;
}
