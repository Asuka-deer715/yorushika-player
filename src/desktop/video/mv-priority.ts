import type { MediaRecord, VideoCategory } from '../../shared/library.js';

export type MvPriorityPreset = 'official-first' | 'live-first' | 'unclassified-first';

const STORAGE_KEY = 'mv-category-priority';

export const MV_PRIORITY_PRESETS: ReadonlyArray<{
  id: MvPriorityPreset;
  label: string;
  order: ReadonlyArray<VideoCategory>;
}> = [
  { id: 'official-first', label: '官方 MV › LIVE › 待分类', order: ['official', 'live', 'unclassified'] },
  { id: 'live-first', label: 'LIVE › 官方 MV › 待分类', order: ['live', 'official', 'unclassified'] },
  { id: 'unclassified-first', label: '待分类 › 官方 MV › LIVE', order: ['unclassified', 'official', 'live'] },
];

/** 读取用户自定义的 MV 默认播放分类顺位预设（默认 官方 MV > LIVE > 待分类）。 */
export function getMvPriorityPreset(): MvPriorityPreset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) as MvPriorityPreset | null;
    if (raw && MV_PRIORITY_PRESETS.some(p => p.id === raw)) return raw;
  } catch {
    /* 忽略存储受限环境 */
  }
  return 'official-first';
}

/** 持久化用户的 MV 默认播放分类顺位预设。 */
export function setMvPriorityPreset(preset: MvPriorityPreset): void {
  try {
    localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    /* 忽略存储受限环境 */
  }
}

/** 返回当前生效的分类优先级数组。 */
export function loadMvPriorityOrder(): ReadonlyArray<VideoCategory> {
  const id = getMvPriorityPreset();
  return MV_PRIORITY_PRESETS.find(p => p.id === id)?.order ?? MV_PRIORITY_PRESETS[0].order;
}

/** 按用户设定的分类顺位稳定排序候选视频列表。 */
export function sortVideosByPriority(videos: MediaRecord[]): MediaRecord[] {
  const order = loadMvPriorityOrder();
  const rank = (cat?: VideoCategory) => {
    const idx = order.indexOf(cat ?? 'unclassified');
    return idx >= 0 ? idx : order.length;
  };
  return [...videos].sort((a, b) => rank(a.videoCategory) - rank(b.videoCategory));
}
