import type { CollectionApi, Lyrics } from '../../shared/collection.js';
import type { VideoCategory } from '../../shared/library.js';
import { lyricOffset } from '../../shared/lyric-timing.js';
import { matchRecoveryTrack, trackIdentity } from '../online/track-identity.js';
import { readCachedPlaybackLyrics, writeCachedPlaybackLyrics } from './lyrics-cache.js';
import { isLinkedLyricsOptInCategory, shouldUseLinkedSongLyrics } from './video-lyrics-preference.js';

type LyricServices = {
  netease: (id: string) => Promise<Lyrics>;
  platform: (platform: 'qq' | 'kugou', id: string, title: string, artist: string) => Promise<Lyrics>;
};

export interface LoadPlaybackLyricsOptions {
  videoCategory?: VideoCategory;
  allowLinkedLyrics?: boolean;
}

export interface LoadPlaybackLyricsResult {
  lyrics: Lyrics;
  audioId?: string;
  linkedLyricsEnabled: boolean;
  usingVideoOwnLyrics: boolean;
}

const hasTracks = (lyrics: Lyrics) => Object.values(lyrics.tracks).some(lines => lines.length > 0);

/**
 * 统一加载播放歌词：
 * 1. 视频自身手工保存的本地歌词优先级最高，且绝不串写回关联歌曲缓存；
 * 2. 官方 MV 维持原有自动读取关联歌曲歌词的行为；LIVE 与待分类视频默认不自动套用关联歌曲歌词，仅在用户手动开启后读取；
 * 3. 首次听歌拿到有效歌词即持久化写入双键缓存（精确 ID + 规范化歌手/歌名），后续书签/官方 MV 可直接命中。
 */
export async function loadPlaybackLyrics(
  api: CollectionApi,
  id: string,
  title: string,
  songId?: string,
  isVideo = false,
  services: LyricServices = {
    netease: song => window.netease.lyrics(song),
    platform: (platform, song, name, artist) => window.platformAccounts.lyrics(platform, song, name, artist),
  },
  options?: LoadPlaybackLyricsOptions,
): Promise<LoadPlaybackLyricsResult> {
  let audioId = songId;
  if (isVideo && !audioId && !id.startsWith('netease-mv:')) {
    try {
      audioId = (await api.audioForVideo(id)) ?? undefined;
    } catch {
      /* 没有关联时仍可显示用户手工保存的视频歌词。 */
    }
  }

  const optInCategory = isVideo && isLinkedLyricsOptInCategory(options?.videoCategory);
  const linkedLyricsEnabled = !isVideo
    ? true
    : options?.allowLinkedLyrics !== undefined
      ? options.allowLinkedLyrics
      : shouldUseLinkedSongLyrics(id, options?.videoCategory);

  const local = await api.lyrics(id);
  const usingVideoOwnLyrics = isVideo && hasTracks(local);

  // LIVE / 待分类视频未手动开启关联歌词时，只返回视频自身歌词，不读取也不串写关联歌曲歌词与缓存。
  if (isVideo && !linkedLyricsEnabled) {
    return { lyrics: local, audioId, linkedLyricsEnabled: false, usingVideoOwnLyrics };
  }

  const target = audioId ?? id;
  // 在 MV 上手动选中的歌词是明确覆盖，优先于关联歌曲和旧平台缓存。
  const linked = target === id ? local : await api.lyrics(target);
  let lyrics = usingVideoOwnLyrics ? local : linked;

  // 本地无手工保存歌词时，优先命中首次听歌留下的持久化歌词缓存
  // LIVE / 待分类视频手动开启后仅按主关联歌曲 ID 查缓存，不按视频标题误命中其他曲目缓存。
  if (!hasTracks(lyrics)) {
    const cached = optInCategory
      ? (audioId ? readCachedPlaybackLyrics([audioId], '', false) : null)
      : readCachedPlaybackLyrics([target, id], title);
    if (cached) {
      lyrics = { ...cached, offset: lyricOffset(lyrics, cached) };
    }
  }

  // 仍无歌词时按平台 ID 拉取在线歌词
  if (!hasTracks(lyrics)) {
    const source = /^(netease|qq|kugou):(.+)$/.exec(target);
    if (source) {
      const split = title.indexOf(' - ');
      const artist = split > 0 ? title.slice(0, split) : '';
      const song = split > 0 ? title.slice(split + 3) : title;
      const remote =
        source[1] === 'netease'
          ? await services.netease(source[2])
          : await services.platform(source[1] as 'qq' | 'kugou', source[2], song, artist);
      lyrics = { ...remote, offset: lyricOffset(lyrics, remote) };
    } else if (id.startsWith('netease-mv:') && typeof api.searchPlatformLyrics === 'function') {
      // 旧在线 MV 书签无 audioId 且冷缓存时，严格按歌名+歌手唯一匹配网易云原曲补抓歌词
      const identity = trackIdentity(title);
      if (identity) {
        try {
          const candidates = await api.searchPlatformLyrics('netease', identity.title, identity.artist);
          const matched = matchRecoveryTrack(candidates, identity.title, identity.artist);
          if (matched?.id) {
            const remote = await services.netease(matched.id);
            if (hasTracks(remote)) {
              audioId = `netease:${matched.id}`;
              lyrics = { ...remote, offset: lyricOffset(lyrics, remote) };
            }
          }
        } catch {
          // 补查失败安静回退为空，不阻断 MV 播放
        }
      }
    }
  }

  // MV 已明确校准的偏移可覆盖歌曲偏移；未校准时沿用歌曲，不能用默认 0 抹掉它。
  if (target !== id) lyrics = { ...lyrics, offset: lyricOffset(local, linked) };

  // 缓存写入严格隔离：视频自身歌词或 LIVE/待分类视频的读取绝不写回歌曲缓存或 byTrack。
  if (hasTracks(lyrics) && !usingVideoOwnLyrics && !optInCategory) {
    writeCachedPlaybackLyrics([id, target, ...(audioId ? [audioId] : [])], title, lyrics);
  }

  return { lyrics, audioId, linkedLyricsEnabled, usingVideoOwnLyrics };
}
