import type { MediaRecord, VideoCategory } from '../../shared/library.js';

export interface VideoBadge {
  text: string;
  kind: 'default' | 'category' | 'self-made' | 'missing';
}

/** 返回视频分类的规范化展示标签。 */
export function videoCategoryLabel(category?: VideoCategory): string {
  if (category === 'official') return '官方 MV';
  if (category === 'live') return 'LIVE';
  return '待分类';
}

/** 生成本地视频的展示徽标：默认态、分类与独立的“自制”来源标识（仅明确标记时显示）。 */
export function videoBadges(
  record: Pick<MediaRecord, 'videoCategory' | 'selfMade' | 'missing'>,
  isDefault = false
): VideoBadge[] {
  const badges: VideoBadge[] = [];
  if (isDefault) badges.push({ text: '默认', kind: 'default' });
  badges.push({ text: videoCategoryLabel(record.videoCategory), kind: 'category' });
  if (record.selfMade === true) badges.push({ text: '自制', kind: 'self-made' });
  if (record.missing) badges.push({ text: '文件不可用', kind: 'missing' });
  return badges;
}
