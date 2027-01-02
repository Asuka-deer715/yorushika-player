import type { MediaRecord } from '../../shared/library.js';
import { matchingVideos, pickBestLocalVideo } from './mv-matching.js';
import { releases } from '../catalog/catalog-data.js';
import { findCatalogOnlineMatch } from '../online/catalog-online-match.js';
import {resolveOnlineMv} from '../online/resolve-online-mv.js';

export interface WindowMvCandidate {
  url: string;
  source: 'local' | 'online';
  label?: string;
  record?: MediaRecord;
}

/** 判断一条视频记录是否为本地 MV（排除在线流媒体协议与各平台在线 MV）。 */
export function isLocalVideoRecord(record: MediaRecord): boolean {
  return (
    record.kind === 'mv' &&
    !record.missing &&
    !/^(netease|qq|kugou)-mv:/.test(record.id) &&
    !/^local-media:\/\/(netease|qq|kugou)-mv\//.test(record.url)
  );
}

/** 仅在无可用本地 MV（或本地 MV 解码失败）时按音源顺位解析在线 MV 兜底地址。 */
export async function resolveOnlineWindowMv(item: MediaRecord, intent?: 'background'): Promise<string | null> {
  if (item.kind === 'mv' && !isLocalVideoRecord(item)) return item.url;
  if(typeof window.platformAccounts?.songMv==='function')return resolveOnlineMv(item, intent);
  try {
    let songId = item.id.startsWith('netease:') ? item.id.slice(8) : null;
    if (!songId) {
      const titles = [...new Set(releases.flatMap(r => r.tracks))];
      const known = matchingVideos(item.name, titles.map(name => ({ id: name, name })));
      if (known.length === 1) {
        const searchList = await window.collection.searchPlatformLyrics('netease', known[0].name, 'ヨルシカ');
        songId = findCatalogOnlineMatch(searchList, known[0].name, 'ヨルシカ')?.id ?? null;
      }
    }
    if (songId) {
      const mv = await window.netease.songMv(songId);
      if (mv) return 'local-media://netease-mv/' + mv;
    }
  } catch {
    // 在线 MV 查询失败时保持静默，优雅展示窗外夏夜花火
  }
  return null;
}

/**
 * 统一解析某首歌曲的所有可用「本地 MV」候选（零网络请求）：
 * 1. 当前播放项本身就是本地 MV；
 * 2. 曲库中显式关联的本地 MV（media_video_links）；
 * 3. 专辑目录中显式关联的自定义本地 MV（catalog_videos）及手动归类曲名（catalog_assignments）；
 * 4. 在线歌曲对应的本机同名音频所关联的本地 MV；
 * 5. 本地视频库中按清洗后的曲名/别名智能匹配出的全部本地 MV（最佳匹配排最前）。
 */
export async function resolveLocalMvCandidates(
  trackName: string,
  records: MediaRecord[],
  options?: { item?: MediaRecord; releaseId?: string }
): Promise<WindowMvCandidate[]> {
  const candidates: WindowMvCandidate[] = [];
  const pushLocal = (record: MediaRecord | undefined) => {
    if (!record || !isLocalVideoRecord(record)) return;
    if (candidates.some(c => c.url === record.url)) return;
    candidates.push({ url: record.url, source: 'local', label: record.name, record });
  };

  let localVideos = records.filter(isLocalVideoRecord);
  const item = options?.item;

  // 1. 当前播放项本身就是本地 MV
  if (item && isLocalVideoRecord(item)) {
    pushLocal(item);
  }

  if (!localVideos.length) return candidates;

  // 2. 当前本地曲目显式关联的本地 MV（media_video_links）
  if (item && !/^(qq|kugou|netease|netease-mv):/.test(item.id)) {
    try {
      const linked = await window.collection.videos(item.id);
      for (const vid of linked) {
        pushLocal(localVideos.find(v => v.id === vid));
      }
    } catch {
      // 忽略查表异常，继续尝试其余本地来源
    }
  }

  // 3. 专辑目录显式关联的自定义本地 MV（catalog_videos）与手动归类曲名（catalog_assignments）
  let assignedTrack: string | null = null;
  try {
    const [catalogVideos, assignments] = await Promise.all([
      window.collection.catalogVideos?.() ?? Promise.resolve([]),
      window.collection.catalogAssignments?.() ?? Promise.resolve([]),
    ]);
    const assignment = item && assignments.find(a => a.mediaId === item.id);
    assignedTrack = assignment?.track ?? null;
    const album = item?.actualTrack?.album || item?.routing?.album;
    const releaseId = options?.releaseId ?? assignment?.releaseId ?? (album ? releases.find(r => r.name === album)?.id : undefined);
    const scoped = releaseId ? catalogVideos.filter(cv => cv.releaseId === releaseId) : catalogVideos;
    if (releaseId) {
      // A title-only pass must not reintroduce a video explicitly assigned to a different release.
      const elsewhere = new Set(catalogVideos.map(cv => cv.videoId));
      for (const cv of scoped) elsewhere.delete(cv.videoId);
      localVideos = localVideos.filter(v => !elsewhere.has(v.id));
    }
    const queryNames = [assignedTrack, trackName].filter((v): v is string => Boolean(v));
    for (const qName of queryNames) {
      for (const cv of scoped) {
        if (cv.track === qName || matchingVideos(qName, [{ id: cv.videoId, name: cv.track }]).length) {
          pushLocal(localVideos.find(v => v.id === cv.videoId));
        }
      }
    }
  } catch {
    // 测试环境或 IPC 不可用时跳过目录关联查询
  }

  // 4. 若当前播放的是在线歌曲，检查本机是否存有同名本地音频并已手动关联本地 MV
  if (item && /^(qq|kugou|netease|netease-mv):/.test(item.id)) {
    const localAudios = records.filter(r => r.kind === 'audio' && !r.missing);
    const matchedAudios = matchingVideos(trackName, localAudios);
    for (const audio of matchedAudios) {
      try {
        const linked = await window.collection.videos(audio.id);
        for (const vid of linked) {
          pushLocal(localVideos.find(v => v.id === vid));
        }
      } catch {
        // 继续尝试下一条本地音频
      }
    }
  }

  // 5. 在本地视频库中按曲名与中英日别名智能匹配（优先排入最佳匹配，再补充其余候选）
  const searchTitles = [assignedTrack, trackName].filter((v): v is string => Boolean(v));
  for (const title of searchTitles) {
    const matched = matchingVideos(title, localVideos);
    const best = pickBestLocalVideo(title, matched);
    if (best) pushLocal(best);
    for (const v of matched) pushLocal(v);
  }

  return candidates;
}

