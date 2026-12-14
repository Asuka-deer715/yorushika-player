import type { MediaRecord } from '../../shared/library.js';
import { sessionRecord, restoreSessionRecord } from './playback-session.js';
import { isLinkedLyricsOptInCategory } from '../lyrics/video-lyrics-preference.js';

export interface SerializedMvOrigin {
  origin: unknown;
  queue: unknown[];
  position: number;
}

export interface RestoredMvOrigin {
  origin: MediaRecord | null;
  queue: MediaRecord[];
  position: number;
}

export interface ReturnToAudioParams {
  currentVideo: MediaRecord;
  origin: MediaRecord | null;
  originQueue: MediaRecord[];
  originPosition: number;
  videoPosition: number;
  linkedAudioId: string | null;
  records: MediaRecord[];
}

export interface ReturnToAudioTarget {
  audio: MediaRecord;
  queue: MediaRecord[];
  position: number;
}

/** 序列化切入 MV 前的源歌曲、原队列与播放进度；在线曲目仅存身份不存直链。 */
export function serializeMvOrigin(
  origin: MediaRecord | null,
  queue: MediaRecord[],
  position = 0
): SerializedMvOrigin | undefined {
  if (!origin) return undefined;
  return {
    origin: sessionRecord(origin),
    queue: queue.slice(0, 1000).map(sessionRecord),
    position: Number.isFinite(position) ? Math.max(0, position) : 0,
  };
}

/** 重启后恢复切入 MV 前保存的源歌曲、原队列与播放进度；损坏或失效条目安全过滤。 */
export function restoreMvOrigin(raw: unknown, records: MediaRecord[]): RestoredMvOrigin {
  if (!raw || typeof raw !== 'object') return { origin: null, queue: [], position: 0 };
  const data = raw as { origin?: unknown; queue?: unknown; position?: unknown };
  const origin = restoreSessionRecord(data.origin, records);
  const queue = (Array.isArray(data.queue) ? data.queue : [])
    .slice(0, 1000)
    .map(item => restoreSessionRecord(item, records))
    .filter((item): item is MediaRecord => Boolean(item && !item.missing));
  const position = typeof data.position === 'number' && Number.isFinite(data.position) ? Math.max(0, data.position) : 0;
  if (!origin || origin.missing) return { origin: null, queue: [], position: 0 };
  return { origin, queue: queue.length ? queue : [origin], position };
}

/** 解析从视频返回原歌曲时的目标音频、恢复队列与目标进度。 */
export function resolveReturnToAudioTarget(params: ReturnToAudioParams): ReturnToAudioTarget | null {
  const { currentVideo, origin, originQueue, originPosition, videoPosition, linkedAudioId, records } = params;
  const fallbackAudio = linkedAudioId
    ? records.find(item => item.id === linkedAudioId && item.kind === 'audio' && !item.missing) ?? null
    : null;
  const audio = origin && !origin.missing ? origin : fallbackAudio;
  if (!audio) return null;

  const validOriginQueue = originQueue.filter(item => !item.missing);
  const queue = validOriginQueue.length
    ? (validOriginQueue.some(item => item.id === audio.id) ? validOriginQueue : [audio, ...validOriginQueue])
    : (() => {
        const localAudios = records.filter(item => item.kind === 'audio' && !item.missing);
        return localAudios.some(item => item.id === audio.id) ? localAudios : [audio];
      })();

  // LIVE / 待分类视频版本可能与原曲不同，返回原歌曲时优先回到切出前的原曲进度；官方 MV 沿用当前视频进度。
  const safeVideoPos = Number.isFinite(videoPosition) ? Math.max(0, videoPosition) : 0;
  const safeOriginPos = Number.isFinite(originPosition) ? Math.max(0, originPosition) : 0;
  const position = isLinkedLyricsOptInCategory(currentVideo.videoCategory)
    ? safeOriginPos
    : (safeVideoPos > 0 ? safeVideoPos : safeOriginPos);

  return { audio, queue, position };
}
