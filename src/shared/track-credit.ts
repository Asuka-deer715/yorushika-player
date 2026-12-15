import type { MediaRecord } from './library.js';

export function onlineAudioId(id: string) {
  return /^(?:netease:\d{1,20}|qq:[a-zA-Z0-9]{1,80}|kugou:[a-fA-F0-9]{32})$/.test(id);
}

/** 仅保留曲目署名。平台返回的播放地址、账号信息等字段不得随曲目落盘。 */
export function trackFields(value: unknown): MediaRecord['actualTrack'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const { title, artist, album } = value as Record<string, unknown>;
  if (typeof title !== 'string' || typeof artist !== 'string' || title.length > 200 || artist.length > 200) return;
  if (album !== undefined && (typeof album !== 'string' || album.length > 200)) return;
  return { title, artist, ...(typeof album === 'string' ? { album } : {}) };
}

// 旧记录没有署名时仍可按显示名识别。损坏的署名要保持未知，不能退回同名曲或找源提示。
export function recording(value: unknown): Pick<MediaRecord, 'actualTrack'> {
  return value === undefined ? {} : { actualTrack: trackFields(value) ?? { title: '', artist: '' } };
}