/** 供专辑页「播放 MV」与底栏「MV」复用的首选本地 MV 查找方法（纯本地、无网络请求）。 */
export async function findLocalMvForCatalog(
  title: string,
  records: MediaRecord[],
  releaseId?: string
): Promise<MediaRecord | null> {
  const locals = await resolveLocalMvCandidates(title, records, { releaseId });
  return locals[0]?.record ?? null;
}

/**
 * 解析窗边聆听可用的 MV 候选列表（严格保证：优先本地 MV，其次才是在线 MV）：
 * - 本地命中时直接返回本地候选列表（零多余网络请求）；
 * - 仅当本地无任何匹配时，才查询已登录平台在线 MV 作为兜底。
 */
export async function resolveWindowMvCandidates(
  item: MediaRecord,
  records: MediaRecord[]
): Promise<WindowMvCandidate[]> {
  const candidates = await resolveLocalMvCandidates(item.name, records, { item });
  if (candidates.length) return candidates;

  // 本地无可用 MV 时才回退查询在线 MV
  const onlineUrl = await resolveOnlineWindowMv(item, 'background');
  if (onlineUrl) {
    candidates.push({ url: onlineUrl, source: 'online' });
  }
  return candidates;
}

/** 兼容旧调用：返回按「本地优先、在线其次」排序后的首选 MV 播放地址。 */
export async function resolveWindowMv(item: MediaRecord, records: MediaRecord[]): Promise<string | null> {
  const list = await resolveWindowMvCandidates(item, records);
  return list[0]?.url ?? null;
}

/**
 * 窗外副画面跟随主音频时钟同步播放，不改变主播放队列；当视频隐藏时自动暂停解码以节省 GPU/CPU。
 * 仅在偏差超过 1 秒时才做一次进度校正并留出冷却时间：逐帧微调（旧阈值 0.3s）会反复打断解码/缓冲，是卡顿的主要来源。
 */
export function followWindowMv(video: HTMLVideoElement, source: HTMLMediaElement): () => void {
  let disposed = false;
  let lastSeekAt = -Infinity;
  let playPending = false;
  const HARD_DRIFT = 1.0;
  const PAUSED_DRIFT = 0.35;
  const SEEK_COOLDOWN = 1500;

  const sync = () => {
    if (disposed || video.readyState < 1) return;
    // 窗外切换为海面花火（video 隐藏）时暂停视频解码，避免与烟花动画同时渲染导致卡顿
    if (video.hidden) {
      if (!video.paused) video.pause();
      playPending = false;
      return;
    }
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
    const sourceTime = source.currentTime;
    const targetTime = duration ? Math.min(sourceTime, Math.max(0, duration - 0.05)) : sourceTime;
    const paused = source.paused || source.ended;
    const drift = Math.abs(video.currentTime - targetTime);
    const tolerance = paused ? PAUSED_DRIFT : HARD_DRIFT;
    const now = performance.now();

    if (drift > tolerance && !video.seeking && now - lastSeekAt > SEEK_COOLDOWN) {
      lastSeekAt = now;
      try {
        video.currentTime = targetTime;
      } catch {
        // 资源尚未可定位时忽略，等待下一个事件再校正
      }
    }
    if (video.playbackRate !== source.playbackRate) video.playbackRate = source.playbackRate;

    if (paused || (duration !== null && sourceTime >= duration)) {
      if (!video.paused) video.pause();
      playPending = false;
      return;
    }
    if (video.paused && !playPending) {
      playPending = true;
      const pending = video.play();
      if (pending && typeof pending.then === 'function') {
        pending.then(() => { playPending = false; }, () => { playPending = false; });
      } else {
        playPending = false;
      }
    }
  };
  // 主音频跳转（拖动进度条/切歌续播）时立即重新对齐，不受冷却时间限制
  const onJump = () => {
    lastSeekAt = -Infinity;
    sync();
  };
  const onVisibility = () => {
    lastSeekAt = -Infinity;
    sync();
  };
  const events = ['play', 'pause', 'seeking', 'seeked', 'timeupdate', 'ratechange', 'ended'];
  video.muted = true;
  video.playsInline = true;
  for (const event of events) source.addEventListener(event, event === 'seeking' || event === 'seeked' || event === 'play' ? onJump : sync);
  video.addEventListener('loadedmetadata', sync);
  video.addEventListener('canplay', sync);
  video.addEventListener('window-mv-visibility', onVisibility);
  return () => {
    disposed = true;
    for (const event of events) source.removeEventListener(event, event === 'seeking' || event === 'seeked' || event === 'play' ? onJump : sync);
    video.removeEventListener('loadedmetadata', sync);
    video.removeEventListener('canplay', sync);
    video.removeEventListener('window-mv-visibility', onVisibility);
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
}
